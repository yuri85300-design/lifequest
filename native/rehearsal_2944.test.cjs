'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const [file,out]=process.argv.slice(2);
(async()=>{
 const browser=await chromium.launch();
 try{
  for(const [width,height] of [[390,844],[844,390],[320,640],[1280,800]]){
   const ctx=await browser.newContext({viewport:{width,height},isMobile:width<1000,hasTouch:true,offline:true,reducedMotion:'reduce'});
   const page=await ctx.newPage(),errors=[];
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   page.setDefaultTimeout(4500);
   const snap=name=>page.screenshot({path:path.join(out,'essai-'+width+'-'+name+'.png')});
   const click=sel=>page.locator(sel).click();
   await page.goto(pathToFileURL(path.resolve(file)).href);
   await page.locator('#begin').waitFor();
   await snap('index');
   assert.equal(await page.locator('.cell').count(),15);
   await click('#begin');
   await page.locator('#knock43').waitFor();
   await click('#cinemaNext');
   await click('#cinemaSkip');
   await click('#training44');
   await click('[data-pick44="1"]');
   await page.locator('[data-pass44="0"][data-result44]').waitFor();
   await click('[data-pick44="0"]');
   await page.locator('[data-pass44="1"][data-result44]').waitFor();
   await snap('vente');
   for(const choice of [0,1]){
    if(choice){await click('#begin');await click('#cinemaSkip');}
    await click('[data-choice="'+choice+'"]');
    await page.locator('[data-story-frame="choice_'+(choice?'b':'a')+'"]').waitFor();
    await click('#cinemaNext');
    await click('#back');
   }
   assert.equal(await page.locator('.nospoil b').innerText(),'1 / 15');
   if(width===390||width===844){
    const picks=[0,1,1,0,1,0,0,1,0,1,1,0,1,0,1];
    for(let i=0;i<15;i++){
     await click('[data-id="'+i+'"]');
     await page.locator('.l44-pick img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
     await click('[data-pick44="'+picks[i]+'"]');
     await page.locator('[data-pass44="1"][data-result44]').waitFor();
     if(i===6)await snap('concert');
     await click('#copy .minor');
     await page.locator('[data-story-frame="establish"]').evaluate(img=>img.decode());
     await click('#cinemaExit');
    }
    assert.equal(await page.locator('.nospoil b').innerText(),'15 / 15');
   }
   assert.deepEqual(errors,[]);await ctx.close();console.log('PASS',width,height);
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
