'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
(async()=>{
const dir=process.argv[2],html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
const server=http.createServer((req,res)=>{if(req.url==='/index.html'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}else if(req.url==='/ai-worker.js'){res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync(path.join(dir,'ai-worker.js')));}else{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});try{
const context=await browser.newContext({viewport:{width:844,height:390},reducedMotion:'reduce'});
await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
const page=await context.newPage();await page.goto(origin+'/index.html');await page.locator('#storyLaunch').waitFor();
const baseline=await page.evaluate(()=>Object.keys(CARDS).map(id=>[id,cardArt(id)]));
const pack=await page.evaluate(()=>{const slots='establish arrival event lesson decision pre_duel choice_a choice_b win loss'.split(' '),frames={};for(let i=0;i<slots.length;i++){const c=document.createElement('canvas');c.width=240;c.height=200;const g=c.getContext('2d');g.fillStyle='rgb('+i*23+',80,120)';g.fillRect(0,0,240,200);frames[slots[i]]=c.toDataURL('image/webp');}return {schema:1,kind:'prime-story-art',chapters:{signal:frames}}});
await page.locator('#storyIndex').click();await page.locator('#storyArtFile').setInputFiles({name:'test-fixtures.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pack))});await page.locator('#storyArtStatus').filter({hasText:'1/15 chapitres stockés'}).waitFor();
await page.locator('#storyArtFile').setInputFiles({name:'incomplete.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schema:1,kind:'prime-story-art',chapters:{signal:{}}}))});await page.locator('#storyArtStatus').filter({hasText:'Import refusé'}).waitFor();
await page.reload();await page.locator('#storyLaunch').click();await page.locator('[data-story-frame="establish"]').waitFor();assert(await page.locator('[data-story-frame="establish"]').evaluate(i=>i.decode().then(()=>i.naturalWidth===240)));
const visible=await page.locator('#cinemaNext').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight);assert(visible);
await context.setOffline(true);
for(const slot of ['establish','arrival','event','lesson','decision']){const im=page.locator('[data-story-frame="'+slot+'"]');await im.waitFor();assert(await im.evaluate(i=>i.decode().then(()=>i.naturalWidth===240)));await page.locator('#cinemaNext').click();}
await page.locator('[data-narrative-choice="0"]').click();await page.locator('[data-story-frame="choice_a"]').waitFor();await page.locator('#cinemaNext').click();await page.locator('[data-story-frame="pre_duel"]').waitFor();assert.deepEqual(await page.evaluate(()=>Object.keys(CARDS).map(id=>[id,cardArt(id)])),baseline);
console.log(JSON.stringify({status:'PASS',fixtureImport:true,invalidRejected:true,persistenceAfterReload:true,offlineFrames:true,cardArtUnchanged:baseline.length,landscape:true}));
}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
