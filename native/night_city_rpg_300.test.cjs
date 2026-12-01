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
 const fixture=String.raw`Object.defineProperty(window,'__primeRpgAudit',{value:Object.freeze({
  state:()=>({rpg:NightCityRPG.read(),story:storyController().read(),totals:NightCityRPG.totals(NightCityRPG.read(),storyController().read())}),
  config:()=>NightCityRPG.contracts.map(c=>({...c,valid:!!PRESETS[c.enemy]&&!validateDeck(PRESETS[c.enemy]).length,cardValid:!!CARDS[c.card]})),
  active:()=>S.game?.s?.rpgContract||null,
  ambience:()=>CityAmbience.active(),
  deckLabProbe:async()=>{
   const base=PRESETS['the-heist'],before=JSON.stringify(base);
   const options=DeckLab.candidates(base),owned=DeckLab.candidates(base,{});
   let interrupted=false;
   try{await DeckLab.run(base,{stop:()=>true,quick:true});}catch(e){interrupted=e.message.includes('interrompue');}
   const comparison=DeckLab.compare([{status:'complete',score:0,turn:5,gap:-2},{status:'incomplete'}],[{status:'complete',score:1,turn:5,gap:2},{status:'complete',score:1,turn:3,gap:5}]);
   return {count:options.length,legal:options.every(x=>!validateDeck(x.deck).length&&x.deck.main.length===base.main.length&&JSON.stringify(x.deck.legends)===JSON.stringify(base.legends)&&x.deck.main.filter((id,i)=>id!==base.main[i]).length===1),ownedEmpty:owned.length===0,unchanged:before===JSON.stringify(base),interrupted,comparison};
  },
  deckLabSnapshot:()=>JSON.stringify({active:S.myDeck,custom:S.custom,brain:S.brain,career:CareerStats.read(),decks:allDecks(),archive:GameArchive.read()}),
  openDeckLab:()=>deckLabScreen('the-heist'),
  combatDirectorProbe:async()=>{
   const saved={game:S.game,audio:S.audio,speed:S.speed},screen=document.createElement('div');
   screen.className='screen';screen.innerHTML='<div class="board"><button data-unit="101" style="position:absolute;left:25%;top:20%;width:44px;height:44px">A</button><button data-unit="102" style="position:absolute;left:65%;top:65%;width:44px;height:44px">B</button><div id="rail" style="position:absolute;left:20%;top:45%;width:60%;height:24px"></div></div>';
   app.append(screen);S.audio=false;S.speed=1;
   try{
    const board=screen.querySelector('.board'),deck=PRESETS['the-heist'],enemy=PRESETS['embracing-power'];
    // Both runs MUST use normal resolution. sim:true changes simultaneous
    // effect ordering and RNG consumption, so it is not a valid A/B control.
    const events={},bad=[],pairs=[];
    let actual;
    for(const seed of [3001,3002,3003]){
     const traceA=[],traceB=[];
     const baseline=Game.create([deck,enemy],[FastPolicy,FastPolicy],{seed,hooks:{sim:false,ui(ev){traceA.push(ev);}}});
     const expected=await baseline.run(94);
     actual=Game.create([deck,enemy],[FastPolicy,FastPolicy],{seed,hooks:{sim:false,ui(ev,d){
       traceB.push(ev);
       const before=JSON.stringify(actual.s);
       const cue=arenaDescribe(ev,d,actual);
       if(cue){arenaEvent(ev,d,actual);events[cue.kind]=(events[cue.kind]||0)+1;}
       if(before!==JSON.stringify(actual.s))bad.push({seed,ev});
     }}});
     const result=await actual.run(94);
     const stateEqual=JSON.stringify(baseline.s)===JSON.stringify(actual.s);
     const traceEqual=JSON.stringify(traceA)===JSON.stringify(traceB);
     const terminal=expected instanceof GameOver&&result instanceof GameOver&&baseline.s.phase==='over'&&actual.s.phase==='over';
     pairs.push({seed,terminal,stateEqual,traceEqual,expected:{winner:expected.winner,reason:expected.reason,turn:baseline.s.turn,seed:baseline.s.seed,gigs:baseline.s.players.map(p=>p.gigs.length)},actual:{winner:result.winner,reason:result.reason,turn:actual.s.turn,seed:actual.s.seed,gigs:actual.s.players.map(p=>p.gigs.length)}});
    }
    const sample=arenaDescribe('fight',{u:{uid:101},t:{uid:102},pu:5,pt:3},actual);
    arenaFX(sample.kind,sample.detail,sample.from,sample.to);
    const layer=screen.querySelector('.prime-combat-fx');
    const quiet=!layer.lastElementChild.querySelector('.prime-combat-beam,.prime-combat-impact');
    const beam=!!layer.lastElementChild.querySelector('.prime-combat-beam');
    const count=layer.children.length;
    const caption=layer.lastElementChild.textContent;
    const transparent=getComputedStyle(layer).pointerEvents==='none';
    board.innerHTML='<button id="still-usable">Action</button>';
    const survives=layer.isConnected&&layer.parentElement===screen;
    await new Promise(resolve=>setTimeout(resolve,950));
    return {events,bad,quiet,beam,count,caption,transparent,survives,cleared:layer.children.length===0,pairs,
     sameResult:pairs.every(p=>p.terminal&&p.stateEqual&&p.traceEqual)};
   }finally{arenaStopAudio();screen.remove();Object.assign(S,saved);}
  },
   cityHydrationProbe:async()=>{
    document.querySelector('#cityLaunch').click();
    const view=document.querySelector('.city-screen'),hero=view.querySelector('.city-hero'),map=view.querySelector('.city-map'),target=view.querySelector('#cityMainStory'),scroll=view.querySelector('.city-scroll');
    target.focus({preventScroll:true});scroll.scrollTop=24;const offset=scroll.scrollTop;
    const ready=await CityArt.load();await Promise.resolve();
    return {ready,view:view===document.querySelector('.city-screen')&&view.isConnected,hero:hero.isConnected,map:map.isConnected,
     focus:document.activeElement===target,scroll:scroll.scrollTop===offset,artCount:CityArt.count()};
   },
  route:(id,choice)=>NightCityRPG.route(id,choice,storyController().read()),
  branches:()=>JSON.parse(JSON.stringify(CITY_BRANCHES)),
  inspectRoutes:id=>[0,1].map(choice=>NightCityRPG.outcome(id,{routes:{[id]:choice}})),

  seedMainWins:()=>{const story=storyController(),state=story.read();state.duels=story.chapters.map(c=>c.id);state.choices=Object.fromEntries(story.chapters.map(c=>[c.id,0]));store.set('storyCindersV1',state);},
  settle:(id,result,route=true)=>{
   if(S.game){S.game=null;S.resolveMain=null;}
   GameArchive.clear();
   const ok=NightCityRPG.record(id,result,storyController().read());
   if(route)cityContract(id,result.winner===0?'win':'loss');
   return ok;
  },
  simulate:async id=>{
   const c=NightCityRPG.lookup(id),mine=PRESETS['the-heist'],enemy=PRESETS[c.enemy];
   // GameOver extends Error. Playwright can serialize an Error without its
   // custom winner/reason fields. Validate it in the originating JS realm,
   // then return only plain JSON data, never the Error object itself.
   const attempts=[];
   for(let seed=3001;seed<3006;seed++){
    const g=Game.create([mine,enemy],[FastPolicy,FastPolicy],{seed,hooks:{sim:true}});
    const result=await g.run(94);
    const terminal=result instanceof GameOver&&g.s.phase==='over'&&[-1,0,1].includes(result.winner)&&g.s.winner===result.winner&&typeof result.reason==='string'&&result.reason.length>0;
    if(!terminal&&result.status!=='incomplete')throw new Error('Unrecognized engine result for '+id+' seed '+seed);
    attempts.push({seed,status:terminal?'completed':'incomplete',winner:terminal?result.winner:null,reason:String(result.reason||''),turns:g.s.turn,gigs:g.s.players.map(p=>p.gigs.length),phase:g.s.phase});
   }
   return {attempts,completed:attempts.filter(a=>a.status==='completed').length};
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
  const state=()=>page.evaluate(()=>window.__primeRpgAudit.state());
  const settle=(id,result,route=true)=>page.evaluate(({id,result,route})=>window.__primeRpgAudit.settle(id,result,route),{id,result,route});
  const image=async()=>{
   const im=page.locator('.city-dialogue>.city-picture');await im.scrollIntoViewIfNeeded();
   const status=await im.evaluate(async i=>{await i.decode();return {blob:i.src.startsWith('blob:'),w:i.naturalWidth,h:i.naturalHeight};});
   assert(status.blob&&status.w>=180&&status.h>=100,JSON.stringify(status));
  };
  const visualDir=path.join(root,'visual-evidence');
  fs.mkdirSync(visualDir,{recursive:true});
  async function visual(name,selector){
   const el=page.locator(selector).first();await el.waitFor({state:'visible'});
   await el.scrollIntoViewIfNeeded();
   const box=await el.boundingBox(),vp=page.viewportSize();
   assert(box&&box.width>0&&box.height>0&&box.x>=-2&&box.x+box.width<=vp.width+2,'Horizontal clipping: '+name+' '+JSON.stringify(box));
   await page.screenshot({path:path.join(visualDir,name+'.png'),animations:'disabled'});
  }
  // Independent bundled artwork and the original story archive must both decode offline.
  await page.waitForFunction(()=>{
   const img=document.querySelector('[data-prime-home-art]'),source=StoryCinema283.homePanorama();
   return img&&!img.hidden&&img.getAttribute('src')===source&&img.complete&&img.naturalWidth>0;
  },null,{timeout:15000});
  const panorama=await page.locator('[data-prime-home-art]').evaluate(async img=>{
   await img.decode();
   const source=img.getAttribute('src')||'',expected=StoryCinema283.homePanorama();
   const storySource=StoryCinema283.frameArt('signal','establish');
   const story=new Image();story.src=storySource;await story.decode();
   const rect=img.getBoundingClientRect(),style=getComputedStyle(img);
   return {sourceType:source.split(':')[0],matchesBundled:source===expected,independent:source!==storySource,
    w:img.naturalWidth,h:img.naturalHeight,hidden:img.hidden,complete:img.complete,
    display:style.display,visibility:style.visibility,box:{w:rect.width,h:rect.height},
    story:{sourceType:storySource.split(':')[0],w:story.naturalWidth,h:story.naturalHeight}};
  });
  console.log(JSON.stringify({check:'native-home-panorama-offline',panorama}));
  await page.screenshot({path:path.join(visualDir,'00-home-panorama-diagnostic.png'),animations:'disabled'});
  assert(!panorama.hidden&&panorama.sourceType==='blob'&&panorama.matchesBundled&&panorama.independent&&panorama.w>=1600&&panorama.h>=900,
    'Native home panorama must decode at >=1600x900: '+JSON.stringify(panorama));
  assert(panorama.story.sourceType==='blob'&&panorama.story.w>=180&&panorama.story.h>=100,
    'Original story image must still decode offline: '+JSON.stringify(panorama.story));
  assert(panorama.display!=='none'&&panorama.visibility!=='hidden'&&panorama.box.w>0&&panorama.box.h>0,
    'Home panorama must occupy visible layout: '+JSON.stringify(panorama));
  await visual('01-home-landscape','#storyLaunch');
  // P1 opening: check the real offline first scene, then exit without changing
  // narrative choices or rewards. Reduced motion must preserve readable text.
  await page.locator('#storyLaunch').click();
  const opening=page.locator('.cinema-stage[data-premium-scene="signal"]');
  await opening.waitFor();
  assert.equal(await opening.getAttribute('data-premium-shot'),'establish');
  assert.equal(await opening.locator('[data-story-frame="establish"]').evaluate(async i=>{await i.decode();return i.naturalWidth>0;}),true);
  assert.match(await page.locator('#cinemaLine').textContent(),/Kabuki/);
  const rain=await opening.locator('.cinema-background').evaluate(e=>getComputedStyle(e,'::after').animationName);
  assert.equal(rain,'none','Reduced motion must disable P1 rain');
  // Real Web Audio context, offline; do not mock playback or alter game progress.
  const score=await page.evaluate(()=>['establish','arrival','event','lesson','decision','choice_a','choice_b','pre_duel','win','loss'].map(slot=>StoryCinema283.signalScore(slot)));
  assert.equal(score.length,10);assert(score.every(x=>x&&x.notes.length===4&&x.motif.length>=3&&x.bpm>0));
  assert.equal(new Set(score.map(x=>JSON.stringify([x.notes,x.motif,x.bpm]))).size,10);
  const audioBefore=await state();
  await page.locator('#cinemaSound').click();
  await page.waitForFunction(()=>document.querySelector('.cinema-stage')?.dataset.audioState==='playing'&&document.querySelector('.cinema-stage')?.dataset.audioCue==='establish',null,{timeout:15000});
  assert.match(await page.locator('.p1-audio-label').innerText(),/Kabuki/);
  await visual('10-p1-signal-opening','#cinemaNext');
  await page.locator('#cinemaNext').click();
  assert.equal(await opening.getAttribute('data-premium-shot'),'arrival');
  await page.locator('#cinemaNext').click();
  assert.equal(await opening.getAttribute('data-premium-shot'),'event');
  assert.equal(await opening.getAttribute('data-premium-speaker'),'MARA');
  assert.match(await page.locator('#cinemaLine').textContent(),/Signal/);
  await page.waitForFunction(()=>document.querySelector('.cinema-stage')?.dataset.audioState==='playing'&&document.querySelector('.cinema-stage')?.dataset.audioCue==='event',null,{timeout:15000});
  assert.match(await page.locator('.p1-audio-label').innerText(),/Mara/);
  await page.locator('#cinemaSound').click();
  assert.equal(await opening.getAttribute('data-audio-state'),'stopped');
  assert.deepEqual(await state(),audioBefore,'Sound changes must not affect the campaign or economy');
  console.log(JSON.stringify({check:'chapter-one-adaptive-score',profiles:10,offline:true,realAudioContext:true,sceneSwitch:true,mute:true,progressUnchanged:true}));
  await visual('11-p1-mara-transmission','#cinemaNext');
  await page.locator('#cinemaExit').click();
  await page.locator('.topbar [data-nav="story"]').click();
  await page.locator('.topbar [data-nav="home"]').click();
  await page.locator('#cityLaunch').waitFor();
  // Synthetic, decodable VP8/WebM fixture only exercises the film reader; the
  // personal production artwork is intentionally not part of the public repo.
  const clipPath=path.join(root,'film-fixture.webm');
  require('child_process').execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','color=c=0x163d4d:s=640x360:r=24:d=1.5','-an','-c:v','libvpx','-b:v','500k','-pix_fmt','yuv420p',clipPath]);
  const clip=fs.readFileSync(clipPath).toString('base64');fs.unlinkSync(clipPath);
  const film=await page.evaluate(video=>{
   const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;
   const g=canvas.getContext('2d'),frames={};
   for(const [i,slot] of ['establish','arrival','event','lesson','decision','pre_duel','choice_a','choice_b','win','loss'].entries()){
    g.fillStyle='hsl('+i*29+',45%,25%)';g.fillRect(0,0,640,360);g.fillStyle='#aadddd';g.fillRect(30+i*8,50,220,80);
    frames[slot]={video,videoMime:'video/webm',poster:canvas.toDataURL('image/webp',.8).split(',')[1],provisional:slot==='loss'};
   }
   return {schema:1,kind:'prime-signal-film',chapter:'signal',frames};
  },clip);
  const beforeFilm=await state();
  await page.locator('[data-open-home-menu]').first().click();
  await page.locator('#primeFilmFile').setInputFiles({name:'film-fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(film))});
  const filmStatus=page.locator('[data-film-status]');
  try{await filmStatus.filter({hasText:/10\/10 plans installés|Import refusé/}).waitFor({timeout:90000});}
  catch(error){console.log(JSON.stringify({check:'film-import-diagnostic',status:await filmStatus.textContent().catch(()=>null),error:String(error.message)}));throw error;}
  const importStatus=await filmStatus.textContent();
  console.log(JSON.stringify({check:'film-import-diagnostic',status:importStatus,codecs:await page.evaluate(()=>{const v=document.createElement('video');return {webm:v.canPlayType('video/webm; codecs="vp8"'),mp4:v.canPlayType('video/mp4; codecs="avc1.42E01E"')};})}));
  assert.match(importStatus,/10\/10 plans installés/,'The real film pack must install successfully');
  assert.equal(await page.evaluate(()=>StoryCinema283.artCount()),15);
  assert.equal(await page.evaluate(async()=>Object.values(await StoryCinema283.loadFilm()).every(x=>x.video.type==='video/webm')),true);
  const malformed=structuredClone(film);malformed.frames.loss.video='AAAA';
  await page.locator('#primeFilmFile').setInputFiles({name:'film-corrupt.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(malformed))});
  await page.locator('[data-film-status]').filter({hasText:'Import refusé'}).waitFor({timeout:90000});
  assert.equal(await page.evaluate(async()=>Object.keys(await StoryCinema283.loadFilm()).length),10);
  await page.locator('[data-close-home-menu]').click();
  await ctx.setOffline(false);await page.reload();
  await page.locator('[data-hq-status]').filter({hasText:'150/150'}).waitFor({timeout:30000});
  await ctx.setOffline(true);
  assert.equal(await page.evaluate(async()=>Object.keys(await StoryCinema283.loadFilm()).length),10);
  await page.locator('#storyLaunch').click();
  await page.locator('.p1-film-poster').waitFor();
  assert.equal(await page.locator('.p1-film-poster').evaluate(async i=>{await i.decode();return i.naturalWidth===640;}),true);
  assert.equal(await page.locator('.p1-film-video').evaluate(v=>v.paused&&v.hidden),true);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(()=>{const v=document.querySelector('.p1-film-video');return v&&!v.hidden&&v.currentTime>0;},null,{timeout:15000});
  await page.waitForFunction(()=>document.querySelector('.p1-film-video')?.ended,null,{timeout:15000});
  assert.equal(await page.locator('.cinema-stage').getAttribute('data-premium-shot'),'establish','Video must never advance the story');
  await page.locator('#cinemaMotion').click();
  await page.waitForFunction(()=>{const v=document.querySelector('.p1-film-video');return v&&!v.ended&&v.currentTime<1.4;});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(()=>{const v=document.querySelector('.p1-film-video');return v?.paused&&v.hidden;});
  await page.locator('#cinemaNext').click();
  assert.equal(await page.locator('.cinema-stage').getAttribute('data-premium-shot'),'arrival');
  await page.locator('#cinemaExit').click();
  assert.equal(await page.locator('.p1-film-video').count(),0);
  await page.locator('.topbar [data-nav="story"]').click();
  await page.locator('.topbar [data-nav="home"]').click();
  assert.deepEqual(await state(),beforeFilm,'Import and film playback must not modify progress');
  assert.equal(requests,count,'Film must not trigger the HQ redownload');
  console.log(JSON.stringify({check:'interactive-film',imported:10,offline:true,reducedMotion:true,corruptImportRejected:true,realPlayback:true,codec:'VP8/WebM',noAutoAdvance:true,progressUnchanged:true}));
  const beforeCombat=await state();
  for(const mode of ['reduce','no-preference']){
   await page.emulateMedia({reducedMotion:mode});
   const director=await page.evaluate(()=>window.__primeRpgAudit.combatDirectorProbe());
   console.log(JSON.stringify({check:'combat-director-real-engine-events',mode,...director}));
   assert(director.events.turn>0&&director.events.attack>0&&Object.values(director.events).reduce((a,b)=>a+b,0)>10);
   assert.deepEqual(director.bad,[]);
   assert.equal(director.pairs.length,3);
   assert(director.sameResult,'Audiovisual hooks cannot change terminal state or event order: '+JSON.stringify(director.pairs));
   assert(director.transparent&&director.survives&&director.cleared&&director.count<=3);
   assert.equal(director.quiet,mode==='reduce');assert.equal(director.beam,mode==='no-preference');
   assert.match(director.caption,/5 — 3/);
   assert.deepEqual(await state(),beforeCombat);
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  // Deck Lab: exercise production screen and full holdout on the real TCG engine.
  const deckLabBefore=await page.evaluate(()=>window.__primeRpgAudit.deckLabSnapshot());
  const deckLabProbe=await page.evaluate(()=>window.__primeRpgAudit.deckLabProbe());
  assert(deckLabProbe.count>=1&&deckLabProbe.count<=4&&deckLabProbe.legal&&deckLabProbe.ownedEmpty&&deckLabProbe.unchanged&&deckLabProbe.interrupted);
  assert.equal(deckLabProbe.comparison.n,1);assert.equal(deckLabProbe.comparison.excluded,1);assert.equal(deckLabProbe.comparison.delta,100);
  await page.evaluate(()=>window.__primeRpgAudit.openDeckLab());
  await page.locator('#deckLabRun').click();
  await page.locator('#deckLabStatus').filter({hasText:'Analyse terminée'}).waitFor({timeout:120000});
  const deckLabReport=await page.locator('#deckLabReport').innerText();
  assert.match(deckLabReport,/Deck original · validation/);
  assert.match(deckLabReport,/Résultats par adversaire/);
  assert.match(deckLabReport,/40 paires conclues/);
  assert.equal(await page.evaluate(()=>window.__primeRpgAudit.deckLabSnapshot()),deckLabBefore,'Deck Lab must not mutate decks, brain, career or active selection');
  assert.deepEqual(await state(),beforeCombat);
  console.log(JSON.stringify({check:'deck-lab-full-holdout',probe:deckLabProbe,report:deckLabReport,isolated:true}));
  await page.locator('.topbar [data-nav="decks"]').click();
  await page.locator('.topbar [data-nav="home"]').click();
  const initial=await state();assert.equal(initial.totals.balance,0);assert.equal(initial.totals.xp,0);
  const config=await page.evaluate(()=>window.__primeRpgAudit.config());
  assert.equal(config.length,6);assert(config.every(c=>c.valid&&c.cardValid));
  const cityHydration0=await page.evaluate(()=>window.__primeRpgAudit.cityHydrationProbe());
  console.log(JSON.stringify({check:'city-cache-stable-dom',...cityHydration0}));
  assert.deepEqual(cityHydration0,{ready:true,view:true,hero:true,map:true,focus:true,scroll:true,artCount:0},'Background artwork hydration must preserve the existing city screen');
  await visual('02-city-original-landscape','.city-hero');
  await visual('03-map-landscape','.city-map');
  await page.locator('[data-city-tab="profile"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-city-art-count]')?.textContent.startsWith('0 '));
  // Independent synthetic WebP images test the importer, not the artistic quality.
  const pack=await page.evaluate(async()=>{
   const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;
   const ctx=canvas.getContext('2d'),images=[];
   for(const [id,color] of [['jackie-brief','#e9aa18'],['watson-arrival','#145a79']]){
    ctx.fillStyle=color;ctx.fillRect(0,0,640,360);
    ctx.fillStyle='#141b25';ctx.fillRect(60,90,500,180);
    const data=canvas.toDataURL('image/webp',.85).split(',')[1];
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
    images.push({id,mime:'image/webp',width:640,height:360,sha256,data});
   }
   return {schema:1,pack:'audit-only',images};
  });
  const upload=async(value)=>page.locator('#cityArtFile').setInputFiles({name:'rpg-art.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
  const tampered=JSON.parse(JSON.stringify(pack));tampered.images[1].sha256='0'.repeat(64);
  await upload(tampered);
  await page.locator('#cityArtStatus').filter({hasText:'Import refusé'}).waitFor();
  assert.match(await page.locator('[data-city-art-count]').innerText(),/^0 /,'Tampered pack must not partially install');
  await upload(pack);
  await page.locator('#cityArtStatus').filter({hasText:'2 illustration(s) importée(s)'}).waitFor();
  assert.match(await page.locator('[data-city-art-count]').innerText(),/^2 /);
  await page.locator('[data-city-tab="map"]').click();
  assert.equal(await page.locator('.city-hero img').evaluate(async i=>{await i.decode();return i.naturalWidth;}),640);
  assert.equal(await page.locator('[data-city-sector]').count(),15);
  assert.equal(await page.locator('[data-city-sector]:not([disabled])').count(),1);
  assert.equal(await page.locator('[data-city-pin]').count(),15);
  await page.locator('[data-city-pin="10"]').click();
  assert.equal(await page.locator('[data-city-pin="10"]').getAttribute('aria-pressed'),'true');
  assert(await page.locator('#cityMapTravel').isDisabled(),'Locked district must not be entered from map');
  await page.locator('[data-city-pin="0"]').click();
  assert(await page.locator('#cityMapTravel').isEnabled());
  await page.locator('[data-city-tab="inventory"]').click();
  assert.equal(await page.locator('[data-city-buy]:disabled').count(),4);
  await page.locator('[data-city-tab="contracts"]').click();
  assert.equal(await page.locator('[data-city-contract]:not([disabled])').count(),1);
  await page.locator('[data-city-contract="jackie"]').click();await image();
  assert.equal(await page.locator('.city-dialogue>.city-picture').getAttribute('data-city-art'),'jackie-brief');
  assert.equal(await page.locator('.city-contract-screen').getAttribute('data-premium-contract'),'jackie');
  assert.equal(await page.locator('.city-scene-progress [aria-current="step"]').innerText(),'01\nContact');
  assert.equal(await page.locator('.prime-scene-label').textContent(),'Contact entrant');
  const sceneActions=page.getByRole('group',{name:'Actions du contrat'});
  assert.equal(await sceneActions.count(),1);
  assert(await sceneActions.locator('#cityAccept').isEnabled());
  const touch=await sceneActions.locator('#cityAccept').evaluate(el=>({height:el.getBoundingClientRect().height,motion:getComputedStyle(el.parentElement).animationName}));
  assert(touch.height>=44,'Contract action touch target must be at least 44px');
  assert.equal(touch.motion,'none','Reduced motion must disable dialogue animation');
  await visual('09-contract-landscape','#cityAccept');
  await page.locator('#cityArtView').click();
  assert.equal(await page.locator('.city-dialogue.art-focus').count(),1);
  assert.equal(await page.locator('#cityArtView').getAttribute('aria-pressed'),'true');
  await image();
  await page.locator('#cityArtView').click();
  assert.equal(await page.locator('.city-dialogue.art-focus').count(),0);
  await page.locator('#citySceneSound').click();
  assert.equal((await state()).rpg.sound,true);
  await page.waitForFunction(()=>window.__primeRpgAudit.ambience()?.id==='jackie');
  await page.locator('#citySceneSound').click();
  assert.equal((await state()).rpg.sound,false);
  assert.equal(await page.evaluate(()=>window.__primeRpgAudit.ambience()),null);
  await page.locator('#cityDecline').click();await image();
  assert.deepEqual((await state()).rpg.declined,['jackie']);
  assert.equal((await state()).totals.balance,0);
  await page.locator('#cityContractBack').click();
  // Test-only prior story fixture for unlocking the full map. The original
  // 30-route browser audit validates main-story routing separately.
  await page.evaluate(()=>window.__primeRpgAudit.seedMainWins());
  await page.locator('[data-city-tab="map"]').click();
  assert.equal(await page.locator('[data-city-sector]:not([disabled])').count(),15);
  await page.locator('[data-city-tab="contracts"]').click();
  assert.equal(await page.locator('[data-city-contract]:not([disabled])').count(),6);
  const baseline=await state();let completed=0,engineDuels=0;
  const branches=await page.evaluate(()=>window.__primeRpgAudit.branches());
  assert.equal(Object.keys(branches).length,6);
  for(const c of config){
   const routes=await page.evaluate(id=>window.__primeRpgAudit.inspectRoutes(id),c.id);
   assert.equal(routes.length,2);
   assert.notEqual(routes[0].outcome,routes[1].outcome);
   assert.notEqual(routes[0].reaction,routes[1].reaction);
   assert.notEqual(routes[0].intel,routes[1].intel);
  }
  for(const c of config){
   const result=await page.evaluate(id=>window.__primeRpgAudit.simulate(id),c.id);
   console.log(JSON.stringify({contract:c.id,simulation:result}));
   assert.equal(result.attempts.length,5,'Fixed simulation matrix');
   assert(result.attempts.every(a=>a.status==='completed'?[-1,0,1].includes(a.winner)&&a.phase==='over':a.status==='incomplete'&&a.winner===null),'Invalid result serialization');
   assert(result.completed>0,'No completed engine duel for '+c.id+': '+JSON.stringify(result));engineDuels+=result.completed;
   await page.locator('[data-city-contract="'+c.id+'"]').click();await image();
   assert.equal(await settle(c.id,{winner:0,reason:'not accepted'},false),false);
   await page.locator('#cityAccept').click();await image();
   assert((await state()).rpg.accepted.includes(c.id));
   assert.equal(await page.locator('.prime-scene-label').textContent(),'Contrat accepté');
   await page.locator('#cityInvestigate').click();await image();
   assert.equal(await page.locator('[data-city-route]').count(),2);
   assert.equal(await page.locator('.prime-scene-label').textContent(),'Enquête en cours');
   assert.equal(await page.locator('#cityContractPrepare').count(),0);
   const decision=completed%2;
   await page.locator('[data-city-route="'+decision+'"]').click();await image();
   assert.equal((await state()).rpg.routes[c.id],decision);
   assert.equal(await page.locator('.city-dialogue-text').innerText(),branches[c.id].options[decision].reaction);
   assert.equal(await page.evaluate(({id,choice})=>window.__primeRpgAudit.route(id,choice),{id:c.id,choice:1-decision}),false);
   await page.locator('#cityContractPrepare').click();await image();
   assert.match(await page.locator('.city-scene-progress [aria-current="step"]').innerText(),/Duel/);
   await page.locator('#cityFight').click();
   await page.locator('.board').waitFor({timeout:30000});
   if(c.id==='jackie')await visual('04-combat-landscape','.board .actionbar');
   await page.waitForFunction(id=>window.__primeRpgAudit.active()===id,c.id);
   assert.equal((await state()).rpg.won.length,completed);
   assert.equal(await settle(c.id,{winner:1,reason:'routing fixture: defeat'}),false);await image();
   assert.equal(await page.locator('.city-reward-panel.failure').count(),1);
   assert.equal(await page.locator('.prime-scene-label').textContent(),'Rapport de défaite');
   assert.deepEqual(await page.locator('.city-reward-grid strong').allTextContents(),['+0 €$','+0 XP','+0']);
   assert.equal(await settle(c.id,{winner:0,status:'incomplete',reason:'routing fixture: timeout'},false),false);
   const before=await state();
   assert.equal(await settle(c.id,{winner:0,reason:'routing fixture: victory'}),true);await image();
   assert.equal(await page.locator('.city-reward-panel.success').count(),1);
   assert.equal(await page.locator('.prime-scene-label').textContent(),'Rapport de mission');
   if(c.id==='rogue')await visual('05-reward-landscape','.city-reward-panel.success');
   assert.match(await page.locator('.city-scene-progress [aria-current="step"]').innerText(),/Rapport/);
   assert((await page.locator('.city-dialogue-text').innerText()).includes(branches[c.id].options[decision].outcome));
   assert.equal((await state()).rpg.routes[c.id],decision);
   assert.deepEqual(await page.locator('.city-reward-grid strong').allTextContents(),['+'+c.credits+' €$','+'+c.xp+' XP','+1']);
   completed++;
   assert.equal((await state()).totals.balance,before.totals.balance+c.credits);
   assert.equal((await state()).totals.xp,before.totals.xp+c.xp);
   assert.equal(await settle(c.id,{winner:0,reason:'routing fixture: duplicate'},false),false);
   await page.locator('#cityContractBack').click();
   console.log(JSON.stringify({contract:c.id,engineDuelsCompleted:result.completed,uiRouting:true,rewardOnce:true}));
  }
  const after=await state();
  assert.equal(after.totals.main,15);assert.equal(after.totals.side,6);
  assert.equal(after.totals.credits,baseline.totals.credits+config.reduce((n,c)=>n+c.credits,0));
  await page.locator('[data-city-tab="inventory"]').click();
  await page.locator('[data-city-buy="kiroshi"]').click();
  assert.equal((await state()).totals.balance,after.totals.balance-350);
  assert.equal(await page.locator('[data-city-buy="kiroshi"]').count(),0);
  await page.locator('[data-city-equip="kiroshi"]').click();
  assert.equal((await state()).rpg.equipped,'kiroshi');
  assert(await page.locator('[data-city-card]').count()>=30);
  await page.locator('[data-city-tab="profile"]').click();
  assert.equal(await page.locator('.city-rep').count(),5);
  assert.equal(await page.locator('.city-branch-journal details').count(),6);
  await page.locator('#citySound').click();
  await page.waitForFunction(()=>window.__primeRpgAudit.ambience()?.id==='city');
  const persisted=await state();
  assert.equal(persisted.rpg.sound,true);
  await page.locator('.topbar [data-nav="home"]').click();
  assert.equal(await page.evaluate(()=>window.__primeRpgAudit.ambience()),null,'Ambience stops when leaving RPG');
  await ctx.setOffline(false);await page.reload();
  await page.locator('[data-hq-status]').filter({hasText:'150/150'}).waitFor({timeout:30000});
  await ctx.setOffline(true);await page.setViewportSize({width:390,height:844});
  await visual('06-home-portrait','#storyLaunch');
  const cityHydration2=await page.evaluate(()=>window.__primeRpgAudit.cityHydrationProbe());
  console.log(JSON.stringify({check:'city-cache-stable-dom',...cityHydration2}));
  assert.deepEqual(cityHydration2,{ready:true,view:true,hero:true,map:true,focus:true,scroll:true,artCount:2},'Background artwork hydration must preserve the existing city screen');
  await page.waitForFunction(()=>document.querySelector('.city-hero img')?.naturalWidth===640);
  await page.locator('[data-city-tab="profile"]').click();
  assert.match(await page.locator('[data-city-art-count]').innerText(),/^2 /,'HD pack survives reload');
  await page.locator('[data-city-tab="map"]').click();
  await page.locator('[data-city-pin="10"]').click();
  assert(await page.locator('#cityMapTravel').isEnabled(),'Unlocked district remains available after reload');
  // Verify actual bounds of the map and all 15 interactive pins at multiple
  // mobile widths; a clipped overflow:hidden panel is not considered a pass.
  for(const width of [320,360,390,430]){
   await page.setViewportSize({width,height:844});
   const fit=await page.locator('.city-map').evaluate(el=>{
    const r=el.getBoundingClientRect(),parent=el.parentElement.getBoundingClientRect();
    const pins=[...el.querySelectorAll('[data-city-pin]')].map(pin=>{
     const b=pin.getBoundingClientRect();return {id:pin.dataset.cityPin,left:b.left,right:b.right,top:b.top,bottom:b.bottom};
    });
    return {width:innerWidth,left:r.left,right:r.right,mapWidth:r.width,height:r.height,panelLeft:parent.left,panelRight:parent.right,
     pins: pins.length, outside:pins.filter(p=>p.left<r.left-1||p.right>r.right+1||p.top<r.top-1||p.bottom>r.bottom+1),
     undersized:pins.filter(p=>p.right-p.left<43.9||p.bottom-p.top<43.9),
     overlap:pins.flatMap((p,i)=>pins.slice(i+1).filter(q=>Math.min(p.right,q.right)-Math.max(p.left,q.left)>1&&Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)>1).map(q=>[p.id,q.id]))};
   });
   console.log(JSON.stringify({check:'responsive-city-map',...fit}));
   assert(fit.mapWidth>0&&fit.height>=260&&fit.left>=0&&fit.right<=width+1&&fit.left>=fit.panelLeft-1&&fit.right<=fit.panelRight+1,
    'Map must fit the full viewport and its panel: '+JSON.stringify(fit));
   assert.equal(fit.pins,15);assert.deepEqual(fit.outside,[],'Every map pin must remain inside the visible map');
   assert.deepEqual(fit.undersized,[],'Every sector must have a 44px touch target');
   assert.deepEqual(fit.overlap,[],'Sector touch targets must never overlap');
  }
  await page.setViewportSize({width:390,height:844});
  await visual('07-map-portrait','.city-map');
  await page.locator('[data-city-tab="inventory"]').click();
  assert.deepEqual(await state(),persisted);
  await visual('08-inventory-portrait','.city-tile');
  await page.locator('[data-city-equip="kiroshi"]').click();
  assert.equal((await state()).rpg.equipped,null);
  assert.equal(requests,count,'No HQ redownload during RPG routes');
  console.log(JSON.stringify({status:'PASS',contracts:completed,completedEngineDuels:engineDuels,mainRewards:15,inventory:true,reputation:true,offline:true,saveRecovery:true,interactiveMap:true,rewardPanels:true,artImport:true,artIntegrity:true,artPersistence:true,cinematicView:true,ambienceLifecycle:true,branchOptions:12,branchRoutesPlayed:6,visualEvidenceScreenshots:8,scope:'30 fixed-seed AI-vs-AI simulations, at least one actual completed duel per contract, plus independent UI reward routing fixtures'}));

 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
