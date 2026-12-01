'use strict';
/* PRIME 3D — authoritative rules bridge.
 * Runs the SAME audited engine as the mobile game (native/engine.js) and talks JSON lines on stdin/stdout,
 * so the 3D client (Godot) can never disagree with the rules. No rules live in the 3D client.
 *
 *  client -> bridge : {"cmd":"new","deck0":"rockers","deck1":"voodoo","seed":7}
 *                     {"cmd":"answer","id":N,"value":...}           (reply to an "ask")
 *                     {"cmd":"validate","deck":{legends:[],main:[]}}  -> {"ev":"valid","errors":[...]}
 *                     {"cmd":"analyze","deck":{...}} -> progress.. {"ev":"analysis"}   {"cmd":"improve","deck":{...}} -> {"ev":"improvement"}
 *                     {"cmd":"story","op":"init|advance|practice|choose|combo|seal|duel","state":{..},...} -> {"ev":"story",...}; story_quiz, story_pair
 *                     {"cmd":"cards"}                                (card catalogue)
 *  bridge -> client : {"ev":"ready"} {"ev":"cards","cards":{...}}
 *                     {"ev":"state","state":{...}}                    (after every ui event / before every ask)
 *                     {"ev":"log","msg":"..."}
 *                     {"ev":"ask","id":N,"kind":"main|react|choose|mulligan|die","title":..,"options":[{value,label,uid?,id?}]}
 *                     {"ev":"over","winner":0|1,"reason":".."}
 */
const fs=require('fs'),vm=require('vm'),path=require('path'),readline=require('readline');
const ctx={console:{log(){},error:console.error},performance,Date,Math,setTimeout,clearTimeout,structuredClone};
ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
const ENGINE=process.env.PRIME_ENGINE_PATH||path.join(__dirname,'..','..','native','engine.js');
vm.runInContext(fs.readFileSync(ENGINE,'utf8')+'\nglobalThis.__A={Game,GameOver,CARDS,FastPolicy,presetDecks,validateDeck,NightmareForge:globalThis.NightmareForge,DeckPlanAI:globalThis.DeckPlanAI,makeAI:globalThis.makeAI};',ctx);
const {Game,GameOver,CARDS,FastPolicy,presetDecks,validateDeck}=ctx.__A;
const analyzer=require('./deck_analysis.cjs')(ctx.__A);
const story=require('./story_bridge.cjs')(ctx.__A);
const send=o=>process.stdout.write(JSON.stringify(o)+'\n');
let game=null,askId=0;const pending=new Map();const HUMAN=0;

const inst=(g,u)=>({uid:u.uid,id:u.id,ready:u.ready,power:CARDS[u.id].type==='Unit'?safe(()=>g.power(u)):null,gear:(u.gear||[]).map(x=>({uid:x.uid,id:x.id})),lag:!!u.lag});
const safe=f=>{try{return f();}catch{return null;}};
function snapshot(g){
  const s=g.s;
  return {turn:s.turn,active:s.active,phase:s.phase,winner:s.winner,players:s.players.map((p,i)=>({
    name:p.name,deck:p.deck.length,trash:p.trash.length,
    hand:i===HUMAN?p.hand.map(c=>({uid:c.uid,id:c.id})):p.hand.map(()=>({uid:0,id:null})),
    field:p.field.map(u=>inst(g,u)),
    legends:p.legends.map(l=>({uid:l.uid,id:l.faceUp||i===HUMAN?l.id:null,faceUp:l.faceUp,ready:l.ready})),
    gigs:p.gigs.map(d=>({sides:d.sides,value:d.value})),
    eddies:{total:p.eddies.length,ready:p.eddies.filter(e=>e.ready).length}}))};
}
function label(g,a){
  const n=u=>{const x=g.byUid(u);return x?g.name(x):'?';};
  switch(a.type){
    case 'end':return 'Finir le tour';case 'call':return 'Appeler une Légende';
    case 'sell':return 'Vendre : '+n(a.uid);case 'play':return 'Jouer : '+n(a.uid);
    case 'attack':return 'Attaquer avec '+n(a.uid||a.unit)+(a.target?' → '+(a.target.kind==='unit'?n(a.target.uid):'Gig'):'');
    case 'block':return 'Bloquer avec '+n(a.uid);case 'pass':return 'Ne rien faire';
    default:return a.type+(a.uid?' : '+n(a.uid):'');
  }
}
function ask(g,kind,title,options,extra={}){
  return new Promise(res=>{const id=++askId;pending.set(id,res);
    send({ev:'state',state:snapshot(g)});send({ev:'ask',id,kind,title,options,...extra});});
}
const human={
  async mainAction(g,i,acts){const o=acts.map((a,k)=>({value:k,label:label(g,a),action:a,uid:a.uid||null,id:g.byUid(a.uid||-1)?.id||null}));
    const k=await ask(g,'main','Votre action',o);return acts[k]??{type:'end'};},
  async react(g,i,A,acts){const o=acts.map((a,k)=>({value:k,label:label(g,a),action:a,uid:a.uid||null}));
    const k=await ask(g,'react','Réaction',o);return acts[k]??{type:'pass'};},
  async choose(g,i,req){const o=req.options.map(x=>({value:x.value,label:x.label,desc:x.desc||'',id:x.card?.id||null,uid:x.card?.uid||null}));
    const v=await ask(g,'choose',req.title,o,{min:req.min,max:req.max});return Array.isArray(v)?v:[v];},
  async mulligan(g){const v=await ask(g,'mulligan','Remélanger votre main de départ ?',[{value:false,label:'Garder'},{value:true,label:'Remélanger'}]);return !!v;},
  dieScore(g,i,s){return s;},
};
async function startGame(msg){
  const P=presetDecks(msg.seed||7);const d0=msg.deck0obj||P[msg.deck0]||P[Object.keys(P)[0]],d1=msg.deck1obj||P[msg.deck1]||P[Object.keys(P)[1]];
  const errs=[validateDeck(d0),validateDeck(d1)].flat();if(errs.length)return send({ev:'error',msg:'Deck illégal : '+errs[0]});
  const aiSeat=ctx.__A.makeAI?ctx.__A.makeAI(msg.level||'normal'):FastPolicy;
  const humanSeat=msg.autopilot&&ctx.__A.makeAI?ctx.__A.makeAI(msg.autopilot===true?'expert':msg.autopilot):human;
  game=Game.create([d0,d1],[humanSeat,aiSeat],{seed:msg.seed||7,names:['Vous','IA'],hooks:{
    log(m){send({ev:'log',msg:String(m)});},
    async ui(evt,data){send({ev:'state',state:snapshot(game)});const src=data?.inst||data?.c||data?.u||data?.b||null,tg=data?.t||(data?.target&&data.target.kind==='unit'?game.byUid(data.target.uid):null)||null;
      send({ev:'fx',name:evt,data:{p:data?.p,uid:src?.uid||null,id:src?.id||null,tuid:tg?.uid||null,targetKind:data?.target?.kind||null,
        pu:data?.pu??null,pt:data?.pt??null,die:data?.die?{sides:data.die.sides,value:data.die.value}:null}});}}});
  try{await game.run();send({ev:'state',state:snapshot(game)});send({ev:'over',winner:game.s.winner,reason:game.s.winReason});}
  catch(e){if(e instanceof GameOver)send({ev:'over',winner:e.winner,reason:e.reason||e.message});else send({ev:'error',msg:String(e.stack||e).slice(0,400)});}
}
const rl=readline.createInterface({input:process.stdin});
rl.on('line',line=>{let m;try{m=JSON.parse(line);}catch{return send({ev:'error',msg:'bad json'});}
  if(m.cmd==='new')startGame(m);
  else if(m.cmd==='answer'){const r=pending.get(m.id);if(r){pending.delete(m.id);r(m.value);}}
  else if(m.cmd==='cards'){const out={};for(const[k,c]of Object.entries(CARDS))out[k]={name:c.name,sub:c.sub,type:c.type,color:c.color,cost:c.cost,power:c.power,ram:c.ram,txt:c.txt,tags:c.tags};send({ev:'cards',cards:out});}
  else if(m.cmd==='validate'){let errors=[];try{errors=validateDeck({legends:m.deck.legends||[],main:m.deck.main||[]});}catch(e){errors=[String(e.message||e)];}send({ev:'valid',errors});}
  else if(m.cmd==='analyze'){analyzer.analyze(m.deck,{progress:p=>send({ev:'progress',...p})}).then(a=>send({ev:'analysis',analysis:a})).catch(e=>send({ev:'error',msg:String(e.stack||e).slice(0,400)}));}
  else if(m.cmd==='improve'){(async()=>{const a=await analyzer.analyze(m.deck,{progress:p=>send({ev:'progress',...p})});const r=await analyzer.improve(m.deck,a,{progress:p=>send({ev:'progress',...p})});send({ev:'improvement',analysis:a,improvement:r});})().catch(e=>send({ev:'error',msg:String(e.stack||e).slice(0,400)}));}
  else if(m.cmd==='pool'){const F=ctx.__A.NightmareForge;send({ev:'pool',ids:F.cardPool(m.legends||[])});}
  else if(m.cmd==='preset'){const P=presetDecks(7);const d=P[m.key];send({ev:'preset',key:m.key,deck:d?{legends:d.legends,main:d.main,name:d.name}:null});}
  else if(m.cmd==='story'){try{send({ev:'story',...story.op(m)});}catch(e){send({ev:'error',msg:String(e.stack||e).slice(0,300)});}}
  else if(m.cmd==='story_quiz'){try{send({ev:'story_quiz',quiz:story.quiz(m)});}catch(e){send({ev:'error',msg:String(e.stack||e).slice(0,300)});}}
  else if(m.cmd==='story_pair'){try{send({ev:'story_pair',pair:story.pair(m)});}catch(e){send({ev:'error',msg:String(e.stack||e).slice(0,300)});}}
  else if(m.cmd==='decks'){const P=presetDecks(7);send({ev:'decks',decks:Object.fromEntries(Object.entries(P).map(([k,d])=>[k,{name:d.name}]))});}
});
send({ev:'ready'});
