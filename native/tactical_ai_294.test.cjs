'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
function load(dir){
 const code=fs.readFileSync(dir+'/engine.js','utf8'),ctx={console,Date,Math,performance,setTimeout,clearTimeout,structuredClone};
 ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
 vm.runInContext(code+'\nglobalThis.Audit={Game,GameOver,FastPolicy,makeAI,presetDecks};',ctx);
 return {code,...ctx.Audit};
}
const old=load(process.argv[2]),next=load(process.argv[3]);
const strip=s=>{const a=s.indexOf("function makeAI(level = 'normal')"),b=s.indexOf('// regroupe les actions',a);assert(a>=0&&b>a);return s.slice(0,a)+s.slice(b);};
assert.equal(strip(old.code),strip(next.code),'Only confrontation AI may change inside core');
assert.notEqual(old.code,next.code);
async function run(E){
 const decks=E.presetDecks(),results=[];
 for(const seat of [0,1]){
  const ai=E.makeAI('normal'),t=performance.now(),decisions=[];
  const wrap={...ai,async mainAction(g,i,acts){const start=performance.now(),a=await ai.mainAction(g,i,acts);assert(acts.some(x=>JSON.stringify(x)===JSON.stringify(a)));decisions.push(performance.now()-start);return a;},async react(g,i,A,acts){const a=await ai.react(g,i,A,acts);assert(acts.some(x=>JSON.stringify(x)===JSON.stringify(a)));return a;}};
  const mine=decks['the-heist'],enemy=decks['voodoo'];
  const g=E.Game.create(seat?[enemy,mine]:[mine,enemy],seat?[E.FastPolicy,wrap]:[wrap,E.FastPolicy],{seed:94371,hooks:{sim:false}});
  const r=await g.run(85);
  assert(decisions.length>0);
  assert(r?.status==='incomplete'||(r instanceof E.GameOver&&g.s.phase==='over'&&[-1,0,1].includes(r.winner)&&g.s.winner===r.winner));
  results.push({seat,outcome:r.status==='incomplete'?'incomplete':r.winner===seat?'win':r.winner===-1?'draw':'loss',decisions:decisions.length,meanMs:Math.round(decisions.reduce((a,b)=>a+b,0)/decisions.length),elapsedMs:Math.round(performance.now()-t)});
 }
 return results;
}
(async()=>{const previous=await run(old),candidate=await run(next);assert(candidate.some(x=>x.outcome!=='incomplete'));console.log(JSON.stringify({status:'PASS',rulesUnchanged:true,previous,candidate,scope:'Two mirrored games per version; diagnostic only, no statistical superiority claim.'},null,2));})().catch(e=>{console.error(e);process.exitCode=1;});
