'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]);
const runtime=fs.readFileSync(path.join(root,'index.html'),'utf8');
const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';
assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__deckLabAudit={
 snapshot:()=>JSON.stringify({active:S.myDeck,custom:S.custom,brain:S.brain,career:CareerStats.read(),decks:allDecks(),archive:GameArchive.read()}),
 probe:async()=>{const d=PRESETS['the-heist'],before=JSON.stringify(d),opts=DeckLab.candidates(d);let stopped=false;try{await DeckLab.run(d,{stop:()=>true,validationGames:10});}catch(e){stopped=e.message.includes('interrompue');}return {count:opts.length,legal:opts.every(x=>!validateDeck(x.deck).length&&x.deck.main.filter((id,i)=>id!==d.main[i]).length===1),owned:DeckLab.candidates(d,{}).length,unchanged:JSON.stringify(d)===before,stopped};}
};\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()){res.setHeader('content-type','application/javascript');return fs.createReadStream(f).pipe(res);}res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await chromium.launch();const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 await page.locator('.hub-shortcut[data-nav="decklab"]').click();
 await page.locator('#deckLabSelect').selectOption('the-heist');
 const before=await page.evaluate(()=>window.__deckLabAudit.snapshot());
 const p=await page.evaluate(()=>window.__deckLabAudit.probe());
 assert(p.count>=1&&p.count<=8&&p.legal&&p.owned===0&&p.unchanged&&p.stopped);
 assert.deepEqual(await page.locator('#deckLabVolume option').evaluateAll(a=>a.map(x=>x.value)),['10','40','100','1000']);
 assert.deepEqual(await page.locator('#deckLabPolicy option').evaluateAll(a=>a.map(x=>x.value)),['mixed','fast','adaptive']);
 assert.deepEqual(await page.locator('#deckLabDepth option').evaluateAll(a=>a.map(x=>x.value)),['4','8']);
 await page.locator('#deckLabVolume').selectOption('10');
 await page.locator('#deckLabRun').click();
 await page.locator('#deckLabStatus').filter({hasText:'Analyse terminée'}).waitFor({timeout:300000});
 const report=await page.locator('#deckLabReport').innerText();
 assert.match(report,/Deck original · validation/);assert.match(report,/Résultats par adversaire/);assert.match(report,/Robustesse selon l’IA/);assert.match(report,/Adaptative/);assert.match(report,/Rapide/);assert.match(report,/10\/10 paires conclues/);
 assert.equal(await page.evaluate(()=>window.__deckLabAudit.snapshot()),before);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',probe:p,report,isolated:true},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
