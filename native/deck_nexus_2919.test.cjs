'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8');
const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';assert.equal(runtime.split(anchor).length,2);
const fixture="window.__nexusAudit={snapshot:()=>JSON.stringify({brain:S.brain,career:CareerStats.read(),decks:allDecks(),archive:GameArchive.read(),hall:DeckLab.Hall.read()}),probe:async()=>{const d=PRESETS['the-heist'],b=Nexus.currentBrain(),h=Nexus.hypotheses(d),schedule=[0,1,2,3,4].flatMap(p=>Nexus.schedule(20,771,p)),unique=new Set(schedule.map(x=>x.seed)).size===schedule.length/2;let stopped=false;try{await Nexus.run(d,{stop:()=>true,persist:false});}catch(e){stopped=e.message.includes('interrompue');}const result=await Nexus.run(d,{generations:1,validationGames:10,seed:771,persist:false});return {valid:Nexus.valid(result.genome),unique,stopped,result,h:{chains:h.chains,pairs:h.pairs},rejected:!Nexus.accepted({n:10,clusters:5,delta:1},{n:10,clusters:5,delta:1},{n:20,clusters:10,lower:-1},10),memory:Nexus.read(d,b)};}};\n";
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile())return fs.createReadStream(f).pipe(res);res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const before=await page.evaluate(()=>window.__nexusAudit.snapshot()),p=await page.evaluate(()=>window.__nexusAudit.probe());
 assert(p.valid&&p.unique&&p.stopped&&p.rejected);assert.equal(p.memory,null);assert.equal(p.result.history[0].ranking.length,5);assert(p.result.history[0].ranking.every(x=>x.n===20&&x.errors===0&&x.incomplete===0));assert(p.result.done>=100);assert(p.result.history[0].ranking.some(x=>x.changed>0),'at least one new decision');
 await page.locator('.hub-shortcut[data-nav="decklab"]').click();assert(await page.locator('#deckNexusRun').isVisible());assert.equal(await page.evaluate(()=>window.__nexusAudit.snapshot()),before);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',duels:p.result.done,accepted:p.result.accepted,isolated:true,hypotheses:p.h},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
