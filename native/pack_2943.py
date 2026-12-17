"""Build the in-app extension accepted by the PRIME 2.5.4 and 2.5.5 updaters."""
from pathlib import Path
import hashlib, json, subprocess, sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root=Path(__file__).resolve().parent
out=Path(sys.argv[1]).resolve()
subprocess.run([sys.executable,str(root/'build_ota_content.py'),'--source',str(root/'prime_v2943_runtime.html'),
                '--version','2.9.43','--version-code','29043','--out',str(out)],check=True,stdout=subprocess.DEVNULL)
assert (root/'engine.js').read_bytes()==(out/'engine.js').read_bytes()
files={'index.html':(350000, [b'const LOCAL_FR_ART',b'TacticalWorker',b"const PRIME_VERSION = '2.9.43'"]),
       'ai-worker.js':(150000,[b'self.onmessage'])}
bundle=out/'prime-content-v2.9.43.zip'
# A fixed ZIP timestamp makes the package independent of the build date.
with ZipFile(bundle,'w') as archive:
    for name in files:
        entry=ZipInfo(name,(2026,12,17,0,0,0))
        entry.create_system=3
        entry.external_attr=0o100644<<16
        archive.writestr(entry,(out/name).read_bytes(),compress_type=ZIP_DEFLATED,compresslevel=9)
with ZipFile(bundle) as archive:
    assert archive.namelist()==list(files) and archive.testzip() is None
    assert sum(i.file_size for i in archive.infolist())<=5000000
    for name,(minimum,markers) in files.items():
        data=archive.read(name)
        assert minimum<=len(data)<=2600000 and all(k in data for k in markers)
        assert data==(out/name).read_bytes()
assert bundle.stat().st_size<=8*1024*1024
path=out/'latest.json'
m=json.loads(path.read_text())
assert m['schema']==1 and m['version_code']==29043 and m['version']=='2.9.43'
assert m['url']=='https://github.com/yuri85300-design/lifequest/releases/download/prime-content-v2.9.43/'+bundle.name
m.update(min_shell=25004, sha256=hashlib.sha256(bundle.read_bytes()).hexdigest(),
         notes="Les Cendres du Signal. Quinze chapitres, 150 plans illustrés, six portraits et une bande sonore interactive. Inclut les améliorations du plateau et de l’accueil.")
path.write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(dict(**m,zip_bytes=bundle.stat().st_size),ensure_ascii=False))
