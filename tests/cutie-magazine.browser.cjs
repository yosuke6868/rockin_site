// Run against a local Worker with a fresh CUTIE_VOTES object.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.env.SITE_URL || 'http://127.0.0.1:8788');

test('member covers follow shared votes, including ties, on desktop and mobile', async () => {
  const browser = await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE});
  try {
    const pages = [];
    const errors = [];
    for (const width of [320, 1200]) {
      const page = await browser.newPage({viewport:{width,height:800},reducedMotion:'reduce'});
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
      await page.goto(new URL('/cutie',base).href);
      await page.waitForFunction(() => document.querySelector('#cover-rank').textContent.includes('最初'));
      pages.push(page);
    }
    const [mobile, desktop] = pages;
    const vote = (kind,id) => mobile.locator('[data-vote-kind="'+kind+'"][data-vote-id="'+id+'"]').click();
    const coverIs = (page,name) => page.waitForFunction(n => document.querySelector('#cover-body h2').textContent === n,name);
    await vote('songs',0);
    await mobile.waitForFunction(() => document.querySelector('#songsTotal').textContent.includes('1票'));
    assert.match(await desktop.locator('#cover-rank').innerText(),/最初/);
    const names = await mobile.locator('.member h3').allTextContents();
    for (const [id, name] of names.entries()) {
      await vote('members',id);
      if (id > 0) {
        await desktop.getByRole('button',{name,exact:true}).click();
        await coverIs(desktop,name);
        await vote('members',id);
      }
      await Promise.all(pages.map(page => coverIs(page,name)));
      assert.equal(await mobile.locator('#cover-body .story-links a').count(), 2);
      if (id < names.length - 1) {
        // Give the next member enough votes to draw level on the next iteration.
        for (let i = 0; i < id; i++) await vote('members',id+1);
      }
    }
    for (const [id, name] of names.entries()) {
      await mobile.locator('[data-story="'+id+'"]').click();
      assert.equal(await mobile.locator('dialog[open] h2').innerText(),name);
      await mobile.keyboard.press('Escape');
    }
    await mobile.locator('#voices').scrollIntoViewIfNeeded();
    assert.equal(await mobile.locator('#live-photos figure').count(), 5);
    assert.equal(await mobile.locator('#history li').count(), 8);
    assert.equal(await mobile.locator('#voices .embed-toggle').count(), 4);
    assert.equal(await mobile.locator('.fan-wall').evaluate(el => el.getBoundingClientRect().top),0);
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
  }
});
