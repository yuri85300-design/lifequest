#!/usr/bin/env python3
"""Build a self-contained iOS bundle, retaining published game rules and artwork."""
from pathlib import Path, PurePosixPath
import argparse, hashlib, subprocess, tempfile, zipfile, shutil
ROOT = Path(__file__).resolve().parents[1]
APK_SHA = "811085ce23b0af204caadd0614019575161c9678e51228337a3e90a23cfdca39"
HQ = {"prime-story-hq-01.bin":"aa34ac0094efc8125aff7279aeca6d6e7db5c9679f38d4b4de11967bbd2f455c","prime-story-hq-02.bin":"2a0713d7c04a436e53c8110a50f7fbfa23307ba4f790bef2c2f534c759933524"}
def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--apk", required=True, type=Path)
    parser.add_argument("--published", required=True, type=Path)
    args = parser.parse_args()
    if sha(args.apk) != APK_SHA: raise ValueError("Unexpected original Android asset archive")
    with tempfile.TemporaryDirectory() as work:
        work = Path(work)
        build = work/"runtime"
        subprocess.run(["python3", str(ROOT/"native/build_ota_content.py"), "--source", str(ROOT/"native/prime_v2912_runtime.html"), "--version","2.9.12","--version-code","29012","--out",str(build)],check=True)
        with zipfile.ZipFile(args.published) as z:
            assert set(z.namelist()) == {"index.html","ai-worker.js"}
            for name in z.namelist(): assert z.read(name) == (build/name).read_bytes(), name
        # Validate the installed baseline against the public release; build the new candidate from the same source as Android.
        candidate = work/"candidate"
        subprocess.run(["python3", str(ROOT/"native/build_ota_content.py"), "--source", str(ROOT/"native/prime_v2916_runtime.html"), "--version","2.9.16","--version-code","29016","--out",str(candidate)],check=True)
        for name in ("engine.js","ai-worker.js"):
            assert (candidate/name).read_bytes() == (build/name).read_bytes(), name
        build = candidate
        web = work/"Web"; web.mkdir()
        with zipfile.ZipFile(args.apk) as z:
            cards = [n for n in z.namelist() if n.startswith("assets/www/images_vf/") and n.endswith(".webp")]
            assert len(cards)==150 and len(set(cards))==150
            for n in cards:
                rel = PurePosixPath(n).relative_to("assets/www")
                assert len(rel.parts)==2 and ".." not in rel.parts
                dest=web.joinpath(*rel.parts);dest.parent.mkdir(exist_ok=True);dest.write_bytes(z.read(n))
        # Package the two original verified story chunks so the initial HQ install needs no internet.
        hq = web/"story-hq";hq.mkdir()
        for name,digest in HQ.items():
            src=ROOT/"updates/story-hq"/name
            assert sha(src)==digest, name
            shutil.copyfile(src,hq/name)
        assert hashlib.sha256(b"".join((hq/n).read_bytes() for n in HQ)).hexdigest()=="98bfdbc152e285be673e5a7a87981065c8f8c9d5965c7d3ad82c2107aa35f582"
        html=(build/"index.html").read_text(encoding="utf-8")
        old="const HQ_BASE='https://raw.githubusercontent.com/yuri85300-design/lifequest/main/updates/story-hq/';"
        assert html.count(old)==1
        (web/"index.html").write_text(html.replace(old,"const HQ_BASE='./story-hq/';"),encoding="utf-8")
        shutil.copyfile(build/"ai-worker.js",web/"ai-worker.js")
        target=ROOT/"ios/Web"
        if target.exists(): shutil.rmtree(target)
        shutil.copytree(web,target)
        print("PRIME_IOS_BUNDLE_PASS: 150 cards, original worker, locally packaged HQ campaign")
if __name__=="__main__": main()
