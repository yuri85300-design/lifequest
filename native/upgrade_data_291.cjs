'use strict';
/* PRIME 2.9.2 — a player who updates keeps EVERYTHING.
 * Creates real data with the OLD build (custom deck, draft, collection, NIGHTMARE decks and champion,
 * settings), then opens the NEW build on the SAME origin (same localStorage, same IndexedDB) and checks:
 *   - every saved value is still there, byte for byte, after visiting every screen that reads it;
 *   - the data is actually usable (deck legal and playable, draft resumable, collection counts shown,
 *     NIGHTMARE decks and champion listed);
 *   - a saved duel from the old build resumes in the new one.
 * Usage: node upgrade_data_291.cjs <old-built-dir> <new-built-dir>
 */
const {chromium}=require('playwright');
const http=require('http'),fs=require('fs'),path=require('path');
const [oldDir,newDir]=[path.resolve(process.argv[2]),path.resolve(process.argv[3])];
const roots={'/old/':oldDir,'/new/':newDir};
const instrument=h=>h.replace('function render() {','window.__S=S;function render() {');
const server=http.createServer((q,r)=>{
  const u=decodeURIComponent(q.url.split('?')[0]);const pre=Object.keys(roots).find(p=>u.startsWith(p));
  if(!pre){r.writeHead(404);return r.end();}
  const f=path.join(roots[pre],u.slice(pre.length)||'index.html');
  if(!f.startsWith(roots[pre])||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}
  const html=f.endsWith('.html');r.writeHead(200,{'content-type':html?'text/html; charset=utf-8':'text/javascript'});
  if(html)return r.end(instrument(fs.readFileSync(f,'utf8')));fs.createReadStream(f).pipe(r);});
const out={checks:{}};const ok=(k,v,info)=>{out.checks[k]=v?'PASS':'FAIL';if(info!==undefined)out[k]=info;};
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base=`http://127.0.0.1:${server.address().port}`;
  const browser=await chromium.launch();
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'fr-FR'});
  const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e).slice(0,300)));page.on('dialog',d=>d.accept());
  const ls=()=>page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])));

  // ---------- 1. OLD build: build real data
  await page.goto(base+'/old/index.html',{waitUntil:'domcontentloaded'});await page.waitForSelector('.hub-home');
  const seeded=await page.evaluate(()=>{
    const P=presetDecks(),mk=(id,d)=>({name:d.name,desc:'test',legends:d.legends.slice(),main:d.main.slice()});
    const keep=P['rockers'];
    localStorage.setItem('septgigs.decks',JSON.stringify({'custom-upgrade1':{name:'Mon deck Upgrade',desc:'Deck personnalisé',legends:keep.legends.slice(),main:keep.main.slice()}}));
    localStorage.setItem('septgigs.myDeck',JSON.stringify('custom-upgrade1'));
    localStorage.setItem('septgigs.aiDeck',JSON.stringify('voodoo'));
    localStorage.setItem('septgigs.level',JSON.stringify('normal'));
    localStorage.setItem('septgigs.pseudo',JSON.stringify('Yuri'));
    const unit=Object.keys(CARDS).find(k=>CARDS[k].type==='Unit');
    localStorage.setItem('septgigs.collectionV1',JSON.stringify({[unit]:3,'mantis-blades':2}));
    localStorage.setItem('septgigs.deckDraftsV1',JSON.stringify({drafts:{'dr-upgrade1':{name:'Brouillon Upgrade',legends:[],main:[unit,unit],updated:new Date().toISOString(),fromKey:null}}}));
    const v=P['voodoo'];
    localStorage.setItem('septgigs.nightmareDecksV1',JSON.stringify({decks:{'nm-upgrade1':{name:'NIGHTMARE · Upgrade',desc:'x',legends:v.legends,main:v.main,kind:'created',rate:.62,games:40,version:2,updated:new Date().toISOString()}},counters:{}}));
    localStorage.setItem('septgigs.nightmareAutoEvolve',JSON.stringify(false));
    return {unit};
  });
  if(process.env.PRIME_MIGRATE_2942==='1'){
    // One finished chapter and one exercise in the next chapter.
    await page.evaluate(()=>{
      const chapters=StoryCampaign.build(CARDS),[a,b]=chapters;
      const steps=Object.fromEntries(a.cards.map(id=>[id,2]));
      const practices=Object.fromEntries(a.cards.map(id=>[id,true]));
      steps[b.cards[0]]=1;practices[b.cards[0]]=true;
      const state=StoryCampaign.clean({schema:2,steps,practices,choices:{[a.id]:1},combos:[a.id],duels:[a.id],complete:[a.id]},chapters);
      localStorage.setItem('septgigs.storyCindersV1',JSON.stringify(state));
      if(state.complete.length!==1)throw Error('Missing campaign fixture');
    });
  }
  // reload the OLD build so it reads the data exactly as a real player's app would at launch
  await page.goto(base+'/old/index.html',{waitUntil:'domcontentloaded'});await page.waitForSelector('.hub-home');
  // a real saved duel from the OLD build: start one, play to the first checkpoint, leave
  await page.locator('[data-nav="setup"]').first().click();await page.waitForSelector('#start');
  await page.evaluate(()=>{localStorage.setItem('septgigs.speed','0.05');});
  await page.locator('#start').click();
  let steps=0,saved=false;
  while(steps++<400&&!saved){
    const st=await page.evaluate(()=>({sheet:!!document.querySelector('.scrim .sheet'),main:!!__S.resolveMain,save:!!localStorage.getItem('septgigs.gameV230')}));
    if(st.save&&st.main){saved=true;break;}
    if(st.sheet){const sh=page.locator('.scrim .sheet').last();const o=sh.locator('button.opt:not([disabled])');
      if(await o.count()){await o.first().click().catch(()=>{});const okb=sh.locator('[data-ok]:not([disabled])');if(await okb.count())await okb.click().catch(()=>{});}
      else{const b=sh.locator('button:not([disabled]):not([data-peek]):not([data-see]):not([data-close])');if(await b.count())await b.first().click().catch(()=>{});}}
    else if(st.main){await page.evaluate(()=>{const a=__S.acts,ne=a.filter(x=>x.type!=='end');__S.resolveMain(ne.length?ne[0]:{type:'end'});});}
    else await page.waitForTimeout(40);
  }
  ok('oldBuildWroteASavedDuel',saved);
  const before=await ls();
  out.keysBefore=Object.keys(before).length;

  // ---------- 2. NEW build, same origin: nothing may be lost
  await page.goto(base+'/new/index.html',{waitUntil:'domcontentloaded'});await page.waitForSelector('.hub-home');
  // visit every screen that reads user data
  for(const nav of ['decks','collection','lab','setup','cards','journal','career']){
    await page.goto(base+'/new/index.html',{waitUntil:'domcontentloaded'});await page.waitForSelector('.hub-home');
    if(nav==='decks'||nav==='setup'||nav==='lab'||nav==='collection'||nav==='cards'||nav==='journal'||nav==='career'){
      await page.locator(`[data-nav="${nav}"]`).first().click({timeout:8000}).catch(async()=>{await page.locator('[data-nav="decks"]').first().click();await page.locator(`[data-nav="${nav}"]`).first().click({timeout:8000}).catch(()=>{});});
      await page.waitForTimeout(250);
    }
  }
  const after=await ls();
  const lost=Object.keys(before).filter(k=>!(k in after));
  const changed=Object.keys(before).filter(k=>k in after&&after[k]!==before[k]&&!/gameV230$|learning|spee|lastReplay|nightmareAutoLast|campaignRun/i.test(k));
  ok('noKeyLost',lost.length===0,lost);
  ok('noValueRewrittenByNewBuild',changed.length===0,changed);

  if(process.env.PRIME_MIGRATE_2942==='1'){
    const rewritten=Object.keys(before).filter(k=>after[k]!==before[k]);
    ok('allKeysByteIdentical',rewritten.length===0,rewritten);
    await page.goto(base+'/new/index.html');await page.waitForSelector('.hub-home');
    ok('campaignContinuesFromChapterTwo',await page.evaluate(()=>{
      const chapters=StoryCampaign.build(CARDS),[a,b]=chapters;
      const saved=StoryCampaign.clean(JSON.parse(localStorage.getItem('septgigs.storyCindersV1')),chapters);
      return saved.duels.includes(a.id)&&saved.complete.includes(a.id)&&saved.choices[a.id]===1&&
        saved.steps[b.cards[0]]===1&&saved.practices[b.cards[0]]===true&&
        document.querySelector('.signal-pill').textContent.includes('02 / 15')&&
        document.querySelector('#storyContinue').textContent==='CONTINUER';
    }));
  }

  // ---------- 3. the data is genuinely usable in the new build
  await page.goto(base+'/new/index.html',{waitUntil:'domcontentloaded'});await page.waitForSelector('.hub-home');
  await page.locator('[data-nav="decks"]').first().click();await page.waitForSelector('#newDeck');
  const lib=await page.locator('.sim-deck-library').innerText();
  ok('customDeckListedAndValid',/Mon deck Upgrade/.test(lib)&&await page.evaluate(()=>{const d=JSON.parse(localStorage.getItem('septgigs.decks'))['custom-upgrade1'];return validateDeck(d).length===0;}));
  ok('draftListed',/Brouillon Upgrade/.test(lib)&&(await page.locator('[data-draft-resume]').count())===1);
  await page.locator('[data-draft-resume]').first().click();await page.waitForSelector('#tabPool');
  ok('draftResumable',/Mon deck \(2\)/.test(await page.locator('#tabDeck').innerText())&&(await page.locator('#deckName').inputValue())==='Brouillon Upgrade');
  await page.goto(base+'/new/index.html',{waitUntil:'domcontentloaded'});await page.waitForSelector('.hub-home');
  await page.locator('[data-nav="decks"]').first().click();await page.locator('[data-nav="collection"]').first().click();await page.waitForSelector('.collection-grid');
  ok('collectionCountsKept',await page.evaluate(unit=>document.querySelector(`[data-own-count="${unit}"]`)?.textContent.trim()==='3'&&document.querySelector('[data-own-count="mantis-blades"]')?.textContent.trim()==='2',seeded.unit));
  await page.goto(base+'/new/index.html',{waitUntil:'domcontentloaded'});await page.waitForSelector('.hub-home');
  await page.locator('[data-nav="lab"]').first().click();await page.waitForSelector('#forgeCycle');
  ok('nightmareDeckKept',/NIGHTMARE · Upgrade/.test(await page.locator('#forgeList').innerText()));
  ok('nightmareSettingKept',(await page.evaluate(()=>JSON.parse(localStorage.getItem('septgigs.nightmareAutoEvolve'))))===false&&!(await page.locator('#forgeAuto').isChecked()));
  // setup remembers the player's choices
  await page.goto(base+'/new/index.html',{waitUntil:'domcontentloaded'});await page.waitForSelector('.hub-home');
  await page.locator('[data-nav="setup"]').first().click();await page.waitForSelector('#start');
  ok('setupChoicesKept',(await page.locator('#mineDeck').inputValue())==='custom-upgrade1'&&(await page.locator('#enemyDeck').inputValue())==='voodoo'&&(await page.locator('#lvl').inputValue())==='normal'&&(await page.locator('#pseudo').inputValue())==='Yuri');

  // ---------- 4. the duel saved by the OLD build resumes in the NEW one
  ok('oldSavedDuelOfferedForResume',(await page.locator('#resumeGame').count())===1);
  await page.locator('#resumeGame').click();
  let over=null,s2=0,resumedOk=false;
  while(s2++<900&&!over){
    over=await page.evaluate(()=>document.querySelector('.over h1')?.textContent||null);if(over)break;
    const st=await page.evaluate(()=>({sheet:!!document.querySelector('.scrim .sheet'),main:!!(window.__S&&__S.resolveMain),turn:window.__S&&__S.game?__S.game.s.turn:null}));
    if(st.turn!==null)resumedOk=true;
    if(st.sheet){const sh=page.locator('.scrim .sheet').last();const o=sh.locator('button.opt:not([disabled])');
      if(await o.count()){await o.first().click().catch(()=>{});const okb=sh.locator('[data-ok]:not([disabled])');if(await okb.count())await okb.click().catch(()=>{});}
      else{const b=sh.locator('button:not([disabled]):not([data-peek]):not([data-see]):not([data-close])');if(await b.count())await b.nth(Math.floor(Math.random()*await b.count())).click().catch(()=>{});}}
    else if(st.main){await page.evaluate(()=>{const a=__S.acts,ne=a.filter(x=>x.type!=='end');__S.resolveMain((!ne.length||Math.random()<.2)?{type:'end'}:ne[Math.floor(Math.random()*ne.length)]);});}
    else await page.waitForTimeout(40);
  }
  ok('resumedDuelRunsToTheEnd',resumedOk&&!!over,over);

  if(process.env.PRIME_EXPECT_RECAP==='1'){
    // The end panel must remain usable after the journal is closed.
    for(const [width,height] of [[320,640],[844,390]]){
      await page.setViewportSize({width,height});
      if(process.env.PRIME_CAPTURE_DIR)await page.screenshot({path:path.join(process.env.PRIME_CAPTURE_DIR,'bilan-'+width+'.png'),animations:'disabled'});
      if(process.env.PRIME_MIGRATE_2942==='1')ok('allBarsCorrect'+width,await page.evaluate(()=>{
        const rows=[...document.querySelectorAll('.score41 tbody tr')];
        return rows.length===4&&rows.every(row=>{
          const cells=[...row.querySelectorAll('td')],values=cells.map(el=>Number(el.textContent)),max=Math.max(1,...values);
          return cells.length===2&&cells.every((el,i)=>el.style.getPropertyValue('--share42')===Math.round(values[i]*100/max)+'%');
        });
      }));
      ok('scoreMatchesBoard'+width,await page.evaluate(()=>{
        const cells=[...document.querySelectorAll('.score41 tbody tr:first-child td')];
        return cells.length===2&&cells.every((el,i)=>Number(el.textContent)===window.__S.game.P(i).gigs.length);
      }));
      await page.locator('#log2').click({timeout:5000});
      await page.locator('.sheet [data-close]').click({timeout:5000});
      ok('returnToDebrief'+width,await page.locator('.over #again').isVisible());
      const reachable=await page.locator('.over [data-nav="home"]').evaluate(el=>{
        el.scrollIntoView({block:'nearest'});const b=el.getBoundingClientRect();
        return b.top>=0&&b.bottom<=innerHeight+1&&el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
      });
      ok('resultMenuReachable'+width,reachable);
    }
  }
  out.pageErrors=errors;ok('noPageErrors',errors.length===0);
  await browser.close();server.close();
  out.status=Object.values(out.checks).every(v=>v==='PASS')?'PASS':'FAIL';
  console.log(JSON.stringify(out,null,1));
  if(out.status!=='PASS')process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(2);});
