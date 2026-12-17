'use strict';
// node native/cinema_capture_2944.cjs /tmp/new /tmp/evidence updates/story-film-44
// Record a real first visit through the pre-duel briefing. No outcome is injected.
// Video is the Chromium viewport. Audio taps the game's final Web Audio bus.
// Trim the start of the video to its duration minus chronologie.json.captureSec.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const [root,out,art]=process.argv.slice(2).map(p=>path.resolve(p));
if(!root||!out||!art)throw Error('Expected OTA folder, evidence folder and local HD pack directory');
const pack=/^https:\/\/raw\.githubusercontent\.com\/yuri85300-design\/lifequest\/[a-f0-9]{40}\/updates\/story-film-44\/([a-z0-9][a-z0-9._-]*)$/i;
const size={width:390,height:844};
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
  const key=new URL(req.url,'http://localhost').pathname.slice(1);
  if(!['index.html','ai-worker.js'].includes(key)&&!/^images_vf\/[a-z0-9-]+\.webp$/.test(key)){
    res.writeHead(404);res.end();return;
  }
  const file=path.join(root,key);
  if(!fs.existsSync(file)){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'content-length':fs.statSync(file).size,'content-type':key==='index.html'?'text/html; charset=utf-8':key.endsWith('.js')?'text/javascript':'image/webp'});
  fs.createReadStream(file).pipe(res);
});

// Each scene has its own disposable AudioContext. The recorder survives scene changes.
function audioTap(){
  let recorder,mix,origin,tracks=[],chunks=[],error=null;
  // The muxer pairs these eight cuts with the original soundtrack.
  // Keep the rehearsal inside the decision cut, with its own sub-timestamps.
  const marks={},events={};
  window.markFilm=({name,cut})=>{
    const sec=(performance.now()-origin)/1000;
    (cut?marks:events)[name]=sec;
    return performance.now();
  };
  window.startFilm=async()=>{
    origin=performance.now();
    try{
      const type='audio/webm;codecs=opus';
      if(!MediaRecorder.isTypeSupported(type))throw Error('Unsupported Opus encoder');
      mix=new AudioContext();
      await mix.resume();
      const bus=mix.createMediaStreamDestination(),zero=mix.createConstantSource();
      zero.offset.value=0;zero.connect(bus);zero.start();
      recorder=new MediaRecorder(bus.stream,{mimeType:type,audioBitsPerSecond:128000});
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      const connect=AudioNode.prototype.connect;
      const outputs=new WeakMap();
      AudioNode.prototype.connect=function(destination,...args){
        const result=connect.call(this,destination,...args);
        try{
          if(this.context!==mix&&destination===this.context.destination){
            let tap=outputs.get(this.context);
            if(!tap){
              tap=this.context.createMediaStreamDestination();
              const feed=mix.createMediaStreamSource(tap.stream);
              connect.call(feed,bus);
              tracks.push({feed,tap});
              outputs.set(this.context,tap);
            }
            connect.call(this,tap);
          }
        }catch(e){error=e.message;}
        return result;
      };
      recorder.start(500);
      origin=performance.now();
    }catch(e){error=e.message;}
  };
  window.endFilm=async()=>{
    const captureSec=(performance.now()-origin)/1000;
    const timing={captureSec,marks,events,tappedContexts:tracks.length};
    let encoded='';
    try{
      if(recorder?.state==='recording'){
        const done=new Promise(resolve=>{recorder.onstop=resolve;setTimeout(resolve,1100);});
        recorder.stop();await done;
        if(chunks.length&&tracks.length){
          const reader=new FileReader();
          encoded=await new Promise((resolve,reject)=>{
            reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;
            reader.readAsDataURL(new Blob(chunks,{type:'audio/webm'}));
          });
        }
      }
      if(mix)await mix.close();
    }catch(e){error=e.message;}
    return {encoded,timing:{...timing,error}};
  };
}
(async()=>{
  let browser,ctx,deadline,video,report;
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gigs-video-'));
  try{
    await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
    const base='http://127.0.0.1:'+server.address().port;
    browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
    ctx=await browser.newContext({viewport:size,deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'fr-FR',
      reducedMotion:'no-preference',serviceWorkers:'block',recordVideo:{dir,size}});
    // Exercise the runtime's HD loader, including the SHA-256 integrity checks.
    // Only the pinned asset URL is served from the checkout. No external traffic.
    await ctx.route('**/*',async r=>{
      const url=r.request().url();
      if(url.startsWith(base+'/'))return r.continue();
      const match=pack.exec(url);
      if(!match)return r.abort();
      const file=path.join(art,match[1]);
      if(!fs.existsSync(file))throw Error('HD asset missing: '+match[1]);
      return r.fulfill({path:file,contentType:'application/octet-stream',
        headers:{'Access-Control-Allow-Origin':base,'Cache-Control':'no-store'}});
    });
    await ctx.addInitScript(audioTap);
    const page=await ctx.newPage();video=page.video();
    page.setDefaultTimeout(8500);
    page.on('pageerror',e=>console.warn('Film:',e.message));
    await page.goto(base+'/index.html',{timeout:15000});
    await page.locator('#storyLaunch').waitFor();
    await page.evaluate(async()=>{
      await StoryCinema283.ensureHQ();
      if(!StoryCinema283.isHQ()||StoryCinema283.artCount()!==15)throw Error('Missing HD campaign art');
      await document.fonts.ready;
    });
    const mark=(name,cut=true)=>page.evaluate(data=>window.markFilm(data),{name,cut});
    const tap=selector=>page.locator(selector).first().tap();
    const wait=ms=>page.waitForTimeout(ms);
    const paint=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    let index=0;
    const snap=async name=>{
      await paint();
      const id=String(++index).padStart(2,'0');
      await page.screenshot({path:path.join(out,'capture-'+id+'-'+name+'.png')});
    };
    // A wall-clock budget alone can expire while the CI runner is scheduling
    // other processes. Require distinct paints as well as reading time after
    // the final glyph, and wait for each named image before navigating once.
    const hold=(start,budget,minimum)=>page.evaluate(({start,budget,minimum})=>{
      const until=Math.max(start+budget,performance.now()+minimum);
      return new Promise(resolve=>{
        let count=0;
        function rendered(){
          if(++count>=6&&performance.now()>=until)resolve();
          else requestAnimationFrame(rendered);
        }
        requestAnimationFrame(rendered);
      });
    },{start,budget,minimum});
    const shot=async(slot,budget)=>{
      const frame=page.locator('.cine43 .picture43 img[data-story-frame="'+slot+'"]');
      await frame.waitFor();
      await frame.evaluate(async img=>{
        await img.decode();
        if(!img.src.startsWith('blob:')||!img.naturalWidth)throw Error('HD frame not used');
      });
      const start=await mark(slot);
      if(slot==='establish')await tap('#cinemaSound');
      await page.waitForFunction(()=>document.querySelector('.cine43:not(.typing43) #line43')?.textContent.trim().length>0);
      await paint();
      if(slot==='establish'){
        await snap(slot);
        await hold(start,budget,1400);
        for(const ms of [330,510,0]){await tap('#knock43');if(ms)await wait(ms);}
        await page.locator('#knock43:disabled').waitFor();
        await page.locator('#reply43').waitFor();
        const reply=await mark('echo',false);
        await snap('echo');
        await hold(reply,3250,2250);
      }else{
        await snap(slot);
        const box=page.locator('#cinemaLine');
        if(await box.evaluate(node=>node.scrollHeight>node.clientHeight+1)){
          await hold(start,Math.max(3450,budget-3300),2250);
          await box.evaluate(node=>node.scrollTo({top:node.scrollHeight,behavior:'smooth'}));
          await wait(550);
          await snap(slot+'-reply');
          await hold(start,budget,2750);
        }else await hold(start,budget,slot==='pre_duel'?5000:2700);
      }
      if(slot!=='pre_duel')await tap('#cinemaNext');
    };
    deadline=setTimeout(()=>{console.warn('Capture timeout');page.close().catch(()=>{});},89000);
    await page.evaluate(()=>window.startFilm());
    await wait(1650);
    await tap('#storyLaunch');
    await shot('establish',3400);
    await shot('arrival',4800);
    await shot('event',5300);
    await shot('lesson',5500);
    await shot('decision',6400);

    const choice='[data-narrative-choice="0"]',training='#training44',pick='[data-pick44="0"]';
    await page.locator(choice).waitFor();
    await page.locator(training).waitFor();
    const opened=await mark('choice');
    await wait(450);
    await snap('choice');
    await hold(opened,3800,2400);

    await tap(training);
    await page.locator(pick).waitFor();
    await page.locator('#training44-panel img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
    const challenge=await mark('training',false);
    await wait(350);
    await snap('training');
    await hold(challenge,4400,3100);

    await tap(pick);
    await page.locator('[data-result44][data-pass44="1"]').waitFor();
    const success=await mark('success',false);
    await wait(350);
    await snap('success');
    await hold(success,4800,3200);

    await tap(training);
    await page.locator('#training44-panel').waitFor({state:'hidden'});
    await page.locator(choice).scrollIntoViewIfNeeded();
    const closed=await mark('returnToChoice',false);
    await snap('return-choice');
    await hold(closed,1550,950);
    await tap(choice);
    await shot('choice_a',5200);
    await shot('pre_duel',8150);
    report=await page.evaluate(()=>window.endFilm());
    const end=Date.now();
    await page.close();
    report.timing.closeSec=(Date.now()-end)/1000;
    clearTimeout(deadline);
    await ctx.close();ctx=null;
    await video.saveAs(path.join(out,'extrait.webm'));
    if(report.encoded)fs.writeFileSync(path.join(out,'son.webm'),Buffer.from(report.encoded,'base64'));
    fs.writeFileSync(path.join(out,'chronologie.json'),JSON.stringify(report.timing,null,2));
    if(!report.encoded||report.timing.error||report.timing.tappedContexts<3)
      throw Error('Incomplete game soundtrack: '+JSON.stringify(report.timing));
    console.log(JSON.stringify({film:'recorded',screenshots:index,...report.timing}));
  }finally{
    clearTimeout(deadline);
    if(ctx)await ctx.close().catch(()=>{});
    if(browser)await browser.close();
    server.close();server.closeAllConnections?.();
    fs.rmSync(dir,{recursive:true,force:true});
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
