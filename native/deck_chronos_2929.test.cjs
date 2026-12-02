'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8'),anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__chronosAudit={
 setup:()=>({deck:PRESETS['the-heist'],brain:Nexus.currentBrain(),rules:[]}),
 async run(){
  const {deck,brain,rules}=this.setup(),before=JSON.stringify(deck),key='septgigs.athenaChronosV1',initial=localStorage.getItem(key);
  const a=await Chronos.run(deck,{brain,rules,seed:26781,volume:10,persist:false});
  const noWrite=localStorage.getItem(key)===initial;
  const b=await Chronos.run(deck,{brain,rules,seed:26781,volume:10,persist:true});
  const sc=Chronos.schedule(10,26781),same=JSON.stringify(a.lessons)===JSON.stringify(b.lessons)&&a.branches===b.branches&&a.observations===b.observations;
  let stopped=false;try{await Chronos.run(deck,{brain,rules,stop:()=>true,persist:true});}catch(e){stopped=e.message.includes('interrompue');}
  return {a,b,noWrite,same,stopped,original:before===JSON.stringify(deck),seeds:new Set(sc.map(x=>x.seed)).size,summary:Chronos.summary()};
 },
 check(){
  const {deck,brain,rules}=this.setup(),key='septgigs.athenaChronosV1',raw=localStorage.getItem(key),snap=Chronos.read();
  const dup=Chronos.remember(snap.rows.concat(snap.rows))&&localStorage.getItem(key)===raw;
  const actual=snap.rows.every(r=>[0,.5,1].includes(r.actualScore)&&r.deltas.length===3&&r.deltas.every(d=>Math.abs(d)<=2)&&r.key===Chronos.fingerprint(deck,brain,rules));
  const k=Chronos.fingerprint(deck,brain,rules),make=(seed,seat,delta)=>({key:k,seed,seat,turn:2,context:'early',base:'sell',alt:'unit',deltas:[delta,delta,delta],actualScore:0});
  const repeated=[make(1,0,.4),make(1,1,.4),make(2,0,.4),make(2,1,.4)];
  const strong=Chronos.learn([...repeated,make(3,0,.4)]),weak=Chronos.learn([...repeated,make(3,0,-1.5)]);
  const worlds=Chronos.worlds(9,2,1,3,111),seeds=Chronos.schedule(10,26782).map(x=>x.seed);
  localStorage.setItem(key,'broken');const bad=Chronos.read().status,refused=!Chronos.remember(snap.rows)&&localStorage.getItem(key)==='broken';localStorage.setItem(key,raw);
  return {summary:Chronos.summary(),dup,actual,clusters:Chronos.learn(repeated).length,strong,weak,valid:Chronos.validLessons(strong),worlds:new Set(worlds.map(w=>w.seed)).size,distinct:seeds.every(s=>!snap.rows.some(r=>r.seed===s)),bad,refused};
 },
 async verifyPolicy(){
  const {deck,brain,rules}=this.setup(),lessons=Chronos.read().rows.map(r=>({context:r.context,base:r.base,alt:r.alt,n:3,adv:.4,support:3})).filter((x,j,a)=>a.findIndex(y=>y.context===x.context&&y.base===x.base&&y.alt===x.alt)===j).slice(0,16);
  const c={deck,mode:'chronos',rules,lessons},sc=Athena.schedule(10,26781,1);
  const rows=[];for(const x of sc)rows.push(await Athena.duel(c,x,brain,()=>false));
  return {complete:rows.every(r=>r.status==='complete'),checks:rows.reduce((n,r)=>n+(r.trace.chronosChecks||0),0),bounded:rows.every(r=>r.trace.chronosChecks<=3&&r.trace.branches<=12&&r.trace.chronosChanges<=r.trace.chronosChecks),legalMemory:Chronos.summary()};
 }
};\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile())return fs.createReadStream(f).pipe(res);res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const p=await page.evaluate(()=>window.__chronosAudit.run());
 assert(p.noWrite&&p.same&&p.stopped&&p.original);assert.equal(p.seeds,5);assert(p.b.complete&&p.b.saved);assert.equal(p.b.done,10);assert(p.b.points>0&&p.b.points<=20&&p.b.branches>0&&p.b.branches<=120&&p.b.observations>0);assert.equal(p.summary.retained,p.b.observations);assert.equal(p.b.historical,0);
 await page.reload({waitUntil:'domcontentloaded'});const x=await page.evaluate(()=>window.__chronosAudit.check());assert.equal(x.summary.retained,p.summary.retained);assert(x.dup&&x.actual&&x.valid&&x.distinct&&x.refused);assert.notEqual(x.bad,'ok');assert.equal(x.clusters,0);assert.equal(x.strong.length,1);assert.equal(x.weak.length,0);assert.equal(x.worlds,3);
 const v=await page.evaluate(()=>window.__chronosAudit.verifyPolicy());assert(v.complete&&v.bounded&&v.checks>0);assert.deepEqual(v.legalMemory,x.summary);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',training:p.b,memory:x,policy:v},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
