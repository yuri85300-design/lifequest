'use strict';
/* PRIME 3D — deck diagnosis + guided improvement, on top of the audited engine (no rules of its own).
 *  analyze(deck)  : structure (curve, types, early plays), opening-hand odds (exact), simulated record against the 10 preset
 *                   decks (both seats), per-card diagnostics (stuck in hand, impact on wins) -> weaknesses in plain French.
 *  improve(deck)  : proposes up to 3 swaps for the weakest cards, searched on the worst matchups, then re-validated on fresh deals
 *                   the search never saw. The verdict is reported honestly (z-score), never forced.
 */
module.exports=function makeAnalyzer(E){
  const {Game,CARDS,NightmareForge:F,DeckPlanAI,FastPolicy,presetDecks,validateDeck}=E;
  const policy=DeckPlanAI&&DeckPlanAI.makePolicy?DeckPlanAI.makePolicy(null,DeckPlanAI.INITIAL):FastPolicy;
  const yieldLoop=()=>new Promise(r=>setImmediate(r));
  const TYPE_FR={Unit:'Unités',Gear:'Équipements',Event:'Événements',Gig:'Gigs'};
  const cost=id=>CARDS[id].cost??0;
  const counts=l=>l.reduce((o,id)=>(o[id]=(o[id]||0)+1,o),{});

  // exact P(at least k "good" cards in a 6-card hand) from N cards containing E good ones
  const comb=(n,k)=>{if(k<0||k>n)return 0;let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return r;};
  const pAtLeast=(N,E,k,hand=6)=>{let p=0;for(let j=k;j<=Math.min(E,hand);j++)p+=comb(E,j)*comb(N-E,hand-j)/comb(N,hand);return p;};

  function structure(deck){
    const main=deck.main,N=main.length,byType={},curve=Array(9).fill(0);
    for(const id of main){const t=CARDS[id].type;byType[t]=(byType[t]||0)+1;curve[Math.min(8,cost(id))]++;}
    const early=main.filter(id=>cost(id)<=2).length,units=byType.Unit||0;
    const avg=main.reduce((s,id)=>s+cost(id),0)/Math.max(1,N);
    const warnings=[];
    if(N<40)warnings.push({code:'size',text:`Le deck n'a que ${N} cartes (minimum 40).`});
    if(early<Math.round(N*0.25))warnings.push({code:'early',text:`Seulement ${early} cartes à coût 0-2 : démarrage lent, risque de ne rien jouer aux premiers tours.`});
    if(units<Math.round(N*0.35))warnings.push({code:'units',text:`Seulement ${units} Unités : peu de pression sur le plateau et peu de défenseurs.`});
    if(avg>4.3)warnings.push({code:'curve',text:`Coût moyen élevé (${avg.toFixed(1)}) : la main se bloque faute d'€$.`});
    const top=curve.slice(6).reduce((a,b)=>a+b,0);
    if(top>Math.round(N*0.2))warnings.push({code:'top',text:`${top} cartes à coût 6 ou plus : trop de cartes chères.`});
    const c=counts(main),singles=Object.values(c).filter(n=>n===1).length;
    if(singles>Math.round(N*0.5))warnings.push({code:'consistency',text:`${singles} cartes en un seul exemplaire : le deck manque de régularité (jouez plutôt 2-3 copies des meilleures).`});
    return {size:N,byType:Object.fromEntries(Object.entries(byType).map(([k,v])=>[TYPE_FR[k]||k,v])),curve,early,units,avgCost:+avg.toFixed(2),warnings,
      opening:{atLeastOneEarly:+pAtLeast(N,early,1).toFixed(3),atLeastTwoEarly:+pAtLeast(N,early,2).toFixed(3),noEarly:+(1-pAtLeast(N,early,1)).toFixed(3)}};
  }

  async function play(deck,opp,seat,seed){
    const decks=seat===0?[deck,opp]:[opp,deck];
    const g=Game.create(decks,[policy,policy],{seed,hooks:{sim:true}});
    const r=await g.run(90);
    if(!r||r.status==='incomplete'||r.winner==null)return null;
    return {g,win:r.winner<0?.5:(r.winner===seat?1:0)};
  }
  const opponents=()=>Object.entries(presetDecks(7)).map(([k,d])=>({key:k,name:d.name,deck:d}));

  async function record(deck,opps,perOpp,seedBase,onGame){
    const res=[];let done=0;
    for(let o=0;o<opps.length;o++){let pts=0,n=0;
      for(let k=0;k<perOpp;k++){const seat=k%2,seed=(seedBase+o*7919+k*104729)|0;
        const r=await play(deck,opps[o].deck,seat,seed);done++;if(done%6===0)await yieldLoop();
        if(!r)continue;pts+=r.win;n++;if(onGame)onGame(r,seat,opps[o]);}
      res.push({key:opps[o].key,name:opps[o].name,rate:n?pts/n:0,n});}
    return res;
  }
  const overall=rs=>{let p=0,n=0;for(const r of rs){p+=r.rate*r.n;n+=r.n;}return {rate:n?p/n:0,n};};

  async function analyze(deck,o={}){
    const errors=validateDeck({legends:deck.legends||[],main:deck.main||[]});
    const st=structure(deck);
    if(errors.length)return {legal:false,errors,structure:st};
    const per=o.perOpp??16,opps=opponents();
    const card={};                // id -> stats
    const track=(r,seat)=>{
      const p=r.g.s.players[seat],seen=new Set();
      const bump=(inst,zone)=>{if(!inst||seen.has(inst.uid))return;seen.add(inst.uid);
        const s=card[inst.id]||(card[inst.id]={copies:0,drawn:0,hand:0,used:0,sold:0,winsDrawn:0,gamesDrawn:0});
        if(!deck.main.includes(inst.id))return;
        s.copies++;if(zone!=='deck'){s.drawn++;s.gamesDrawn++;s.winsDrawn+=r.win;}
        if(zone==='hand')s.hand++;else if(zone==='sold')s.sold++;else if(zone==='used')s.used++;};
      for(const c of p.deck)bump(c,'deck');for(const c of p.hand)bump(c,'hand');
      for(const c of p.trash)bump(c,'used');for(const c of p.removed||[])bump(c,'used');
      for(const u of p.field){bump(u,'used');for(const g of u.gear||[])bump(g,'used');}
      for(const e of p.eddies)bump(e.card,'sold');
    };
    if(o.progress)o.progress({phase:'analyse',pct:5});
    const rs=await record(deck,opps,per,o.seed??4242,(r,seat)=>track(r,seat));
    const ov=overall(rs);
    // per-card diagnosis
    const baseRate=ov.rate,avg=st.avgCost,rows=[];
    for(const id of Object.keys(counts(deck.main))){
      const s=card[id]||{copies:0,drawn:0,hand:0,used:0,sold:0,winsDrawn:0,gamesDrawn:0};
      const stuck=s.drawn?s.hand/s.drawn:0,impact=(s.winsDrawn-baseRate*s.gamesDrawn)/(s.gamesDrawn+12);
      const c=cost(id),penalty=0.02*Math.max(0,c-avg-1);
      const weak=0.5*stuck-3*impact+penalty;
      const why=[];
      if(stuck>=0.35&&s.drawn>=6)why.push(`reste en main dans ${Math.round(stuck*100)} % des parties où elle est piochée`);
      if(impact<=-0.03&&s.gamesDrawn>=12)why.push(`vous gagnez moins quand vous la piochez (${(impact*100).toFixed(0)} pts)`);
      if(c>=avg+2.5)why.push(`coût ${c} nettement au-dessus de la moyenne (${avg})`);
      rows.push({id,name:CARDS[id].name,sub:CARDS[id].sub||'',copies:counts(deck.main)[id],cost:CARDS[id].cost,drawn:s.drawn,stuck:+stuck.toFixed(2),impact:+impact.toFixed(3),weak:+weak.toFixed(3),why});
    }
    rows.sort((a,b)=>b.weak-a.weak);
    const weakCards=rows.filter(r=>r.why.length).slice(0,6);
    const sorted=rs.slice().sort((a,b)=>a.rate-b.rate);
    const weakMatchups=sorted.filter(r=>r.rate<0.45).slice(0,4);
    const weaknesses=[...st.warnings.map(w=>w.text)];
    for(const m of weakMatchups)weaknesses.push(`Difficile contre « ${m.name} » : ${Math.round(m.rate*100)} % de victoires.`);
    if(ov.rate<0.45)weaknesses.push(`Résultat global faible : ${Math.round(ov.rate*100)} % contre les 10 decks du jeu.`);
    if(!weaknesses.length)weaknesses.push('Aucune faiblesse majeure détectée : structure saine et bons résultats.');
    return {legal:true,errors:[],structure:st,overall:{rate:+ov.rate.toFixed(3),n:ov.n},matchups:rs.map(r=>({...r,rate:+r.rate.toFixed(3)})),weakCards,weakMatchups,weaknesses,perCard:rows.slice(0,14)};
  }

  const swapCard=(deck,out,inn)=>{const main=deck.main.slice();main.splice(main.indexOf(out),1);main.push(inn);return {legends:deck.legends.slice(),main};};

  async function improve(deck,analysis,o={}){
    const rand=F.rng32(o.seed??99);const opps=opponents();
    const a=analysis||await analyze(deck,o);
    if(!a.legal)return {improved:false,reason:'Deck illégal : corrigez-le d\'abord.',swaps:[]};
    const worst=(a.weakMatchups.length?a.weakMatchups:a.matchups.slice().sort((x,y)=>x.rate-y.rate).slice(0,4)).map(m=>opps.find(x=>x.key===m.key));
    const st=a.structure;
    const structural=st.warnings.some(w=>['early','curve','top'].includes(w.code));
    const searchGames=o.searchGames??10,maxSwaps=o.maxSwaps??(structural?10:6);
    const needEarly=st.warnings.some(w=>w.code==='early'),needUnits=st.warnings.some(w=>w.code==='units'),needCurve=st.warnings.some(w=>w.code==='curve'||w.code==='top');
    const searchRate=async(d,seedBase)=>overall(await record(d,worst,searchGames,seedBase,null)).rate;
    let cur={legends:deck.legends.slice(),main:deck.main.slice()},swaps=[];
    const weakIds=[...new Set(a.perCard.slice(0,maxSwaps).map(r=>r.id))].slice(0,maxSwaps);
    let step=0;
    for(const out of weakIds){
      if(!cur.main.includes(out))continue;
      step++;if(o.progress)o.progress({phase:'recherche',pct:Math.min(80,25+step*10)});
      const pool=F.cardPool(cur.legends).filter(id=>(counts(cur.main)[id]||0)<3&&id!==out);
      const fixes=id=>(needEarly&&cost(id)<=2)||(needUnits&&CARDS[id].type==='Unit')||(needCurve&&cost(id)<=cost(out)-2);
      const score=id=>(fixes(id)?3:0)+(cost(id)<=cost(out)?.5:0)+rand();
      const cands=pool.sort((x,y)=>score(y)-score(x)).slice(0,o.candidates??8);
      const seedBase=(o.seed??99)*31+step*977;
      const base=await searchRate(cur,seedBase);
      let best=null;
      for(const c of cands){const d=swapCard(cur,out,c);if(!F.legal(d))continue;
        const r=await searchRate(d,seedBase);if(!best||r>best.rate)best={id:c,rate:r,deck:d};}
      if(best&&best.rate>=base+(fixes(best.id)?0:0.03)){swaps.push({out,in:best.id,outName:CARDS[out].name,inName:CARDS[best.id].name,searchGain:+(best.rate-base).toFixed(3),reason:fixes(best.id)?'corrige une faiblesse de structure détectée':cost(best.id)<cost(out)?'plus économique':CARDS[best.id].type===CARDS[out].type?'meilleur remplaçant de même type':'comble une faiblesse de structure'});cur=best.deck;}
    }
    if(!swaps.length)return {improved:false,reason:'Aucun échange ne bat clairement votre version actuelle : le deck est déjà cohérent pour ses cartes.',swaps:[],deck:deck};
    if(o.progress)o.progress({phase:'validation',pct:85});
    // held-out validation: fresh seeds, all 10 opponents, both seats
    const val=o.valGames??16,vs=(o.seed??99)*7919+13;
    const before=overall(await record(deck,opps,val,vs,null)),after=overall(await record(cur,opps,val,vs,null));
    const se=Math.sqrt(before.rate*(1-before.rate)/Math.max(1,before.n)+after.rate*(1-after.rate)/Math.max(1,after.n)),z=(after.rate-before.rate)/Math.max(1e-9,se);
    const verdict=z>=1.64?'confirmée':z>=1.0?'probable':after.rate>before.rate?'faible (non prouvée)':'non confirmée';
    return {improved:after.rate>before.rate&&z>=1.0,deck:cur,swaps,validation:{before:+before.rate.toFixed(3),after:+after.rate.toFixed(3),n:before.n,z:+z.toFixed(2),verdict}};
  }
  return {analyze,improve,structure};
};
