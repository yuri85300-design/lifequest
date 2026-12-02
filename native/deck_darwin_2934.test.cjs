'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8'),anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__darwinAudit={
 async run(){const deck=PRESETS['the-heist'],before=JSON.stringify(deck),brain=Nexus.currentBrain(),c=Forge.discover(deck,null,[],4).candidates[0],r=await Darwin.run(deck,{seeds:c?[{deck:c.deck,origin:'FORGE'}]:[],brain,seed:69181,generations:3,volume:10});
 const ss=[0,1,2,6,7].flatMap(p=>Darwin.schedule(10,69181,p));const distinct=new Set(ss.map(x=>x.seed)).size===25;
 const id=deck.main[0],n=deck.main.length,k=deck.main.filter(x=>x===id).length,expected=1-Array.from({length:8},(_,j)=>(n-k-j)/(n-j)).reduce((a,b)=>a*b,1);
 let stopped=false;try{await Darwin.run(deck,{brain,stop:()=>true});}catch(e){stopped=e.message.includes('interrompue');}
 const t=await Athena.duel({deck,mode:'unified',rules:[],lessons:[],opponentModel:null,morphQualified:false},Athena.schedule(10,69182,1)[0],brain,()=>false);
 return {r,distinct,stopped,original:before===JSON.stringify(deck),legal:r.history.every(g=>g.population.every(c=>!validateDeck(c.deck).length)),prob:Darwin.availability(deck,[id]),expected,trace:t};},
 open(){deckLabScreen('the-heist');},
 snapshot:()=>JSON.stringify({decks:allDecks(),brain:S.brain,career:CareerStats.read(),hall:DeckLab.Hall.read()})
};\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile())return fs.createReadStream(f).pipe(res);res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const before=await page.evaluate(()=>window.__darwinAudit.snapshot()),x=await page.evaluate(()=>window.__darwinAudit.run());
 assert(x.distinct&&x.stopped&&x.original&&x.legal);assert.equal(x.r.history.length,3);assert(Math.abs(x.prob-x.expected)<1e-10);assert(x.r.done<=350);assert(x.trace.status==='complete'&&x.trace.trace.unifiedChecks<=4&&x.trace.trace.branches<=16);
 await page.evaluate(()=>window.__darwinAudit.open());assert(await page.locator('#deckAthenaRun').isVisible());assert.match(await page.locator('#deckAthenaRun').textContent(),/DARWIN/);assert.equal(await page.evaluate(()=>window.__darwinAudit.snapshot()),before);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',duels:x.r.done,generations:x.r.history.length,trace:x.trace.trace,prob:x.prob,repeated:x.r.repeated},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
