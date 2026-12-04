const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,devices}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.SITE_URL||'http://127.0.0.1:8788');

test('muted mobile walk gives a rear warning before the second van unloads, without intercepting touch',{timeout:30000},async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage(devices['iPhone 13']);
  await page.route(new URL('/shibuya-walk-render.mjs',base).href,r=>r.fulfill({
   contentType:'text/javascript',body:'export const createWalkRenderer=()=>()=>{};'
  }));
  await page.route(new URL('/shibuya-walk.js',base).href,async r=>{
   const response=await r.fetch(),source=await response.text(),needle="let light='night'";
   assert.ok(source.includes(needle));
   await r.fulfill({response,body:source.replace(needle,`
    player=newWalker({x:0,z:0,yaw:-.87,pitch:.03});
    traffic.people=[];traffic.cars=[];
    traffic.wanted={x:0,z:0,score:6,deployed:0,reported:new Set(),until:30};
    window.riotTestTime=()=>traffic.time;
   `+needle)});
  });
  await page.goto(new URL('/shibuya/walk',base).href);
  const marker=page.locator('#riot-rear');
  await marker.waitFor({state:'visible',timeout:15000});
  assert.match(await marker.textContent(),/後方から機動隊/);
  assert.ok(await page.evaluate(()=>riotTestTime())<9.7,'warning appeared after the second van arrived');
  assert.equal(await marker.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
  await page.locator('#resetWalk').tap();
  await marker.waitFor({state:'hidden'});
 }finally{await browser.close()}
});
