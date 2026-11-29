'use strict';
/* PRIME 2.8.5 — full bounded campaign audit through real browser interactions.
   Validates every chapter and every card from its user-visible screens. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||'/tmp/prime283-story');
const out=path.resolve(process.argv[3]||'/tmp/prime283-full-audit');
const report={suite:'Les Cendres du Signal 2.8.5 · audit 150 cartes UI',tests:[],failures:[],
  viewports:[],chapters:[],actions:0,startedAt:new Date().toISOString(),
  limits:['Vérification navigateur Chromium et moteur existant, pas test sur APK physique.',
    'Une décision pédagogique n’est pas un oracle indépendant de chaque effet du jeu.',
    'Les duels facultatifs ne sont pas simulés jusqu’à la victoire dans cette batterie.']};
let server,browser,activePage,stage='initialisation';
const check=(ok,message)=>{if(!ok)throw Error(message)};
async function audit(name,fn){
  stage=name;const t=Date.now();
  try{await fn();report.tests.push({name,status:'PASS',ms:Date.now()-t});}
  catch(e){const reason=String(e.stack||e.message||e).slice(0,1800);
    report.failures.push({stage:name,reason});report.tests.push({name,status:'FAIL',reason});
    if(activePage&&!activePage.isClosed())await picture(activePage,'FAIL-'+name).catch(()=>{});
    throw e;
  }
}
async function picture(page,label){
  const filename=label.toLowerCase().replace(/[^a-z0-9-]/g,'-').slice(0,72);
  fs.mkdirSync(path.join(out,'captures'),{recursive:true});
  await page.screenshot({path:path.join(out,'captures',filename+'.png'),fullPage:false,timeout:6500,animations:'disabled'});
}
function pageErrors(page,scope){
  page.on('pageerror',err=>report.failures.push({stage:scope,reason:'Unhandled JS: '+err.stack}));
  page.on('crash',()=>report.failures.push({stage:scope,reason:'Browser crash'}));
}
async function initialViewport(w,h,mobile,label){
  const ctx=await browser.newContext({baseURL:base,viewport:{width:w,height:h},isMobile:mobile,hasTouch:mobile,
    reducedMotion:'reduce',locale:'fr-FR'});
  const page=await ctx.newPage();activePage=page;pageErrors(page,'viewport-'+label);
  try{
    await page.goto('/index.html',{waitUntil:'domcontentloaded',timeout:16000});
    await page.locator('.hub-story-hero').waitFor({timeout:8000});
    const data=await page.evaluate(()=>{
      const hero=document.querySelector('.hub-story-hero'),cta=hero?.querySelector('[data-nav="story"]'),
        button=cta?.getBoundingClientRect(),title=hero?.querySelector('#hub-home-title'),
        top=document.querySelector('.hub-top')?.getBoundingClientRect();
      const hit=button&&document.elementFromPoint(Math.max(0,Math.min(innerWidth-1,button.x+button.width/2)),
        Math.max(0,Math.min(innerHeight-1,button.y+button.height/2)));
      return {title:title?.innerText||'',titleSize:title?parseFloat(getComputedStyle(title).fontSize):0,
        overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),heroTop:hero?.getBoundingClientRect().top,
        buttonVisible:!!button&&button.width>=140&&button.height>=40&&button.top>=0&&button.top+button.height/2<innerHeight,
        canClick:hit===cta||cta?.contains(hit),artCards:hero?.querySelectorAll('.hub-art-card').length||0,
        headerVisible:!!top&&top.width>0,progress:hero?.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')};
    });
    check(data.title.includes('LES CENDRES')&&data.title.includes('DU SIGNAL'),
      'The narrative must be the dominant home heading, '+label);
    check(data.buttonVisible&&data.canClick,'Campaign main button not reachable in the first screen, '+label);
    check(data.overflow<=8,'Horizontal overflow '+data.overflow+'px, '+label);
    check(data.artCards===3,'Missing decorative card gallery');
    check(data.headerVisible,'Home header missing');
    check(data.progress==='0','Fresh story must start at zero progress');
    await picture(page,'home-'+label);
    await page.locator('.hub-story-hero [data-nav="story"]').click();
    await page.locator('.cinema-screen').waitFor({timeout:10000});
    check(await page.locator('.cinema-screen').count()===1,'Featured hero did not launch cinematic');
    check(await page.locator('.cinema-background svg').count()===1,'Opening scene missing artwork');
    await picture(page,'opening-cinema-'+label);
    await page.locator('#cinemaSkip').click();
    await page.locator('.topbar [data-nav="story"]').click();
    check(await page.locator('.story-mission').count()===15,'Story index not reachable after introduction');
    report.viewports.push({label,width:w,height:h,...data});
  }finally{await ctx.close();activePage=null;}
}
async function fullWalkthrough(){
  const ctx=await browser.newContext({baseURL:base,viewport:{width:390,height:844},isMobile:true,hasTouch:true,
    reducedMotion:'reduce',locale:'fr-FR'});
  const page=await ctx.newPage();activePage=page;pageErrors(page,'full-walkthrough');
  try{
    await page.goto('/index.html',{waitUntil:'domcontentloaded'});
    await page.locator('#storyContinue').click();
    await page.locator('.cinema-screen').waitFor({timeout:10000});
    check(await page.locator('.cinema-screen').count()===1,'Resume did not open cinematic');
    await page.locator('#cinemaSkip').click();
    check((await page.locator('.story-hero h2').innerText()).includes('Le signal sous la pluie'),
      'New player cannot start the opening chapter');
    const itinerary=await page.evaluate(()=>{
      const S=window.StoryCampaign,chapters=S.build(window.CARDS);
      return chapters.map(c=>({id:c.id,title:c.title,cards:c.cards.map(id=>{
        const d=window.CARDS[id];
        return {id,q0:S.quiz(d,0,window.CARDS).correct,q1:S.quiz(d,1,window.CARDS).correct,
          practice:S.tacticalQuiz(d).correct};
      })}));
    });
    check(itinerary.length===15&&itinerary.every(c=>c.cards.length===10),'Expected 15×10 real card dossiers');
    for(let i=0;i<itinerary.length;i++){
      const c=itinerary[i],begin=Date.now();
      await audit('Complete chapter '+String(i+1).padStart(2,'0')+' · '+c.title,async()=>{
        check((await page.locator('.story-hero h2').innerText())===c.title,'Wrong active chapter '+c.title);
        check(await page.locator('[data-story-card]').count()===10,'Not ten real card buttons');
        for(let j=0;j<10;j++){
          const d=c.cards[j];
          await page.locator('[data-story-card="'+j+'"]').click();
          check(await page.locator('#storyInspect').count()===1,'Cannot inspect card '+d.id);
          await page.locator('[data-story-answer="'+d.q0+'"]').click();report.actions++;
          await page.locator('[data-story-answer="'+d.q1+'"]').click();report.actions++;
          check(await page.locator('#storyPractice').isEnabled(),'Practice did not unlock for '+d.id);
          await page.locator('#storyPractice').click();
          await page.locator('[data-story-practice-answer="'+d.practice+'"]').click();report.actions++;
          await page.locator('#storyBack').click();
          check((await page.locator('[data-story-card="'+j+'"]').getAttribute('class')).includes('done'),
            'Card shown as not mastered after all requirements: '+d.id);
        }
        check(await page.locator('.story-card.done').count()===10,'Ten card progression does not match checklist');
        check(await page.locator('#storyComplete').isDisabled(),'Chapter can seal before combo and choice');
        await page.locator('#storyCombo').click();
        await page.locator('[data-story-combo-answer="0"]').click();report.actions++;
        check(await page.locator('#storyCombo').isDisabled(),'Combo not saved');
        const choice=i===14?0:i%2; // Deliberately destroy SÉPULCRE in the finale.
        await page.locator('[data-story-choice="'+choice+'"]').click();report.actions++;
        await page.locator('#storyComplete').click();report.actions++;
        check(await page.locator('.story-reveal').count()>0,'Chapter reveal missing');
        const p=await page.evaluate(id=>{
          const S=window.StoryCampaign,ch=S.build(window.CARDS),state=S.clean(JSON.parse(localStorage.getItem('septgigs.storyCindersV1')),ch);
          return S.progress(ch,state,id);
        },c.id);
        check(p.completed&&p.learned===10&&p.practiced===10&&p.combo&&p.choice,
          'Chapter state violates completion prerequisites: '+c.id);
        report.chapters.push({chapter:i+1,id:c.id,cardCount:10,learned:p.learned,practiced:p.practiced,ms:Date.now()-begin});
        if(i===7)await picture(page,'chapter-08-complete');
        if(i<14){await page.locator('#storyNext').click();check(await page.locator('.cinema-screen').count()===1,'Next chapter missing cinematic');await page.locator('#cinemaSkip').click();}
      });
      if(i===7){
        await audit('Resume eighth-chapter checkpoint after app restart',async()=>{
          await page.reload({waitUntil:'domcontentloaded'});
          check((await page.locator('.hub-story-meter').getAttribute('aria-valuenow'))==='53',
            'Eight of fifteen chapters should be 53%');
          await page.locator('#storyContinue').click();
    await page.locator('.cinema-screen').waitFor({timeout:10000});
    check(await page.locator('.cinema-screen').count()===1,'Resume did not open cinematic');
    await page.locator('#cinemaSkip').click();
          check((await page.locator('.story-hero h2').innerText())===itinerary[8].title,
            'Campaign resume opened the wrong chapter after reload');
        });
      }
    }
    await audit('Epilogue honors destroy-protocol choice after all 150 practical exercises',async()=>{
      await page.locator('#storyNext').click();
      check((await page.locator('#storyEnding').getAttribute('data-story-ending'))==='rupture',
        'Epilogue ignored the last chapter choice to destroy SÉPULCRE');
      const completed=await page.evaluate(()=>{
        const Story=window.StoryCampaign,c=Story.build(window.CARDS);
        const s=Story.clean(JSON.parse(localStorage.getItem('septgigs.storyCindersV1')),c);
        return {chapters:s.complete.length,read:Object.values(s.steps).filter(x=>x===2).length,
          applied:Object.values(s.practices).filter(Boolean).length,combos:s.combos.length,
          choices:Object.keys(s.choices).length,lastChoice:s.choices.sepulcre};
      });
      check(completed.chapters===15&&completed.read===150&&completed.applied===150&&
        completed.combos===15&&completed.choices===15,
        'Story ended without mastering all card dossier and tactical steps');
      await picture(page,'story-finale-rupture');
      await page.reload({waitUntil:'domcontentloaded'});
      check((await page.locator('.hub-story-meter').getAttribute('aria-valuenow'))==='100',
        '100% story progress lost after game relaunch');
      await page.locator('.hub-story-hero [data-nav="story"]').click();
      await page.locator('#storyEnding').waitFor({timeout:10000});
      check((await page.locator('#storyEnding').getAttribute('data-story-ending'))==='rupture',
        'Final ending did not persist after reload');
    });
    await audit('Other final ending remains available in deterministic state validation',async()=>{
      const outcome=await page.evaluate(()=>{
        const Story=window.StoryCampaign,chapters=Story.build(window.CARDS);
        const state=Story.clean(JSON.parse(localStorage.getItem('septgigs.storyCindersV1')),chapters);
        const rerouted=Story.choose(chapters,state,chapters.at(-1).id,1);
        const ending=Story.ending(chapters,rerouted);
        return {code:ending?.code,complete:rerouted.complete.length};
      });
      check(outcome.code==='transparence'&&outcome.complete===15,'Alternative finale is inconsistent');
    });
  }finally{await ctx.close();activePage=null;}
}
async function duelSmoke(){
  const ctx=await browser.newContext({baseURL:base,viewport:{width:390,height:844},isMobile:true,hasTouch:true,
    reducedMotion:'reduce',locale:'fr-FR'});
  const page=await ctx.newPage();activePage=page;pageErrors(page,'duel-smoke');
  try{
    await page.goto('/index.html',{waitUntil:'domcontentloaded'});
    await page.locator('#storyContinue').click();
    await page.locator('.cinema-screen').waitFor({timeout:10000});
    check(await page.locator('.cinema-screen').count()===1,'Resume did not open cinematic');
    await page.locator('#cinemaSkip').click();
    await page.locator('#storyDuel').click();
    check(await page.locator('.cinema-screen').count()===1,'Pre-duel scene not presented');
    await page.locator('#cinemaSkip').click();
    await page.locator('.board').waitFor({timeout:18000});
    const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('septgigs.storyCindersV1')||'{}'));
    check(!state.duels?.length,'Launching a duel incorrectly awarded a real victory');
    await picture(page,'real-duel-launched');
  }finally{await ctx.close();activePage=null;}
}
let base='';
async function main(){
  check(fs.existsSync(path.join(root,'index.html')),'Cannot find generated PRIME 2.8.5 runtime');
  fs.mkdirSync(out,{recursive:true});
  server=http.createServer((req,res)=>{
    let reqPath;try{reqPath=decodeURIComponent(new URL(req.url,'http://local').pathname);}catch(_){res.writeHead(400);return res.end();}
    const loc=path.resolve(root,'.'+reqPath);
    if(!loc.startsWith(root+path.sep)||!fs.existsSync(loc)||!fs.statSync(loc).isFile()){
      res.writeHead(404);return res.end();
    }
    res.writeHead(200,{'Content-Type':loc.endsWith('.html')?'text/html;charset=utf-8':
      loc.endsWith('.js')?'application/javascript':'application/octet-stream'});
    fs.createReadStream(loc).pipe(res);
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
  base='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true});
  for(const [w,h,m,label] of [[320,640,true,'small320'],[390,844,true,'phone390'],
      [768,1024,true,'tablet768'],[1280,800,false,'desktop1280']])
    await audit('Responsive cinematic home '+label,()=>initialViewport(w,h,m,label));
  await fullWalkthrough();
  await audit('Starting a real optional duel does not fake a victory',duelSmoke);
}
(async()=>{
  try{await main();}catch(e){if(!report.failures.length)report.failures.push({stage,reason:String(e.stack||e)});}
  finally{
    try{await browser?.close()}catch(_){}
    try{server?.close()}catch(_){}
    report.finishedAt=new Date().toISOString();
    report.metrics={passed:report.tests.filter(x=>x.status==='PASS').length,
      failed:report.tests.filter(x=>x.status==='FAIL').length,
      completedChapters:report.chapters.length,realCardQuizzes:report.actions,
      errors:report.failures.length};
    fs.mkdirSync(out,{recursive:true});
    fs.writeFileSync(path.join(out,'story-full-audit.json'),JSON.stringify(report,null,2));
    let md='# Campagne PRIME 2.8.5 — audit complet\n\n';
    md+='Scénarios réussis : '+report.metrics.passed+' · Échecs : '+report.metrics.failed+
      ' · Chapitres parcourus via UI : '+report.metrics.completedChapters+'/15\n\n';
    for(const t of report.tests)md+='- '+(t.status==='PASS'?'✓':'✕')+' '+t.name+'\n';
    for(const x of report.failures)md+='\n## Échec '+x.stage+'\n\n'+x.reason+'\n';
    md+='\n## Limites\n'+report.limits.map(x=>'- '+x).join('\n')+'\n';
    fs.writeFileSync(path.join(out,'story-full-audit.md'),md);
    process.stdout.write(JSON.stringify({suite:report.suite,status:report.failures.length?'FAIL':'PASS',
      metrics:report.metrics,failures:report.failures.slice(0,8)},null,2)+'\n');
    if(report.failures.length)process.exitCode=1;
  }
})();
