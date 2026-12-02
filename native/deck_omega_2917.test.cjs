'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8');
const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__omegaAudit={
 snapshot:()=>JSON.stringify({brain:S.brain,career:CareerStats.read(),decks:allDecks(),archive:GameArchive.read(),hall:DeckLab.Hall.read()}),
 probe:async()=>{const O=DeckLab.Omega,deck=PRESETS['the-heist'],graph=O.scan(),space=DeckLab.Genesis.triples();
 const known=graph.pairs.find(p=>p.ids.includes('mantis-blades')&&p.ids.includes('swordwise-huscle'));
 const c=known&&O.build(known,space,null,123);
 const ss=DeckLab.scenarios([123],'league','all'),row=score=>({status:'complete',score,turn:5,gap:0}),rows=Object.fromEntries(['both','onlyA','onlyB','neither'].map(k=>[k,ss.map(()=>row(k==='both'?1:0))]));
 const test=O.contrast(rows,ss);rows.both[0]={status:'error'};const missing=O.contrast(rows,ss);
 let stopped=false;try{await O.run(deck,{stop:()=>true});}catch(e){stopped=e.message.includes('interrompue');}
 const d=await O.run(deck,{generations:1,validationGames:10,hall:false});
 return {cards:graph.cards,scanned:graph.scanned,hypotheses:graph.pairs.length,known:!!known,legal:!!c&&['both','onlyA','onlyB','neither'].every(k=>!validateDeck(c.variants[k]).length),absence:!!c&&!c.variants.neither.main.some(id=>known.ids.includes(id)),test:test.interaction,missing:missing.complete,stopped,d};}
 };\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()){res.setHeader('content-type','application/javascript');return fs.createReadStream(f).pipe(res);}res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const before=await page.evaluate(()=>window.__omegaAudit.snapshot()),p=await page.evaluate(()=>window.__omegaAudit.probe());
 assert.equal(p.cards,150);assert.equal(p.scanned,11175);assert(p.hypotheses>0,'effect hypotheses');assert(p.known,'Mantis Blades / Swordwise hypothesis');assert(p.legal,'four legal matched decks');assert(p.absence,'removed cards absent');assert(p.stopped,'cancellation');assert.equal(p.test,100);assert.equal(p.missing,false);
 assert(p.d.winner&&p.d.first.complete&&p.d.second.complete);assert.equal(p.d.pooled.n,20);
 await page.locator('.hub-shortcut[data-nav="decklab"]').click();await page.locator('#deckLabGenerations').selectOption('1');await page.locator('#deckLabVolume').selectOption('10');await page.locator('#deckOmegaRun').click();await page.locator('#deckLabStatus').filter({hasText:'OMEGA terminé'}).waitFor({timeout:300000});
 const report=await page.locator('#deckLabReport').innerText();assert.match(report,/11175 paires examinées/);assert.match(report,/Quatre configurations/);assert.match(report,/20\/20 groupes comparables/);
 assert.equal(await page.evaluate(()=>window.__omegaAudit.snapshot()),before);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',cards:p.cards,scanned:p.scanned,hypotheses:p.hypotheses,duels:p.d.done,replicated:p.d.replicated,isolated:true},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
