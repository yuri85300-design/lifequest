'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),{performance}=require('perf_hooks');
const root=process.argv[2]||'/tmp/prime-ota';
const html=fs.readFileSync(root+'/index.html','utf8'),engine=fs.readFileSync(root+'/engine.js','utf8');
const start=html.indexOf('/* 2.8.8: journal public'),end=html.indexOf('const GameArchive = {',start);
assert(start>=0&&end>start);
const ctx={console,performance,Date,Math,setTimeout,clearTimeout,structuredClone};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
const setup='const PRESETS=presetDecks();const S={game:null,sheet:null,brain:{weights:AdaptiveAI.BASE.slice(),rulesHash:"audit"},training:false,learningEnabled:true,forgeAuto:true,forgeCancel:false};const NightmareAuto={running:false};const memory=new Map();const store={get(k,d){return memory.has(k)?structuredClone(memory.get(k)):d;},set(k,v){memory.set(k,structuredClone(v));return true;}};const app={querySelector(){return null;}};const toast=()=>{};const forgeSeed=()=>197873;const journalEvolutionText=()=>"";window.AIPlanChampion=()=>DeckPlanAI.INITIAL;';
async function audit(){
 const checks={};let g;
 const d=Object.values(PRESETS).find(x=>validateDeck(x).length===0);
 const hooks={ui:async(ev,data)=>ActionLedger.event(g,ev,data)};
 g=Game.create([d,d],[FastPolicy,FastPolicy],{seed:117,hooks});ActionLedger.attach(g);
 const p=g.P(1);g.s.active=1;g.s.first=1;g.s.phase='main';g.s.turn=1;p.legends.forEach((l,k)=>l.ready=k===2);
 const sellId=Object.keys(CARDS).find(k=>CARDS[k].sell&&CARDS[k].type!=='Legend');
 const sale=g.newInst(sellId,1),sale2=g.newInst(sellId,1),u=g.newInst('ruthless-lowlife',1),v=g.newInst('chrome-fang',1);
 p.hand=[sale,sale2,u,v];
 await g.doAction(1,{type:'sell',uid:sale.uid});await g.doAction(1,{type:'sell',uid:sale2.uid});
 if(p.eddies.length!==1||g.avail(1)!==2)throw Error('sale limit or budget');
 await g.doAction(1,{type:'play',uid:u.uid});
 if(g.avail(1)!==0||p.field.length!==1)throw Error('first payment');
 await g.doAction(1,{type:'play',uid:v.uid});
 if(p.field.length!==1||g.avail(1)!==0)throw Error('overspend');
 const rejected=g.s.actionLedger.find(x=>x.kind==='payment'&&!x.accepted);
 if(!rejected||rejected.cost!==5)throw Error('missing rejected payment');
 const paid=g.s.actionLedger.find(x=>x.kind==='payment'&&x.accepted);
 if(paid.cost!==2||paid.sources.length!==2||paid.sources.some(x=>x.kind==='legend'&&x.card!==null))throw Error('payment or hidden legend leak');
 checks.payment='PASS';checks.hiddenLegend='PASS';
 const cloned=g.clone([FastPolicy,FastPolicy]);if(cloned.s.actionLedger?.length||!g.s.actionLedger.length)throw Error('clone history');checks.cloneIsolation='PASS';
 const restored=new Game(structuredClone(g.s),[FastPolicy,FastPolicy],hooks);ActionLedger.attach(restored);
 if(restored.s.actionLedger.length!==g.s.actionLedger.length)throw Error('restore');
 ActionLedger.finish(g,{winner:0,reason:'audit'});ActionLedger.finish(g,{winner:0,reason:'audit duplicate'});
 if(ActionLedger.history().length!==1||ActionLedger.summaries().length!==1)throw Error('duplicate archive');
 ActionLedger.finish(restored,{winner:0,reason:'resume duplicate'});
 if(ActionLedger.history().length!==1)throw Error('duplicate after resume');
 checks.persistence='PASS';
 const base=AdaptiveAI.BASE,candidate=ActionLedger.candidate(base,[{winner:0,missed:2,ends:3,empty:1,lost:3,stolen:0,idle:1,rejected:0}]);
 if(!candidate||candidate[0]<=base[0]||candidate[5]<=base[5]||base[0]!==1)throw Error('candidate');
 if(ActionLedger.candidate(base,[{winner:1}])!==null)throw Error('unnecessary evolution');
 checks.candidate='PASS';
 let completed=0,payments=0;
 for(let i=0;i<12;i++){
  g=Game.create([d,d],[FastPolicy,FastPolicy],{seed:891+i,hooks});ActionLedger.attach(g);
  const result=await g.run(94);
  if(result.status==='incomplete')continue;
  completed++;
  for(const row of g.s.actionLedger.filter(x=>x.kind==='payment'&&x.accepted)){
    if(row.cost>row.eligible||row.sources.length!==row.cost)throw Error('invalid recorded payment');
    payments++;
  }
  ActionLedger.finish(g,result);
 }
 if(completed<8||payments===0)throw Error('insufficient completed matches');
 checks.realDuels=completed;checks.payments=payments;
 store.set('actionStatsV288',Array.from({length:3},(_,i)=>({id:'fixture'+i,winner:0,ends:5,missed:2,empty:2,lost:5,stolen:1,idle:3,rejected:0})));
 await JournalEvolution.run();
 const report=store.get('journalEvolutionV288',null);
 if(!report||report.done!==200||!['adopted','retained'].includes(report.status))throw Error('validation failed '+JSON.stringify(report));
 if(report.status==='adopted'&&(report.incomplete!==0||report.rate<.58||report.z<2))throw Error('unsafe adoption');
 if(report.status==='retained'&&S.brain.weights.some((x,i)=>x!==base[i]))throw Error('champion overwritten');
 checks.validation=report;return checks;
}
vm.runInContext([engine,setup,html.slice(start,end),'globalThis.audit='+audit.toString()].join('\n'),ctx);
ctx.audit().then(checks=>console.log(JSON.stringify({status:'PASS',...checks}))).catch(e=>{console.error(e);process.exitCode=1;});
