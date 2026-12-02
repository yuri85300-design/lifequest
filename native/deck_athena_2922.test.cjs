'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8'),anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';assert.equal(runtime.split(anchor).length,2);
const fixture="window.__athenaAudit={snapshot:()=>JSON.stringify({brain:S.brain,career:CareerStats.read(),decks:allDecks(),archive:GameArchive.read(),hall:DeckLab.Hall.read()}),probe:async()=>{const deck=PRESETS['the-heist'],before=JSON.stringify(deck),r=await Athena.run(deck,{profile:'quick',seed:914,persist:false});let stopped=false;try{await Athena.run(deck,{stop:()=>true,persist:false});}catch(e){stopped=e.message.includes('interrompue');}const ss=[0,1,2,3].flatMap(p=>Athena.schedule(10,914,p));return {r,stopped,original:before===JSON.stringify(deck),legal:Athena.eligible(r.winner?.deck,null),ownedReject:!Athena.eligible(deck,{}),seeds:new Set(ss.map(x=>x.seed)).size===ss.length/2};}};\n";
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile())return fs.createReadStream(f).pipe(res);res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const before=await page.evaluate(()=>window.__athenaAudit.snapshot()),p=await page.evaluate(()=>window.__athenaAudit.probe());
 assert(p.stopped&&p.original&&p.legal&&p.ownedReject&&p.seeds);assert.equal(p.r.stages.length,7);assert(p.r.done>200&&p.r.done<=3000);assert.equal(p.r.pooled.n,20);assert.equal(p.r.saved,false);
 await page.locator('.hub-shortcut[data-nav="decklab"]').click();assert(await page.locator('#deckAthenaRun').isVisible());assert.equal(await page.evaluate(()=>window.__athenaAudit.snapshot()),before);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',duels:p.r.done,stages:p.r.stages,final:p.r.pooled,accepted:p.r.accepted,isolated:true},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
