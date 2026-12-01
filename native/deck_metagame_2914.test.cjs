'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8');
const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__metaAudit={
 snapshot:()=>JSON.stringify({brain:S.brain,career:CareerStats.read(),decks:allDecks(),archive:GameArchive.read(),memory:S.rivalMemory}),
 probe:async()=>{const deck=PRESETS['the-heist'],before=JSON.stringify(deck);let stopped=false;try{await DeckLab.runMeta(deck,{stop:()=>true});}catch(e){stopped=e.message.includes('interrompue');}const d=await DeckLab.runMeta(deck,{generations:2,validationGames:10});return {d,stopped,unchanged:JSON.stringify(deck)===before,legal:!d.final||!validateDeck(d.final.deck).length};}
 };\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()){res.setHeader('content-type','application/javascript');return fs.createReadStream(f).pipe(res);}res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const before=await page.evaluate(()=>window.__metaAudit.snapshot()),p=await page.evaluate(()=>window.__metaAudit.probe());
 assert(p.stopped&&p.unchanged&&p.legal);assert.equal(p.d.history.length,2);
 for(const h of p.d.history){assert(h.complete);assert.equal(h.families.length,6);assert(h.families.every(f=>f.members.length===2&&f.members.every(m=>m.n===20)&&f.matchups.length===5&&f.matchups.every(m=>m.n===8)));for(const f of h.families)for(const m of f.matchups){const reverse=h.families.find(x=>x.key===m.key).matchups.find(x=>x.key===f.key);assert(Math.abs(m.score+reverse.score-1)<1e-8);}}
 assert.equal(p.d.history[0].counters.length,6);assert(p.d.history[0].counters.every(x=>x.reference.n===4&&x.proposals.every(y=>y.total.n===4)));assert(p.d.final);assert.equal(p.d.confirmation.pooled.n,20);
 await page.locator('.hub-shortcut[data-nav="decklab"]').click();await page.locator('#deckLabSelect').selectOption('the-heist');await page.locator('#deckLabGenerations').selectOption('1');await page.locator('#deckLabVolume').selectOption('10');await page.locator('#deckMetaRun').click();await page.locator('#deckLabStatus').filter({hasText:'Métagame terminé'}).waitFor({timeout:300000});
 const report=await page.locator('#deckLabReport').innerText();assert.match(report,/ligue directe/);assert.match(report,/Finaliste figé/);assert.match(report,/20\/20 paires/);
 assert.equal(await page.evaluate(()=>window.__metaAudit.snapshot()),before);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',duels:p.d.done,history:p.d.history,confirmation:p.d.confirmation.verdict,isolated:true},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
