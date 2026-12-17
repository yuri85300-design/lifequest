'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),{webkit,chromium}=require('playwright');
const root=path.resolve(process.argv[2]);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.webmanifest':'application/manifest+json','.json':'application/json','.webp':'image/webp','.png':'image/png','.bin':'application/octet-stream'};
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(!u.pathname.startsWith('/lifequest/')){res.writeHead(404);return res.end();}const f=path.resolve(root,u.pathname.slice('/lifequest/'.length)||'index.html');if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}res.setHeader('cache-control','no-store');res.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);});

// A disconnected server plus a previously unseen URL prevents a false
// positive from the HTTP cache, even when WebKit cannot toggle offline mode.
async function exercise(engine) {
  const browser=await engine.launch();
  try {
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const url='http://127.0.0.1:'+server.address().port+'/lifequest/';
    const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const page=await ctx.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    const verify=async()=>{
      await page.locator('.hub-shortcut[data-nav="decklab"]').click();
      assert(await page.locator('#deckAthenaRun').isVisible());
      assert(!(await page.locator('#deckForgeRun').isVisible()));
      const result=await page.evaluate(async()=>{
        const ids=Object.keys(window.CARDS);
        const pictures=await Promise.all([ids[0],ids.at(-1)].map(async id=>{
          const img=new Image();img.src='./images_vf/'+id+'.webp';await img.decode();
          return img.naturalWidth;
        }));
        const w=new Worker('./ai-worker.js');
        try{
          await new Promise((ok,no)=>{
            const t=setTimeout(()=>no(Error('worker timeout')),15000);
            w.onmessage=e=>{if(e.data.ready){clearTimeout(t);ok();}};
            w.onerror=e=>no(Error('worker: '+e.message));
          });
        }finally{w.terminate();}
        return {cards:ids.length,art:pictures.every(n=>n>0),secure:isSecureContext};
      });
      assert.equal(result.cards,150);assert(result.art&&result.secure);
    };
    await page.goto(url);
    await verify();
    if(process.env.PRIME_TEST_HD==='1'){
      await page.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:120000});
      await page.goto(url);
      // Report whether this environment could store the previous Blob format.
      const legacyBlobs=await page.evaluate(()=>new Promise(resolve=>{
        const req=indexedDB.open('prime-legacy-blob-probe',1);
        req.onupgradeneeded=()=>req.result.createObjectStore('probe');
        req.onerror=()=>resolve('unavailable');
        req.onsuccess=()=>{
          const db=req.result;
          const done=msg=>{db.close();indexedDB.deleteDatabase('prime-legacy-blob-probe');resolve(msg);};
          try{
            const tx=db.transaction('probe','readwrite');
            tx.onabort=()=>done(String(tx.error));tx.oncomplete=()=>done('ok');
            tx.objectStore('probe').put({nested:new Blob(['test'],{type:'image/webp'})},'one');
          }catch(e){done(String(e));}
        };
      }));
      console.log('LEGACY_BLOB_SUPPORT',engine.name(),legacyBlobs);
      await page.click('[data-open-home-menu]');
      await page.click('[data-install-hd]');
      try{
        await page.waitForFunction(()=>document.querySelector('[data-hq-retry]')?.hidden===false || (window.StoryCinema283?.isHQ()&&window.StoryCinema283.artCount()===15),null,{timeout:100000});
        const installed=await page.evaluate(()=>window.StoryCinema283.isHQ()&&window.StoryCinema283.artCount()===15);
        assert(installed,engine.name()+' campaign installation failed');
      }catch(e){
        console.error('HD_STATUS',engine.name(),await page.locator('[data-hq-status]').allTextContents(),errors);
        throw e;
      }
      await page.click('[data-close-home-menu]');
    }
    await page.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:120000});
    const cached=await page.evaluate(async()=>{
      localStorage.setItem('septgigs.__pwaSmoke','ok');
      const name=(await caches.keys()).find(k=>k.startsWith('prime-web-'));
      const c=await caches.open(name);
      return (await c.keys()).filter(r=>r.url.endsWith('.webp')).length;
    });
    assert.equal(cached,150);
    await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
    if(engine===chromium)await ctx.setOffline(true);
    const response=await page.goto(url+'?offline-proof=1');
    assert(response?.ok());
    if(engine===chromium)assert(response.fromServiceWorker());
    await verify();
    if(process.env.PRIME_TEST_HD==='1'){
      await page.goto(url+'?story-offline=1');
      await page.click('#storyLaunch');
      await page.waitForSelector('.cinema-screen [data-story-frame]');
      const decoded=await page.evaluate(async()=>{
        const img=document.querySelector('[data-story-frame]');
        await img.decode();return img.naturalWidth>=180&&window.StoryCinema283.isHQ();
      });
      assert(decoded);console.log('STORY_HD_OFFLINE_PASS',engine.name());
    }
    assert.equal(await page.evaluate(()=>localStorage.getItem('septgigs.__pwaSmoke')),'ok');
    assert.deepEqual(errors,[]);
    console.log('PRIME_PWA_PASS',engine.name(),'offline: server stopped, 150 cached cards, images, worker, ATHENA, save');
  } finally {await browser.close();if(server.listening)server.close();}
}
(async()=>{for(const engine of [chromium,webkit])await exercise(engine);})().catch(e=>{console.error(e);process.exitCode=1;});
