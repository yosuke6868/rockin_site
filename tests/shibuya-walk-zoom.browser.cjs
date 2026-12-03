const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.SITE_URL||'http://127.0.0.1:8788');

test('repeated mobile taps keep the walk at its normal scale in page and immersive modes',{timeout:30000},async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage(devices['iPhone 13']);
  await page.route(new URL('/shibuya-walk-render.mjs',base).href,r=>r.fulfill({
   contentType:'text/javascript',body:'export const createWalkRenderer=()=>()=>{};'
  }));
  await page.goto(new URL('/shibuya/walk',base).href);
  const scale=()=>page.evaluate(()=>window.visualViewport.scale);
  const doubleTap=async (selector,at)=>{
   const el=page.locator(selector);
   if(!at)await el.scrollIntoViewIfNeeded();
   const rect=await el.boundingBox();
   const x=rect.x+rect.width*(at?.[0]??.5),y=rect.y+rect.height*(at?.[1]??.5);
   await page.touchscreen.tap(x,y);
   await page.touchscreen.tap(x,y);
   await page.waitForTimeout(350);
   assert.equal(await scale(),1,selector+' changed the page scale');
  };
  const action=sel=>page.locator(sel).evaluate(el=>getComputedStyle(el).touchAction);
  assert.equal(await page.locator('meta[name=viewport]').getAttribute('content'),'width=device-width,initial-scale=1,viewport-fit=cover');
  for(const s of ['body','#walkStage','#view'])assert.equal(await action(s),'manipulation');
  for(const s of ['#walk','#strike','#stick'])assert.equal(await action(s),'none');
  await doubleTap('#strike');
  await doubleTap('#resetWalk');
  await doubleTap('#mapToggle');
  const map=page.locator('#mapToggle'),pressed=await map.getAttribute('aria-pressed');
  await map.tap();
  assert.notEqual(await map.getAttribute('aria-pressed'),pressed);
  await page.locator('#immerse').tap();
  assert.equal(await page.locator('#walkStage').getAttribute('data-immersed'),'true');
  await doubleTap('#walk',[.50,.35]);
  await doubleTap('#strike');
  await doubleTap('#resetWalk');
  await page.locator('#immerse').tap();
  assert.equal(await page.locator('#walkStage').getAttribute('data-immersed'),'false');
 }finally{await browser.close()}
});
