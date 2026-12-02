'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8'),anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__morphAudit={
 async run(){const deck=PRESETS['the-heist'],brain=Nexus.currentBrain(),before=JSON.stringify(deck),saved=JSON.stringify(Object.entries(localStorage)),r=await Morpheus.run(deck,{brain,seed:48191,volume:10});
 const a=Morpheus.schedule(10,48191,0),b=Morpheus.schedule(10,48191,1),disjoint=b.every(x=>!a.some(y=>y.seed===x.seed));
 let stopped=false;try{await Morpheus.run(deck,{brain,stop:()=>true});}catch(e){stopped=e.message.includes('interrompue');}
 const trace=await Morpheus.duel(deck,a[0],brain,[],true,()=>false);
 const p=Morpheus.mixture('critical','aggro'),q=Morpheus.mixture('early','defense'),st=Morpheus.observer(),t=Morpheus.fields();for(let j=0;j<20;j++)Morpheus.observe(st,'early',{type:'attack'},t);
 return {r,disjoint,stopped,original:before===JSON.stringify(deck),unchanged:saved===JSON.stringify(Object.entries(localStorage)),trace,mixture:p.every(x=>x>0)&&Math.abs(p.reduce((n,x)=>n+x,0)-1)<1e-9&&p[2]>p[1]&&q[4]>q[2],observed:t.morphPredictions===20&&t.morphHits>10};},
 gallery(){const d=allDecks()[S.myDeck];return {main:d.main.length,legends:d.legends.length,unique:new Set(d.main).size+new Set(d.legends).size,key:S.myDeck};},
 open(){decksScreen();},
 snapshot:()=>JSON.stringify({decks:allDecks(),active:S.myDeck})
 };\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile())return fs.createReadStream(f).pipe(res);res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 // OTA test has no APK assets: serve a deterministic valid image fixture at the same local route.
 await page.route('**/images_vf/**',route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL2sAAAAASUVORK5CYII=','base64')}));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const p=await page.evaluate(()=>window.__morphAudit.run());assert(p.original&&p.unchanged&&p.disjoint&&p.stopped&&p.mixture&&p.observed);assert.equal(p.r.done,40);assert(p.r.complete);assert.equal(p.r.reports.length,2);assert(p.trace.status==='complete'&&p.trace.trace.morphChecks<=3&&p.trace.trace.branches<=12&&p.trace.trace.morphPredictions>0);
 const before=await page.evaluate(()=>window.__morphAudit.snapshot()),g=await page.evaluate(()=>{window.__morphAudit.open();return window.__morphAudit.gallery();});
 const active=page.locator('.sim-deck-card.chosen .deck-visual');assert.equal(await active.getAttribute('open'),'');assert.equal(await active.locator('[data-deck-card]').count(),g.unique);
 assert.equal(await active.locator('[data-qty]').evaluateAll(xs=>xs.reduce((n,x)=>n+Number(x.dataset.qty),0)),g.main+g.legends);
 assert.equal(await active.locator('.deck-visual-fallback').count(),g.unique);await active.locator('img').first().waitFor({state:'attached'});assert(await active.locator('img').count()>0);await active.locator('[data-deck-card]').first().click();assert(await page.locator('.sheet [data-close]').isVisible());await page.locator('.sheet [data-close]').click();
 const other=page.locator('.sim-deck-card:not(.chosen) .deck-visual').first();assert.equal(await other.locator('[data-deck-card]').count(),0);await other.locator('summary').click();await other.locator('[data-deck-card]').first().waitFor();
 assert.equal(await page.evaluate(()=>window.__morphAudit.snapshot()),before);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',duels:p.r.done,qualified:p.r.qualified,reports:p.r.reports,gallery:g},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
