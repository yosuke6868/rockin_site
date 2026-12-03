// Run against local Wrangler: SITE_URL=http://127.0.0.1:8788 node --test tests/religion.browser.cjs
const assert = require('node:assert/strict');
const { readdirSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const base = new URL(process.env.SITE_URL || 'http://127.0.0.1:8788');
const prefix = '/religion/';
const root = join(__dirname, '../annex-assets/religion');
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name).slice(root.length + 1));
const url = path => new URL(path, base);
const mime = { html: /^text\/html/, css: /^text\/css/, js: /javascript/, svg: /^image\/svg\+xml/, webp: /^image\/webp/ };

test('each archived file is served, canonical links redirect, and the 404 stays scoped', async () => {
  assert.equal(files.filter(file => file.endsWith('.html')).length, 18);
  assert.equal(files.filter(file => file.startsWith('images/')).length, 43);
  for (const file of files) {
    const path = prefix + (file === '404.html' ? 'missing-page' : file.replace(/(^|\/)index\.html$/, '$1'));
    const response = await fetch(url(path), { redirect: 'manual' });
    assert.equal(response.status, file === '404.html' ? 404 : 200, path);
    assert.match(response.headers.get('content-type'), mime[file.split('.').pop()], path);
    await response.body.cancel();
  }
  for (const [path, target] of [
    ['/religion?preview=1', '/religion/?preview=1'],
    ['/religion/bulletin/sakuya', '/religion/bulletin/sakuya/'],
    ['/religion/bulletin/sakuya/index.html', '/religion/bulletin/sakuya/'],
  ]) {
    const response = await fetch(url(path), { redirect: 'manual' });
    assert.ok([301, 302, 307, 308].includes(response.status), path);
    assert.equal(new URL(response.headers.get('location'), base).href, url(target).href, path);
  }
  const head = await fetch(url('/religion/'), { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  const missing = await fetch(url('/not-a-mentor-route'));
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), {});
  for (const route of ['/', '/cutie', '/simulators', '/bayshore', '/train', '/flight', '/shibuya/walk']) {
    const response = await fetch(url(route));
    assert.equal(response.status, 200, route);
    assert.doesNotMatch(await response.text(), /class="shell fiction-note"/, route);
  }
  assert.equal((await fetch(url('/api/version'))).status, 200);
});

test('all page references resolve and annex interactions work on mobile and desktop', async () => {
  const executablePath = process.env.BROWSER_EXECUTABLE;
  const browser = await chromium.launch(executablePath ? { executablePath } : {});
  try {
    for (const width of [375, 1024]) {
      const page = await browser.newPage({ viewport: { width, height: 850 }, isMobile: width === 375,
        hasTouch: width === 375, reducedMotion: 'reduce' });
      await page.route('**/*', route => new URL(route.request().url()).origin === base.origin
        ? route.continue() : route.abort());
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const pages = files.filter(file => file.endsWith('.html'));
      const ids = new Map();
      const refs = new Set();
      for (const file of pages) {
        const path = prefix + (file === '404.html' ? 'missing-page' : file.replace(/(^|\/)index\.html$/, '$1'));
        const response = await page.goto(url(path).href);
        assert.equal(response.status(), file === '404.html' ? 404 : 200, path);
        assert.match(await page.locator('.fiction-note').innerText(), /架空の宗教団体/);
        assert.equal(await page.locator('#siteHeader').count(), 0);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, path);
        const info = await page.evaluate(() => ({
          ids: [...document.querySelectorAll('[id]')].map(el => el.id),
          urls: [...document.querySelectorAll('[href], [src], [srcset]')].flatMap(el =>
            ['href', 'src'].map(key => el.getAttribute(key)).filter(Boolean)
              .concat((el.getAttribute('srcset') || '').split(',').map(item => item.trim().split(/\s+/)[0]).filter(Boolean)))
            .map(value => new URL(value, location.href).href),
        }));
        ids.set(path, new Set(info.ids));
        for (const ref of info.urls) refs.add(ref);
      }
      for (const ref of refs) {
        const parsed = new URL(ref);
        assert.equal(parsed.origin, base.origin, ref);
        if (parsed.pathname === '/' && parsed.hash === '#annex-title') continue;
        assert.ok(parsed.pathname.startsWith(prefix), ref);
        if (parsed.hash) assert.ok(ids.get(parsed.pathname)?.has(decodeURIComponent(parsed.hash.slice(1))), ref);
        else assert.ok(ids.has(parsed.pathname) || files.includes(parsed.pathname.slice(prefix.length)), ref);
      }
      await page.goto(url('/').href);
      await page.locator('#annexMenu summary').click();
      await page.locator('#annexMenu a[href="/religion/"]').click();
      assert.equal(new URL(page.url()).pathname, prefix);
      await page.locator('.map-key [data-place="basin"]').click();
      assert.ok(await page.locator('#place-basin').isVisible());
      assert.equal(await page.locator('#place-hall').isVisible(), false);
      await page.locator('#moon-age').fill('15');
      assert.equal(await page.locator('#phase-name').innerText(), '満月');
      assert.match(await page.locator('.orb').evaluate(el => getComputedStyle(el).backgroundImage), /\/religion\/images\/moon-cycle\.webp/);
      await page.locator('[data-season="summer"]').click();
      assert.ok(await page.locator('#season-summer').isVisible());
      await page.goto(url('/religion/photographs/').href);
      assert.equal(await page.locator('[data-view]').count(), 16);
      await page.locator('[data-view]').first().click();
      assert.ok(await page.locator('.folio-dialog').isVisible());
      assert.equal(await page.locator('#slide-img').evaluate(async el => { await el.decode(); return el.naturalWidth; }) > 0, true);
      await page.locator('[data-step="1"]').click();
      assert.match(await page.locator('#slide-count').innerText(), /2 \/ 16/);
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('.folio-dialog').isVisible(), false);
      await page.locator('.fiction-note a').click();
      assert.equal(new URL(page.url()).hash, '#annex-title');
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});
