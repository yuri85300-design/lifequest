'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8'),anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__darwinContinuityAudit={
 setup:()=>({deck:PRESETS['the-heist'],brain:Nexus.currentBrain(),owned:null}),
 summary(){const {deck,brain,owned}=this.setup();return DarwinMemory.summary(deck,brain,owned);},
 snapshot:()=>JSON.stringify({decks:allDecks(),brain:S.brain,career:CareerStats.read(),hall:DeckLab.Hall.read()}),
 async cycle(){const {deck,brain,owned}=this.setup(),initial=this.summary(),candidate=Forge.discover(deck,null,[],4).candidates[0],before=JSON.stringify(deck);let stopped=false;
  try{await Darwin.run(deck,{seeds:candidate?[{deck:candidate.deck,origin:'FORGE'}]:[],brain,owned,seed:42,generations:3,volume:10,persist:true,stop:()=>this.summary().generations>=initial.generations+1});}catch(e){if(!e.message.includes('interrompue'))throw e;stopped=true;}
  const state=DarwinMemory.read(),profile=state.data.profiles.find(p=>p.fingerprint===DarwinMemory.fingerprint(deck,brain,owned));
  return {stopped,original:before===JSON.stringify(deck),initial,after:this.summary(),cycle:profile.cycle,completed:profile.completed,valid:profile.parents.every(p=>!validateDeck(p.deck).length),recent:profile.recent.length};
 },
 guard(){const {deck,brain,owned}=this.setup(),key='septgigs.darwinContinuityV1',raw=localStorage.getItem(key);localStorage.setItem(key,'broken');let blocked=false;try{DarwinMemory.begin(deck,brain,owned);}catch(e){blocked=true;}const preserved=localStorage.getItem(key)==='broken';localStorage.setItem(key,raw);
  const a=DarwinMemory.summary(deck,brain,{}),seedKey='septgigs.athenaSeedsV1',old=localStorage.getItem(seedKey);localStorage.setItem(seedKey,JSON.stringify([42,43]));const next=Athena.nextSeed(42);if(old===null)localStorage.removeItem(seedKey);else localStorage.setItem(seedKey,old);return {blocked,preserved,incompatible:a.parents===0&&a.generations===0,next};
 },
 open(){deckLabScreen('the-heist');}
};\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile())return fs.createReadStream(f).pipe(res);res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const before=await page.evaluate(()=>window.__darwinContinuityAudit.snapshot()),a=await page.evaluate(()=>window.__darwinContinuityAudit.cycle());
 assert(a.stopped&&a.original&&a.valid);assert.equal(a.initial.generations,0);assert.equal(a.after.generations,1);assert.equal(a.completed,1);assert(a.after.parents>0&&a.recent>0);
 await page.reload({waitUntil:'domcontentloaded'});assert.deepEqual(await page.evaluate(()=>window.__darwinContinuityAudit.summary()),a.after);
 const b=await page.evaluate(()=>window.__darwinContinuityAudit.cycle());assert(b.stopped&&b.original&&b.valid);assert.equal(b.initial.generations,1);assert.equal(b.after.generations,2);assert.equal(b.completed,1);assert(b.cycle>a.cycle&&b.initial.parents>0);
 const g=await page.evaluate(()=>window.__darwinContinuityAudit.guard());assert(g.blocked&&g.preserved&&g.incompatible);assert.equal(g.next,44);
 await page.evaluate(()=>window.__darwinContinuityAudit.open());assert.match(await page.locator('#deckDarwinMemory').textContent(),/2 générations mémorisées/);assert.equal(await page.evaluate(()=>window.__darwinContinuityAudit.snapshot()),before);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',first:a,second:b,guards:g},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
