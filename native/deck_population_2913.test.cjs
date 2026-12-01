'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8');
const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';
assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__popAudit={
 snapshot:()=>JSON.stringify({brain:S.brain,career:CareerStats.read(),decks:allDecks(),archive:GameArchive.read()}),
 probe:async()=>{
 const deck=PRESETS['the-heist'],before=JSON.stringify(deck);
 const opts=DeckLab.candidates(deck).map((x,i)=>({...x,comparison:{n:10,delta:20-i},expected:10}));
 const parents=DeckLab.selectPopulation(opts),seen=new Set([deck.main.slice().sort().join('|'),...opts.map(x=>x.deck.main.slice().sort().join('|'))]);
 const kids=DeckLab.populationChildren(deck,parents,null,seen);
 const empty=DeckLab.populationChildren(deck,parents,{},new Set());
 const data=await DeckLab.run(deck,{population:true,replicate:true,validationGames:10,maxOptions:4,generations:2,combine:true,mode:'fast'});
 const policy={...FastPolicy,mulligan:async()=>false};
 const g=Game.create([DeckLab.copy(deck),DeckLab.copy(deck)],[policy,policy],{seed:314159,hooks:{sim:false}});
 await g.setup();const first=g.s.first,second=1-first,initial=[];
 for(const side of [first,second]){
  g.s.active=side;await g.startTurn();const p=g.P(side);
  const before=g.avail(side),eddies=p.eddies.length;
  // Ensure an eligible fixture card is present without changing resource state.
  let card=p.hand.find(c=>g.sellable(c));if(!card){const idx=p.deck.findIndex(c=>g.sellable(c));if(idx<0)throw Error('no sellable card');card=p.deck.splice(idx,1)[0];p.hand.push(card);}
  await g.doAction(side,{type:'sell',uid:card.uid});const after=g.avail(side);
  let another=p.hand.find(c=>g.sellable(c));if(!another){const idx=p.deck.findIndex(c=>g.sellable(c));if(idx>=0){another=p.deck.splice(idx,1)[0];p.hand.push(another);}}
  if(another)await g.doAction(side,{type:'sell',uid:another.uid});
  initial.push({before,eddies,after,count:p.eddies.length,afterSecond:g.avail(side),readyLegends:g.payers(side).filter(x=>x.kind==='legend').length});
  await g.endTurn();
 }
 return {parents:parents.length,kids:kids.length,legal:kids.every(c=>!validateDeck(c.deck).length&&c.edits.length<=4),unique:new Set(kids.map(c=>c.deck.main.slice().sort().join('|'))).size===kids.length,empty:empty.length,unchanged:JSON.stringify(deck)===before,evolution:data.evolution,confirmation:data.confirmation,initial};
 }};\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()){res.setHeader('content-type','application/javascript');return fs.createReadStream(f).pipe(res);}res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const before=await page.evaluate(()=>window.__popAudit.snapshot()),p=await page.evaluate(()=>window.__popAudit.probe());
 assert.equal(p.parents,3);assert(p.kids>0&&p.kids<=6&&p.legal&&p.unique&&p.unchanged);assert.equal(p.empty,0);
 assert.equal(p.evolution.length,2);assert(p.evolution[1].parents>=1&&p.evolution[1].parents<=3);assert.equal(p.confirmation.pooled.n,20);
 assert.deepEqual(p.initial,[{before:1,eddies:0,after:2,count:1,afterSecond:2,readyLegends:1},{before:3,eddies:0,after:4,count:1,afterSecond:4,readyLegends:3}]);
 await page.locator('.hub-shortcut[data-nav="decklab"]').click();assert(await page.locator('#deckLabPopulation').isChecked());
 assert.equal(await page.evaluate(()=>window.__popAudit.snapshot()),before);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({status:'PASS',...p},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
