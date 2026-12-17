'use strict';
// A 6-RAM, cost 9 card might never be offered in random play.
// Construct the position, then use the real action generator and payment code.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const ctx={console,performance,Date,Math,setTimeout,clearTimeout,structuredClone};
ctx.window=ctx;ctx.globalThis=ctx;
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'engine.js'),'utf8'),ctx);
async function run({Game,FastPolicy,autoDeck,validateDeck}){
  const id='adam-smasher-metal-over-meat';
  const deck=autoDeck(['dum-dum-maelstrom-triggerman','kerry-eurodyne-axe-attitude-audience','muamar-reyes-el-capita-n'],()=>.5);
  if(!deck.main.includes(id))deck.main[0]=id;
  assert.equal(validateDeck(deck).length,0);
  const g=Game.create([deck,deck],[FastPolicy,FastPolicy],{seed:741,hooks:{sim:true}});
  g.s.phase='main';
  function take(p,name){
    const i=p.deck.findIndex(c=>c.id===name);assert(i>=0);return p.deck.splice(i,1)[0];
  }
  const p=g.P(0),q=g.P(1),unit=take(p,id);p.hand.push(unit);
  for(const player of [p,q])player.field.push(take(player,'maelstrom-goons'));
  for(let i=0;i<6;i++){
    const c=p.deck.pop();p.eddies.push({ready:i!==5,uid:c.uid,card:c});
  }
  const play=()=>g.legalActions(0).find(a=>a.type==='play'&&a.uid===unit.uid);
  assert.equal(g.avail(0),8);assert(!play());
  p.eddies[5].ready=true;assert.equal(g.avail(0),9);assert(play());
  await g.doAction(0,play());
  assert.equal(g.avail(0),0);assert.equal(p.field.length,1);assert.equal(p.field[0],unit);
  assert.equal(q.field.length,0);
  for(const player of [p,q])assert(player.trash.some(c=>c.id==='maelstrom-goons'));
  console.log('PASS',id,'8/9 cost boundary, mixed payment, clears both fields except itself');
}
run(ctx).catch(e=>{console.error(e);process.exitCode=1;});
