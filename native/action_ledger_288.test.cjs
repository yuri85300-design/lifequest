'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),{performance}=require('perf_hooks');
const root=process.argv[2]||'/tmp/prime-ota';
const html=fs.readFileSync(root+'/index.html','utf8'),engine=fs.readFileSync(root+'/engine.js','utf8');
const start=html.indexOf('/* 2.8.8: journal public'),end=html.indexOf('const GameArchive = {',start);
assert(start>=0&&end>start);
const ctx={console,performance,Date,Math,setTimeout,clearTimeout,structuredClone};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
vm.runInContext(engine+'\n'+
'const PRESETS=presetDecks();const S={game:null,sheet:null,brain:{weights:AdaptiveAI.BASE.slice(),rulesHash:"audit"},training:false,learningEnabled:true,forgeAuto:true,forgeCancel:false};const NightmareAuto={running:false};const memory=new Map();const store={get(k,d){return memory.has(k)?structuredClone(memory.get(k)):d;},set(k,v){memory.set(k,structuredClone(v));return true;}};const app={querySelector(){return null;}};const toast=()=>{};const forgeSeed=()=>197873;const journalEvolutionText=()=>"";window.AIPlanChampion=()=>DeckPlanAI.INITIAL;\n'+
html.slice(start,end)+String.raw