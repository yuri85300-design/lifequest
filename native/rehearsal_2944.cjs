'use strict';
// Export a spoiler-light sampler from the shipped runtime. No update bridge, duel or player profile.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const [htmlPath,packDir,cardDir,output]=process.argv.slice(2);
const source=fs.readFileSync(htmlPath,'utf8');
function slice(left,right,origin=source){
  const i=origin.indexOf(left),j=origin.indexOf(right,i+left.length);
  assert(i>=0&&j>i,left);return origin.slice(i,j);
}
const content=Buffer.concat(['01','02'].map(n=>fs.readFileSync(path.join(packDir,'prime-story-hq-'+n+'.bin'))));
assert.equal(crypto.createHash('sha256').update(content).digest('hex'),source.match(/const HQ_EXPECTED_SHA='(\w+)'/)[1]);
const uri=b=>'data:image/webp;base64,'+b.toString('base64');
const art={},archive=[];
for(let i=0;content.readUInt32LE(i)===0x04034b50;){
  const n=content.readUInt16LE(i+26),start=i+30+n+content.readUInt16LE(i+28),end=start+content.readUInt32LE(i+18);
  const [,id,file]=content.subarray(i+30,i+30+n).toString().split('/');
  const slot=file.split('.')[0];
  if(!['loss','win','pre_duel'].includes(slot))(art[id]||={})[slot]=uri(content.subarray(start,end));
  archive.push(slot);i=end;
}
assert.equal(archive.length,150);
const world={};world.window=world;
vm.runInNewContext(slice('<script>','/*\n * Original narrative campaign UI').slice(8),world);
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'engine.js'),'utf8')+';window.db=CARDS',world);
const chapters=world.StoryCampaign.CHAPTERS.map(({id,act,place,title,options,question})=>({id,act,place,title,options,question}));
assert(chapters.length===15&&chapters.every(c=>Object.keys(art[c.id]).length===7));
const practice=slice('function lesson44(c,index,ctx){','  const cinema=root.StoryCinema283.create(');
const cards={},pics={};
for(const [id,{name,cost,power,color,ram}] of Object.entries(world.db)){
  if(!practice.includes("'"+id+"'"))continue;
  cards[id]={name,cost,power,color,ram};
  if(cardDir!=='-')pics[id]=uri(fs.readFileSync(path.join(cardDir,id+'.webp')));
}
const client=slice('  const SPEAKER=','  const cleanText=')+'\n'+slice('function script43(c,index','  const api={VOICE,DISTRICTS,ACTS,makeModel')+practice;
const head=slice('<!DOCTYPE html>','</style></head>').replace(/<title>.*?<\/title>/,'<title>7 Gigs · Les Cendres du Signal · Aperçu des quinze défis</title>');
const css=`
#app:has(>.sampler){width:100%;max-width:none;background:#070a10}
.sampler{width:100%;height:100%;overflow:auto;color:#fff4ea;background:#080b12;font-family:var(--text);padding:0 0 max(20px,var(--safe-b))}
.sampler main{width:min(97%,820px);margin:0 auto;padding:10px 12px}
.sampler h1,.sampler h2{font-family:var(--disp);line-height:1.04;font-weight:400;text-wrap:balance;margin:8px 0}
.sampler h1{font-size:clamp(44px,9vw,74px);color:#fff2db}
.sampler h2{font-size:clamp(26px,6vw,36px)}
.sampler small{font-size:12px;letter-spacing:.11em;color:#ffbb97;font-weight:700}
.sampler p{font-size:16px;line-height:1.38;color:#dfdee6;margin:.5em 0}
.sampler .poster{background:linear-gradient(0deg,#080b12 2%,transparent 80%),var(--port42) center 59%/cover;display:flex;align-items:end;min-height:clamp(225px,39vh,460px)}
.sampler .poster main{padding-block-end:0;text-shadow:0 2px 6px #000}
.sampler .grid{margin:12px 0 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(158px,45%),1fr));gap:10px}
.sampler .cell{min-width:0;display:flex;flex-direction:column;text-align:left;background:#101823;color:#f9eee1;overflow:hidden;padding:0;border:1px solid #364053;border-radius:4px}
.sampler .cell img{width:100%;aspect-ratio:1.84;object-fit:cover}
.sampler .cell span{padding:9px;line-height:1.2;font-size:15px}
.sampler .cell small{display:block;color:#86e2d2;font-size:11px;margin-bottom:3px}
.sampler button{cursor:pointer}
.sampler button:is(:hover,:focus-visible){outline:2px solid #ffbd89;outline-offset:-2px}
.sampler .goto{border:1px solid #d79167;color:#1b1212;background:linear-gradient(115deg,#ffd698,#ffac78);display:block;text-align:center;width:100%;min-height:48px;font-size:17px;font-weight:750;border-radius:4px;padding:10px;margin:10px 0}
.sampler .minor{background:#121c27;border-color:#485766;color:#fff2e4}
.sampler .still{width:100%;max-height:min(37vh,320px);object-fit:cover}
.sampler .intro44{font-size:14px;color:#c1cbd9;line-height:1.42}
.sampler .nospoil{display:flex;align-items:center;justify-content:space-between;margin:25px 0 7px}
.sampler .nospoil b{color:#8fedde;font-variant-numeric:tabular-nums}
.sampler .bar{margin-top:var(--safe-t);display:flex;align-items:center;justify-content:space-between}
.sampler .bar button{font-weight:bold;font-size:15px;color:#ffe9cd;background:none;min-height:46px;padding:4px 0}
.sampler .act{max-width:640px;margin:auto}
@media (orientation:landscape) and (max-height:560px){
 .sampler .act{display:grid;grid-template-columns:35% minmax(0,1fr);gap:16px;max-width:960px}
 .sampler .act .still{max-height:65vh;position:sticky;top:10px}
}
`;
const bootstrap=`
const root=window,app=document.querySelector('#app'),PERSONAL_STORY_ART={},memory=Object.create(null),choices={};
const store={get:(k,v)=>memory[k]??v,set:(k,v)=>{memory[k]=v;return true},del:k=>delete memory[k]};
const mount=h=>app.innerHTML=h,esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const ctx={app,store,mount,esc,CARDS,cardArt:id=>pics[id]||null},cinema=create(ctx);
const num=i=>String(i+1).padStart(2,'0');
function solved(c){return !!memory['training44.'+c.id]}
function hub(){
  const score=chapters.filter(solved).length;
  mount('<section class="sampler"><div class="poster"><main><small>7 GIGS &nbsp; / &nbsp; APERÇU JOUABLE</small><h1>LES CENDRES<br>DU SIGNAL</h1></main></div><main><p>Trois coups dans une caisse vide. Ton numéro s’affiche. Tu décroches ?</p><button id="begin" class="goto">Entrer à Kabuki &nbsp; ›</button><p class="intro44">Essaie les choix du récit et les quinze défis. Les duels et ta sauvegarde restent dans PRIME. Le score de cet aperçu dure le temps de ta visite.</p><div class="nospoil"><small>DÉFIS EN ACCÈS LIBRE</small><b>'+score+' / 15</b></div><div class="grid">'+chapters.map((c,i)=>'<button class="cell" data-id="'+i+'"><img alt="" src="'+compact43[c.id].establish+'"><span><small>'+num(i)+(solved(c)?' · RÉUSSI':'')+'</small>'+esc(c.title)+'</span></button>').join('')+'</div></main></section>');
  app.querySelector('#begin').onclick=()=>play(0);
  app.querySelectorAll('.cell').forEach((el,i)=>el.onclick=()=>lesson(i,true));
}
function play(i,choice){
 const c=chapters[i],isIntro=choice===undefined;
 if(!isIntro)choices[c.id]=choice;
 const model=makeModel(c,i,isIntro?'intro':'inter',choice,{choices});
 cinema.run(model,{onDone:()=>isIntro?lesson(i,false):complete(i,choice),onExit:hub});
}
function screen(i,slot){
 const c=chapters[i];
 mount('<section class="sampler"><main><div class="bar"><button id="back">‹ Les défis</button><small>CHAPITRE '+num(i)+' / 15</small></div><div class="act"><img class="still" alt="" src="'+compact43[c.id][slot]+'"><div id="copy"></div></div></main></section>');
 app.querySelector('#back').onclick=hub;
 return app.querySelector('#copy');
}
function button(parent,label,fn,minor=false){
 const el=document.createElement('button');el.className='goto'+(minor?' minor':'');el.textContent=label;el.onclick=fn;parent.appendChild(el);return el;
}
function lesson(i,open){
 const c=chapters[i],content=screen(i,open?'lesson':'decision');
 content.innerHTML='<small>'+esc(c.place)+'</small><h2>'+esc(open?c.title:c.question)+'</h2>';
 if(!open)c.options.forEach((o,j)=>button(content,(j?'B   ':'A   ')+o,()=>play(i,j),true).dataset.choice=j);
 const test=lesson44(c,i,ctx);content.appendChild(test);
 if(open){
   button(content,'Voir la scène',()=>play(i),true);
   if(i<14)button(content,'Défi suivant  ›',()=>lesson(i+1,true));
   else button(content,'Voir mon score',hub);
   test.querySelector('#training44').click();
 }
}
function complete(i,choice){
 const c=chapters[i],content=screen(i,choice===1?'choice_b':'choice_a');
 content.innerHTML='<small>FIN DE L’EXTRAIT</small><h2>'+esc(c.title)+'</h2><p>Ton choix dans cet aperçu · '+esc(c.options[choice])+'</p><p class="intro44">Dans la campagne, c’est maintenant ton deck qui entre en jeu.</p>';
 if(!solved(c))button(content,'Essayer le défi',()=>lesson(i,true));
 if(i<14)button(content,'Scène suivante  ›',()=>play(i+1));
 button(content,'Explorer les défis',hub,true);
}
hub();
`;
const code='const chapters='+JSON.stringify(chapters)+',compact43='+JSON.stringify(art)+',CARDS='+JSON.stringify(cards)+',pics='+JSON.stringify(pics)+';\n'+client+bootstrap;
new vm.Script(code);
assert(!code.includes('</script>'));
fs.writeFileSync(output,head+css+'</style></head><body><div id="app"></div><script>\n'+code+'\n</script></body></html>');
console.log('SAMPLER',chapters.length,'chapters',Object.keys(pics).length,'card faces',fs.statSync(output).size,'bytes');
