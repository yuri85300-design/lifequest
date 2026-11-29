'use strict';
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const root=process.argv[2],assets=process.argv[3];
const names=['prime-story-hq-01.bin','prime-story-hq-02.bin'];
const parts=names.map(n=>fs.readFileSync(path.join(assets,n)));
assert.equal(crypto.createHash('sha256').update(Buffer.concat(parts)).digest('hex'),'98bfdbc152e285be673e5a7a87981065c8f8c9d5965c7d3ad82c2107aa35f582');
const raw='https://raw.githubusercontent.com/yuri85300-design/lifequest/main/updates/story-hq/';
(async()=>{
 const server=http.createServer((req,res)=>{const file=req.url==='/index.html'?'index.html':req.url==='/ai-worker.js'?'ai-worker.js':null;if(!file){res.statusCode=404;return res.end();}res.setHeader('Content-Type',file.endsWith('.html')?'text/html; charset=utf-8':'text/javascript');res.end(fs.readFileSync(path.join(root,file)));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  const ctx=await browser.newContext({viewport:{width:844,height:390},reducedMotion:'reduce'});
  await ctx.addInitScript(()=>{window.Native7Gigs={checkForUpdates(){},saveText(){}};});
  let tamper=true,requests=0;
  await ctx.route('**/*',async r=>{
   const url=r.request().url();
   if(url.startsWith(origin+'/'))return r.continue();
   const i=names.findIndex(n=>url===raw+n);
   if(i>=0){requests++;const data=Buffer.from(parts[i]);if(tamper&&i===0)data[10]^=1;return r.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/octet-stream'},body:data});}
   return r.abort();
  });
  const page=await ctx.newPage();await page.goto(origin+'/index.html');
  await page.locator('[data-hq-status]').filter({hasText:'SHA-256'}).waitFor({timeout:120000});
  assert.equal(await page.evaluate(()=>StoryCinema283.isHQ()),false);
  assert.equal(await page.locator('#hqUpdateFile').count(),0);
  tamper=false;
  await page.locator('[data-hq-retry]').click();
  await page.locator('[data-hq-status]').filter({hasText:'150/150'}).waitFor({timeout:120000});
  assert.equal(await page.evaluate(()=>StoryCinema283.artCount()),15);
  assert.equal(await page.evaluate(()=>StoryCinema283.isHQ()),true);
  const count=requests;
  await page.reload();
  await page.locator('[data-hq-status]').filter({hasText:'150/150'}).waitFor({timeout:30000});
  assert.equal(requests,count,'Stored archive must not redownload');
  await page.locator('[data-open-home-menu]').first().click();assert.equal(await page.locator('#hqUpdateFile').count(),0);await page.locator('[data-close-home-menu]').click();
  await ctx.setOffline(true);
  await page.locator('#storyLaunch').click();
  for(const slot of ['establish','arrival','event','lesson','decision']){
   const img=page.locator('[data-story-frame="'+slot+'"]');await img.waitFor({timeout:15000});
   assert(await img.evaluate(i=>i.decode().then(()=>i.naturalWidth>=180&&i.src.startsWith('blob:'))));
   await page.locator('#cinemaNext').click();
  }
  await page.locator('[data-narrative-choice="0"]').click();
  await page.locator('[data-story-frame="choice_a"]').waitFor();await page.locator('#cinemaNext').click();
  await page.locator('[data-story-frame="pre_duel"]').waitFor();await page.locator('#cinemaSkip').click();await page.locator('.board').waitFor({timeout:30000});
  assert.equal(requests,count,'No asset request during offline play');
  console.log(JSON.stringify({status:'PASS',archive:'actual-HQ',images:150,chapters:15,tamperedRejected:true,automaticDownload:true,noManualPack:true,persistence:true,offlineDuel:true}));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
