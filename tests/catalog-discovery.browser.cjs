// Offline Chromium test of the actual catalog template and shared manifest.
// No Worker, shared header, network, or real browser persistence is required.
const assert = require('node:assert/strict');
const {test,before,after} = require('node:test');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
let browser,html,paths;
before(async()=>{
 const data=await import('../experience-catalog.mjs');
 paths=data.experienceGroups.flatMap(g=>g.items.map(i=>i[0]));
 html=readFileSync(join(__dirname,'../catalog.html'),'utf8').replace('<!-- EXPERIENCE_JUMPS -->',()=>data.experienceJumpLinks).replace('<!-- EXPERIENCE_SECTIONS -->',()=>data.experienceSections);
 browser=await chromium.launch(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{});
});
after(async()=>{await browser?.close()});
async function withPage(options,run){
 const page=await browser.newPage(options);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{await run(page);assert.deepEqual(errors,[])}finally{await page.close()}
}
async function load(page,blocked=false,reset=true){
 if(reset)await page.evaluate(blocked=>{const store=new Map();Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>{if(blocked)throw Error('blocked');store.set(k,v)}}})},blocked);
 await page.setContent(html);
}
const visible=page=>page.locator('.catalog-section li a:visible');
const hrefs=links=>links.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href')));
for(const width of [320,375,540,541,768,1440])test('catalog interactions and layout at '+width+'px',async()=>{
 await withPage({viewport:{width,height:900}},async page=>{
  await load(page);assert.deepEqual(await hrefs(visible(page)),paths);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  for(const el of await page.locator('.catalog-section li :is(a,button)').all()){const box=await el.boundingBox();assert.ok(box&&box.height>=44&&box.width>=44&&box.x>=0&&box.x+box.width<=width)}
  const query=page.getByRole('searchbox',{name:'体験を検索'}),status=page.locator('#catalog-status');
  await query.fill('３Ｄ　箱庭');assert.deepEqual(await hrefs(visible(page)),['/sky-isle']);assert.equal(await status.textContent(),'1件');
  await query.fill('星空 存在しない検索語');assert.equal(await visible(page).count(),0);assert.match(await status.textContent(),/該当する体験がありません/);
  await query.fill('');assert.deepEqual(await hrefs(visible(page)),paths);assert.equal(await status.textContent(),'');
  const pin=page.locator('#vehicles li').first().locator('button'),favorites=page.locator('[data-scope=favorites]');
  await pin.click();assert.equal(await pin.getAttribute('aria-pressed'),'true');await favorites.click();assert.deepEqual(await hrefs(visible(page)),[paths[0]]);
  await load(page,false,false);await favorites.click();assert.deepEqual(await hrefs(visible(page)),[paths[0]]);
  await pin.click();assert.equal(await visible(page).count(),0);assert.equal(await favorites.evaluate(el=>el===document.activeElement),true);
  await page.evaluate(()=>{localStorage.setItem('mentor-desk-launch-recent-v1',JSON.stringify(['/stars','/stars','/unknown']));document.dispatchEvent(new CustomEvent('desk-library-recent'))});
  await page.locator('[data-scope=recent]').click();assert.deepEqual(await hrefs(visible(page)),['/stars']);
  await query.fill('車');assert.equal(await visible(page).count(),0);await query.fill('');await page.locator('[data-scope=all]').click();
  const pick=page.locator('#catalog-pick-link'),old=await pick.getAttribute('href');assert.ok(paths.includes(old));await page.locator('#catalog-pick-next').click();assert.notEqual(await pick.getAttribute('href'),old);assert.ok(paths.includes(await pick.getAttribute('href')));
 });
});
test('no JavaScript keeps all destinations available',async()=>{
 await withPage({javaScriptEnabled:false,viewport:{width:320,height:667}},async page=>{
  await page.setContent(html);assert.deepEqual(await hrefs(visible(page)),paths);assert.equal(await page.locator('#catalog-search').isHidden(),true);assert.equal(await page.locator('#catalog-pick').isHidden(),true);
 });
});
test('blocked writes retain favorites in the current screen with a warning',async()=>{
 await withPage({},async page=>{await load(page,true);await page.locator('#vehicles li').first().locator('button').click();assert.equal(await page.locator('#catalog-storage-status').isVisible(),true);await page.locator('[data-scope=favorites]').click();assert.deepEqual(await hrefs(visible(page)),[paths[0]])});
});
