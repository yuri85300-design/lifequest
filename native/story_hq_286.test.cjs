'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
function storedZip(files){
 const chunks=[];for(const [name,b] of files){const n=Buffer.from(name),h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt32LE(b.length,18);h.writeUInt32LE(b.length,22);h.writeUInt16LE(n.length,26);chunks.push(h,n,b);}
 const end=Buffer.alloc(4);end.writeUInt32LE(0x02014b50);return Buffer.concat([...chunks,end]);
}
(async()=>{const dir=process.argv[2];let html=fs.readFileSync(path.join(dir,'index.html'),'utf8');const browser=await chromium.launch({headless:true,args:['--no-sandbox']});let server;
try{
 const context=await browser.newContext({viewport:{width:844,height:390},reducedMotion:'reduce'});
 const page=await context.newPage();
 let archive,real=process.argv[3];
 if(real){archive=fs.readFileSync(real);assert.equal(crypto.createHash('sha256').update(archive).digest('hex'),'98bfdbc152e285be673e5a7a87981065c8f8c9d5965c7d3ad82c2107aa35f582');}
 else{
 await page.goto('about:blank');
 const img=Buffer.from((await page.evaluate(()=>{const c=document.createElement('canvas');c.width=240;c.height=200;c.getContext('2d').fillRect(0,0,240,200);return c.toDataURL('image/webp').split(',')[1]})),'base64');
 const files=[['index.html',Buffer.from('test')],['ai-worker.js',Buffer.from('test')]];
 for(const c of 'signal mask latency shield forge pacifica triggers gigs eddies corpo road dice quick mirror sepulcre'.split(' '))for(const slot of 'establish arrival event lesson decision pre_duel choice_a choice_b win loss'.split(' '))files.push(['story-art/'+c+'/'+slot+'.webp',img]);
 archive=storedZip(files);
 html=html.replace('98bfdbc152e285be673e5a7a87981065c8f8c9d5965c7d3ad82c2107aa35f582',crypto.createHash('sha256').update(archive).digest('hex'));
 }
 server=http.createServer((req,res)=>{if(req.url==='/index.html'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);}else if(req.url==='/ai-worker.js'){res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync(path.join(dir,'ai-worker.js')));}else{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await page.goto(origin+'/index.html');await page.locator('#storyLaunch').waitFor();await page.locator('[data-open-home-menu]').first().click();
 const f=page.locator('#hqUpdateFile'),status=page.locator('#hqUpdateStatus');
 const tampered=Buffer.from(archive);tampered[100]^=1;
 await f.setInputFiles({name:'wrong.zip',mimeType:'application/zip',buffer:tampered});await status.filter({hasText:'SHA-256 incorrecte'}).waitFor();
 await f.setInputFiles({name:'hq.zip',mimeType:'application/zip',buffer:archive});await status.filter({hasText:'150/150 images installées'}).waitFor({timeout:120000});
 await page.reload();await page.locator('#storyLaunch').click();await page.locator('[data-story-frame="establish"]').waitFor({timeout:30000});
 assert(await page.evaluate(()=>StoryCinema283.isHQ()&&StoryCinema283.artCount()===15));
 await context.setOffline(true);
 for(const slot of ['establish','arrival','event','lesson','decision']){const im=page.locator('[data-story-frame="'+slot+'"]');await im.waitFor();assert(await im.evaluate(i=>i.decode().then(()=>i.naturalWidth>=180&&i.src.startsWith('blob:'))));await page.locator('#cinemaNext').click();}
 await page.locator('[data-narrative-choice="0"]').click();await page.locator('[data-story-frame="choice_a"]').waitFor();await page.locator('#cinemaNext').click();await page.locator('[data-story-frame="pre_duel"]').waitFor();
 console.log(JSON.stringify({status:'PASS',realArchive:!!real,images:150,tamperedRejected:true,persisted:true,offline:true}));
 }finally{await browser.close();if(server)server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
