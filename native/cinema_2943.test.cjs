'use strict';
// Exercise the OTA build as shipped, with the HQ host unreachable.
// Usage: node native/cinema_2943.test.cjs /tmp/new /tmp/evidence
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]);
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
  const name=new URL(req.url,'http://127.0.0.1').pathname;
  const file=path.resolve(root,'.'+name);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){
    res.writeHead(404);res.end();return;
  }
  res.setHeader('content-type',name.endsWith('.html')?'text/html; charset=utf-8':
    name.endsWith('.js')?'text/javascript':'image/webp');
  fs.createReadStream(file).pipe(res);
});

async function run(browser,origin,width,height){
  const reduced=width===320;
  const ctx=await browser.newContext({
    viewport:{width,height},locale:'fr-FR',hasTouch:width<1000,isMobile:width<1000,
    serviceWorkers:'block',reducedMotion:reduced?'reduce':'no-preference'
  });
  const errors=[];
  try{
    await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await ctx.addInitScript(()=>{
      window.Native7Gigs={checkForUpdates(){}};
      window.filmQA={contexts:[],notes:0};
      const Native=window.AudioContext;
      window.AudioContext=class extends Native{
        constructor(...args){super(...args);window.filmQA.contexts.push(this);}
        createOscillator(){window.filmQA.notes++;return super.createOscillator();}
      };
    });
    const page=await ctx.newPage();
    page.setDefaultTimeout(7500);
    page.on('pageerror',err=>errors.push(err.message));
    const tap=id=>page.locator('#cinema'+id).click();
    const snap=key=>page.screenshot({path:path.join(out,'film-'+key+'-'+width+'.png'),animations:'disabled'});
    const frame=slot=>page.locator('.cinema-screen img[data-story-frame="'+slot+'"]').first();
    const choice=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('septgigs.storyCindersV1')||'{}').choices?.signal);
    async function check(slot){
      const image=frame(slot);
      await image.waitFor({state:'visible'});
      assert(await image.evaluate(async el=>{
        await el.decode();
        return el.src.startsWith('data:image/webp')&&el.naturalWidth>0&&el.naturalHeight>0;
      }),'Missing embedded '+slot);
      const failures=await page.evaluate(()=>{
        const failed=[];
        for(const name of ['Next','Back','Sound','Skip','Auto','Speed','Exit']){
          const el=document.getElementById('cinema'+name);
          if(!el){failed.push(name+' missing');continue;}
          const b=el.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
          const hit=document.elementFromPoint(x,y);
          if(!b.width||!b.height||x<0||y<0||x>=innerWidth||y>=innerHeight||
             (!el.disabled&&!el.contains(hit)))failed.push(name);
        }
        for(const name of ['Line','Speaker']){
          const el=document.getElementById('cinema'+name);
          if(!el?.textContent.trim())failed.push(name+' empty');
        }
        return failed;
      });
      assert.deepEqual(failures,[],width+'x'+height+' '+slot+' inaccessible '+failures);
      assert.equal(await page.locator('#cinemaBack').isDisabled(),slot==='establish');
    }
    const pixels=()=>page.locator('.cinema-screen canvas').first().evaluate(canvas=>{
      const {width:w,height:h}=canvas;
      if(!w||!h)return {visible:0,stamp:0};
      const data=canvas.getContext('2d').getImageData(0,0,w,h).data;
      let visible=0,stamp=0;
      for(let i=3;i<data.length;i+=4)if(data[i]){
        visible++;stamp=(Math.imul(stamp,31)+i+data[i])>>>0;
      }
      return {visible,stamp};
    });
    const open=async()=>{
      await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
      await page.locator('#storyLaunch').click();
      await frame('establish').waitFor();
      assert.equal(await page.evaluate(()=>StoryCinema283.isHQ()),false);
    };
    await open();
    await tap('Speed');await tap('Speed'); // Normal -> fast -> instant
    await page.waitForTimeout(600);
    const first=await pixels();
    await page.waitForTimeout(240);
    const second=await pixels();
    if(reduced)assert.deepEqual(first,second,'Motion despite reduced-motion');
    else{
      assert(first.visible>0&&second.visible>0,'Missing atmosphere');
      assert.notEqual(first.stamp,second.stamp,'Frozen atmosphere');
    }
    await snap('establish');await check('establish');
    assert.equal(await page.locator('#cinemaAuto').getAttribute('aria-pressed'),'false');
    assert.equal(await page.evaluate(()=>window.filmQA.notes),0,'Sound must start muted');
    if(width===390){
      await page.locator('#expand43').click();
      await page.locator('dialog[open] img').evaluate(i=>i.decode());
      await page.locator('dialog button').click();
      for(let i=1;i<=3;i++){
        await page.locator('#knock43').click();
        assert.equal(await page.locator('#knock43 .lit43').count(),i);
      }
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('septgigs.storyKnocks43')).signal),true);
      assert.equal(await choice(),undefined);
      await snap('knocks');
      await tap('Auto');
      assert.equal(await page.locator('#cinemaAuto').getAttribute('aria-pressed'),'true');
      await frame('arrival').waitFor({timeout:13000});
      assert.equal(await choice(),undefined);
      await tap('Auto');
      assert.equal(await page.locator('#cinemaAuto').getAttribute('aria-pressed'),'false');
    }else await tap('Next');
    await check('arrival');
    await tap('Back');await check('establish');
    await tap('Next');await check('arrival');
    await tap('Next');await check('event');
    if(width===390){
      await page.reload();await page.locator('#storyLaunch').click();await check('event');
    }
    await page.waitForTimeout(410);await snap('event');
    await tap('Next');await check('lesson');
    await tap('Next');await check('decision');
    await tap('Next');await page.locator('[data-narrative-choice]').first().waitFor();
    assert.equal(await page.locator('[data-narrative-choice]').count(),2);
    assert.equal(await choice(),undefined,'The player must make their own decision');
    await page.evaluate(async()=>Promise.all([...document.querySelectorAll('.story-preview-card img')].map(i=>{i.loading='eager';return i.decode();})));
    await snap('decision');
    if(width===390){
      await open();
      await tap('Sound');
      await page.waitForFunction(()=>window.filmQA.notes>0&&window.filmQA.contexts.some(c=>c.state==='running'));
      await tap('Exit');
      await page.locator('.cinema-screen').waitFor({state:'detached'});
      await page.waitForFunction(()=>window.filmQA.contexts.every(c=>c.state==='closed'));
    }
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({width,height,reduced,frames:5,autoAndAudio:width===390,offlineArt:true}));
  }finally{await ctx.close();}
}
(async()=>{
  let browser;
  try{
    await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
    const origin='http://127.0.0.1:'+server.address().port;
    browser=await chromium.launch({timeout:14000});
    for(const [w,h] of [[390,844],[320,640],[844,390],[1280,800]])await run(browser,origin,w,h);
    console.log('CINEMA_2943_PASS');
  }finally{
    try{if(browser)await browser.close();}
    finally{server.close();server.closeAllConnections?.();}
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
