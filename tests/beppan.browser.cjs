// Run against a local Worker with Playwright and Chromium installed.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.env.SITE_URL || 'http://127.0.0.1:8788');
const url = route => new URL(route, base).href;

test('Beppan is discoverable, has touch-sized controls, and can finish on desktop and phone', async () => {
  const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE || undefined });
  try {
    for (const width of [320, 390, 1440]) {
      const mobile = width < 500;
      const context = await browser.newContext({
        viewport: { width, height: mobile ? 780 : 940 }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
      });
      try {
        await context.route('**/*', route => new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort());
        const page = await context.newPage();
        page.setDefaultTimeout(6000);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        const click = locator => mobile ? locator.tap() : locator.click();
        const assertWidth = async () => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        await page.goto(url('/'));
        const homeLink = page.locator('.home-case[href="/beppan"]');
        assert.match(await homeLink.innerText(), /別班/);
        for (const alias of ['/beppan','/beppan/','/beppan.html']) {
          const route = await page.request.get(url(alias + '?destination=https://example.com'), { maxRedirects: 0 });
          assert.equal(route.status(), 302);
          assert.equal(route.headers().location, 'https://web-playground.sakana-lab.workers.dev/beppan/');
        }
        await page.goto(url('/beppan/dossier'));
        const start = page.locator('#bb-start');
        await assertWidth();
        assert.ok((await start.boundingBox()).height >= 44);
        await click(start);
        assert.equal(await page.locator('#bb-chapter-title').innerText(), '消えた入港記録');
        assert.equal(await page.locator('#catalogTab').getAttribute('data-category-active'), '');
        const review = name => click(page.getByRole('button', { name: name + 'を開く', exact: true }));
        const report = async (option, result) => {
          await click(page.locator('#bb-options label').filter({ hasText: option }));
          await click(page.locator('#bb-submit'));
          assert.equal(await page.locator('#bb-outcome-title').innerText(), result);
          await assertWidth();
          await click(page.locator('#bb-next'));
        };
        await click(page.locator('#bb-options label').filter({ hasText: '旧製氷所' }));
        assert.equal(await page.locator('#bb-submit').isDisabled(), true);
        await review('夜勤の荷役係');
        await page.reload();
        assert.match(await start.innerText(), /調査を再開する/);
        await click(start);
        assert.match(await page.locator('#bb-budget').innerText(), /1 件/);
        await review('はがれた送り札');
        assert.equal(await page.locator('.bb-file--open').count(), 2);
        assert.equal(await page.getByRole('button', { name: '港の気象月報は未確認' }).isDisabled(), true);
        await assertWidth();
        await report('旧製氷所', '根拠を確認');
        await review('船員の手帳');
        await review('会館の通話控え');
        await report('三崎', '根拠を確認');
        await review('証言者の手紙');
        await review('公開稿の比較表');
        await report('第二稿を公表', '根拠を確認');
        assert.equal(await page.locator('#bb-ending-title').innerText(), '名前のない功績');
        assert.equal(await page.locator('#bb-ending-rank').innerText(), 'RANK S');
        assert.equal(await page.locator('#bb-ending-log details').count(), 3);
        await assertWidth();
        await page.reload();
        await click(start);
        assert.equal(await page.locator('#bb-ending-rank').innerText(), 'RANK S');
        await click(page.locator('#bb-restart'));
        await click(page.getByRole('button', { name: '続ける' }));
        assert.equal(await page.locator('#bb-ending-rank').innerText(), 'RANK S');
        await click(page.locator('#bb-restart'));
        await click(page.getByRole('button', { name: 'やり直す' }));
        await page.locator('#bb-chapter-title').waitFor({ state: 'visible' });
        assert.equal(await page.locator('#bb-chapter-title').innerText(), '消えた入港記録');
        assert.match(await page.locator('#bb-budget').innerText(), /2 件/);
        if (!mobile) {
          await review('港の気象月報');
          await review('食堂のレシート');
          await report('旧製氷所', '結論は一致・根拠不足');
          await review('船員の手帳');
          await review('会館の通話控え');
          await report('青野', '判断を修正');
          await review('夜明けの時刻表');
          await review('広報の催促');
          await report('第一稿を公表', '判断を修正');
          assert.equal(await page.locator('#bb-ending-rank').innerText(), 'RANK B');
        }
        assert.deepEqual(errors, []);
        await page.goto(url('/catalog#small-plays'));
        await page.locator('#catalog-query').fill('べっぱん');
        assert.deepEqual(await page.locator('.catalog-section li a:visible').evaluateAll(links => links.map(link => link.pathname)), ['/beppan']);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
});
