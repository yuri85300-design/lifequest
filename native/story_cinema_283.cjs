'use strict';
/*
 * CINDERS CINEMA 2.8.3 — standalone 15-chapter visual novel cutscene engine.
 * No network, no paywall, no audio file dependency. Narrative never forges a duel result.
 * Art: original SVG rainy-neon city / holo portrait + official game card artwork.
 */
(function(root){
  const DISTRICTS=Object.freeze({
    Watson:{sky:'#142b57',glow:'#fd4598',accent:'#32dcf1',sign:'KABUKI',roof:36},
    'Little China':{sky:'#24374b',glow:'#ec6d3f',accent:'#6ce5e8',sign:'CHINA',roof:29},
    Heywood:{sky:'#39284b',glow:'#f2b55b',accent:'#60d7da',sign:'HEYWOOD',roof:30},
    'Santo Domingo':{sky:'#5a302f',glow:'#e6913f',accent:'#62d6e7',sign:'INDUSTRIAL',roof:33},
    Pacifica:{sky:'#233c53',glow:'#8e63e3',accent:'#67e3ef',sign:'PACIFICA',roof:35},
    Japantown:{sky:'#322554',glow:'#e541b0',accent:'#7eedff',sign:'JAPANTOWN',roof:35},
    Westbrook:{sky:'#182c59',glow:'#f85ac3',accent:'#72d8ff',sign:'WESTBROOK',roof:30},
    'City Center':{sky:'#202c53',glow:'#fdc06b',accent:'#43e6ff',sign:'CITY CENTER',roof:26},
    'Corpo Plaza':{sky:'#1a3549',glow:'#ff6d6d',accent:'#5ef7ec',sign:'ARASAKA',roof:32},
    Badlands:{sky:'#593947',glow:'#f3a961',accent:'#c0e9e5',sign:'BADLANDS',roof:34},
    'Rancho Coronado':{sky:'#443056',glow:'#e88cb0',accent:'#60e4e5',sign:'RANCHO',roof:32},
    Dogtown:{sky:'#442a40',glow:'#fd5476',accent:'#79e7f0',sign:'DOGTOWN',roof:33}
  });
  const VOICE=Object.freeze({
    MARA:{name:'MARA VEX',color:'#f1c271',className:'mara',card:'johnny-silverhand-rocking-renegade'},
    IRIS:{name:'IRIS',color:'#66eff0',className:'iris',card:'netwatch-netdriver'},
    KITE:{name:'KITE',color:'#e6b7ff',className:'kite',card:'jackie-welles'},
    VOSS:{name:'VOSS',color:'#ff838f',className:'voss',card:'yorinobu-arasaka'},
    SIGNAL:{name:'PROTOCOL SÉPULCRE',color:'#ff577e',className:'signal',card:'adam-smasher-ender-of-legends'}
  });
  const SPEAKER=['MARA','IRIS','KITE','MARA','IRIS','IRIS','MARA','KITE','IRIS','VOSS','KITE','IRIS','KITE','MARA','SIGNAL'];
  const ACTS=['CONTRAT','INFILTRATION','POURSUITE','DÉFENSE','RÉCUPÉRATION','NETRUN','EMBUSCADE','CONTRÔLE','NÉGOCIATION','INTRUSION','CONVOI','DÉCRYPTAGE','BRÈCHE','RÉVÉLATION','DÉCISION FINALE'];
  const cleanText=x=>String(x||'').replace(/<[^>]*>/g,'').slice(0,1500);
  const seedText=(c,index,phase,choice)=>{
    const speaker=SPEAKER[index]||'MARA';
    const code=index+1;
    if(phase==='intro')return [
      {who:'SYSTEM',text:'NIGHT CITY // CONNEXION ÉTABLIE · SECTEUR '+cleanText(c.place).toUpperCase()},
      {who:speaker,text:cleanText(c.intro)},
      {who:speaker,text:cleanText(c.scene)},
      {who:'SYSTEM',text:'OBJECTIF '+String(code).padStart(2,'0')+' : '+cleanText(c.theme)+'. Examine les preuves, puis choisis ta prochaine action.'}
    ];
    if(phase==='pre')return [
      {who:'SYSTEM',text:'ALERTE TACTIQUE // SIGNAL HOSTILE LOCALISÉ'},
      {who:speaker,text:'On a identifié un adversaire. Il ne cédera pas ses Gigs sans combattre.'},
      {who:speaker,text:'Objectif : '+cleanText(c.theme)+'. Vérifie ton deck, tes coûts et la fenêtre de réaction.'},
      {who:'SYSTEM',text:'Le combat utilisera le véritable moteur. Aucune victoire ne sera donnée automatiquement.'}
    ];
    const chose=choice===0||choice===1?cleanText(c.response[choice]):'Ton choix reste à faire.';
    if(phase==='win')return [
      {who:'SYSTEM',text:'DUEL TERMINÉ // VICTOIRE CONFIRMÉE PAR LE MOTEUR'},
      {who:speaker,text:'Les transmissions ennemies reculent. Tu as gagné ce terrain — pour le moment.'},
      {who:speaker,text:cleanText(c.reveal)},
      {who:'SYSTEM',text:'NOTE DE TERRAIN : '+chose}
    ];
    if(phase==='loss')return [
      {who:'SYSTEM',text:'DUEL TERMINÉ // OBJECTIF NON ATTEINT'},
      {who:speaker,text:'Le Signal nous a lus trop vite. On conserve les informations, mais pas la victoire.'},
      {who:speaker,text:'Rends ton deck plus solide, révise les cartes du chapitre et tente une nouvelle approche.'}
    ];
    return [
      {who:'SYSTEM',text:'TRANSMISSION INTERCEPTÉE · CHOIX ENREGISTRÉ'},
      {who:speaker,text:choice===0||choice===1?cleanText(c.response[choice]):'Un choix reste à faire.'},
      {who:speaker,text:'Cette décision modifiera le récit. Elle ne donne aucun avantage de règles et ne valide aucune victoire.'}
    ];
  };
  function district(place){
    return Object.entries(DISTRICTS).find(([name])=>String(place||'').toLowerCase().includes(name.toLowerCase()))?.[1]||DISTRICTS.Watson;
  }
  function svgCity(place,stage=0){
    const d=district(place),buildings=[...Array(14)].map((_,i)=>{
      const h=95+((i*71+stage*39)%190),x=i*50;
      return '<rect x="'+x+'" y="'+(410-h)+'" width="'+(33+(i*13%18))+'" height="'+h+'" fill="'+(i%2?'#08121d':'#101b31')+'" />'+
        [...Array(5)].map((_,j)=>'<rect x="'+(x+6+(j%2)*12)+'" y="'+(421-h+j*29)+'" width="5" height="11" fill="'+(j%3===0?d.glow:d.accent)+'" opacity="'+(0.23+(i%3)*.17)+'"/>').join('');
    }).join('');
    const rain=[...Array(65)].map((_,i)=>'<path d="M'+((i*97+stage*19)%700)+' '+((i*61)%440)+' l-12 34" stroke="#b1ddff" stroke-opacity="'+(.07+(i%5)*.027)+'" stroke-width="1.3"/>').join('');
    return '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Illustration de Night City, '+cleanText(place)+'" viewBox="0 0 700 470" preserveAspectRatio="xMidYMid slice">'+
      '<defs><linearGradient id="scene-sky" x1="0" y1="0" x2="1" y2="1"><stop stop-color="'+d.sky+'"/><stop offset="1" stop-color="#060b18"/></linearGradient>'+
      '<linearGradient id="scene-road" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#122b41"/><stop offset="1" stop-color="#09111e"/></linearGradient></defs>'+
      '<rect width="700" height="470" fill="url(#scene-sky)"/><circle cx="490" cy="120" r="115" fill="'+d.glow+'" opacity=".14"/>'+
      '<path d="M0 335L290 300 350 470 0 470Z" fill="#0b1b2d"/><path d="M700 320L407 300 350 470 700 470Z" fill="#101627"/>'+
      '<g>'+buildings+'</g><path d="M0 420L340 341 700 420 700 470 0 470Z" fill="url(#scene-road)"/>'+
      '<path d="M340 348L260 470M340 348L435 470" stroke="'+d.accent+'" stroke-width="2" stroke-opacity=".56"/>'+
      '<path d="M130 428L300 455M550 420L425 458" stroke="'+d.glow+'" stroke-width="9" stroke-opacity=".29"/>'+
      '<rect x="490" y="65" width="147" height="46" rx="2" fill="#091827" stroke="'+d.glow+'" stroke-width="2"/>'+
      '<text x="562" y="94" text-anchor="middle" font-family="Arial" font-size="19" font-weight="bold" fill="'+d.glow+'">'+d.sign+'</text>'+
      '<path d="M0 42L700 100M0 79L700 130" stroke="#89a8bb" stroke-width="2" opacity=".18"/>'+
      '<g>'+rain+'</g><g transform="translate(357 324)"><ellipse cx="0" cy="0" rx="9" ry="12" fill="#090c15"/><path d="M-12 15L12 15 17 83 -16 83Z" fill="#090c15"/><path d="M-16 84L-22 130M16 84L23 130" stroke="#090c15" stroke-width="11"/></g>'+
      '</svg>';
  }
  function makeModel(chapter,index,phase,choice){
    if(!chapter||!Number.isInteger(index)||index<0||index>14||!['intro','pre','win','loss','inter'].includes(phase))return null;
    return {id:chapter.id,chapter:index+1,phase,place:chapter.place,title:chapter.title,theme:chapter.theme,
      label:ACTS[index],speaker:SPEAKER[index],beats:seedText(chapter,index,phase,choice),
      key:'cinema-'+chapter.id+'-'+phase,choice};
  }
  function create(ctx){
    const {app,mount,topbar,store,esc,cardArt}=ctx;
    let active=null,frame=0;
    function prefs(){
      const raw=store.get('storyCinema283',{});
      return {typewriter:raw?.typewriter!==false,sound:raw?.sound===true,
        speed:[16,30,55].includes(raw?.speed)?raw.speed:30,seen:Array.isArray(raw?.seen)?raw.seen.slice(0,180):[]};
    }
    function savePrefs(p){store.set('storyCinema283',p);}
    function wasSeen(chapterId,phase){return prefs().seen.includes('cinema-'+chapterId+'-'+phase);}
    function markSeen(model){
      const p=prefs(),seen=[...new Set(p.seen.concat([model.key]))].slice(-90);
      savePrefs({...p,seen});
    }
    function cancel(){if(active){active.cancelled=true;if(active.timer)clearTimeout(active.timer);active=null;}}
    function playSound(){
      if(!prefs().sound)return;
      try{
        const C=root.AudioContext||root.webkitAudioContext;if(!C)return;
        const audio=new C(),o=audio.createOscillator(),g=audio.createGain();
        o.type='sine';o.frequency.value=620;g.gain.value=.016;
        o.connect(g);g.connect(audio.destination);o.start();
        g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.055);
        o.stop(audio.currentTime+.06);o.onended=()=>audio.close();
      }catch(_){}
    }
    function run(model,{onDone,onExit,readState}={}){
      if(!model)return;
      cancel();
      const scene=active={cancelled:false,step:0,model,onDone,onExit,timer:null,typing:false,visible:'',readState};
      const color=model.speaker==='SIGNAL'?'#ff6c9a':'#74e8f6';
      const art=cardArt?.(root.StoryCinema283.VOICE[model.speaker]?.card||'');
      const header=model.phase==='intro'?'DOSSIER NARRATIF':model.phase==='pre'?'AVANT LE DUEL':
        model.phase==='win'?'APRÈS LE DUEL · VICTOIRE':
        model.phase==='loss'?'APRÈS LE DUEL · DÉFAITE':'TRANSMISSION';
      const name=model.place.toUpperCase();
      mount('<div class="screen cinema-screen"><div class="cinema-top">'+topbar('Chapitre '+model.chapter+' / 15 · '+model.title,'story')+
        '<div class="cinema-controls"><span>'+esc(header)+'</span><button id="cinemaSpeed" aria-label="Vitesse du texte">Vitesse '+prefs().speed+'</button>'+
        '<button id="cinemaSound" aria-label="Activer ou désactiver les sons">'+(prefs().sound?'Son : actif':'Son : coupé')+'</button>'+
        '<button id="cinemaSkip" aria-label="Passer la cinématique">Passer ››</button></div></div>'+
        '<div class="cinema-stage" style="--cinema-accent:'+color+'"><div class="cinema-background">'+svgCity(model.place,model.chapter)+'</div>'+
        '<div class="cinema-shade"></div><div class="cinema-corner">NIGHT CITY // '+esc(name)+' <span>ACTE '+model.chapter+'</span></div>'+
        '<div class="cinema-title-wrap"><small>'+esc(model.label)+' · '+esc(name)+'</small><h2>'+esc(model.title)+'</h2></div>'+
        (art?'<div class="cinema-card-art" aria-hidden="true"><img src="'+esc(art)+'" alt="" loading="lazy" onerror="this.parentNode.style.display=\'none\'"></div>':'')+
        '<div class="cinema-portrait" data-cinema-voice="MARA" aria-hidden="true"><div class="cinema-portrait-head"></div><div class="cinema-portrait-body"></div><div class="cinema-portrait-orbit"></div></div>'+
        '<div class="cinema-dialogue" role="group" aria-label="Dialogue narratif"><div class="cinema-speaker" id="cinemaSpeaker"></div>'+
        '<p id="cinemaLine" aria-live="off"></p><span class="cinema-cursor" aria-hidden="true">▮</span>'+
        '<div class="cinema-transmission">◈ TRANSMISSION // <span id="cinemaCounter">01 / 04</span></div></div></div>'+
        '<div class="cinema-actions"><button id="cinemaNext" class="btn primary">Suivant ›</button><button id="cinemaExit" class="btn ghost">Retour</button></div>'+
        '<p class="cinema-help">Touchez « Suivant » pour afficher immédiatement toute la phrase, puis avancer. Les effets peuvent être désactivés.</p></div>');
      const next=app.querySelector('#cinemaNext'),line=app.querySelector('#cinemaLine'),speaker=app.querySelector('#cinemaSpeaker');
      const counter=app.querySelector('#cinemaCounter');
      const step=()=>{
        if(scene.cancelled)return;
        if(scene.timer)clearTimeout(scene.timer);
        const beat=model.beats[scene.step],who=VOICE[beat.who]||{name:'RÉSEAU',color:'#69e2f3'};
        speaker.textContent=who.name;speaker.style.color=who.color;
        const avatar=app.querySelector('.cinema-portrait');if(avatar){avatar.dataset.cinemaVoice=beat.who in VOICE?beat.who:'SYSTEM';}
        counter.textContent=String(scene.step+1).padStart(2,'0')+' / '+String(model.beats.length).padStart(2,'0');
        line.textContent='';scene.visible='';scene.typing=true;
        next.textContent=scene.step===model.beats.length-1?'Continuer l’histoire →':'Suivant ›';
        const settings=prefs();if(!settings.typewriter||root.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
          line.textContent=beat.text;scene.visible=beat.text;scene.typing=false;return;
        }
        let i=0;const tick=()=>{
          if(scene.cancelled||active!==scene)return;
          i=Math.min(beat.text.length,i+2);line.textContent=beat.text.slice(0,i);scene.visible=line.textContent;
          scene.typing=i<beat.text.length;
          if(scene.typing)scene.timer=setTimeout(tick,Math.max(13,settings.speed));
        };
        tick();playSound();
      };
      const advance=()=>{
        if(scene.cancelled)return;
        const beat=model.beats[scene.step];
        if(scene.typing){if(scene.timer)clearTimeout(scene.timer);line.textContent=beat.text;scene.visible=beat.text;scene.typing=false;return;}
        if(scene.step>=model.beats.length-1){end(true);return;}
        scene.step++;step();
      };
      const end=(finished)=>{
        if(scene.cancelled)return;
        if(finished)markSeen(model);
        const callback=finished?scene.onDone:scene.onExit;
        cancel();if(typeof callback==='function')callback();
      };
      next.onclick=advance;app.querySelector('#cinemaSkip').onclick=()=>end(true);
      app.querySelector('#cinemaExit').onclick=()=>end(false);
      app.querySelector('#cinemaSpeed').onclick=()=>{
        const p=prefs(),speed=p.speed===55?16:p.speed===16?30:55;savePrefs({...p,speed});
        app.querySelector('#cinemaSpeed').textContent='Vitesse '+speed;
      };
      app.querySelector('#cinemaSound').onclick=()=>{
        const p=prefs();savePrefs({...p,sound:!p.sound});
        app.querySelector('#cinemaSound').textContent=p.sound?'Son : coupé':'Son : actif';
      };
      step();
    }
    return {run,cancel,prefs,wasSeen,makeModel};
  }
  const api={VOICE,DISTRICTS,ACTS,makeModel,svgCity,create};
  root.StoryCinema283=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
