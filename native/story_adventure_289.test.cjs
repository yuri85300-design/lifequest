'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const root=process.argv[2],assets=process.argv[3];
const names=['prime-story-hq-01.bin','prime-story-hq-02.bin'];
const parts=names.map(n=>fs.readFileSync(path.join(assets,n)));
assert.equal(crypto.createHash('sha256').update(Buffer.concat(parts)).digest('hex'),'98bfdbc152e285be673e5a7a87981065c8f8c9d5965c7d3ad82c2107aa35f582');
const raw='https://raw.githubusercontent.com/yuri85300-design/lifequest/main/updates/story-hq/';
(async()=>{
 // The UI is enclosed in an IIFE. Expose only the fixture operations in the
 // HTML served by this test, never in the OTA archive or production runtime.
 const runtime=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';
 assert.equal(runtime.split(anchor).length,2,'Unique UI closure audit anchor');
 const fixture=String.raw`Object.defineProperty(window,'__primeAdventureAudit',{value:Object.freeze({
  cardArt:id=>cardArt(id),
  read:()=>storyController().read(),
  result:(result,route)=>{
   if(S.game){S.game=null;S.resolveMain=null;}
   storyController().onDuelResult(storyController().chapters[0].id,result);
   if(route)storyController().afterDuelOrHome();
  }
 })});`;
 const auditHTML=runtime.replace(anchor,()=>fixture+'\n'+anchor);
 const server=http.createServer((req,res)=>{const file=req.url==='/index.html'?'index.html':req.url==='/ai-worker.js'?'ai-worker.js':null;if(!file){res.statusCode=404;return res.end();}res.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':'text/javascript');res.end(file==='index.html'?auditHTML:fs.readFileSync(path.join(root,file)));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({viewport:{width:844,height:390},reducedMotion:'reduce'});
  await ctx.addInitScript(()=>{window.Native7Gigs={checkForUpdates(){},saveText(){}};});
  let tamper=true,requests=0;
  await ctx.route('**/*',async r=>{
   const url=r.request().url();
   if(url.startsWith(origin+'/'))return r.continue();
   const i=names.findIndex(n=>url===raw+n);
   if(i>=0){requests++;const data=Buffer.from(parts[i]);if(tamper&&i===0)data[10]^=1;return r.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/octet-stream'},body:data});}
   return r.abort();
  });
  const page=await ctx.newPage();await page.goto(origin+'/index.html');
  await page.locator('[data-hq-status]').filter({hasText:'SHA-256'}).waitFor({timeout:120000});
  assert.equal(await page.evaluate(()=>StoryCinema283.isHQ()),false);
  assert.equal(await page.locator('#hqUpdateFile').count(),0);
  tamper=false;
  await page.locator('[data-hq-retry]').click();
  await page.locator('[data-hq-status]').filter({hasText:'150/150'}).waitFor({timeout:120000});
  assert.equal(await page.evaluate(()=>StoryCinema283.artCount()),15);
  assert.equal(await page.evaluate(()=>StoryCinema283.isHQ()),true);
  const count=requests;
  await page.reload();
  await page.locator('[data-hq-status]').filter({hasText:'150/150'}).waitFor({timeout:30000});
  assert.equal(requests,count,'Stored archive must not redownload');
  await page.locator('[data-open-home-menu]').first().click();assert.equal(await page.locator('#hqUpdateFile').count(),0);await page.locator('[data-close-home-menu]').click();
  await ctx.setOffline(true);
  await page.locator('#storyLaunch').click();
  for(const slot of ['establish','arrival','event','lesson','decision']){
   const img=page.locator('[data-story-frame="'+slot+'"]');await img.waitFor({timeout:15000});
   assert(await img.evaluate(i=>i.decode().then(()=>i.naturalWidth>=180&&i.src.startsWith('blob:'))));
   await page.locator('#cinemaNext').click();
  }
  assert.equal(await page.locator('.story-film-panel .story-scene-picture').count(),1,'Choice must retain its narrative illustration');
  const previews=await page.locator('[data-story-real-card]').evaluateAll(imgs=>imgs.map(i=>({id:i.dataset.storyRealCard,src:i.getAttribute('src')})));
  assert.equal(previews.length,5);
  assert(await page.evaluate(rows=>rows.every(x=>window.CARDS[x.id]&&x.src===window.__primeAdventureAudit.cardArt(x.id)&&x.src==='images_vf/'+x.id+'.webp'),previews),'Card previews must use the original card art resolver');
  await page.locator('[data-narrative-choice="0"]').click();
  await page.locator('[data-story-frame="choice_a"]').waitFor();await page.locator('#cinemaNext').click();
  await page.locator('[data-story-frame="pre_duel"]').waitFor();await page.locator('#cinemaSkip').click();await page.locator('.board').waitFor({timeout:30000});
  assert.equal(requests,count,'No asset request during offline play');
  // Independent result-routing fixture: no simulated victory is written by merely starting a duel.
  const initial=await page.evaluate(()=>window.__primeAdventureAudit.read());assert.equal(initial.duels.length,0);
  await page.evaluate(()=>window.__primeAdventureAudit.result({winner:1,reason:'test loss'},true));
  await page.locator('[data-story-frame="loss"]').waitFor();await page.locator('#cinemaNext').click();
  assert.match(await page.locator('#storyAdventureContinue').innerText(),/Réessayer/);
  assert.equal(await page.evaluate(()=>window.__primeAdventureAudit.read().duels.length),0);
  // Fixture exercises UI routing from an accepted result; not a claim that a live duel was won.
  await page.evaluate(()=>window.__primeAdventureAudit.result({winner:0,status:'incomplete',reason:'time limit'},false));
  assert.equal(await page.evaluate(()=>window.__primeAdventureAudit.read().duels.length),0);
  await page.evaluate(()=>window.__primeAdventureAudit.result({winner:0,reason:'Seven gigs — result routing fixture'},true));
  await page.locator('[data-story-frame="win"]').waitFor();await page.locator('#cinemaNext').click();
  assert.match(await page.locator('#storyAdventureContinue').innerText(),/Chapitre suivant/);
  const progress=await page.evaluate(()=>window.__primeAdventureAudit.read());assert.equal(progress.duels.length,1);assert.equal(progress.complete.length,0,'Adventure victory must not certify mastery');
  await page.locator('#storyAdventureContinue').click();
  await page.locator('[data-story-frame="establish"]').waitFor();assert.match(await page.locator('.cinema-top').innerText(),/Chapitre 2/);
  await page.locator('#cinemaExit').click();assert.equal(await page.locator('.story-card [data-story-real-card]').count(),10);
  assert.equal(requests,count,'No HQ requests during offline progression');

  console.log(JSON.stringify({status:'PASS',archive:'actual-HQ',images:150,chapters:15,tamperedRejected:true,automaticDownload:true,noManualPack:true,persistence:true,offlineDuel:true}));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
