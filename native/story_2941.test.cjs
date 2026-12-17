'use strict';
// Browser regression for the story controller. Only the test server replaces
// the duel launcher. The real engine and HQ routes have their own integration suite.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');

const root=process.argv[2];
if(!root)throw Error('Usage: node native/story_2941.test.cjs /tmp/prime-ota');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';
assert.equal(html.split(anchor).length,2,'Unique story audit anchor');
const fixture=`
const launches=[];
startGame=(resume=false)=>{
  launches.push({resume,id:resume?GameArchive.read()?.storyRun:S.storyRun});
  mount('<main id="storyTrial">Duel simulé</main>');
};
Object.defineProperty(window,'__storyTest',{value:{
  launches,
  read:()=>storyController().read(),
  pending:()=>store.get('storyCinemaPending283',null),
  result:(winner,status='complete')=>{
    const ctrl=storyController();
    ctrl.onDuelResult(launches[launches.length-1].id,{winner,status,reason:'story routing fixture'});
    if(status==='complete')ctrl.afterDuelOrHome();
  },
  retry:()=>storyController().resume(),
  save(){
    const player=()=>({deck:[],hand:[],field:[],legends:[]});
    store.set('gameV230',{schema:GameArchive.schema,storyRun:'mask',
      state:{phase:'main',players:[player(),player()],seed:42,uid:1,active:0,log:[]}});
    if(!GameArchive.read())throw Error('Invalid story resume fixture');
  }
}});
`;
const pageText=html.replace(anchor,()=>fixture+'\n'+anchor);
const server=http.createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.url==='/index.html'){
    res.setHeader('Content-Type','text/html; charset=utf-8');
    return res.end(pageText);
  }
  if(req.url==='/ai-worker.js'&&fs.existsSync(path.join(root,'ai-worker.js'))){
    res.setHeader('Content-Type','text/javascript');
    return res.end(fs.readFileSync(path.join(root,'ai-worker.js')));
  }
  res.statusCode=404;res.end();
});

async function route(browser,origin,native){
  const ctx=await browser.newContext({
    viewport:native?{width:844,height:390}:{width:390,height:844},hasTouch:true,
    reducedMotion:'reduce',locale:'fr-FR',serviceWorkers:'block'
  });
  const errors=[];
  try{
    if(native)await ctx.addInitScript(()=>{window.Native7Gigs={checkForUpdates(){},saveText(){}};});
    await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
    const page=await ctx.newPage();
    page.setDefaultTimeout(7500);
    page.on('pageerror',e=>errors.push(e.message));
    const click=sel=>page.locator(sel).click();
    const skip=()=>click('#cinemaSkip');
    const result=winner=>page.evaluate(w=>window.__storyTest.result(w),winner);
    const state=()=>page.evaluate(()=>window.__storyTest.read());
    await page.goto(origin+'/index.html',{waitUntil:'load'});
    await page.locator('#storyLaunch').waitFor();
    await ctx.setOffline(true);
    assert.equal(await page.evaluate(()=>navigator.onLine),false);
    assert.equal(await page.evaluate(()=>StoryCinema283.artCount()),0);
    await click('#storyLaunch');
    await page.locator('.cinema-background svg, .cinema-screen [data-story-frame="establish"]').first().waitFor();
    await click('#cinemaSpeed');await click('#cinemaSpeed');
    assert.match(await page.locator('#cinemaSpeed').innerText(),/Instantané/);
    await skip();
    if(native){
      await click('[data-narrative-choice="0"]');await skip();
    }else{
      assert.equal(await page.locator('.story-card').count(),10);
      await click('#storyDuel');
    }
    await skip();
    assert.deepEqual(await page.evaluate(()=>window.__storyTest.launches),[{id:'signal',resume:false}]);
    await page.evaluate(()=>window.__storyTest.result(0,'incomplete'));
    assert.equal(await page.evaluate(()=>window.__storyTest.pending()),null);
    assert.deepEqual((await state()).duels,[]);
    await result(1);
    if(native){
      await skip();
      assert.match(await page.locator('.quai7').innerText(),/PROCHAINE TENTATIVE/);
      await click('#storyAdventureContinue');
    }else{
      await click('#cinemaExit');
      assert.equal(await page.evaluate(()=>window.__storyTest.pending()),null,'Exit must consume debrief');
      await click('#storyDuel');
    }
    assert.deepEqual((await state()).duels,[]);
    await skip();
    await result(0);await skip();
    if(!native){
      // A dossier duel may end before a narrative choice. Complete it without replaying.
      assert.equal((await state()).choices.signal,undefined);
      await click('[data-narrative-choice="1"]');await skip();
    }
    const progress=await state();
    assert.deepEqual(progress.duels,['signal']);
    assert.equal(progress.choices.signal,native?0:1);
    assert.deepEqual(progress.complete,[]);
    assert.equal(await page.evaluate(()=>window.__storyTest.launches.length),2,'No extra duel');
    assert.match(await page.locator('.story-film-copy .quai7').innerText(),native?/Iris ouvre/:/Le sceau cache/);
    if(!native){
      await click('#storyAdventureStudy');
      assert.equal(await page.locator('[data-story-choice]:disabled').count(),2);
      await click('.topbar [data-nav="story"]');
      assert.equal(await page.locator('#storyDecisionJournal .quai7').count(),1);
      assert(await page.locator('[data-story-chapter="1"]').isEnabled());
      await page.evaluate(()=>{window.__storyTest.save();return window.__storyTest.retry();});
      assert.deepEqual(await page.evaluate(()=>window.__storyTest.launches.at(-1)),{id:'mask',resume:true});
    }else{
      await click('#storyAdventureContinue');
      await page.locator('.cinema-screen').waitFor();
      // Exercise all remaining chapters without network, assets or artificial delays.
      const end=await page.evaluate(()=>{
        function tap(selector){
          const el=document.querySelector(selector);
          if(!el||el.disabled)throw Error('Action unavailable: '+selector);
          el.click();
        }
        for(let i=1;i<15;i++){
          tap('#cinemaSkip');
          tap('[data-narrative-choice="'+(i%2)+'"]');
          tap('#cinemaSkip');tap('#cinemaSkip');
          window.__storyTest.result(0);
          tap('#cinemaSkip');
          if(window.__storyTest.read().duels.length!==i+1)throw Error('Missing victory '+i);
          tap('#storyAdventureContinue');
        }
        return {journal:document.querySelectorAll('#storyDecisionJournal .quai7').length,
          finale:document.querySelector('#storyEnding')?.textContent,
          complete:window.__storyTest.read().complete};
      });
      assert.equal(end.journal,15);
      assert.match(end.finale,/RUPTURE/);
      assert.match(end.finale,/APRÈS LE GÉNÉRIQUE/);
      assert.deepEqual(end.complete,[]);
    }
    assert.deepEqual(errors,[]);
    console.log('STORY_OFFLINE_PASS',native?'native stub / 15 chapters':'web / dossier and resume');
  }finally{await ctx.close();}
}

(async()=>{
  let browser;
  try{
    await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
    const origin='http://127.0.0.1:'+server.address().port;
    browser=await chromium.launch({headless:true,args:['--no-sandbox']});
    await route(browser,origin,false);
    await route(browser,origin,true);
  }finally{
    try{if(browser)await browser.close();}
    finally{server.close();server.closeAllConnections?.();}
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
