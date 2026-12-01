'use strict';
/* The whole 15-chapter campaign through the bridge, with the rules of the mobile game:
 * wrong answers do not progress, a chapter cannot be sealed early, chapters unlock in order, a lost duel is never recorded,
 * a real won duel is, and the ending depends on the final choice. */
const {spawn}=require('child_process');const path=require('path');const assert=require('assert');
const p=spawn('node',[path.join(__dirname,'engine_bridge.cjs')]);const rl=require('readline').createInterface({input:p.stdout});
const waiters=[];rl.on('line',l=>{const m=JSON.parse(l);if(m.ev==='error')console.log('BRIDGE ERROR',m.msg);const i=waiters.findIndex(w=>w.ev===m.ev);if(i>=0)waiters.splice(i,1)[0].res(m);});
const ask=(cmd,ev)=>new Promise(res=>{waiters.push({ev,res});p.stdin.write(JSON.stringify(cmd)+'\n');});
const out={checks:{}};const ok=(k,v,i)=>{out.checks[k]=v?'PASS':'FAIL';if(i!==undefined)out[k]=i;};
(async()=>{
  const op=(state,o)=>ask({cmd:'story',state,...o},'story');
  let r=await op({},{op:'init'});let st=r.state;
  ok('fifteenChapters',r.chapters.length===15&&r.chapters.every(c=>c.cards.length>=8),r.chapters.map(c=>c.cards.length).join(','));
  ok('onlyFirstChapterUnlocked',r.chapters[0].available&&r.chapters.slice(1).every(c=>!c.available));
  const c0=r.chapters[0],card0=c0.cards[0];
  // wrong answer does not progress
  let q=(await ask({cmd:'story_quiz',id:card0,stage:0},'story_quiz')).quiz;
  r=await op(st,{op:'learn',id:card0,stage:0,answer:(q.correct+1)%q.options.length});
  ok('wrongAnswerDoesNotProgress',r.correct===false&&!r.state.steps[card0]);st=r.state;
  // cannot seal early
  r=await op(st,{op:'seal',id:c0.id});ok('cannotSealEarly',!r.state.complete.includes(c0.id));st=r.state;
  // a LOST duel is never recorded
  r=await op(st,{op:'duel',id:c0.id,result:{winner:1,status:'complete',reason:'defaite'}});ok('lostDuelNotRecorded',!r.state.duels.includes(c0.id));st=r.state;
  // full run
  let totalQuizzes=0;
  for(let i=0;i<15;i++){
    const ch=r.chapters[i];ok('chapter'+(i+1)+'Unlocked',ch.available);
    for(const id of ch.cards){
      for(const stage of [0,1]){q=(await ask({cmd:'story_quiz',id,stage},'story_quiz')).quiz;r=await op(st,{op:'learn',id,stage,answer:q.correct});st=r.state;totalQuizzes++;}
      q=(await ask({cmd:'story_quiz',id,practice:true},'story_quiz')).quiz;r=await op(st,{op:'practice',id,answer:q.correct});st=r.state;totalQuizzes++;
    }
    r=await op(st,{op:'combo',id:ch.id,answer:1});if(r.correct!==false||r.state.combos.includes(ch.id)){ok('wrongComboRejected_'+i,false);}st=r.state;
    r=await op(st,{op:'combo',id:ch.id,answer:0});st=r.state;
    r=await op(st,{op:'seal',id:ch.id});if(r.state.complete.includes(ch.id)){ok('sealWithoutChoiceRejected_'+i,false);}st=r.state;
    r=await op(st,{op:'choose',id:ch.id,option:i===14?1:i%2});st=r.state;
    r=await op(st,{op:'seal',id:ch.id});st=r.state;
    if(!r.state.complete.includes(ch.id)){ok('chapterSealed'+(i+1),false,r.chapters[i].progress);break;}
  }
  ok('allFifteenChaptersSealed',st.complete.length===15,st.complete.length);
  out.quizzesAnswered=totalQuizzes;
  ok('endingFollowsFinalChoice',r.ending&&r.ending.code==='transparence',r.ending&&r.ending.title);
  ok('decisionJournalHasFifteen',r.journal.length===15,r.journal.length);
  // a REAL duel win is recorded: chapter 1 vs its enemy, player on expert autopilot, a few seeds
  let won=null;
  for(let seed=1;seed<=8&&!won;seed++){
    const pr=new Promise(res=>{waiters.push({ev:'over',res});});
    p.stdin.write(JSON.stringify({cmd:'new',deck0:'rockers',deck1:c0.enemy,level:c0.level,seed,autopilot:'expert'})+'\n');
    const o=await pr;if(o.winner===0)won={seed,reason:o.reason};
  }
  ok('realDuelWonByPlayerAgainstChapterEnemy',!!won,won);
  if(won){r=await op({},{op:'duel',id:c0.id,result:{winner:0,status:'complete',reason:won.reason}});ok('wonDuelRecorded',r.state.duels.includes(c0.id));}
  out.status=Object.values(out.checks).every(v=>v==='PASS')?'PASS':'FAIL';
  console.log(JSON.stringify(out,null,1));p.kill();process.exit(out.status==='PASS'?0:1);
})().catch(e=>{console.error(e);p.kill();process.exit(2);});
setTimeout(()=>{console.error('TIMEOUT');p.kill();process.exit(3);},120000);
