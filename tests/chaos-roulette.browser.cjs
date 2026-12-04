// Run with a local Worker and Playwright Chromium. Set SITE_URL to test a preview.
const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const base = process.env.SITE_URL || 'http://127.0.0.1:8788';
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE });
});
after(async () => { await browser?.close(); });

for (const mobile of [false, true]) {
  test(`roulette accepts ${mobile ? 'touch input on a phone viewport' : 'mouse input on desktop'}`, async () => {
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 900 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    try {
      const response = await page.goto(new URL('/chaos-roulette', base).href);
      assert.equal(response.status(), 200);
      const spin = page.locator('#chaos-spin');
      const count = page.locator('#chaos-draw');
      for (const number of ['01', '02']) {
        // Use real pointer hit-testing. A DOM click bypasses the overlapping dial.
        await spin.scrollIntoViewIfNeeded();
        const blocked = await spin.evaluate(button => {
          const box = button.getBoundingClientRect();
          return [0.1, 0.5, 0.9].flatMap(x => [0.1, 0.5, 0.9].map(y => {
            const hit = document.elementFromPoint(box.x + box.width * x, box.y + box.height * y);
            return button.contains(hit) ? null : hit?.outerHTML.slice(0, 80) ?? 'no element';
          })).filter(Boolean);
        });
        assert.deepEqual(blocked, []);
        if (mobile) await spin.tap({ timeout: 5000 });
        else await spin.click({ timeout: 5000 });
        await page.waitForFunction(expected =>
          document.getElementById('chaos-draw').textContent === '#' + expected, number,
          { timeout: 5000 });
        assert.equal(await count.textContent(), '#' + number);
        assert.equal(await page.locator('#chaos-history li').first().textContent(),
          await page.locator('#chaos-title').textContent());
      }
    } finally {
      await page.close();
    }
  });
}
