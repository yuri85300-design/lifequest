'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const code=fs.readFileSync(process.argv[2]+'/engine.js','utf8'),ctx={console,Date,Math,performance,setTimeout,clearTimeout,structuredClone};
ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
vm.runInContext(code+'\nglobalThis.Audit={Game,GameOver,FastPolicy,makeAI,presetDecks,DeckPlanAI};',ctx);
const {Game,GameOver,FastPolicy,makeAI,presetDecks,DeckPlanAI}=ctx.Audit;
const decks=presetDecks(),keys=['the-heist','voodoo','maelstrom','netrunners','embracing-power'];
async function main(){
 const results=[];
 for(let k=0;k<keys.length;k++)for(const seat of [0,1]){
  const policy=makeAI('normal'),decisions=[];
  const audited={...policy,async mainAction(g,i,acts){const start=performance.now(),a=await policy.mainAction(g,i,acts);assert(acts.some(x=>JSON.stringify(x)===JSON.stringify(a)));decisions.push(performance.now()-start);return a;},async react(g,i,A,acts){const a=await policy.react(g,i,A,acts);assert(acts.some(x=>JSON.stringify(x)===JSON.stringify(a)));return a;}};
  const a=decks[keys[k]],b=decks[keys[(k+2)%keys.length]];
  const enemy=k%2?DeckPlanAI.makePolicy(null,DeckPlanAI.INITIAL):FastPolicy;
  const g=Game.create(seat?[b,a]:[a,b],seat?[enemy,audited]:[audited,enemy],{seed:92571+k*7919,hooks:{sim:false}});
  const r=await g.run(85);
  assert(decisions.length>0);
  const complete=r instanceof GameOver&&g.s.phase==='over'&&r.winner===g.s.winner&&[-1,0,1].includes(r.winner);
  assert(complete||r?.status==='incomplete');
  const times=decisions.slice().sort((a,b)=>a-b);
  results.push({deck:keys[k],rival:keys[(k+2)%keys.length],seat,policy:k%2?'adaptive':'fast',outcome:!complete?'incomplete':r.winner===seat?'win':r.winner===-1?'draw':'loss',decisions:times.length,p95Ms:Math.round(times[Math.floor((times.length-1)*.95)])});
 }
 const completed=results.filter(x=>x.outcome!=='incomplete');assert(completed.length>0);
 console.log(JSON.stringify({status:'PASS',games:results.length,completed:completed.length,wins:completed.filter(x=>x.outcome==='win').length,losses:completed.filter(x=>x.outcome==='loss').length,draws:completed.filter(x=>x.outcome==='draw').length,results,scope:'Five archetypes and mirrored seats; diagnostic, not NIGHTMARE certification.'},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
