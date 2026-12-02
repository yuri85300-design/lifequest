'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8'),anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__morphModuleAudit={
 open(){deckLabScreen(S.myDeck);},
 snapshot:()=>JSON.stringify({decks:allDecks(),active:S.myDeck,brain:S.brain,career:CareerStats.read(),hall:DeckLab.Hall.read()}),
 classify:()=>[Morpheus.classify(.2,0,false),Morpheus.classify(.2,.15,false),Morpheus.classify(.01,0,false),Morpheus.classify(.01,0,true),Morpheus.classify(.2,-.3,false),Morpheus.classify(NaN,0,false)]
};\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile())return fs.createReadStream(f).pipe(res);res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 assert.deepEqual(await page.evaluate(()=>window.__morphModuleAudit.classify()),['feint','gain','mix','keep','keep','keep']);
 await page.evaluate(()=>window.__morphModuleAudit.open());const before=await page.evaluate(()=>window.__morphModuleAudit.snapshot());
 const button=page.locator('#deckMorpheusRun'),status=page.locator('#deckLabStatus'),stop=page.locator('#deckLabStop');
 assert(await button.isVisible());assert(await button.isEnabled());
 await page.locator('#deckLabSeed').fill('56291');await button.click();assert(await stop.isEnabled());assert(await page.locator('#deckAthenaRun').isDisabled());assert(await button.isDisabled());
 await stop.click();await page.waitForFunction(()=>!document.querySelector('#deckMorpheusRun').disabled,{},{timeout:120000});
 assert(await stop.isDisabled());assert.equal(await page.locator('#deckMorpheusReport').count(),0);
 await button.click();await page.locator('#deckMorpheusReport').waitFor({timeout:240000});assert.match(await status.textContent(),/40 duels exécutés/);
 const report=await page.locator('#deckMorpheusReport').textContent();assert.match(report,/Prévisibilité/);assert.match(report,/feintes candidates/);assert(await page.locator('#deckMorpheusExport').isVisible());assert(await button.isEnabled());assert(await stop.isDisabled());
 assert.equal(await page.evaluate(()=>window.__morphModuleAudit.snapshot()),before);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',duels:40,report,unchanged:true},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
