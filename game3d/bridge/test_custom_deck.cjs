'use strict';
/* A custom deck object sent with "new" is really the deck the human plays: every card drawn comes from it. */
const {spawn}=require('child_process');const path=require('path');
const p=spawn('node',[path.join(__dirname,'engine_bridge.cjs')]);const rl=require('readline').createInterface({input:p.stdout});
let deck=null,legends=null,done=false;
const fail=m=>{console.log('FAIL',m);p.kill();process.exit(1);};
rl.on('line',l=>{const m=JSON.parse(l);
  if(m.ev==='ready')p.stdin.write(JSON.stringify({cmd:'preset',key:'rockers'})+'\n');
  if(m.ev==='preset'){legends=m.deck.legends;p.stdin.write(JSON.stringify({cmd:'pool',legends})+'\n');}
  if(m.ev==='pool'){const ids=m.ids;deck={legends,main:[]};for(const id of ids)for(let k=0;k<3&&deck.main.length<40;k++)deck.main.push(id);
    p.stdin.write(JSON.stringify({cmd:'new',deck0obj:deck,deck1:'voodoo',seed:5})+'\n');}
  if(m.ev==='error')fail(m.msg);
  if(m.ev==='ask'&&!done){done=true;}
  if(m.ev==='state'&&!done&&m.state.players[0].hand.length){
    const hand=m.state.players[0].hand.map(c=>c.id),allowed=new Set(deck.main);
    const bad=hand.filter(id=>!allowed.has(id));
    if(bad.length)fail('hand contains cards outside the custom deck: '+bad.join(','));
    console.log('CUSTOM_DECK_IS_PLAYED hand='+hand.length+' all from custom deck, deckSize='+m.state.players[0].deck);done=true;p.kill();process.exit(0);}
});
setTimeout(()=>fail('timeout'),20000);
