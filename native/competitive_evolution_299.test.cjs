'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8');
const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';
assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__evolutionAudit={
 snapshot:()=>JSON.stringify({brain:S.brain,career:CareerStats.read(),decks:allDecks(),archive:GameArchive.read(),memory:S.rivalMemory}),
 report:()=>CompetitiveEvolution.last(),champion:()=>CompetitiveEvolution.read(),
 probe:()=>{
  const rows=Array.from({length:100},(_,k)=>({status:'complete',pair:Math.floor(k/2),seat:k%2,score:1}));
  const win=CompetitiveEvolution.verdict(rows,100),tie=CompetitiveEvolution.verdict(rows.map(x=>({...x,score:.5})),100);
  const missing=CompetitiveEvolution.verdict(rows.slice(1),100),failed=CompetitiveEvolution.verdict(rows.map((x,k)=>k===0?{...x,status:'error'}:x),100);
  const training=CompetitiveEvolution.schedule(20,123,1),validation=CompetitiveEvolution.schedule(100,123,1000);
  const disjoint=training.every(x=>!validation.some(y=>x.seed===y.seed));
  const mirrored=validation.every((x,k)=>k%2===0?x.seed===validation[k+1].seed&&x.a===validation[k+1].a&&x.b===validation[k+1].b&&x.seat===0&&validation[k+1].seat===1:true);
  CompetitiveEvolution.reserveSeed(999991);let duplicate=false;try{CompetitiveEvolution.reserveSeed(999991);}catch(_){duplicate=true;}
  return {win,tie,missing,failed,disjoint,mirrored,duplicate,initial:CompetitiveEvolution.read()};
 }
};\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()){res.setHeader('content-type','application/javascript');return fs.createReadStream(f).pipe(res);}res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const probe=await page.evaluate(()=>window.__evolutionAudit.probe());
 assert(probe.win.accepted&&!probe.tie.accepted&&!probe.missing.accepted&&!probe.failed.accepted&&probe.disjoint&&probe.mirrored&&probe.duplicate&&!probe.initial);
 const before=await page.evaluate(()=>window.__evolutionAudit.snapshot());
 await page.locator('[data-nav="lab"]').first().click();
 await page.locator('#competitiveMode').selectOption('quick');
 await page.locator('#competitiveSeed').fill('1739');
 await page.locator('#competitiveRun').click();
 await page.waitForFunction(()=>!!window.__evolutionAudit.report(),{},{timeout:300000});
 const r=await page.evaluate(()=>window.__evolutionAudit.report());
 assert.equal(r.history.length,2);assert(r.history.every(g=>g.ranking.length===5&&g.ranking.every(x=>x.n+x.incomplete+x.errors===10)));
 assert.equal(r.mode,'EXPERIMENTAL_UNCERTIFIED');assert(r.weights.length===8&&r.weights.every(x=>x>=.25&&x<=2.8));
 assert.equal(r.done,r.validation?200:100);
 if(r.validation)assert.equal(r.validation.n+r.validation.incomplete+r.validation.errors,100);
 const champion=await page.evaluate(()=>window.__evolutionAudit.champion());
 assert.equal(!!champion,!!r.validation?.accepted);
 assert.equal(await page.evaluate(()=>window.__evolutionAudit.snapshot()),before);
 assert.match(await page.locator('#competitiveReport').innerText(),/Génération 2/);
 assert.equal(await page.locator('#competitiveProgress').evaluate(x=>x.value===x.max),true);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',done:r.done,history:r.history.map(g=>({gen:g.gen,rates:g.ranking.map(x=>x.rate)})),validation:r.validation,champion:!!champion,isolated:true,syntheticGateOnly:true},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
