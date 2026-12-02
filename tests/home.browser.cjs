// Run against a local Worker with Playwright and Chromium installed.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { test, before, after } = require('node:test');
const { mkdir } = require('node:fs/promises');
const { join } = require('node:path');

const base = new URL(process.env.SITE_URL || 'http://127.0.0.1:8788');
const destinations = [
  '/bayshore', '/flight', '/train', '/shibuya', '/aquarium',
  '/game', '/lab', '/travel', '/fortune', '/lexicon', '/cutie', '/coaching',
];
const themeOrder = ['american', 'wa', 'mario', 'mac', 'christmas', 'halloween', 'toy', 'comic', 'letter', 'american'];
const fixedThemes = {
  '/bayshore': 'bayshore', '/flight': 'flight', '/train': 'rail', '/shibuya': 'city',
  '/aquarium': 'ocean', '/cutie': 'pink',
};
const media = ['bayshore', 'flight', 'train', 'shibuya', 'aquarium'];
let browser;

before(async () => {
  const executablePath = process.env.BROWSER_EXECUTABLE;
  browser = await chromium.launch(executablePath ? { executablePath } : {});
}, { timeout: 20000 });
after(async () => { await browser?.close(); });

async function withPage(options, run) {
  const context = await browser.newContext(options);
  try {
    const errors = [];
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', error => errors.push(error.message));
    // The suite targets the local Worker, not the third-party assets on some pages.
    await page.route('**/*', route => new URL(route.request().url()).origin === base.origin
      ? route.continue() : route.abort());
    const go = async path => {
      const response = await page.goto(new URL(path, base).href);
      assert.equal(response.status(), 200, path);
    };
    await run(page, go);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

test('home leads with the drive at phone and desktop widths, with one link per destination', async () => {
  for (const width of [320, 375, 430, 768, 1440]) {
    await withPage({ viewport: { width, height: width < 700 ? 667 : 900 }, isMobile: width < 700 }, async (page, go) => {
      const requests = [];
      page.on('request', request => requests.push(new URL(request.url()).pathname));
      await go('/');
      assert.equal(await page.title(), '寄り道｜ちょっと別の場所へ。');
      const actual = await page.locator('main a[href^="/"]:not([href^="/#"])').evaluateAll(
        links => links.map(link => link.getAttribute('href'))
      );
      assert.deepEqual(actual, destinations);
      assert.equal(await page.locator('.feature-cta').getAttribute('href'), '/bayshore');
      assert.equal(await page.locator('main canvas, script[src]').count(), 0);
      assert.ok(requests.every(path => !path.startsWith('/api/')), 'home made an API request');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const cta = await page.locator('.feature-cta').boundingBox();
      const next = await page.locator('.feature-more').boundingBox();
      assert.ok(cta.height >= 44 && cta.y + cta.height <= 667 && next.y + next.height <= 667, `${width}px`);
      const hero = page.locator('.feature img');
      await hero.evaluate(image => image.decode());
      assert.equal(await hero.getAttribute('fetchpriority'), 'high');
      assert.equal(await page.locator('main img[loading=lazy]').count(), 4);
      assert.equal(await page.locator('.scene-frame').first().evaluate(frame =>
        getComputedStyle(frame, '::before').position === 'fixed' && getComputedStyle(frame).clipPath !== 'none'
      ), true);
      await page.locator('.feature-more').click();
      await page.waitForURL('**/#experiences');
      const section = await page.locator('#experiences').boundingBox();
      const header = await page.locator('#siteHeader').boundingBox();
      assert.ok(section.y >= header.y + header.height - 1 && section.y < 200);
      if (process.env.HOME_SCREENSHOTS_DIR && [375, 1440].includes(width)) {
        await mkdir(process.env.HOME_SCREENSHOTS_DIR, { recursive: true });
        await page.evaluate(() => { window.scrollTo(0, 0); });
        await page.screenshot({ path: join(process.env.HOME_SCREENSHOTS_DIR, `home-${width}.png`), fullPage: true });
      }
    });
  }
});

test('the native disclosure works by keyboard and closes on navigation', async () => {
  await withPage({ viewport: { width: 375, height: 667 } }, async (page, go) => {
    await go('/');
    const summary = page.locator('#siteMenu summary');
    const links = page.locator('#siteMenu a');
    assert.equal(await links.first().isVisible(), false);
    await summary.focus();
    await page.keyboard.press('Enter');
    assert.equal(await links.first().isVisible(), true);
    assert.deepEqual(await links.evaluateAll(items => items.map(link => link.getAttribute('href'))),
      ['/#experiences', '/#small-plays', '/cutie', '/coaching']);
    await page.keyboard.press('Tab');
    assert.equal(await links.first().evaluate(link => document.activeElement === link), true);
    await page.keyboard.press('Escape');
    assert.equal(await links.first().isVisible(), false);
    assert.equal(await summary.evaluate(node => document.activeElement === node), true);
    await summary.click();
    await page.getByRole('link', { name: '小さな遊び', exact: true }).click();
    await page.waitForURL('**/#small-plays');
    assert.equal(await summary.evaluate(node => !node.parentElement.open), true);
    assert.equal(await page.locator('#small-plays').evaluate(node => document.activeElement === node), true);
    await summary.click();
    await page.getByRole('link', { name: 'きゅーすと', exact: true }).click();
    await page.waitForURL('**/cutie');
    await summary.click();
    assert.equal(await page.locator('#siteMenu a[aria-current=page]').getAttribute('href'), '/cutie');
    await page.getByRole('link', { name: '育成記録', exact: true }).click();
    await page.waitForURL('**/coaching');
    await summary.click();
    assert.equal(await page.locator('#siteMenu a[aria-current=page]').getAttribute('href'), '/coaching');
    await page.getByRole('link', { name: '寄り道 ホーム' }).click();
    await page.waitForURL(new URL('/', base).href);
  });
});

test('original routes and aliases remain available and themes are preserved', async () => {
  await withPage({ viewport: { width: 320, height: 667 } }, async (page, go) => {
    await go('/index.html');
    assert.equal(await page.locator('.site-brand').getAttribute('aria-current'), 'page');
    const theme = () => page.locator('html').getAttribute('data-theme');
    const button = page.locator('#themeButton');
    for (let i = 0; i < themeOrder.length; i++) {
      if (i) await button.click();
      assert.equal(await theme(), themeOrder[i]);
    }
    await button.click();
    await page.reload();
    assert.equal(await theme(), 'wa');

    for (const path of destinations) {
      for (const alias of [path, path + '/', path + '.html']) {
        const response = await page.request.get(new URL(alias, base).href);
        assert.equal(response.status(), 200, alias);
        assert.match(await response.text(), /id="siteHeader"/, alias);
      }
      await go(path);
      assert.equal(await theme(), fixedThemes[path] || 'wa', path);
      assert.equal(await button.isVisible(), !fixedThemes[path], path);
      const logo = await page.locator('.site-brand').boundingBox();
      const menu = await page.locator('#siteMenu summary').boundingBox();
      assert.ok(logo.x >= 0 && menu.x + menu.width <= 320, path);
    }
    await go('/');
    assert.equal(await theme(), 'wa', 'fixed themes must not overwrite the saved preference');
  });
});

test('links and the menu remain usable with JavaScript off, and images are served as WebP', async () => {
  await withPage({ javaScriptEnabled: false, viewport: { width: 375, height: 667 } }, async (page, go) => {
    await go('/');
    await page.locator('#siteMenu summary').click();
    assert.equal(await page.getByRole('link', { name: 'きゅーすと', exact: true }).isVisible(), true);
    await page.getByRole('link', { name: '体験を見る', exact: true }).click();
    await page.waitForURL('**/#experiences');
    await page.locator('main a[href="/train"]').click();
    await page.waitForURL('**/train');
    for (const name of media) {
      const url = new URL('/home-media/' + name + '.webp', base).href;
      const response = await page.request.get(url);
      assert.equal(response.status(), 200);
      assert.equal(response.headers()['content-type'], 'image/webp');
      const bytes = await response.body();
      assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    }
  });
});

test('driving, flying, observation, and local shared services still start', async () => {
  await withPage({ viewport: { width: 900, height: 820 } }, async (page, go) => {
    await go('/bayshore');
    await page.locator('#gas').hover();
    await page.mouse.down();
    await page.waitForFunction(() => document.getElementById('gas').dataset.active === 'true');
    await page.mouse.up();
    await page.waitForFunction(() => document.getElementById('gas').dataset.active === 'false');

    await go('/train');
    await page.locator('#pedal').hover();
    await page.mouse.down();
    await page.waitForFunction(() => Number(document.getElementById('speed').textContent) > 0);
    await page.mouse.up();

    await go('/flight');
    await page.locator('#throttle').fill('87');
    await page.waitForFunction(() => document.getElementById('throttleValue').textContent === '87%');

    await go('/shibuya');
    await page.locator('[data-light-choice=dusk]').click();
    assert.equal(await page.locator('html').getAttribute('data-light'), 'dusk');

    await go('/aquarium');
    await page.locator('[data-tank=mine]').click();
    assert.equal(await page.locator('[data-tank=mine]').getAttribute('aria-pressed'), 'true');

    const [socket] = await Promise.all([
      page.waitForEvent('websocket', socket => new URL(socket.url()).pathname === '/api/cutie-votes/live'),
      go('/cutie'),
    ]);
    assert.ok(socket.url().startsWith('ws'));
    await page.waitForFunction(() => [...document.querySelectorAll('.vote-button')].some(button => !button.disabled));
  });
});

test('mobile touch holds the accelerator without selecting text or swiping away', async () => {
  await withPage({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true }, async (page, go) => {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 0 }],
    });
    await go('/bayshore');
    const accelerator = page.locator('#gas');
    await accelerator.scrollIntoViewIfNeeded();
    const gas = await accelerator.boundingBox();
    await touch('touchStart', gas.x + gas.width / 2, gas.y + gas.height / 2);
    await page.waitForFunction(() => document.getElementById('gas').dataset.active === 'true');
    // Keep contact beyond a normal tap, as on a mobile long press.
    await page.waitForTimeout(700);
    assert.equal(await accelerator.getAttribute('data-active'), 'true');
    assert.equal(await page.evaluate(() => window.getSelection().toString()), '');
    await touch('touchEnd');
    await page.waitForFunction(() => document.getElementById('gas').dataset.active === 'false');
    assert.equal(new URL(page.url()).pathname, '/bayshore');

    await go('/');
    const heading = await page.locator('#feature-title').boundingBox();
    await touch('touchStart', 308, heading.y + 10);
    await touch('touchMove', 180, heading.y + 10);
    await touch('touchMove', 62, heading.y + 10);
    await touch('touchEnd');
    await page.waitForTimeout(120);
    assert.equal(new URL(page.url()).pathname, '/');
  });
});
