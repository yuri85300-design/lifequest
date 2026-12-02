'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8');
const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__hallAudit={
 snapshot:()=>JSON.stringify({brain:S.brain,career:CareerStats.read(),decks:allDecks(),archive:GameArchive.read(),memory:S.rivalMemory}),
 read:()=>DeckLab.Hall.read(),
 run:async(seed)=>DeckLab.runMeta(PRESETS['the-heist'],{hall:true,generations:1,validationGames:10,seedOffset:seed}),
 cancelled:async()=>{const before=JSON.stringify(DeckLab.Hall.read());try{await DeckLab.runMeta(PRESETS['the-heist'],{hall:true,stop:()=>true});}catch(e){if(!e.message.includes('interrompue'))throw e;}return before===JSON.stringify(DeckLab.Hall.read());},
 checks:()=>{const h=DeckLab.Hall.read(),a=h.entries[0],duplicate=DeckLab.Hall.merge(h.entries,[a]),invalid=DeckLab.Hall.merge(h.entries,[{...a,n:19}]);return {duplicate:duplicate.inserted,invalid:invalid.skipped,unique:new Set(h.entries.map(DeckLab.Hall.id)).size,sample:DeckLab.Hall.sample(h.entries,1).length};}
 };\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()){res.setHeader('content-type','application/javascript');return fs.createReadStream(f).pipe(res);}res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const before=await page.evaluate(()=>window.__hallAudit.snapshot());
 const a=await page.evaluate(()=>window.__hallAudit.run(0));assert(a.confirmation.complete);assert.equal(a.hall.inserted,6);assert.equal(a.history[0].hall.duels,0);
 const saved=await page.evaluate(()=>window.__hallAudit.read());assert.equal(saved.entries.length,6);
 await page.reload({waitUntil:'domcontentloaded'});assert.deepEqual(await page.evaluate(()=>window.__hallAudit.read()),saved);
 assert(await page.evaluate(()=>window.__hallAudit.cancelled()));
 const b=await page.evaluate(()=>window.__hallAudit.run(1));assert(b.confirmation.complete);assert.equal(b.history[0].hall.duels,72);assert.equal(b.history[0].hall.opponents.length,3);assert.equal(b.historicalFinal.comparison.n,12);assert(b.history[0].hall.champions.every(c=>c.n===6));
 const checks=await page.evaluate(()=>window.__hallAudit.checks());assert.equal(checks.duplicate,0);assert.equal(checks.invalid,1);assert.equal(checks.sample,3);
 assert.equal(await page.evaluate(()=>window.__hallAudit.snapshot()),before);assert.deepEqual(errors,[]);
 await page.locator('.hub-shortcut[data-nav="decklab"]').click();assert(await page.locator('#deckMetaHall').isChecked());assert.match(await page.locator('#deckHallCount').innerText(),/champions distincts enregistrés/);
 console.log(JSON.stringify({status:'PASS',saved:a.hall,second:b.hall,historyDuels:b.history[0].hall.duels,finalPairs:b.historicalFinal.comparison.n,isolated:true},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
