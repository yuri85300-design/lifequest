const {spawn}=require('child_process');const p=spawn('node',[require('path').join(__dirname,'engine_bridge.cjs')]);
let buf='',asks=0,over=null,states=0,kinds={};const rl=require('readline').createInterface({input:p.stdout});
rl.on('line',l=>{const m=JSON.parse(l);if(m.ev==='ready'){p.stdin.write(JSON.stringify({cmd:'validate',deck:{legends:[],main:['x']}})+'\n');p.stdin.write(JSON.stringify({cmd:'new',deck0:'rockers',deck1:'voodoo',seed:11})+'\n');}
 if(m.ev==='valid'){console.log('VALIDATE_ILLEGAL_DECK_ERRORS',m.errors.length>0);if(!m.errors.length)process.exit(1);}if(m.ev==='state')states++;if(m.ev==='error')console.log('ERR',m.msg);
 if(m.ev==='ask'){asks++;kinds[m.kind]=(kinds[m.kind]||0)+1;let v;
  if(m.kind==='main'){const o=m.options.filter(x=>x.action.type!=='end');v=(o.length&&asks%4)?o[(asks*7)%o.length].value:m.options.find(x=>x.action.type==='end').value;}
  else if(m.kind==='mulligan')v=false;else if(m.kind==='react')v=m.options[m.options.length-1].value;else v=m.options.slice(0,m.min||1).map(o=>o.value);
  p.stdin.write(JSON.stringify({cmd:'answer',id:m.id,value:v})+'\n');}
 if(m.ev==='over'){over=m;console.log('OVER',JSON.stringify(m),'asks',asks,'states',states,JSON.stringify(kinds));p.kill();}});
setTimeout(()=>{if(!over){console.log('TIMEOUT asks',asks);p.kill();process.exit(1);}},60000);
