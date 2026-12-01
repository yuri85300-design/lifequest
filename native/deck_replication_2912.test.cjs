'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8');
const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';
assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__replicationAudit={
 snapshot:()=>JSON.stringify({brain:S.brain,career:CareerStats.read(),decks:allDecks(),archive:GameArchive.read(),memory:S.rivalMemory}),
 probe:async()=>{
 const deck=PRESETS['the-heist'],before=JSON.stringify(deck);
 const s=DeckLab.scenarios(Array.from({length:10},(_,i)=>1234+i*6781),'league'),t=DeckLab.replicationSchedule(100,'league','all',0,s);
 const row=score=>({status:'complete',score,turn:5,gap:0});
 const wins=ss=>({base:ss.map(()=>row(0)),variant:ss.map(()=>row(1))});
 const a=wins(s),b=wins(t);
 const bad={base:t.map(()=>row(1)),variant:t.map(()=>row(0))};
 const partial={...b,variant:b.variant.slice()};partial.variant[0]={status:'error'};
 const trade=ss=>({base:ss.map(x=>row(x.key==='voodoo'?1:0)),variant:ss.map(x=>row(x.key==='voodoo'?0:1))});
 const robust=DeckLab.robustness(a,b,s,t,100,'all');
 const weak=DeckLab.robustness(a,bad,s,t,100,'all');
 const incomplete=DeckLab.robustness(a,partial,s,t,100,'all');
 const conflict=DeckLab.robustness(trade(s),trade(t),s,t,100,'all');
 const data=await DeckLab.run(deck,{replicate:true,validationGames:10,maxOptions:4,generations:1,combine:false,mode:'fast'});
 return {disjoint:t.every(x=>!s.some(y=>x.key===y.key&&x.seed===y.seed)),size:t.length,robust,weak:weak.verdict,incomplete:incomplete.verdict,conflict:conflict.verdict,unchanged:JSON.stringify(deck)===before,confirmation:data.confirmation,done:data.done};
 }};\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()){res.setHeader('content-type','application/javascript');return fs.createReadStream(f).pipe(res);}res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const before=await page.evaluate(()=>window.__replicationAudit.snapshot()),p=await page.evaluate(()=>window.__replicationAudit.probe());
 assert(p.disjoint&&p.unchanged);assert.equal(p.size,100);assert.equal(p.robust.verdict,'robust');assert.equal(p.robust.pooled.clusters,100);assert.equal(p.weak,'not-replicated');assert.equal(p.incomplete,'incomplete');assert.equal(p.conflict,'tradeoff');
 assert(p.confirmation);assert.equal(p.confirmation.initial.n,10);assert.equal(p.confirmation.repeat.n,10);assert.equal(p.confirmation.pooled.n,20);
 await page.locator('.hub-shortcut[data-nav="decklab"]').click();await page.locator('#deckLabSelect').selectOption('the-heist');
 assert(await page.locator('#deckLabReplicate').isChecked());await page.locator('#deckLabVolume').selectOption('10');await page.locator('#deckLabDepth').selectOption('4');await page.locator('#deckLabGenerations').selectOption('1');await page.locator('#deckLabCombine').uncheck();await page.locator('#deckLabEvidence').uncheck();await page.locator('#deckLabPolicy').selectOption('fast');
 await page.locator('#deckLabRun').click();await page.locator('#deckLabStatus').filter({hasText:'Analyse terminée'}).waitFor({timeout:300000});
 const report=await page.locator('#deckLabReport').innerText();assert.match(report,/Contre-épreuve indépendante/);assert.match(report,/Première série/);assert.match(report,/Seconde série/);assert.match(report,/Risques par adversaire/);
 assert.equal(await page.evaluate(()=>window.__replicationAudit.snapshot()),before);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',done:p.done,replication:p.confirmation.verdict,isolated:true},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
