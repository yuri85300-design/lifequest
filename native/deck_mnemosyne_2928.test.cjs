'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8'),anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__memoryAudit={
 setup:()=>{const deck=PRESETS['the-heist'],brain=Nexus.currentBrain(),experts=['aggro','defense','control','economy'].map(family=>({family,genome:{weights:DeckLab.profileBrain(family,brain,null,null).weights.map(x=>Math.max(.25,Math.min(2.8,x))),rules:[]}}));return {deck,brain,experts};},
 async run(){const {deck,brain,experts}=this.setup(),before=JSON.stringify(deck),r=await Pantheon.run(deck,{experts,brain,seed:18291,volume:10,persist:true});return {r,original:before===JSON.stringify(deck),summary:Mnemosyne.summary()};},
 check(){const {deck,brain,experts}=this.setup(),snap=Mnemosyne.read(),rows=snap.data.calibration,archive=snap.data.archive;
 const prior=Mnemosyne.prior(snap,deck,brain,experts),excluded=Mnemosyne.prior(snap,deck,brain,experts,rows.map(r=>r.seed)),other=Mnemosyne.prior(snap,deck,{...brain,weights:brain.weights.map(x=>x+.01)},experts);
 const before=localStorage.getItem('septgigs.athenaMemoryV1'),duplicate=Mnemosyne.remember(rows.concat(archive)),unchanged=before===localStorage.getItem('septgigs.athenaMemoryV1');
 const incomplete=Mnemosyne.record('test',{seed:1,seat:0,key:'test',policy:'adaptive'},{status:'incomplete'},'calibration');
 const bad=Mnemosyne.record('test',{seed:1,seat:0,key:'test',policy:'adaptive'},{status:'complete',score:1,trace:{failures:1}},'calibration');
 const fractional=Pantheon.calibration([{status:'complete',family:'aggro',score:1,contexts:['early','early'],weight:.5}]);
 const key='septgigs.athenaMemoryV1';localStorage.setItem(key,'broken');const corrupt=Mnemosyne.read().status,refused=!Mnemosyne.remember(rows)&&localStorage.getItem(key)==='broken';localStorage.setItem(key,before);
 return {summary:Mnemosyne.summary(),prior:prior.length,excluded:excluded.length,other:other.length,weights:prior.every(r=>r.weight===.5),duplicate,unchanged,incomplete:incomplete===null,bad:bad===null,corrupt,refused,observed:archive.some(r=>Object.keys(r.actions).length>0),noLeak:rows.every(r=>r.phase==='calibration'),validation:archive.filter(r=>r.phase==='validation').length,fractional:Pantheon.reliability(fractional,'aggro','early')};
 }};\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile())return fs.createReadStream(f).pipe(res);res.writeHead(404);res.end();});
(async()=>{let browser;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const p=await page.evaluate(()=>window.__memoryAudit.run());assert(p.original&&p.r.complete&&p.r.memory.saved);assert.equal(p.r.memory.prior,0);assert.equal(p.r.done,80);assert.equal(p.summary.calibration,40);assert.equal(p.summary.retained,80);
 await page.reload({waitUntil:'domcontentloaded'});const x=await page.evaluate(()=>window.__memoryAudit.check());
 assert.equal(x.summary.calibration,40);assert.equal(x.summary.retained,80);assert.equal(x.validation,40);assert(x.prior>0&&x.weights&&x.observed&&x.noLeak);assert.equal(x.excluded,0);assert.equal(x.other,0);assert(x.duplicate&&x.unchanged&&x.incomplete&&x.bad&&x.refused);assert.notEqual(x.corrupt,'ok');assert.equal(x.fractional,3.5/6.5);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',duels:p.r.done,...x},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
