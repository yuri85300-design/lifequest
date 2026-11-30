'use strict';
/* PRIME 2.9.2 — « Effet en attente » : le joueur doit lire quel effet est quoi.
 * 1. Mise en page : une option sans image ne doit pas tomber dans la colonne de 58 px (texte écrasé, capture joueur).
 * 2. Contenu : chaque effet affiche un nom français (pas « spent ») et le texte de la carte.
 * Usage: node pending_effects_292.cjs <built-dir> [index.html] */
const {chromium}=require('playwright');const path=require('path'),fs=require('fs');
const dir=path.resolve(process.argv[2]),file=process.argv[3]||'index.html';
const out={checks:{}};const ok=(k,v,i)=>{out.checks[k]=v?'PASS':'FAIL';if(i!==undefined)out[k]=i;};
(async()=>{
  const browser=await chromium.launch();
  for(const vp of [{width:390,height:844},{width:320,height:640}]){
    const page=await(await browser.newContext({viewport:vp,isMobile:true,hasTouch:true,locale:'fr-FR'})).newPage();
    const errors=[];page.on('pageerror',e=>errors.push(String(e).slice(0,200)));
    const url='file://'+path.join(dir,file);
    await page.route(url,r=>r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(path.join(dir,file),'utf8').replace('function render() {','window.__T={choiceSheet:(...a)=>choiceSheet(...a),Game,CARDS,presetDecks};function render() {')}));
    await page.goto(url,{waitUntil:'domcontentloaded'});await page.waitForSelector('.hub-home');
    // --- 1. layout, with the exact option shape the engine produces
    const m=await page.evaluate(()=>{
      const g={onField:()=>false,where:()=>null,P:()=>({gigs:[]}),controllerOf:()=>0};
      __T.choiceSheet(g,0,{title:'Effet en attente : choisissez le prochain à résoudre',min:1,max:1,options:[
        {label:'Plaque Faciale Zetatech — ÉPUISÉE',value:1,desc:'Quand cette unité est épuisée, piochez 1 carte.'},
        {label:'Evelyn Parker — Une Sirène Qui Cache Son Jeu — ATTAQUE',value:2,desc:'Quand elle attaque, ajustez un Gig de +1.'}]});
      const b=[...document.querySelectorAll('.sheet .choice-target')];
      return b.map(x=>{const t=x.querySelector('.t').getBoundingClientRect(),r=x.getBoundingClientRect();return {ratio:t.width/r.width,h:r.height,text:x.querySelector('.t').innerText};});
    });
    ok('textColumnWide_'+vp.width,m.length===2&&m.every(x=>x.ratio>0.6),m.map(x=>Math.round(x.ratio*100)/100));
    ok('descriptionShown_'+vp.width,/piochez 1 carte/.test(m[0].text)&&/ajustez un Gig/.test(m[1].text));
    ok('rowsNotTall_'+vp.width,m.every(x=>x.h<200),m.map(x=>Math.round(x.h)));
    // --- 2. content produced by the real engine
    const eng=await page.evaluate(async()=>{
      const ids=Object.keys(__T.CARDS).filter(k=>__T.CARDS[k].type==='Unit'&&__T.CARDS[k].on&&__T.CARDS[k].on.spent).slice(0,2);
      const P=__T.presetDecks(),d=P[Object.keys(P)[0]];
      const g=__T.Game.create([d,d],[async()=>null,async()=>null],{seed:7,hooks:{}});
      for(const id of ids){const u=g.newInst(id,0);g.P(0).field.push(u);}
      let seen=null;g.pickOne=async(i,title,options)=>{seen={title,options:options.map(o=>({label:o.label,desc:o.desc}))};return options[0].value;};
      try{await g.emit('spent',{p:0,inst:g.P(0).field[0]});}catch(e){}
      return {ids,seen};
    }).catch(e=>({err:String(e)}));
    if(vp.width===390){
      ok('realEngineAsksWithTwoEffects',!!(eng.seen&&eng.seen.options.length>=2),eng.err||eng.ids);
      const o=(eng.seen&&eng.seen.options)||[];
      ok('engineEventNamesAreFrench',o.length>0&&o.every(x=>!/ spent$/.test(x.label)&&/ — [A-ZÉÈ ]+$/.test(x.label)),o.map(x=>x.label));
      ok('engineGivesEffectText',o.length>0&&o.every(x=>x.desc&&x.desc.length>8),o.map(x=>(x.desc||'').slice(0,40)));
    }
    ok('noPageErrors_'+vp.width,errors.length===0,errors);
  }
  await browser.close();
  out.status=Object.values(out.checks).every(v=>v==='PASS')?'PASS':'FAIL';
  console.log(JSON.stringify(out,null,1));process.exitCode=out.status==='PASS'?0:1;
})().catch(e=>{console.error(e);process.exit(2);});
