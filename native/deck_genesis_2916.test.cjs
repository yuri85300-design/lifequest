'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8');
const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__genesisAudit={
 snapshot:()=>JSON.stringify({brain:S.brain,career:CareerStats.read(),decks:allDecks(),archive:GameArchive.read(),hall:DeckLab.Hall.read()}),
 probe:async()=>{const G=DeckLab.Genesis,deck=PRESETS['the-heist'],before=JSON.stringify(deck),space=G.triples(),owned={};for(const id of [...deck.legends,...deck.main])owned[id]=(owned[id]||0)+1;
 const a=G.generate(space,123),b=G.generate(space,123),restricted=G.generate(G.triples(owned),321,owned);
 let stopped=false;try{await G.run(deck,{stop:()=>true});}catch(e){stopped=e.message.includes('interrompue');}
 const d=await G.run(deck,{generations:2,validationGames:10,hall:false});
 return {space:space.length,palettes:new Set(space.map(x=>x.palette)).size,generated:a.length,diverse:new Set(a.map(x=>x.palette)).size,legal:a.every(x=>!validateDeck(x.deck).length&&x.deck.main.length===40),unique:new Set(a.map(x=>G.key(x.deck))).size,deterministic:JSON.stringify(a)===JSON.stringify(b),different:a.some(x=>x.deck.legends.every(id=>!deck.legends.includes(id))),empty:G.triples({}).length,restricted:restricted.length,owned:restricted.every(x=>G.inventoryOK(x.deck,owned)&&!validateDeck(x.deck).length),stopped,unchanged:JSON.stringify(deck)===before,d};}
 };\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()){res.setHeader('content-type','application/javascript');return fs.createReadStream(f).pipe(res);}res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const before=await page.evaluate(()=>window.__genesisAudit.snapshot()),p=await page.evaluate(()=>window.__genesisAudit.probe());
 assert(p.space>8&&p.palettes>1&&p.generated===8&&p.diverse>1&&p.legal&&p.unique===8&&p.deterministic&&p.different&&p.stopped&&p.unchanged);assert.equal(p.empty,0);assert(p.restricted>0&&p.owned);
 assert.equal(p.d.history.length,2);assert(p.d.final&&p.d.confirmation.complete);assert.equal(p.d.confirmation.pooled.n,20);
 await page.locator('.hub-shortcut[data-nav="decklab"]').click();await page.locator('#deckLabSelect').selectOption('the-heist');await page.locator('#deckLabGenerations').selectOption('1');await page.locator('#deckLabVolume').selectOption('10');await page.locator('#deckGenesisRun').click();await page.locator('#deckLabStatus').filter({hasText:'GENESIS terminé'}).waitFor({timeout:300000});
 const report=await page.locator('#deckLabReport').innerText();assert.match(report,/trios réalisables/);assert.match(report,/Finaliste GENESIS/);assert.match(report,/20\/20 paires/);assert(await page.locator('#deckGenesisDraft').isVisible());
 assert.equal(await page.evaluate(()=>window.__genesisAudit.snapshot()),before);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',space:p.space,palettes:p.palettes,generated:p.generated,duels:p.d.done,confirmation:p.d.confirmation.verdict,isolated:true},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
