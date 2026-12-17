'use strict';
// node native/duel_2941.test.cjs /tmp/prime-ota
// Deterministic UI fixtures. Uses the bundled engine and real handlers, without relying on network artwork.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'.');
const src=fs.readFileSync(path.join(root,'index.html'),'utf8');
const anchor='function render() {';
assert.equal(src.split(anchor).length,2,'Unexpected render anchor');
const html=src.replace(anchor,()=>(
  'window.__duelQA={Game,S,Human,boardClick,render,actionLabel,duelGigEstimate,presetDecks,mount};\n'+anchor
));
const server=http.createServer((req,res)=>{
  const name=req.url.split('?')[0];
  if(name==='/index.html'){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(html);
  }
  if(name==='/ai-worker.js' && fs.existsSync(path.join(root,'ai-worker.js'))){
    res.writeHead(200,{'Content-Type':'application/javascript'});
    return res.end(fs.readFileSync(path.join(root,'ai-worker.js')));
  }
  if(/^\/images_vf\/[a-z0-9-]+\.webp$/.test(name)){
    const img=path.join(root,name.slice(1));
    if(fs.existsSync(img)){res.writeHead(200,{'Content-Type':'image/webp'});return res.end(fs.readFileSync(img));}
  }
  res.writeHead(404);res.end();
});

async function run(){
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
  let browser;
  try{
    browser=await chromium.launch();
    const origin='http://127.0.0.1:'+server.address().port;
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'fr-FR'});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,600)));
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!!window.__duelQA);
    await page.evaluate(()=>{
      const {Game,S,Human,mount,presetDecks,render,boardClick}=window.__duelQA;
      const d=Object.values(presetDecks())[0];
      const g=Game.create([d,d],[Human,Human],{seed:41});
      for(const i of [0,1])g.P(i).hand=g.P(i).deck.splice(0,6);
      S.game=g; S.speed=.05;
      mount('<div class="screen"><div class="board"></div></div>');
      document.querySelector('.board').addEventListener('click',boardClick);
      render();
      Human.mulligan(g,0).then(v=>{window.__mulligan=v;});
    });

    // Three exits from the inspection must leave the same pending decision intact.
    const keep=page.locator('[data-m="0"]');
    for(const exit of ['background','escape','button']){
      await page.locator('.sheet [data-see]').first().click();
      await page.locator('.duel-inspection').waitFor();
      if(exit==='background')await page.locator('.scrim').click({position:{x:4,y:4}});
      else if(exit==='escape')await page.keyboard.press('Escape');
      else await page.locator('.duel-inspection [data-close]').click();
      await keep.waitFor();
      assert.equal(await page.evaluate(()=>window.__mulligan),undefined);
    }
    await keep.click();
    await page.waitForFunction(()=>window.__mulligan===false);

    const data=await page.evaluate(()=>{
      const {S,Human,actionLabel,duelGigEstimate}=window.__duelQA;
      const g=S.game,p=g.P(0),q=g.P(1);
      const id='6th-street-recruits';
      p.field.push(g.newInst(id,0),g.newInst(id,0));
      q.field.push(g.newInst(id,1)); q.field[0].ready=false;
      q.gigs.push({sides:20,value:19,uid:g.s.uid++});
      g.s.phase='main';g.s.turn=3;
      const free=duelGigEstimate(g,p.field[0],1);
      q.prules.push({kind:'chromeFang'});
      const protectedCount=duelGigEstimate(g,p.field[0],1);
      const acts=g.legalActions(0);
      const labels=acts.filter(a=>a.type==='attack'&&a.target.kind==='unit').map(a=>actionLabel(g,a)[0]);
      window.__begin=()=>{Human.mainAction(g,0,g.legalActions(0)).then(v=>window.__picked.push(v));};
      window.__picked=[];window.__begin();window.__first=S.resolveMain;
      S.resolveMain({type:'attack',uid:-42,target:{kind:'gigs'}});
      return {labels,free,protectedCount,blocked:S.resolveMain===window.__first,second:p.field[1].uid};
    });
    assert.equal(data.free,1);assert.equal(data.protectedCount,0);assert.ok(data.blocked);
    assert.equal(data.labels.length,2);
    assert.match(data.labels[0],/^#1/);assert.match(data.labels[1],/^#2/);
    assert.deepEqual(await page.locator('.mine-field .duel-position').allTextContents(),['#1','#2']);

    // The full command bar, including both optional attacks and calls, must fit.
    const layouts=[];
    for(const [width,height] of [[320,640],[390,844],[844,390],[1280,800]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
      const problems=await page.evaluate(()=>{
        const ids=['attackGigsBtn','callBtn','coachBtn','whyBtn','quickRulesBtn','endBtn','ticker'];
        return ids.filter(id=>{
          const el=document.getElementById(id);
          if(!el)return true;
          const b=el.getBoundingClientRect();
          return b.left<-.5||b.top<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5||
            b.width<32||b.height<32||!el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
        });
      });
      assert.deepEqual(problems,[],'Controls clipped or obscured at '+width+'x'+height+' '+problems.join(', '));
      if(process.env.PRIME_CAPTURE_DIR){
        if(fs.existsSync(path.join(root,'images_vf'))){
          await page.waitForFunction(()=>document.querySelectorAll('.board .art-loaded img.duel-card-art').length===9);
          await page.evaluate(()=>Promise.all([...document.querySelectorAll('.board img.duel-card-art')].map(img=>img.decode())));
        }
        await page.screenshot({path:path.join(process.env.PRIME_CAPTURE_DIR,'duel-'+width+'.png'),animations:'disabled'});
      }
      layouts.push([width,height]);
    }
    await page.setViewportSize({width:390,height:844});
    await page.locator('.field.rival [data-unit]').click();
    const options=page.locator('.combat-preview-actions [data-a]');
    assert.equal(await options.count(),2);
    await page.locator('[data-preview-zoom]').click();
    assert.equal(await options.first().isVisible(),false);
    await page.locator('[data-preview-zoom]').click();
    await options.nth(1).click();
    await page.waitForFunction(()=>window.__picked.length===1);
    const result=await page.evaluate(()=>{
      const {S}=window.__duelQA;
      window.__begin();
      const next=S.resolveMain;
      window.__first({type:'end'});
      return {selected:window.__picked[0].uid,fresh:!!next&&next===S.resolveMain};
    });
    assert.equal(result.selected,data.second);assert.ok(result.fresh);
    await page.locator('#endBtn').click();
    await page.waitForFunction(()=>window.__picked.length===2);
    assert.equal(await page.evaluate(()=>window.__picked[1].type),'end');
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({status:'PASS',layouts,inspectionExits:3,protectedGigs:true,duplicateTargeting:true,staleActionRejected:true}));
  }finally{
    if(browser)await browser.close();
    server.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
