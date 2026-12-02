#!/usr/bin/env python3
"""Add installable Safari web shell to the verified iOS Web distribution."""
import json, hashlib, struct, zlib, pathlib, sys
root=pathlib.Path(sys.argv[1])
version=json.loads((root/"release.json").read_text())["version"]
def png(n):
    def chunk(t,d): return struct.pack(">I",len(d))+t+d+struct.pack(">I",zlib.crc32(t+d)&0xffffffff)
    rows=[]
    for y in range(n):
        row=bytearray([0])
        for x in range(n):
            u,v=x/n,y/n
            gold=(.23<u<.78 and .24<v<.34) or (.34<v<.78 and abs(u-(.78-.9*(v-.34)))<.055)
            row.extend((244,197,97) if gold else (13,24,43))
        rows.append(row)
    return b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",n,n,8,2,0,0,0))+chunk(b"IDAT",zlib.compress(b"".join(rows)))+chunk(b"IEND",b"")
for n in (180,192,512): (root/f"icon-{n}.png").write_bytes(png(n))
manifest={"id":"./","name":"7 Gigs PRIME — ATHENA","short_name":"7 Gigs","start_url":"./","scope":"./","display":"standalone","background_color":"#0d182b","theme_color":"#182633","lang":"fr","icons":[{"src":f"icon-{n}.png","sizes":f"{n}x{n}","type":"image/png","purpose":"any"} for n in (192,512)]}
(root/"manifest.webmanifest").write_text(json.dumps(manifest,ensure_ascii=False))
html=(root/"index.html").read_text()
assert html.count("</head>")==1
html=html.replace("</head>",'<link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="./icon-180.png"><script defer src="./pwa.js"></script></head>')
old="toast('Mise à jour intégrée disponible uniquement dans l’application Android. Ouvrez les Releases GitHub.',3600);"
assert html.count(old)==1
html=html.replace(old,"if(window.PrimeWebUpdate){window.PrimeWebUpdate();return true;}toast('Mise à jour web indisponible.',3600);")
(root/"index.html").write_text(html)
(root/"pwa.js").write_text("""'use strict';
let registration=null,requested=false;
if('serviceWorker' in navigator){
 navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(r=>registration=r).catch(console.error);
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(requested)location.reload();});
}
window.PrimeWebUpdate=async()=>{
 if(!registration){alert('Rechargez la page en ligne pour vérifier les mises à jour.');return;}
 try{await registration.update();const worker=registration.waiting;if(!worker){alert('Aucune mise à jour prête. Réessayez après le téléchargement éventuel.');return;}
 if(confirm('Installer la mise à jour ? Terminez vos duels et interrompez ATHENA avant de continuer.')){requested=true;worker.postMessage({kind:'activate'});}
 }catch(e){alert('Connexion indisponible : version locale conservée.');}
};
""")
core=['./','./index.html','./ai-worker.js','./pwa.js','./manifest.webmanifest','./release.json','./icon-180.png','./icon-192.png','./icon-512.png']+['./'+p.relative_to(root).as_posix() for p in sorted((root/'images_vf').glob('*.webp'))]
assert len(core)==159
digest=hashlib.sha256(b''.join((root/p[2:]).read_bytes() for p in core if p!='./')).hexdigest()[:16]
(root/"sw.js").write_text("const CACHE="+json.dumps("prime-web-"+version+"-"+digest)+";const CORE="+json.dumps(core)+";\n"+"""self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE))));
self.addEventListener('message',e=>{if(e.data?.kind==='activate')self.skipWaiting();});
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('prime-web-')&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url),scope=new URL(self.registration.scope);
 if(e.request.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
 const rel='./'+u.pathname.slice(scope.pathname.length);
 if(CORE.includes(rel)||e.request.mode==='navigate'){e.respondWith((async()=>{const c=await caches.open(CACHE);return await c.match(e.request.mode==='navigate'?'./index.html':rel)||fetch(e.request);})());}
});
""")
(root/".nojekyll").touch()
print("PRIME_PWA_BUNDLE_PASS",version,len(core))
