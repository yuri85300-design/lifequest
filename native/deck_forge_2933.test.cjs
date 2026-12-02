'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8'),anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__forgeAudit={
 setup(){const deck=PRESETS['the-heist'],before=JSON.stringify(deck),d=Forge.discover(deck,null,[],8),empty=Forge.discover(deck,{},[],4),a=Forge.schedule(10,78191,0),b=Forge.schedule(10,78191,1),c=Forge.schedule(10,78191,2);
 return {candidates:d.candidates.length,legal:d.candidates.every(x=>!validateDeck(x.deck).length&&x.deck.main.length===deck.main.length&&JSON.stringify(x.deck.legends)===JSON.stringify(deck.legends)&&x.edits.length>=1&&x.edits.length<=2&&x.ids.every(id=>x.deck.main.includes(id)||x.deck.legends.includes(id))),empty:empty.candidates.length,original:before===JSON.stringify(deck),seeds:new Set(a.concat(b,c).map(x=>x.seed)).size};},
 open(){deckLabScreen('the-heist');},
 snapshot:()=>JSON.stringify({decks:allDecks(),brain:S.brain,career:CareerStats.read(),hall:DeckLab.Hall.read()})
};\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile())return fs.createReadStream(f).pipe(res);res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const x=await page.evaluate(()=>window.__forgeAudit.setup());assert(x.legal&&x.original&&x.candidates>0&&x.candidates<=8);assert.equal(x.empty,0);assert.equal(x.seeds,15);
 await page.evaluate(()=>window.__forgeAudit.open());const before=await page.evaluate(()=>window.__forgeAudit.snapshot());
 const button=page.locator('#deckForgeRun'),status=page.locator('#deckLabStatus'),stop=page.locator('#deckLabStop');
 assert(await button.isVisible()&&await button.isEnabled());await page.locator('#deckLabSeed').fill('78191');await button.click();assert(await stop.isEnabled()&&await page.locator('#deckMorpheusRun').isDisabled());await stop.click();await page.waitForFunction(()=>!document.querySelector('#deckForgeRun').disabled,{},{timeout:120000});
 await button.click();await page.locator('#deckForgeReport').waitFor({timeout:240000});assert.match(await status.textContent(),/FORGE terminé/);const report=await page.locator('#deckForgeReport').textContent();assert.match(report,/Synergies déjà présentes/);assert.match(report,/Propositions testées/);assert(await page.locator('#deckForgeExport').isVisible());assert.equal(await page.evaluate(()=>window.__forgeAudit.snapshot()),before);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',setup:x,report},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
