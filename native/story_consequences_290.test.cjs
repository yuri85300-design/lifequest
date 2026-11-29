'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const root=process.argv[2],assets=process.argv[3];
const names=['prime-story-hq-01.bin','prime-story-hq-02.bin'];
const parts=names.map(n=>fs.readFileSync(path.join(assets,n)));
assert.equal(crypto.createHash('sha256').update(Buffer.concat(parts)).digest('hex'),'98bfdbc152e285be673e5a7a87981065c8f8c9d5965c7d3ad82c2107aa35f582');
const raw='https://raw.githubusercontent.com/yuri85300-design/lifequest/main/updates/story-hq/';
(async()=>{
 // The UI is enclosed in an IIFE. Expose only the fixture operations in the
 // HTML served by this test, never in the OTA archive or production runtime.
 const runtime=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const anchor='homeScreen();\nPromise.all([Photos.loadAll(), ArtCache.loadAll(), FrenchArt.loadAll()])';
 assert.equal(runtime.split(anchor).length,2,'Unique UI closure audit anchor');
 const fixture=String.raw`Object.defineProperty(window,'__primeAdventureAudit',{value:Object.freeze({
  cardArt:id=>cardArt(id),
  mentor:()=>typeof CampaignMentor==='undefined'?null:CampaignMentor.lessons,
  evidence:(id,rows,result,truncated)=>CampaignMentor.evidence(id,rows,result,truncated),
  read:()=>storyController().read(),
  result:(index,result,route)=>{
   if(S.game){S.game=null;S.resolveMain=null;}
   GameArchive.clear();
   storyController().onDuelResult(storyController().chapters[index].id,result);
   if(route)storyController().afterDuelOrHome();
  }
 })});`;
 const auditHTML=runtime.replace(anchor,()=>fixture+'\n'+anchor);
 const server=http.createServer((req,res)=>{const file=req.url==='/index.html'?'index.html':req.url==='/ai-worker.js'?'ai-worker.js':null;if(!file){res.statusCode=404;return res.end();}res.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':'text/javascript');res.end(file==='index.html'?auditHTML:fs.readFileSync(path.join(root,file)));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({viewport:{width:844,height:390},reducedMotion:'reduce'});
  await ctx.addInitScript(()=>{window.Native7Gigs={checkForUpdates(){},saveText(){}};});
  let tamper=true,requests=0;
  await ctx.route('**/*',async r=>{
   const url=r.request().url();
   if(url.startsWith(origin+'/'))return r.continue();
   const i=names.findIndex(n=>url===raw+n);
   if(i>=0){requests++;const data=Buffer.from(parts[i]);if(tamper&&i===0)data[10]^=1;return r.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/octet-stream'},body:data});}
   return r.abort();
  });
  const page=await ctx.newPage();await page.goto(origin+'/index.html');
  await page.locator('[data-hq-status]').filter({hasText:'SHA-256'}).waitFor({timeout:120000});
  assert.equal(await page.evaluate(()=>StoryCinema283.isHQ()),false);
  assert.equal(await page.locator('#hqUpdateFile').count(),0);
  tamper=false;
  await page.locator('[data-hq-retry]').click();
  await page.locator('[data-hq-status]').filter({hasText:'150/150'}).waitFor({timeout:120000});
  assert.equal(await page.evaluate(()=>StoryCinema283.artCount()),15);
  assert.equal(await page.evaluate(()=>StoryCinema283.isHQ()),true);
  const count=requests;
  await page.reload();
  await page.locator('[data-hq-status]').filter({hasText:'150/150'}).waitFor({timeout:30000});
  assert.equal(requests,count,'Stored archive must not redownload');
  await page.locator('[data-open-home-menu]').first().click();assert.equal(await page.locator('#hqUpdateFile').count(),0);await page.locator('[data-close-home-menu]').click();
  await ctx.setOffline(true);
  const itinerary=await page.evaluate(()=>window.StoryCampaign.build(window.CARDS).map(c=>({id:c.id,cards:c.cards})));
  assert.equal(itinerary.length,15);
  const mentors=await page.evaluate(()=>window.__primeAdventureAudit.mentor());
  if(runtime.includes('const CampaignMentor=')){
   assert.equal(mentors.length,15);
   assert.deepEqual(mentors.map(l=>l.id),itinerary.map(c=>c.id));
   assert.equal(new Set(mentors.map(l=>l.hook)).size,15);
   const proof=await page.evaluate(()=>{
    const f=window.__primeAdventureAudit.evidence,rows=[{actor:0,kind:'sell'},{actor:1,kind:'sell'},{actor:0,kind:'payment',accepted:false},{actor:0,kind:'payment',accepted:true}];
    return [f('signal',rows,{winner:0},true),f('eddies',rows,{winner:1}),f('signal',rows,{winner:0,status:'incomplete'}),f('signal',[],{winner:0})];
   });
   assert.deepEqual(proof[0],{id:'signal',winner:0,count:1,rows:4,truncated:true});
   assert.equal(proof[1].count,1);
   assert.equal(proof[2],null);assert.equal(proof[3],null);
  }
  const seen=new Set(),report=[];
  async function frame(slot,index){
   const img=page.locator('[data-story-frame="'+slot+'"]');
   await img.waitFor({timeout:15000});
   assert(await img.evaluate(i=>i.decode().then(()=>i.naturalWidth>=180&&i.naturalHeight>=100&&i.src.startsWith('blob:'))), 'Invalid frame '+index+'/'+slot);
   seen.add(index+'/'+slot);
   await page.locator('#cinemaNext').click();
  }
  async function state(){return page.evaluate(()=>window.__primeAdventureAudit.read());}
  async function result(index,result,route=true){await page.evaluate(({index,result,route})=>window.__primeAdventureAudit.result(index,result,route),{index,result,route});}
  for(let run=0;run<2;run++){
   if(run){
    // Only reset the campaign test profile. Keep the HQ pack in IndexedDB.
    await page.evaluate(()=>{localStorage.removeItem('septgigs.storyCindersV1');localStorage.removeItem('septgigs.storyCinemaPending283');});
    await ctx.setOffline(false);
    await page.reload();
    await page.locator('[data-hq-status]').filter({hasText:'150/150'}).waitFor({timeout:30000});
    await ctx.setOffline(true);
   }
   await page.locator('#storyLaunch').click();
   for(let index=0;index<15;index++){
    const c=itinerary[index],choice=(index+run)%2;
    assert.match(await page.locator('.cinema-top').innerText(),new RegExp('Chapitre '+(index+1)+' / 15'));
    await frame('establish',index);
    if(index>0){
     const prior=await page.evaluate(index=>StoryCampaign.previousConsequence(StoryCampaign.build(window.CARDS),window.__primeAdventureAudit.read(),index),index);
     assert(prior&&prior.choice===(index-1+run)%2,'Missing previous consequence');
     assert((await page.locator('#cinemaLine').innerText()).includes(prior.impact),'Consequence must appear in dialogue after reload too');
    }
    for(const slot of ['arrival','event','lesson','decision'])await frame(slot,index);
    if(index>0){
     const entry=page.locator('[data-story-consequence="'+itinerary[index-1].id+'"]');
     assert.equal(await entry.count(),1,'Previous consequence must appear on decision screen');
    }else assert.equal(await page.locator('[data-story-consequence]').count(),0);
    const decision=page.locator('.story-film-panel .story-scene-picture');
    assert.equal(await decision.count(),1);
    // The published decision illustration uses loading="lazy". Reproduce normal
    // user scrolling before asking Chromium to decode it; do not change its URL,
    // loading mode, network state, or replace the displayed image.
    await decision.scrollIntoViewIfNeeded();
    const image=await decision.evaluate(async i=>{
     const src=i.getAttribute('src'),expected=src?.startsWith('blob:')===true;
     const snapshot=()=>({src,currentSrc:i.currentSrc,complete:i.complete,loading:i.loading,width:i.naturalWidth,height:i.naturalHeight,offline:!navigator.onLine});
     try{
      await Promise.race([i.decode(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Displayed image decode timeout')),10000))]);
      return {...snapshot(),expected,decoded:true};
     }catch(error){
      // Diagnose the same bytes separately, but never count the probe as a
      // successful display. An actual rendering failure must still fail CI.
      const probe=new Image();probe.src=src;
      let probeResult;
      try{await Promise.race([probe.decode(),new Promise((_,reject)=>setTimeout(()=>reject(Error('Probe timeout')),5000))]);probeResult={decoded:true,width:probe.naturalWidth,height:probe.naturalHeight};}
      catch(e){probeResult={decoded:false,error:String(e)};}
      return {...snapshot(),expected,decoded:false,error:String(error),probe:probeResult};
     }
    });
    assert(image.expected&&image.decoded&&image.width>=180&&image.height>=100,
     'Decision illustration '+c.id+' run '+(run+1)+': '+JSON.stringify(image));
    const previews=await page.locator('[data-story-real-card]').evaluateAll(imgs=>imgs.map(i=>({id:i.dataset.storyRealCard,src:i.getAttribute('src')})));
    assert.deepEqual(previews.map(x=>x.id),c.cards.slice(0,5));
    assert(previews.every(x=>x.src==='images_vf/'+x.id+'.webp'));
    await page.locator('[data-narrative-choice="'+choice+'"]').click();
    assert.equal((await state()).choices[c.id],choice);
    await frame(choice?'choice_b':'choice_a',index);
    if(mentors)assert((await page.locator('#cinemaLine').innerText()).includes(mentors[index].tip),'Missing mentor briefing');
    await frame('pre_duel',index);
    await page.locator('.board').waitFor({timeout:30000});
    assert.equal((await state()).duels.length,index,'Starting cannot award a victory');
    await result(index,{winner:1,reason:'UI routing fixture: defeat'});
    await frame('loss',index);
    if(mentors){
     assert.equal(await page.locator('.mentor-report').count(),1);
     assert.equal(await page.locator('.mentor-hook').count(),0);
     assert.equal(await page.locator('[data-mentor-evidence]').count(),0,'Injected outcome must not create duel evidence');
    }
    assert.match(await page.locator('#storyAdventureContinue').innerText(),/Réessayer/);
    assert.equal((await state()).duels.length,index);
    await page.locator('#storyAdventureContinue').click();
    await frame('pre_duel',index);
    await page.locator('.board').waitFor({timeout:30000});
    await result(index,{winner:0,status:'incomplete',reason:'UI routing fixture: timeout'},false);
    assert.equal((await state()).duels.length,index);
    await result(index,{winner:0,reason:'UI routing fixture: seven gigs'});
    await frame('win',index);
    if(mentors){
     assert((await page.locator('.mentor-hook').innerText()).includes(mentors[index].hook));
     assert.equal(await page.locator('[data-mentor-evidence]').count(),0,'Fixture win is not real evidence');
    }
    const progress=await state();
    assert.deepEqual(progress.duels,itinerary.slice(0,index+1).map(x=>x.id));
    assert.equal(progress.complete.length,0,'Adventure victories do not certify mastery');
    await result(index,{winner:0,reason:'UI routing fixture: duplicate'},false);
    assert.equal((await state()).duels.length,index+1,'Duplicate victory cannot increase count');
    // Duplicate result may schedule a debrief; clear only that duplicate pending event.
    await page.evaluate(()=>localStorage.removeItem('septgigs.storyCinemaPending283'));
    if(index===14){
     assert.match(await page.locator('.story-film-copy').innerText(),choice?/TRANSPARENCE/:/RUPTURE/);
     assert.match(await page.locator('#storyAdventureContinue').innerText(),/Retour à la campagne/);
    }else assert.match(await page.locator('#storyAdventureContinue').innerText(),/Chapitre suivant/);
    await page.locator('#storyAdventureContinue').click();
    if(index===6){
     await ctx.setOffline(false);await page.reload();
     await page.locator('[data-hq-status]').filter({hasText:'150/150'}).waitFor({timeout:30000});
     assert.equal((await state()).duels.length,index+1);
     await ctx.setOffline(true);await page.locator('#storyLaunch').click();
    }
    report.push({run:run+1,chapter:index+1,id:c.id,choice,loss:true,incomplete:true,victoryRouting:true});
    console.log(JSON.stringify(report.at(-1)));
   }
   assert.equal(await page.locator('#storyDecisionJournal [data-journal-choice]').count(),15);
   const journal=await page.evaluate(()=>StoryCampaign.consequenceJournal(StoryCampaign.build(window.CARDS),window.__primeAdventureAudit.read()));
   assert.deepEqual(journal.map(e=>e.choice),itinerary.map((_,i)=>(i+run)%2));
   assert.equal(new Set(journal.map(e=>e.impact)).size,15);
   assert.equal((await state()).duels.length,15);
   assert.equal((await state()).complete.length,0);
   assert.equal(requests,count,'HQ pack must not be downloaded again');
  }
  assert.equal(seen.size,150,'Both playthroughs must cover all ten images per chapter');
  console.log(JSON.stringify({status:'PASS',chapters:15,routes:report.length,frames:seen.size,endingVariants:2,offline:true,actualDuelVictoriesProven:false,scope:'UI result routing fixtures, not completed competitive duels'}));

 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
