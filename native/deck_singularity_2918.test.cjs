'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8');
const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__singularityAudit={
 snapshot:()=>JSON.stringify({brain:S.brain,career:CareerStats.read(),decks:allDecks(),archive:GameArchive.read(),hall:DeckLab.Hall.read()}),
 probe:async()=>{const Sg=DeckLab.Singularity,deck=PRESETS['the-heist'],g=Sg.search(),space=DeckLab.Genesis.triples();
 const valid=Object.entries(g.byLength).every(([n,paths])=>paths.length>0&&paths.every(p=>p.ids.length===Number(n)&&new Set(p.ids).size===p.ids.length&&p.links.every((e,i)=>e.source===p.ids[i]&&e.target===p.ids[i+1])));
 const ids=g.byLength[3][0].ids,ss=DeckLab.scenarios([123],'league','all'),row=(score,sequence=[])=>({status:'complete',score,turn:5,gap:0,sequence});
 const rows={full:ss.map(()=>row(1,ids)),none:ss.map(()=>row(0)),...Object.fromEntries(ids.map((_,i)=>['drop'+i,ss.map(()=>row(0))]))};
 const summary=Sg.summary(rows,ss,ids);rows.drop0[0]={status:'error'};const missing=Sg.summary(rows,ss,ids);
 const trace=Sg.sequenceStats([row(1,ids),row(1,ids.slice().reverse()),row(0,[ids[0]])],ids);
 let stopped=false;try{await Sg.run(deck,{stop:()=>true});}catch(e){stopped=e.message.includes('interrompue');}
 const d=await Sg.run(deck,{generations:1,validationGames:10,hall:false});
 const legal=d.screening.every(c=>[c.variants.full,c.variants.none,...c.variants.drops].every(x=>!validateDeck(x).length)&&c.path.ids.every((id,i)=>!c.variants.none.main.includes(id)&&!c.variants.none.legends.includes(id)&&!c.variants.drops[i].main.includes(id)&&!c.variants.drops[i].legends.includes(id)));
 return {cards:g.cards,scanned:g.scanned,counts:Object.fromEntries(Object.entries(g.byLength).map(([k,v])=>[k,v.length])),valid,empty:Object.values(Sg.search(DeckLab.Omega.scan(),{}).byLength).every(x=>!x.length),summary,missing:missing.complete,trace,stopped,legal,d};}
 };\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()){res.setHeader('content-type','application/javascript');return fs.createReadStream(f).pipe(res);}res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const before=await page.evaluate(()=>window.__singularityAudit.snapshot()),p=await page.evaluate(()=>window.__singularityAudit.probe());
 assert.equal(p.cards,150);assert.equal(p.scanned,11175);assert(p.valid&&p.empty&&p.stopped&&p.legal);assert(p.summary.complete&&p.summary.drops.every(x=>x.delta===100));assert.equal(p.missing,false);assert.equal(p.trace.all,2);assert.equal(p.trace.ordered,1);
 assert(p.d.screening.length>0&&p.d.winner&&p.d.first.complete&&p.d.second.complete);assert.equal(p.d.pooled.n,20);
 await page.locator('.hub-shortcut[data-nav="decklab"]').click();assert(await page.locator('#deckSingularityRun').isVisible());
 assert.equal(await page.evaluate(()=>window.__singularityAudit.snapshot()),before);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',counts:p.counts,screened:p.d.screening.map(c=>c.path.ids.length),duels:p.d.done,replicated:p.d.replicated,sequence:p.d.pooled.sequence,isolated:true},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
