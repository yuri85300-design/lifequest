'use strict';
/* Deck diagnosis + guided improvement: a deliberately BAD legal deck must be flagged for the right reasons,
 * the proposed swaps must keep it legal, and the held-out validation must show the improvement (reported honestly). */
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const ctx={console,performance,Date,Math,setTimeout,clearTimeout,structuredClone,setImmediate};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','..','native','engine.js'),'utf8')+'\nglobalThis.__A={Game,CARDS,FastPolicy,presetDecks,validateDeck,NightmareForge:globalThis.NightmareForge,DeckPlanAI:globalThis.DeckPlanAI};',ctx);
const E=ctx.__A,{CARDS,presetDecks,validateDeck,NightmareForge:F}=E;
const A=require('./deck_analysis.cjs')(E);
const out={checks:{}};const ok=(k,v,i)=>{out.checks[k]=v?'PASS':'FAIL';if(i!==undefined)out[k]=i;};
(async()=>{
  const P=presetDecks(7),legends=P.rockers.legends;
  // bad deck: the most expensive legal cards, 3 copies each
  const pool=F.cardPool(legends).sort((a,b)=>(CARDS[b].cost||0)-(CARDS[a].cost||0));
  const main=[];for(const id of pool){for(let k=0;k<3&&main.length<40;k++)main.push(id);}
  const bad={legends,main};
  ok('badDeckIsLegal',validateDeck(bad).length===0,validateDeck(bad));
  const t0=Date.now();
  const a=await A.analyze(bad,{perOpp:12});
  out.analyzeMs=Date.now()-t0;
  ok('analysisProducedWeaknesses',a.legal&&a.weaknesses.length>=2,a.weaknesses);
  ok('flagsExpensiveCurve',a.structure.warnings.some(w=>w.code==='curve'||w.code==='top'||w.code==='early'),a.structure.warnings.map(w=>w.code));
  ok('openingOddsAreProbabilities',a.structure.opening.noEarly>=0&&a.structure.opening.noEarly<=1&&Math.abs(a.structure.opening.noEarly+a.structure.opening.atLeastOneEarly-1)<1e-9,a.structure.opening);
  ok('tenMatchupsMeasured',a.matchups.length===10&&a.matchups.every(m=>m.n>=8),a.matchups.map(m=>m.key+':'+m.rate));
  ok('weakCardsIdentified',a.weakCards.length>=1,a.weakCards.slice(0,3).map(c=>c.name+' — '+c.why.join('; ')));
  const good=await A.analyze({legends,main:P.rockers.main},{perOpp:12});
  ok('presetDeckHasFewerStructuralWarnings',good.structure.warnings.length<=a.structure.warnings.length,{bad:a.structure.warnings.length,good:good.structure.warnings.length});
  ok('presetDeckBeatsBadDeck',good.overall.rate>a.overall.rate,{bad:a.overall.rate,good:good.overall.rate});
  const t1=Date.now();
  const r=await A.improve(bad,a,{seed:5,valGames:24});
  out.improveMs=Date.now()-t1;
  ok('swapsProposed',r.swaps.length>=1&&r.swaps.length<=10,r.swaps.map(s=>s.outName+' → '+s.inName+' (+'+s.searchGain+')'));
  ok('improvedDeckStillLegal',validateDeck(r.deck).length===0&&r.deck.main.length===bad.main.length);
  const d=F.diff(bad,r.deck);ok('onlyTheProposedCardsChanged',d.removed.length<=10&&d.added.length<=10,{removed:d.removed.length,added:d.added.length});
  ok('validationReportedHonestly',r.validation&&typeof r.validation.z==='number'&&['confirmée','probable','faible (non prouvée)','non confirmée'].includes(r.validation.verdict),r.validation);
  ok('improvementMeasuredOnFreshDeals',r.validation.after>r.validation.before,r.validation);
  out.status=Object.values(out.checks).every(v=>v==='PASS')?'PASS':'FAIL';
  console.log(JSON.stringify(out,null,1));process.exitCode=out.status==='PASS'?0:1;
})().catch(e=>{console.error(e);process.exit(2);});
