'use strict';
// UI and persistence checks with synthetic paired results. Does not benchmark the AI.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const source=fs.readFileSync(path.join(process.argv[2],'index.html'),'utf8');
const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';
assert.equal(source.split(anchor).length,2,'Unexpected application entry point');

function installFixture(){
  const initial=PRESETS['the-heist'], before=JSON.stringify(initial);
  const proposal=DeckLab.candidates(initial,null,4)[0].deck;
  const ss=Aegis.schedule(914,1);
  const rows=score=>ss.map(()=>({status:'complete',score}));
  const good=Aegis.compare(rows(.5),rows(1),ss);
  const neutral=Aegis.compare(rows(.5),rows(.5),ss);
  const report={accepted:true,winner:{deck:proposal},parentReports:[good,good],rootReports:[good,good],reason:'Validation de test'};
  const base=Evolution.initial(initial,null,Nexus.currentBrain());
  const advance=evolution=>Evolution.transition(base,{evolution},null,914);
  const valid=advance(report);
  const save=x=>store.set('athenaEvolutionV1',[x]);
  const read=()=>Evolution.read(initial,null,Nexus.currentBrain());
  const open=()=>deckLabScreen('the-heist');
  window.__athenaUX={
    open,
    inspect:()=>({
      original:JSON.stringify(initial)===before,
      copies:Object.entries(S.custom).filter(([,d])=>Evolution.key(d)===Evolution.key(proposal)).map(([k])=>k),
      reservations:store.get('athenaSeedsV1',[]).length
    }),
    seed(){
      const stale={...valid,proof:{parent:[good,good]}};
      save(stale);const discarded=read()===null;
      const saved=save(valid);
      const rejected=[{rootReports:[good,neutral]},{parentReports:[neutral,good]},
        {parentReports:[good,{...good,pass:false}]},{rootReports:[good,{...good,complete:false}]},
        {accepted:false},{winner:{deck:initial}}]
        .every(overrides=>advance({...report,...overrides}).promotions===0);
      return {discarded,saved,rejected,restored:read()?.promotions===1,
        legal:!validateDeck(proposal).length,
        noStock:!athenaReview(initial,valid,{}).includes('deckAthenaCopy'),
        noChange:!athenaReview(initial,base,null).includes('deckAthenaCopy')};
    }
  };
  open();
}
// No pictures or network requests are needed by the tests.
const injected=source.replace(anchor,()=> '('+installFixture.toString()+')();\nreturn;\n'+anchor);
const server=http.createServer((req,res)=>{
  if(req.url!=='/index.html'){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
  res.end(injected);
});
async function check(browser,origin,width,height){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  try{
    await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
    const page=await ctx.newPage(),errors=[];
    page.setDefaultTimeout(5000);
    page.on('pageerror',err=>errors.push(String(err)));
    await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
    const el=s=>page.locator(s);
    const inspect=()=>page.evaluate(()=>window.__athenaUX.inspect());
    assert.equal(await el('#agSaved').count(),0);
    for(const id of ['#deckLabOwned','#deckLabSeed','#deckAthenaRun','#deckLabStop']){
      const box=await el(id).boundingBox();
      assert(box&&box.width>=35&&box.height>=43,[width,id,JSON.stringify(box)].join(' '));
    }
    await el('#deckLabOwned').check();
    assert(await el('#deckAthenaRun').isDisabled());
    await el('#deckLabSelect').selectOption('voodoo');
    assert(await el('#deckLabOwned').isChecked());
    assert(await el('#deckAthenaRun').isDisabled());
    await el('#deckLabOwned').uncheck();
    await el('#deckLabSelect').selectOption('the-heist');
    assert(await el('#deckAthenaRun').isEnabled());
    await el('#deckLabSeed').fill('0.5');
    await el('#deckAthenaRun').click();
    assert.match(await el('#deckLabStatus').textContent(),/entière/);
    assert.deepEqual(await inspect(),{original:true,copies:[],reservations:0});
    const evidence=await page.evaluate(()=>window.__athenaUX.seed());
    assert(Object.values(evidence).every(Boolean),JSON.stringify(evidence));
    await page.reload({waitUntil:'domcontentloaded'});
    await el('#agSaved > summary').click();
    await el('#agSaved details > summary').click();
    assert.equal(await el('#agSaved details .ag-row').count(),5);
    assert.equal(await el('#agSaved .ag-drop [data-athena-card]').count(),1);
    assert.equal(await el('#agSaved .ag-add [data-athena-card]').count(),1);
    await el('#agSaved .ag-add [data-athena-card]').first().click();
    await el('[role=dialog] [data-close]').last().click();
    await el('#deckAthenaCopy').click();
    const copied=await inspect();
    assert(copied.original&&copied.copies.length===1&&copied.reservations===0,JSON.stringify(copied));
    await el('#deckAthenaCopy').click();
    assert.equal(await el('#mineDeck').inputValue(),copied.copies[0]);
    assert.deepEqual(await inspect(),copied);
    assert.deepEqual(errors,[]);
    return {width,height,...evidence};
  }finally{await ctx.close();}
}
(async()=>{
  let browser;
  try{
    await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
    const origin='http://127.0.0.1:'+server.address().port;
    browser=await chromium.launch();
    const screens=[];
    for(const [w,h] of [[320,690],[844,390]])screens.push(await check(browser,origin,w,h));
    console.log(JSON.stringify({status:'PASS',screens},null,2));
  }finally{if(browser)await browser.close();server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
