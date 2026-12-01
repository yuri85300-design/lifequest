'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8');
const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';
assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__evidenceAudit={
 snapshot:()=>JSON.stringify({brain:S.brain,career:CareerStats.read(),decks:allDecks(),archive:GameArchive.read(),memory:S.rivalMemory}),
 probe:async()=>{
  const deck=PRESETS['the-heist'],before=JSON.stringify(deck),ids=[...new Set(deck.main)],id=ids[0],x={id,uid:1,owner:0},y={id,uid:2,owner:0},enemy={id,uid:3,owner:1};
  const hand=[x,y,enemy],g={P:()=>({hand})},t=DeckLab.telemetry(deck,0);t.note(g);t.action('play',{p:0,c:x});t.action('play',{p:1,c:enemy});t.action('attack',{p:0,u:x});hand.shift();
  const cards=t.finish(g),obs=DeckLab.cardEvidence([{status:'complete',score:0,cards},{status:'error',score:0,cards},{status:'complete',score:1,cards}],deck);
  const sc=DeckLab.scenarios([123,456],'league','voodoo');
  const data=await DeckLab.run(deck,{targeted:true,focus:'voodoo',mode:'league',validationGames:10,maxOptions:4,generations:1,combine:false});
  return {cards:cards[id],obs:obs[0],schedule:sc.length,focused:sc.every(x=>x.key==='voodoo'),styles:new Set(sc.map(x=>x.policy)).size,legal:data.screening.every(x=>!validateDeck(x.deck).length),unchanged:JSON.stringify(deck)===before,done:data.done,baseline:data.baseline,evidence:data.evidence,attribution:data.attribution,hasWinner:!!data.winner};
 }
};\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()){res.setHeader('content-type','application/javascript');return fs.createReadStream(f).pipe(res);}res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const before=await page.evaluate(()=>window.__evidenceAudit.snapshot()),p=await page.evaluate(()=>window.__evidenceAudit.probe());
 assert.equal(p.cards.seen,2);assert.equal(p.cards.played,1);assert.equal(p.cards.stranded,1);assert.equal(p.cards.attacked,1);assert.equal(p.obs.lossSeen,1);assert.equal(p.obs.lossStranded,1);assert.equal(p.obs.winSeen,1);
 assert.equal(p.schedule,20);assert(p.focused&&p.styles===5&&p.legal&&p.unchanged);assert.equal(p.baseline.n,10);assert(p.evidence.length>0&&p.evidence.every(x=>x.seen>=x.played&&x.seen>=x.sold&&x.seen>=x.stranded));assert(p.hasWinner&&p.attribution.length>=1&&p.attribution.every(x=>x.comparison.n===10));
 await page.locator('.hub-shortcut[data-nav="decklab"]').click();await page.locator('#deckLabSelect').selectOption('the-heist');
 assert(await page.locator('#deckLabEvidence').isChecked());await page.locator('#deckLabFocus').selectOption('voodoo');await page.locator('#deckLabVolume').selectOption('10');await page.locator('#deckLabDepth').selectOption('4');await page.locator('#deckLabGenerations').selectOption('1');await page.locator('#deckLabCombine').uncheck();await page.locator('#deckLabPolicy').selectOption('league');await page.locator('#deckLabJoint').check();
 await page.locator('#deckLabRun').click();await page.locator('#deckLabStatus').filter({hasText:'Analyse terminée'}).waitFor({timeout:300000});
 const report=await page.locator('#deckLabReport').innerText();assert.match(report,/Cartes observées en affrontement/);assert.match(report,/Impact des échanges/);assert.match(report,/5\/5 couples programmés/);assert.match(report,/Cartes ajoutées · validation/);assert.match(report,/Optimisation conjointe/);assert.match(report,/Validation indépendante · quatre configurations/);assert.match(report,/Cartes modifiées seules/);assert.match(report,/Stratégie seule/);assert.match(report,/Cartes \+ stratégie/);assert.match(report,/Gain de la configuration présélectionnée/);
 assert.equal(await page.evaluate(()=>window.__evidenceAudit.snapshot()),before);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',done:p.done,baseline:p.baseline,observed:p.evidence.length,attribution:p.attribution,jointUI:true,isolated:true},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
