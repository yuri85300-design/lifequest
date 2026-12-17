'use strict';
// Inspect the exact OTA HTML, served beside the existing install's card files.
// A bridge spy checks Menu -> Update. It does not download or install anything.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path'),fs=require('node:fs');
const root=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]);
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
 const key=new URL(req.url,'http://localhost').pathname;
 const f=path.resolve(root,'.'+key);
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
 res.setHeader('content-type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'image/webp');
 fs.createReadStream(f).pipe(res);
});
(async()=>{
 let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/index.html';
 browser=await chromium.launch();
 for(const [width,height] of [[320,640],[390,844],[768,1024],[844,390],[1280,800]]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000,reducedMotion:'reduce'});
  const p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(7500);
  p.on('pageerror',e=>errors.push(String(e.message)));
  await p.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
  await p.goto(url);
  await p.waitForSelector('.port42');
  const results=await p.evaluate(async()=>{
    await document.fonts.ready;
    const art=await Promise.all(['.port42','.sigil42'].map(async s=>{
      const img=new Image(),src=getComputedStyle(document.querySelector(s)).backgroundImage;
      img.src=src.slice(5,-2);await img.decode();return [img.naturalWidth,img.naturalHeight];
    }));
    const failed=[];
    for(const sel of ['#storyLaunch','#storyIndex','.hub-play-card','.hub-lab41','.hub-menu']){
      const el=document.querySelector(sel),b=el.getBoundingClientRect();
      if(b.width<42||b.height<42||b.left<0||b.right>innerWidth+1||b.bottom>innerHeight+1||
         !el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)))failed.push(sel);
    }
    const rain=getComputedStyle(document.querySelector('.port42'),':after').animationName;
    return {art,failed,rain};
  });
  const snap=async key=>p.screenshot({path:out+'/'+key+'-'+width+'.png',animations:'disabled'});
  await snap('accueil');console.log(JSON.stringify({width,height,...results}));
  assert.deepEqual(results.failed,[]);assert.equal(results.rain,'none');
  assert(results.art.every(([w,h])=>w>600&&h>280));
  await p.click('[data-open-home-menu]');
  await p.evaluate(()=>{window.bridgeCalls=0;window.Native7Gigs={checkForUpdates:()=>window.bridgeCalls++}});
  await p.click('[data-prime-update]');
  assert.equal(await p.evaluate(()=>{delete window.Native7Gigs;return window.bridgeCalls}),1);
  if(width===390||width===844){
    await p.click('.hub-lab41');await p.waitForSelector('#athenaCommand');await snap('athena');
    await p.goto(url);await p.click('.hub-play-card');await p.waitForSelector('#mineDeck');await snap('preparation');
    await p.goto(url);await p.click('#storyLaunch');await p.waitForSelector('.opening42');await snap('prologue');
  }
  assert.deepEqual(errors,[]);await ctx.close();
 }
 console.log('VISUAL_2942_PASS');
 }finally{if(browser)await browser.close();server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
