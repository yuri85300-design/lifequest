'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]);
const runtime=fs.readFileSync(path.join(root,'index.html'),'utf8');
const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';
assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__deckLabAudit={
 snapshot:()=>JSON.stringify({active:S.myDeck,custom:S.custom,brain:S.brain,career:CareerStats.read(),decks:allDecks(),archive:GameArchive.read()}),
 probe:async()=>{const d=PRESETS['the-heist'],before=JSON.stringify(d),opts=DeckLab.candidates(d),combos=DeckLab.combinations(d,opts),ownedCombos=DeckLab.combinations(d,opts,{}),parent=combos[0]||opts[0],seen=new Set([d.main.slice().sort().join('|'),parent.deck.main.slice().sort().join('|')]),children=DeckLab.descendants(d,parent,null,seen);let stopped=false;try{await DeckLab.run(d,{stop:()=>true,validationGames:10});}catch(e){stopped=e.message.includes('interrompue');}const c=DeckLab.compare([{status:'complete',score:0,turn:5,gap:0},{status:'complete',score:0,turn:5,gap:0}],[{status:'complete',score:1,turn:5,gap:1},{status:'complete',score:1,turn:5,gap:1}],[{key:'test',seed:123,policy:'fast',seat:0},{key:'test',seed:123,policy:'fast',seat:1}]);const scheduled=DeckLab.scenarios(Array.from({length:10},(_,i)=>1234+i*6781),'league');const matrix=new Set(scheduled.map(x=>x.key+':'+x.policy));const counts={};for(const x of scheduled)counts[x.policy]=(counts[x.policy]||0)+1;return {schedule:scheduled.length,matrix:matrix.size,counts,childCount:children.length,childLegal:children.every(x=>!validateDeck(x.deck).length&&x.edits.length>=1&&x.edits.length<=4&&JSON.stringify(x.edits)===JSON.stringify(DeckLab.netEdits(d,x.deck))),comboCount:combos.length,comboLegal:combos.every(x=>x.edits.length===2&&!validateDeck(x.deck).length&&x.deck.main.filter((id,i)=>id!==d.main[i]).length===2),ownedCombos:ownedCombos.length,cluster:c.clusters,delta:c.delta,lower:c.lower,count:opts.length,legal:opts.every(x=>!validateDeck(x.deck).length&&x.deck.main.filter((id,i)=>id!==d.main[i]).length===1),owned:DeckLab.candidates(d,{}).length,unchanged:JSON.stringify(d)===before,stopped};}
};\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()){res.setHeader('content-type','application/javascript');return fs.createReadStream(f).pipe(res);}res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await chromium.launch();const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 await page.locator('.hub-shortcut[data-nav="decklab"]').click();
 await page.locator('#deckLabSelect').selectOption('the-heist');
 const before=await page.evaluate(()=>window.__deckLabAudit.snapshot());
 const p=await page.evaluate(()=>window.__deckLabAudit.probe());
 assert(p.count>=1&&p.count<=8&&p.legal&&p.owned===0&&p.unchanged&&p.stopped);
 assert.equal(p.schedule,100);assert.equal(p.matrix,25);assert.equal(Object.keys(p.counts).length,5);assert(Object.values(p.counts).every(n=>n===20));
 assert(p.childCount>0&&p.childCount<=4&&p.childLegal);
 assert(p.comboCount>0&&p.comboCount<=3&&p.comboLegal&&p.ownedCombos===0);
 assert.equal(p.cluster,1);assert.equal(p.delta,100);assert(p.lower<=p.delta);
 assert(await page.locator('#deckLabCombine').isChecked());
 assert.deepEqual(await page.locator('#deckLabVolume option').evaluateAll(a=>a.map(x=>x.value)),['10','40','100','1000']);
 assert.deepEqual(await page.locator('#deckLabPolicy option').evaluateAll(a=>a.map(x=>x.value)),['mixed','fast','adaptive','league','counterleague']);
 assert.deepEqual(await page.locator('#deckLabDepth option').evaluateAll(a=>a.map(x=>x.value)),['4','8']);
 assert.deepEqual(await page.locator('#deckLabGenerations option').evaluateAll(a=>a.map(x=>x.value)),['1','2','3']);
 await page.locator('#deckLabEvidence').uncheck();
 await page.locator('#deckLabGenerations').selectOption('3');
 await page.locator('#deckLabPolicy').selectOption('counterleague');
 await page.locator('#deckLabVolume').selectOption('10');
 await page.locator('#deckLabSeed').fill('0');
 await page.locator('#deckLabRun').click();
 await page.locator('#deckLabStatus').filter({hasText:'Analyse terminée'}).waitFor({timeout:300000});
 const report=await page.locator('#deckLabReport').innerText();
 assert.match(report,/Évolution du deck/);assert.match(report,/Génération 2/);assert.match(report,/Génération 3/);assert.match(report,/Deck original · validation/);assert.match(report,/Résultats par adversaire/);assert.match(report,/Robustesse selon l’IA/);assert.match(report,/Adaptative/);assert.match(report,/Agressive/);assert.match(report,/Défensive/);assert.match(report,/Contrôle/);assert.match(report,/Économie/);assert.match(report,/Cartographie des confrontations · 5\/25 couples programmés/);assert.match(report,/10\/10 paires conclues/);assert.match(report,/deux échanges présélectionnés/);assert.match(report,/borne prudente indicative/);
 assert(await page.locator('#deckLabStatus').innerText().then(x=>x.includes('série 0')));
 assert(await page.locator('#deckLabProgress').evaluate(x=>x.value===x.max));
 assert.equal(await page.evaluate(()=>window.__deckLabAudit.snapshot()),before);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',probe:p,report,isolated:true},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
