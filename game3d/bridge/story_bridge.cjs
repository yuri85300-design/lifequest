'use strict';
/* PRIME 3D — campaign "NIGHT CITY : LES CENDRES DU SIGNAL" served from the SAME story module as the mobile game.
 * The module (chapters, quizzes, progression rules, endings) is read out of the published runtime, so the 3D client can
 * never disagree with the mobile game about what unlocks a chapter. State lives in the client; every call is pure. */
const fs=require('fs'),vm=require('vm'),path=require('path');
function runtimePath(){
  const nat=path.join(__dirname,'..','..','native');
  try{const v=JSON.parse(fs.readFileSync(path.join(__dirname,'..','..','updates','latest.json'),'utf8')).version;
    const f=path.join(nat,'prime_v'+v.replace(/\./g,'')+'_runtime.html');if(fs.existsSync(f))return f;}catch(_){}
  const all=fs.readdirSync(nat).map(f=>/^prime_v(\d+)_runtime\.html$/.exec(f)).filter(Boolean).sort((a,b)=>+b[1]-+a[1]);
  return path.join(nat,all[0][0]);
}
function loadStory(){
  const html=fs.readFileSync(runtimePath(),'utf8');
  const mark=html.indexOf('const CHAPTERS=Object.freeze([');if(mark<0)throw Error('story module not found in runtime');
  const start=html.lastIndexOf('(function(root){',mark);
  const endTag="root.StoryCampaign=api;";const e1=html.indexOf(endTag,mark);
  const close="})(typeof window!=='undefined'?window:globalThis);";const end=html.indexOf(close,e1)+close.length;
  const ctx={console};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
  vm.runInContext(html.slice(start,end),ctx);return ctx.StoryCampaign;
}
module.exports=function makeStory(E){
  const S=loadStory(),CARDS=E.CARDS,chapters=S.build(CARDS);
  const presets=E.presetDecks(7);
  const LEVEL_FR={facile:'Facile',normal:'Normal',expert:'Expert'};
  const pack=(state)=>{
    const st=S.clean(state||{},chapters);
    return {state:st,
      chapters:chapters.map((c,i)=>({id:c.id,act:c.act,place:c.place,title:c.title,enemy:c.enemy,enemyName:presets[c.enemy]?.name||c.enemy,level:c.level,levelName:LEVEL_FR[c.level]||c.level,
        theme:c.theme,intro:c.intro,scene:c.scene,reveal:c.reveal,question:c.question,options:c.options,response:c.response,cards:c.cards,
        available:S.available(chapters,st,i),progress:S.progress(chapters,st,c.id)})),
      ending:S.ending(chapters,st),journal:S.consequenceJournal(chapters,st)};
  };
  const cardInfo=id=>{const d=CARDS[id];return {id,name:d.name,sub:d.sub,type:d.type,color:d.color,cost:d.cost,power:d.power,txt:d.txt,info:S.info(d)};};
  function op(m){
    let st=S.clean(m.state||{},chapters),extra={};
    switch(m.op){
      case 'init':break;
      case 'learn':{ // answer is checked HERE, never trusted from the client
        const q=S.quiz(CARDS[m.id],m.stage,CARDS);extra.correct=!!q&&m.answer===q.correct;
        if(extra.correct)st=S.advance(chapters,st,m.id,m.stage);break;}
      case 'practice':{const q=S.tacticalQuiz(CARDS[m.id]);const before=!!st.practices?.[m.id];st=S.practice(chapters,st,m.id,m.answer,CARDS);extra.correct=!!st.practices?.[m.id]&&(before||q&&q.correct===m.answer);break;}
      case 'choose':st=S.choose(chapters,st,m.id,m.option);break;
      case 'combo':extra.correct=m.answer===0;if(extra.correct)st=S.comboLearn(chapters,st,m.id);break;
      case 'seal':st=S.seal(chapters,st,m.id);break;
      case 'duel':st=S.duelResult(chapters,st,m.id,m.result);break;
      default:throw Error('unknown story op '+m.op);
    }
    return {...pack(st),...extra};
  }
  function quiz(m){const d=CARDS[m.id];const q=m.practice?S.tacticalQuiz(d):S.quiz(d,m.stage,CARDS);return {...q,card:cardInfo(m.id)};}
  function pair(m){const i=chapters.findIndex(c=>c.id===m.id);const p=S.chapterPair(chapters,i,CARDS);return p?{...p,a:cardInfo(p.a),b:cardInfo(p.b)}:null;}
  return {op,quiz,pair,cardInfo,chapters,S};
};
