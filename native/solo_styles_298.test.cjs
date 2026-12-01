'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),runtime=fs.readFileSync(path.join(root,'index.html'),'utf8');
const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';
assert.equal(runtime.split(anchor).length,2);
const fixture=`window.__soloAudit={
 state:()=>({style:S.duelStyle,session:!!S.duelLearner,selected:S.soloStyle}),
 probe:async()=>{
  const brain={weights:window.AIChampion(),plans:window.AIPlanChampion()};
  const own={field:[],eddies:[],gigs:[]},rival={field:[],gigs:[],hand:[{id:'secret-a'}],deck:[{id:'secret-b'}]};
  const g={P:i=>i===0?own:rival,s:{turn:2},hasKw:(x,k)=>x.blocker&&k==='BLOCKER'};
  const choose=()=>DeckLab.counterProfile(g,0),economy=choose();
  rival.hand=[{id:'secret-c'}];rival.deck.reverse();rival.field=[{faceDown:true,blocker:true,gear:[{},{}]}];const hiddenInvariant=choose()===economy;
  own.eddies=[{},{},{}];g.s.turn=9;own.gigs=[1,2,3,4,5];rival.field=[];const aggro=choose();
  own.gigs=[];own.field=[{},{}];rival.field=[{blocker:true},{blocker:true}];const control=choose();
  rival.gigs=[1,2,3,4,5];const defense=choose();const counter=DeckLab.profileBrain('counter',brain,g,0);
  const vectors=DeckLab.soloProfiles.filter(x=>x!=='counter').map(x=>JSON.stringify(DeckLab.profileBrain(x,brain,g,0).weights));
  const live=makeTacticalPuzzle(0),acts=live.legalActions(0),p=DeckLab.profileBrain('defense',brain,live,0);
  const a=await TacticalWorker.decide('mainAction',live,0,acts,undefined,p);
  return {economy,hiddenInvariant,aggro,control,defense,active:counter.active,vectors:new Set(vectors).size,workerLegal:!!a&&acts.some(x=>JSON.stringify(x)===JSON.stringify(a)),sanitized:DeckLab.sanitizeStyle('invalid')};
 }
};\n`;
const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(f===path.join(root,'index.html')){res.setHeader('content-type','text/html; charset=utf-8');return res.end(runtime.replace(anchor,fixture+anchor));}if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()){res.setHeader('content-type','application/javascript');return fs.createReadStream(f).pipe(res);}res.writeHead(404);res.end();});
(async()=>{let browser;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));browser=await chromium.launch();
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('http://127.0.0.1:'+server.address().port+'/index.html',{waitUntil:'domcontentloaded'});
 const probe=await page.evaluate(()=>window.__soloAudit.probe());
 assert.equal(probe.economy,'economy');assert(probe.hiddenInvariant);assert.equal(probe.aggro,'aggro');assert.equal(probe.control,'control');assert.equal(probe.defense,'defense');assert.equal(probe.active,'defense');assert.equal(probe.vectors,5);assert(probe.workerLegal);assert.equal(probe.sanitized,'adaptive');
 await page.locator('[data-nav="setup"]').first().click();
 await page.locator('#lvl').selectOption('facile');assert(await page.locator('#soloStyle').isDisabled());
 await page.locator('#lvl').selectOption('normal');assert(await page.locator('#soloStyle').isEnabled());
 assert.deepEqual(await page.locator('#soloStyle option').evaluateAll(a=>a.map(x=>x.value)),['aggro','defense','control','economy','adaptive','counter']);
 await page.locator('#soloStyle').selectOption('counter');
 await page.reload({waitUntil:'domcontentloaded'});await page.locator('[data-nav="setup"]').first().click();
 assert.equal(await page.locator('#soloStyle').inputValue(),'counter');
 await page.locator('#start').click();await page.waitForFunction(()=>window.__soloAudit.state().style==='counter');
 const state=await page.evaluate(()=>window.__soloAudit.state());assert.equal(state.session,false);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({status:'PASS',probe,state,scope:'Real worker legal decision, public-state invariance, solo selection persistence and duel start; not full-match certification.'},null,2));
 }finally{if(browser)await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
