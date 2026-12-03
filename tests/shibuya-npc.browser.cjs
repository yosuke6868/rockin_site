// Run with the local Worker (SHIBUYA_NPC_AI:off) and Playwright Chromium.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.SITE_URL||'http://127.0.0.1:8788');

test('mobile can chat in portrait and landscape, with no inference on page load',async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE});
 try{
  for(const [width,height] of [[320,700],[844,390]]){
   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
   try{
    const errors=[],calls=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',async route=>{
     const request=route.request(),url=new URL(request.url());
     if(url.origin!==base.origin)return route.abort();
     if(url.pathname==='/api/shibuya/npc'){
      calls.push(request.postDataJSON());
      if(calls.length===2)return route.fulfill({json:{line:'次は交差点を見てくるよ。',action:'watch',source:'ai'}});
      if(calls.length===3)return route.abort();
     }
     return route.continue();
    });
    assert.equal((await page.goto(new URL('/shibuya/walk',base).href)).status(),200);
    const talk=page.locator('#npcTalk'),dial=page.locator('#npcDialog');
    await talk.waitFor();
    assert.equal(calls.length,0);
    const [anchor,punch]=await Promise.all([talk.boundingBox(),page.locator('#strike').boundingBox()]);
    assert.ok(anchor.height>=44&&(anchor.x+anchor.width<punch.x||anchor.y+anchor.height<punch.y));
    const response=page.waitForResponse(r=>r.url().endsWith('/api/shibuya/npc'));
    await talk.tap();
    await page.getByRole('button',{name:'このあとどうする？'}).tap();
    const fallback=await response;
    assert.equal(fallback.status(),200);
    assert.equal((await fallback.json()).source,'local');
    await page.waitForFunction(()=>document.querySelector('#npcMode').textContent.startsWith('街の会話'));
    assert.equal(calls.length,1);
    const box=await dial.boundingBox();
    assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height);
    await page.getByRole('textbox').fill('いい写真は撮れた？');
    await page.getByRole('button',{name:'送る'}).tap();
    await page.waitForFunction(()=>document.querySelector('#npcMode').textContent==='AI会話 · 会話のあと、交差点を眺める');
    assert.equal(await page.locator('#npcLine').textContent(),'次は交差点を見てくるよ。');
    assert.equal(calls[1].text,'いい写真は撮れた？');
    assert.equal(calls[1].met,true);
    await page.getByRole('button',{name:'こんばんは',exact:true}).tap();
    await page.waitForFunction(()=>document.querySelector('#npcMode').textContent.startsWith('街の会話'));
    await page.getByRole('button',{name:'会話を閉じる'}).tap();
    await dial.waitFor({state:'hidden'});
    await page.locator('#mapToggle').tap();
    assert.equal(await page.locator('#mapToggle').getAttribute('aria-pressed'),'true');
    await page.locator('#hold').tap();
    assert.equal(await page.locator('#hold').getAttribute('aria-pressed'),'true');
    assert.deepEqual(errors,[]);
   }finally{await page.close()}
  }
 }finally{await browser.close()}
});
