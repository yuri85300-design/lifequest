'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]),out='/tmp/ux41';
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
  const key=new URL(req.url,'http://localhost').pathname;
  const f=path.resolve(root,'.'+key);
  if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
  res.setHeader('content-type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'image/webp');
  fs.createReadStream(f).pipe(res);
});
(async()=>{
  let browser;
  try {
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const url='http://127.0.0.1:'+server.address().port+'/index.html';
    browser=await chromium.launch();
    const results=[];
    for(const [width,height] of [[320,640],[390,844],[768,1024],[844,390],[1280,800]]){
      const ctx=await browser.newContext({viewport:{width,height},isMobile:width<1000,hasTouch:width<1000});
      const page=await ctx.newPage(),errors=[];
      page.setDefaultTimeout(7500);
      page.on('pageerror',e=>errors.push(String(e)));
      await page.goto(url);await page.locator('#storyLaunch').waitFor();
      await page.evaluate(()=>document.fonts.ready);
      const data=await page.evaluate(()=>{
        const el=s=>document.querySelector(s),r=s=>el(s).getBoundingClientRect();
        const c=r('#storyLaunch'),hit=document.elementFromPoint(c.left+c.width/2,c.top+c.height/2);
        return {width:innerWidth,height:innerHeight,storyBottom:Math.ceil(c.bottom),
          storyWidth:c.width,reachable:!!hit?.closest('#storyLaunch'),duelTop:Math.floor(r('.hub-play-card').top),
          labTop:Math.floor(r('.hub-lab41').top),overflow:el('.hub-home').scrollWidth-el('.hub-home').clientWidth,
          clipped:[...document.querySelectorAll('.hub-home button')].filter(b=>b.scrollWidth>b.clientWidth+4).map(b=>b.innerText)};
      });
      console.log(JSON.stringify(data));results.push(data);
      assert(data.reachable&&data.overflow<=1&&data.storyBottom<=height&&data.storyWidth>=140);assert.deepEqual(data.clipped,[]);
      if(height>width)assert(data.duelTop+45<=height&&data.labTop+45<=height);
      await page.screenshot({path:out+'/accueil-'+width+'.png'});
      await page.click('[data-open-home-menu]');await page.keyboard.press('Escape');
      assert.equal(await page.locator('.sheet').count(),0);
      await page.click('.hub-shortcut[data-nav="cards"]');
      const q=page.locator('#q');await q.focus();
      await q.fill('legendes acheveur');
      assert(await page.locator('[data-card="adam-smasher-ender-of-legends"]').isVisible());
      assert(await q.evaluate(n=>document.activeElement===n));
      await q.fill('chosesquejenetrouvepas');assert(await page.locator('.empty41').isVisible());
      await page.click('#clear41');assert.equal(await page.locator('[data-card]:visible').count(),150);
      await page.click('[data-nav="home"]');
      await page.click('[data-nav="collection"]');
      await page.evaluate(()=>{
        const n=document.querySelector('#collectionSearch');n.value='metal';
        n.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('.topbar [data-nav]').click();
      });
      await page.waitForTimeout(360);assert.equal(await page.locator('#collectionSearch').count(),0);
      await page.goto(url);
      const verifyCandidate=async change=>{
        await page.evaluate(diff=>{
          const record={mode:'EXPERIMENTAL_UNCERTIFIED',rulesHash:'v2.1.2-six-cards-2026-11-19',
            matches:300,validationMatches:80,wins:49,draws:0,losses:31,upgraded:true,
            incompleteValidation:0,plans:window.DeckPlanAI.INITIAL,...diff};
          localStorage.setItem('septgigs.nightmareSandboxTraining',JSON.stringify(record));
        },change);
        await page.click('[data-nav="lab"]');
        const visible=await page.locator('#labAdopt').isVisible();
        await page.goto(url);
        return visible;
      };
      if(width===390){
        assert(await verifyCandidate({}));
        assert(!await verifyCandidate({wins:48,losses:32}));
        assert(!await verifyCandidate({incompleteValidation:1}));
        assert(!await verifyCandidate({plans:{}}));
        assert(!await verifyCandidate({wins:50,losses:31}));
      }
      const saved=await page.evaluate(()=>{
        const player={deck:[],hand:[],legends:[],field:[]};
        const raw=JSON.stringify({schema:230,state:{phase:'main',active:0,turn:5,seed:914,uid:2,players:[player,player],log:[]}});
        localStorage.setItem('septgigs.gameV230',raw);return raw;
      });
      await page.reload();assert(await page.locator('#homeResume').isVisible());
      await page.click('.hub-play-card');let asked=false;
      page.once('dialog',async d=>{asked=d.type()==='confirm';await d.dismiss();});
      await page.click('#start');assert(asked);assert(await page.locator('#start').isVisible());
      assert.equal(await page.evaluate(()=>localStorage.getItem('septgigs.gameV230')),saved);
      assert.deepEqual(errors,[]);await ctx.close();
    }
    console.log(JSON.stringify({status:'PASS',results}));
  }finally{if(browser)await browser.close();server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
