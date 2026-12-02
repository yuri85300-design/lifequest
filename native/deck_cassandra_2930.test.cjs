'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8'),anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__cassAudit={
 synthetic(){
  const styles=Cassandra.styles,acts=['end','attack','call','activate','sell'];
  const rows=styles.map((style,j)=>({status:'complete',seed:j,style,events:Array.from({length:60},()=>({context:'early',action:acts[j]}))}));
  const m=Cassandra.fit(rows),st=Cassandra.state(),prior=st.p.slice();
  for(let j=0;j<8;j++)Cassandra.update(m,st,'early','attack');
  const aggro=st.p[1],sum=st.p.reduce((n,x)=>n+x,0),f=Cassandra.forecast(m,st,'early');
  for(let j=0;j<30;j++)Cassandra.update(m,st,'early','sell');
  const changed=st.p[4]>st.p[1],metrics=Cassandra.evaluate(m,rows.map(r=>({...r,seed:r.seed+100})));
  const hidden=new Proxy({}, {get(){throw Error('Hidden identity accessed');}});
  const p={field:[{faceUp:true,faceDown:false}],gigs:[],hand:[hidden,hidden],eddies:[{ready:true,card:hidden}]};
  const q={field:[{faceUp:false,faceDown:true}],gigs:[],hand:[hidden],eddies:[]};
  const fake={P:i=>i===0?p:q,s:{turn:2}},ctx=Cassandra.publicContext(fake,0);
  return {prior,aggro,sum,forecastSum:f.mix.reduce((n,x)=>n+x,0),changed,metrics,ctx,valid:Cassandra.valid(m)};
 },
 async run(){
  const deck=PRESETS['the-heist'],brain=Nexus.currentBrain(),before=JSON.stringify(deck),saved=JSON.stringify(Object.entries(localStorage));
  const result=await Cassandra.run(deck,{brain,seed:38191,volume:20});
  const a=Cassandra.schedule(20,38191,0),b=Cassandra.schedule(20,38191,1),disjoint=b.every(x=>!a.some(y=>y.seed===x.seed));
  let stopped=false;try{await Cassandra.run(deck,{brain,stop:()=>true});}catch(e){stopped=e.message.includes('interrompue');}
  const c={deck,mode:'cassandra',rules:[],opponentModel:result.model},duels=[];
  for(const sc of Athena.schedule(10,38192,1))duels.push(await Athena.duel(c,sc,brain,()=>false));
  return {result,disjoint,stopped,original:before===JSON.stringify(deck),unchanged:saved===JSON.stringify(Object.entries(localStorage)),complete:duels.every(r=>r.status==='complete'),updates:duels.reduce((n,r)=>n+(r.trace.cassUpdates||0),0),checks:duels.reduce((n,r)=>n+(r.trace.cassChecks||0),0),bounded:duels.every(r=>r.trace.cassChecks<=3&&r.trace.branches<=12&&r.trace.cassChanges<=r.trace.cassChecks)};
 }
};\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile())return fs.createReadStream(f).pipe(res);res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const x=await page.evaluate(()=>window.__cassAudit.synthetic());assert(x.valid&&x.aggro>.7&&x.changed);assert(Math.abs(x.sum-1)<1e-9&&Math.abs(x.forecastSum-1)<1e-9);assert(x.metrics.action<x.metrics.baseline&&x.metrics.style<x.metrics.uniform);assert.equal(x.ctx,'early');
 const r=await page.evaluate(()=>window.__cassAudit.run());assert(r.disjoint&&r.stopped&&r.original&&r.unchanged&&r.complete&&r.bounded&&r.updates>0);assert(r.result.complete);assert.equal(r.result.done,40);assert.equal(r.result.metrics.clusters,10);assert(r.result.events>0);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',synthetic:x,duels:r.result.done,qualified:r.result.qualified,metrics:r.result.metrics,updates:r.updates,checks:r.checks},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
