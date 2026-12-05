// Run against a local Worker: node --test tests/cockpit-layout.browser.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.env.SITE_URL || 'http://127.0.0.1:8788');
const cases = [
  ['/bayshore', '#bayshoreApp'],
  ['/train', '#trainApp'],
  ['/flight', '#flightApp'],
];
test('adaptive cockpit preserves canvas and controls across layouts', async () => {
  const browser = await chromium.launch({headless:true, ...(process.env.BROWSER_EXECUTABLE ? {executablePath:process.env.BROWSER_EXECUTABLE} : {})});
  try {
    for (const [path, id] of cases) {
      for (const [width,height,wide] of [[320,568,false],[390,844,false],[844,390,true],[1024,768,true],[1440,900,true]]) {
        const page = await browser.newPage({viewport:{width,height}});
        try {
          const response = await page.goto(new URL(path,base).href);
          assert.ok(response.ok(),path);
          const app = page.locator(id);
          const stage = app.locator(':scope > .experience-stage');
          const view = stage.locator(':scope > .experience-view');
          const controls = stage.locator(':scope > .experience-controls');
          const toggle = app.locator('.desk-cockpit-toggle');
          assert.equal(await toggle.isVisible(),wide,path+' '+width);
          const display = () => stage.evaluate(e=>getComputedStyle(e).display);
          const checkOverflow = async () => {
            assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path+' page overflow '+width);
            assert.ok(await controls.evaluate(e=>e.scrollWidth<=e.clientWidth+1),path+' controls overflow '+width);
          };
          await checkOverflow();
          const canvas = await view.locator('canvas').elementHandle();
          if(wide){
            assert.equal(await display(),'grid');
            const a=await view.boundingBox(),b=await controls.boundingBox();
            assert.ok(a.x+a.width<=b.x+1);
            await toggle.focus();
            await page.keyboard.press('Space');
            assert.equal(await toggle.isChecked(),false);
            assert.notEqual(await display(),'grid');
            const c=await view.boundingBox(),d=await controls.boundingBox();
            assert.ok(c.y+c.height<=d.y+1);
            await checkOverflow();
            await page.keyboard.press('Space');
            assert.equal(await toggle.isChecked(),true);
            assert.equal(await display(),'grid');
          } else {
            assert.notEqual(await display(),'grid');
          }
          assert.ok(await canvas.evaluate(e=>e.isConnected && e.getBoundingClientRect().width>0 && e.getBoundingClientRect().height>0));
        } finally { await page.close(); }
      }
    }
  } finally { await browser.close(); }
});
