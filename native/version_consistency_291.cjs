'use strict';
/* Every visible "PRIME x.y.z" string and the engine guard must refer to the version being shipped.
 * Usage: node version_consistency_288.cjs <runtime.html> <expected-version> */
const fs=require('fs'),path=require('path');
const [file,expected]=[process.argv[2],process.argv[3]];
const html=fs.readFileSync(file,'utf8');const out={checks:{}};
const ok=(k,v,i)=>{out.checks[k]=v?'PASS':'FAIL';if(i!==undefined)out[k]=i;};
const c=(html.match(/const PRIME_VERSION = '([\d.]+)'/)||[])[1];
ok('constantMatches',c===expected,c);
// the three places that show the version to the player must use the constant (no hard-coded number)
const spots={menu:/class="prime-home-menu-version">PRIME ([^ ·<]+)/,footer:/NEON ARENA PRIME ([^<]+)<\/span>/,lab:/class="lab-foot">PRIME ([^ :]+) :/};
for(const[k,r]of Object.entries(spots)){const m=html.match(r);ok('spot_'+k+'_usesConstant',!!m&&m[1]==='${PRIME_VERSION}',m&&m[1]);}
const src=fs.readFileSync(path.join(__dirname,'extract_engine.cjs'),'utf8');
ok('engineGuardNotPinnedToOldRuntime',!/\|\|'prime_v\d+_runtime\.html'/.test(src)&&/latest\.json/.test(src));
out.status=Object.values(out.checks).every(v=>v==='PASS')?'PASS':'FAIL';
console.log(JSON.stringify(out,null,1));process.exitCode=out.status==='PASS'?0:1;
