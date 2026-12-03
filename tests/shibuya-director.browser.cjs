const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.SITE_URL||'http://127.0.0.1:8788');

test('three mocked director decisions become real scenes and turn into news on mobile',async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE});
 try{
  for(const type of ['fire','theft','live']){
   const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
   try{
    const requests=[],errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
     const url=new URL(route.request().url());
     if(url.origin!==base.origin)return route.abort();
     if(url.pathname==='/api/shibuya/director'){
      requests.push(route.request().postDataJSON());
      return route.fulfill({json:{source:'ai',event:type,pace:'quick'}});
     }
     if(url.pathname==='/shibuya-walk-director.mjs'){
      const response=await route.fetch();
      return route.fulfill({response,body:(await response.text()).replace('DIRECTOR_FIRST=18','DIRECTOR_FIRST=.3')});
     }
     if(url.pathname==='/shibuya-walk-render.mjs'){
      return route.fulfill({contentType:'text/javascript',body:`
       import {streetEventActors,streetEventParticles} from './shibuya-walk-events.mjs';
       export const createWalkRenderer=()=> (_p,w,_l,_m,cue)=>{
        const e=w.streetEvent;
        globalThis.sceneProof=e?{
         type:e.type,source:e.source,phase:e.phase,
         people:streetEventActors(w).map(a=>a.role),
         particles:streetEventParticles(w).map(a=>a.type),
         crowd:w.people.filter(a=>a.watch).length,boardText:cue.boardText,
        }:null;
       };
      `});
     }
     if(url.pathname==='/shibuya-walk-billboard.mjs'&&!url.search){
      return route.fulfill({contentType:'text/javascript',body:`
       export * from './shibuya-walk-billboard.mjs?original';
       import {billboardCue as original} from './shibuya-walk-billboard.mjs?original';
       export const billboardCue=(time,closed)=>original(globalThis.testBroadcastTime??time,closed);
      `});
     }
     return route.continue();
    });
    assert.equal((await page.goto(new URL('/shibuya/walk',base).href)).status(),200);
    await page.waitForFunction(type=>{
     const e=globalThis.sceneProof;
     return e?.source==='ai'&&e.type===type&&(type==='fire'?e.particles.includes('smoke'):
      type==='theft'?e.people.includes('police'):e.phase==='playing'&&e.crowd>=2);
    },type,{timeout:10000});
    await page.evaluate(()=>{globalThis.testBroadcastTime=25});
    const label={fire:'煙',theft:'ひったくり',live:'路上ライブ'}[type];
    await page.waitForFunction(text=>globalThis.sceneProof?.boardText?.includes(text),label,{timeout:10000});
    assert.equal(requests.length,1);
    assert.equal(requests[0].venue,'station');
    assert.equal(requests[0].previous,null);
    assert.equal(await page.locator('#broadcastCaption').isVisible(),false);
    await page.locator('#mapToggle').tap();
    assert.equal(await page.locator('#streetMap').isVisible(),true);
    assert.deepEqual(errors,[]);
   }finally{await page.close()}
  }
 }finally{await browser.close()}
});
