'use strict';
// node native/cinema_capture_2943.cjs /tmp/new /tmp/evidence updates/story-hq
// Record a real first visit through the pre-duel briefing. No outcome is injected.
// Video is the Chromium viewport. Audio taps the game's final Web Audio bus.
// Trim the start of the video to its duration minus chronologie.json.captureSec.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const [root,out,art]=process.argv.slice(2).map(p=>path.resolve(p));
const parts=['prime-story-hq-01.bin','prime-story-hq-02.bin'];
const size={width:390,height:844};
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
  const key=new URL(req.url,'http://localhost').pathname.slice(1);
  if(!['index.html','ai-worker.js',...parts].includes(key)&&!/^images_vf\/[a-z0-9-]+\.webp$/.test(key)){
    res.writeHead(404);res.end();return;
  }
  const file=path.join(parts.includes(key)?art:root,key);
  if(!fs.existsSync(file)){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'content-length':fs.statSync(file).size,'content-type':parts.includes(key)?
    'application/octet-stream':key==='index.html'?'text/html; charset=utf-8':key.endsWith('.js')?'text/javascript':'image/webp'});
  fs.createReadStream(file).pipe(res);
});

// Each scene has its own disposable AudioContext. The recorder survives scene changes.
function audioTap(){
  let recorder,mix,origin,tracks=[],chunks=[],error=null;
  const marks={};
  window.markFilm=name=>{marks[name]=(performance.now()-origin)/1000;};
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
    const timing={captureSec,marks,tappedContexts:tracks.length};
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
      reducedMotion:'no-preference',recordVideo:{dir,size}});
    await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
    await ctx.addInitScript(audioTap);
    const page=await ctx.newPage();video=page.video();
    page.setDefaultTimeout(4500);
    page.on('pageerror',e=>console.warn('Film:',e.message));
    await page.goto(base+'/index.html',{timeout:15000});
    await page.locator('#storyLaunch').waitFor();
    await page.evaluate(async parts=>{
      const blocks=await Promise.all(parts.map(async name=>{
        const r=await fetch('/'+name);if(!r.ok)throw Error('Missing local HQ part');
        return r.blob();
      }));
      await StoryCinema283.installHQ(new Blob(blocks,{type:'application/zip'}));
      if(!StoryCinema283.isHQ()||StoryCinema283.artCount()!==15)throw Error('Missing HQ art');
      await document.fonts.ready;
    },parts);
    const mark=name=>page.evaluate(n=>window.markFilm(n),name);
    const wait=ms=>page.waitForTimeout(ms);
    const tap=selector=>page.locator(selector).first().tap();
    const shot=async(slot,ms)=>{
      const frame=page.locator('img[data-story-frame="'+slot+'"]').last();
      await frame.waitFor();
      await frame.evaluate(async img=>{
        await img.decode();if(!img.src.startsWith('blob:'))throw Error('HQ frame not used');
      });
      await mark(slot);
      if(slot==='establish'){
        await tap('#cinemaSound');
        await wait(2650);
        for(const ms of [330,510,0]){await tap('#knock43');await wait(ms);}
        ms=3100;
      }
      await wait(ms);
      if(slot==='pre_duel')return;
      await tap('#cinemaNext');
      // When the browser is under load a first tap may have only finished the line.
      await wait(380);
      if(await frame.isVisible()&&!await page.locator('[data-narrative-choice="0"]').isVisible()){
        await wait(750);await tap('#cinemaNext');
      }
    };
    deadline=setTimeout(()=>{console.warn('Capture timeout');page.close().catch(()=>{});},57500);
    await page.evaluate(()=>window.startFilm());
    await wait(1650);
    await tap('#storyLaunch');
    for(const slot of ['establish','arrival','event','lesson','decision'])await shot(slot,slot==='decision'?5900:5150);
    await page.locator('[data-narrative-choice="0"]').waitFor();await mark('choice');
    await wait(3550);await tap('[data-narrative-choice="0"]');
    await shot('choice_a',5100);
    await shot('pre_duel',6400);
    report=await page.evaluate(()=>window.endFilm());
    const end=Date.now();
    await page.close();
    report.timing.closeSec=(Date.now()-end)/1000;
    clearTimeout(deadline);
    await ctx.close();ctx=null;
    await video.saveAs(path.join(out,'extrait.webm'));
    if(report.encoded)fs.writeFileSync(path.join(out,'son.webm'),Buffer.from(report.encoded,'base64'));
    fs.writeFileSync(path.join(out,'chronologie.json'),JSON.stringify(report.timing,null,2));
    console.log(JSON.stringify({film:'recorded',...report.timing}));
  }finally{
    clearTimeout(deadline);
    if(ctx)await ctx.close().catch(()=>{});
    if(browser)await browser.close();
    server.close();
    fs.rmSync(dir,{recursive:true,force:true});
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
