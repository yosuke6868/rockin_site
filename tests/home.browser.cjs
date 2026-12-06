// Run against a local Worker with Playwright and Chromium installed.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { test, before, after } = require('node:test');
const { mkdir } = require('node:fs/promises');
const { join } = require('node:path');

const base = new URL(process.env.SITE_URL || 'http://127.0.0.1:8788');
const destinations = [
  '/bayshore', '/flight', '/train', '/shibuya', '/aquarium', '/savanna',
  '/beppan/dossier', '/sky-isle', '/game', '/crab', '/lab', '/travel', '/fortune', '/cutie', '/stars',
];
const themes = ['american', 'wa', 'mario', 'mac', 'christmas', 'halloween', 'toy', 'comic', 'letter'];
const fixedThemes = {
  '/bayshore': 'bayshore', '/flight': 'flight', '/train': 'rail', '/shibuya': 'city',
  '/beppan/dossier': 'beppan', '/aquarium': 'ocean', '/savanna': 'savanna', '/cutie': 'pink', '/stars': 'stars',
};
const catalogGroups = {
  vehicles: ['/bayshore', '/train', '/flight', '/ferry', '/simulators/others', '/aobane/'],
  animals: ['/shibuya/walk', '/shibuya', '/aquarium', '/nereid/', '/savanna', '/stars'],
  'small-plays': ['/beppan', '/sky-isle', '/chaos-roulette', '/phase-lock', '/game', '/crab', '/lab', '/38f', '/kaiju'],
  annex: ['/travel', '/fortune', '/cutie', '/religion/'],
};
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

const hrefsOf = links => links.evaluateAll(items => items.map(link => link.getAttribute('href')));
const themeOf = page => page.locator('html').getAttribute('data-theme');
const themeTrigger = page => page.getByRole('button', { name: /^テーマ変更/ });

test('Shibuya stays close to the 38F feature and opens the walking mode without JavaScript', async () => {
  for (const width of [320, 375, 768, 1440]) {
    const height = width < 700 ? 667 : 900;
    await withPage({ viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700,
      javaScriptEnabled: false, reducedMotion: 'reduce' }, async (page, go) => {
      await go('/');
      const card = page.getByRole('link', { name: '渋谷さんぽ 一人称モード 渋谷を歩く' });
      const box = await card.boundingBox();
      assert.ok(box && box.x >= 0 && box.x + box.width <= width && box.y >= 0
        && box.y + box.height <= height && box.width >= 250 && box.height >= 44, `${width}px`);
      assert.ok(await card.locator('img').evaluate(async img => { await img.decode(); return img.naturalWidth > 0; }));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      if (width < 700) await card.tap();
      else await card.click();
      await page.waitForURL('**/shibuya/walk');
      assert.equal(await page.getByRole('heading', { name: '渋谷さんぽ', level: 1 }).isVisible(), true);
    });
  }
});

test('corporate home leads with the feature and work, exposes the philosophy, and keeps the separate catalog', async () => {
  for (const width of [320, 375, 430, 768, 1440]) {
    const mobile = width < 700;
    await withPage({ viewport: { width, height: mobile ? 667 : 900 }, isMobile: mobile, hasTouch: mobile,
      reducedMotion: 'reduce' }, async (page, go) => {
      const requests = [];
      page.on('request', request => requests.push(new URL(request.url()).pathname));
      await go('/');
      assert.equal(await page.title(), 'Mentor Desk | 遊び心から、次の可能性を。');
      assert.equal(await page.locator('.site-name').textContent(), 'Mentor Desk');
      assert.equal(await page.getByRole('link', { name: 'Mentor Desk ホーム', exact: true }).getAttribute('href'), '/');
      assert.equal(await themeTrigger(page).evaluate(button => {
        const style = getComputedStyle(button);
        return style.borderTopWidth === '1px' && style.borderTopStyle === 'solid'
          && style.borderTopColor === style.color && style.backgroundColor === 'rgba(0, 0, 0, 0)';
      }), true);
      const tabs = page.locator('.site-categories .site-tab');
      assert.deepEqual(await tabs.allTextContents(), ['シミュレータ', '渋谷さんぽ', '体験一覧']);
      const boxes = await Promise.all((await tabs.all()).map(tab => tab.boundingBox()));
      assert.ok(boxes.every((box, index) => box && box.x >= 0 && box.x + box.width <= width && box.height >= 44
        && Math.abs(box.y - boxes[0].y) < 1 && (!index || box.x > boxes[index - 1].x)), `navigation at ${width}px`);
      const headerSize = await page.locator('#siteHeader').boundingBox();
      assert.ok(headerSize.height <= (width <= 820 ? 96 : 68), `header height at ${width}px`);
      assert.deepEqual(await hrefsOf(page.locator('main .vehicle-cards a')), catalogGroups.vehicles.slice(0, 3));
      assert.equal(await page.locator('#introTitle').textContent(), '遊び心から、次の可能性を。');
      const sections = page.locator('main > :is(#vehicles, .lab-hero, #projects, #philosophy, #values)');
      assert.deepEqual(await sections.evaluateAll(nodes => nodes.map(node => node.id || node.classList[0])),
        ['lab-hero', 'projects', 'philosophy', 'values', 'vehicles']);
      assert.equal(await page.locator('main .project, main canvas, main script[src]').count(), 0);
      assert.equal(await page.locator('#community, #communityMenu, a[href="/coaching"], a[href="/lexicon"]').count(), 0);
      const shortcuts = page.locator('.home-directory-grid a');
      assert.deepEqual(await hrefsOf(shortcuts), ['/catalog#vehicles', '/catalog#animals', '/catalog#small-plays', '/catalog#annex']);
      assert.equal(await page.locator('.home-directory a[href="/catalog"]').isVisible(), true);
      for (const link of await shortcuts.all()) {
        const box = await link.boundingBox();
        assert.ok(box && box.height >= 44 && box.x >= 0 && box.x + box.width <= width, `shortcut at ${width}px`);
      }
      assert.ok(requests.every(path => !path.startsWith('/api/')), 'home made an API request');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);

      if (process.env.HOME_SCREENSHOTS_DIR && [375, 1440].includes(width)) {
        await mkdir(process.env.HOME_SCREENSHOTS_DIR, { recursive: true });
        await page.screenshot({ path: join(process.env.HOME_SCREENSHOTS_DIR, `home-${width}.png`), fullPage: true });
      }

      assert.equal(await page.locator('#philosophy').evaluate(node => node.tagName), 'SECTION');
      assert.equal(await page.locator('.artwork svg').isVisible(), true);
      assert.equal(await page.locator('#values').isVisible(), true);

      const observation = shortcuts.filter({ hasText: '観察する' });
      if (mobile) await observation.tap();
      else await observation.click();
      await page.waitForURL('**/catalog#animals');
      assert.equal(await page.getByRole('heading', { name: '体験一覧', level: 1 }).count(), 1);
      assert.equal(await page.locator('#catalogTab').getAttribute('data-category-active'), '');
      for (const [id, expected] of Object.entries(catalogGroups)) {
        const entries = page.locator(`#${id} li a`);
        assert.deepEqual(await hrefsOf(entries), expected, id);
        const entryBoxes = await Promise.all((await entries.all()).map(entry => entry.boundingBox()));
        assert.ok(entryBoxes.every(box => box && box.height >= 44 && box.x >= 0 && box.x + box.width <= width),
          `${id} at ${width}px`);
        assert.equal(entryBoxes.filter(box => Math.abs(box.y - entryBoxes[0].y) < 1).length, width <= 540 ? 1 : 2,
          `${id} columns at ${width}px`);
      }
      const target = await page.locator('#animals').boundingBox();
      const header = await page.locator('#siteHeader').boundingBox();
      assert.ok(target.y >= header.y + header.height - 1 && target.y < 200, 'sticky header does not cover the target');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    });
  }
});

test('38F is the lead feature, has its own catalog entry, and redirects to the fixed public site', async () => {
  for (const width of [320, 375, 768, 1440]) {
    const height = width < 700 ? 667 : 900;
    await withPage({ viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700,
      javaScriptEnabled: false, reducedMotion: 'reduce' }, async (page, go) => {
      await go('/');
      const feature = page.getByRole('link', { name: /38F 東京、窓辺の夜 38Fを開く/ });
      assert.equal(await feature.getAttribute('href'), '/38f');
      const box = await feature.boundingBox();
      assert.ok(box && box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height, `feature at ${width}px`);
      assert.ok(await feature.locator('img').evaluate(async image => {
        await image.decode();
        return image.naturalWidth === 816;
      }));
      const redirect = await page.request.get(new URL('/38f?destination=https://example.com', base).href, { maxRedirects: 0 });
      assert.equal(redirect.status(), 302);
      assert.equal(redirect.headers().location, 'https://web-playground.sakana-lab.workers.dev/');
    });
  }
});

test('the homepage shows an illustrated Shin Godzilla link next to 38F without JavaScript', async () => {
  for (const width of [320, 1440]) {
    await withPage({ viewport:{width,height:760}, javaScriptEnabled:false }, async (page, go) => {
      await go('/');
      const entry=page.getByRole('link',{name:'シン・ゴジラ プレイする'});
      assert.equal(await entry.getAttribute('href'),'/kaiju');
      const box=await entry.boundingBox();
      assert.ok(box && box.height>=44 && box.x>=0 && box.x+box.width<=width && box.y<760);
      await entry.scrollIntoViewIfNeeded();
      const artwork=entry.locator('img');
      assert.equal(await artwork.evaluate(async el=>{await el.decode();return el.naturalWidth}),1050);
      const imageResponse=await page.request.head(new URL('/home-media/shin-godzilla-cover.webp',base).href);
      assert.equal(imageResponse.status(),200);
      assert.equal(imageResponse.headers()['content-type'],'image/webp');
      assert.equal(await entry.evaluate(el=>el.closest('.lab-hero').querySelector('.feature-38f').getAttribute('href')),'/38f');
      for (const method of ['GET','HEAD']) {
        const redirect=await page.request.fetch(new URL('/kaiju/?destination=https://example.com',base).href,{method,maxRedirects:0});
        assert.equal(redirect.status(),302);
        assert.equal(redirect.headers().location,'https://web-playground.sakana-lab.workers.dev/kaiju/');
      }
    });
  }
});

test('the detour changes both the recommendation and its link without repeating', async () => {
  await withPage({ viewport: { width: 375, height: 667 }, reducedMotion: 'reduce' }, async (page, go) => {
    await go('/');
    const next = page.getByRole('button', { name: '別の寄り道を引く' });
    const place = page.locator('#detourLink');
    const known = new Map([['/stars','星空観測室'], ['/aquarium','さかなの海'], ['/phase-lock','位相封鎖'],
      ['/ferry','東京湾ナイトフェリー'], ['/38f','38F — 東京、窓辺の夜']]);
    for (let i = 0; i < 5; i++) {
      const before = await place.getAttribute('href');
      await next.click();
      const path = await place.getAttribute('href');
      assert.notEqual(path, before);
      assert.ok(known.has(path));
      assert.equal(await place.locator('#detourName').textContent(), known.get(path));
    }
  });
});

test('home motion can be stopped and remembered', async () => {
  await withPage({ viewport: { width: 375, height: 667 }, reducedMotion: 'no-preference' }, async (page, go) => {
    await go('/');
    const button = page.locator('#motionToggle');
    assert.equal(await button.getAttribute('aria-pressed'), 'false');
    await button.click();
    assert.equal(await page.locator('html').getAttribute('data-motion'), 'off');
    await page.reload();
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
    await button.click();
    assert.equal(await page.locator('html').getAttribute('data-motion'), 'on');
  });
});

test('the home keeps scrolling vertically while backgrounds and illustrations move', async () => {
  for (const width of [320, 390, 768, 1440]) {
    const height = width < 700 ? 667 : 900;
    await withPage({ viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700,
      reducedMotion: 'no-preference' }, async (page, go) => {
      await go('/');
      const header = page.locator('#siteHeader');
      const entrants = page.locator('#vehicles a.vehicle-card');
      const frames = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const align = async (selector, offset = 0) => {
        await page.evaluate(([selector, offset]) => {
          const el = document.querySelector(selector), header = document.getElementById('siteHeader');
          scrollTo({top:el.getBoundingClientRect().top + scrollY - header.offsetHeight + offset,behavior:'instant'});
        }, [selector, offset]);
        await frames();
      };
      const genuineScroll = async selector => {
        await align(selector);
        const target = page.locator(selector);
        const before = await target.boundingBox();
        const y = await page.evaluate(() => scrollY);
        await page.mouse.move(width * .6, height * .65);
        await page.mouse.wheel(0, 175);
        await page.waitForFunction(start => scrollY >= start + 170, y);
        await frames();
        const after = await target.boundingBox();
        const displacement = await page.evaluate(start => scrollY - start, y);
        assert.ok(Math.abs(before.y - after.y - displacement) <= 1, `${width}px: ${selector} moves with the page`);
      };
      const matrix = locator => locator.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).toJSON());
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      for (const link of [page.locator('.feature-38f'), page.locator('.shibuya-feature')]) {
        const box = await link.boundingBox();
        assert.ok(box && box.y + box.height <= height && box.height >= 44, `featured link at ${width}px`);
      }
      const sky = page.locator('.hero-city');
      const initialSky = await matrix(sky);
      await genuineScroll('.hero-stage');
      assert.ok((await matrix(sky)).a > initialSky.a + .015);
      assert.equal(await header.getAttribute('data-home-scene'), 'arrival');
      await genuineScroll('#projects');
      assert.equal(await header.getAttribute('data-home-scene'), 'projects');
      await align('#philosophy', -30);
      const art = page.locator('#philosophy .artwork svg');
      const earlyArt = await matrix(art);
      await genuineScroll('.mission-stage');
      assert.ok((await matrix(art)).a > earlyArt.a);
      assert.equal(await header.getAttribute('data-home-scene'), 'mission');
      await genuineScroll('#values');
      assert.equal(await header.getAttribute('data-home-scene'), 'values');
      await genuineScroll('.home-sample');
      assert.equal(await page.locator('#detourLink').getAttribute('href'), '/stars');
      await genuineScroll('.vehicle-stage');
      assert.equal(await header.getAttribute('data-home-scene'), 'vehicles');
      assert.deepEqual(await hrefsOf(entrants), ['/bayshore','/train','/flight']);
      const firstCardArt = entrants.first().locator('.vehicle-card-art');
      await align('#vehicles .vehicle-card');
      const initialX = (await matrix(firstCardArt)).e;
      await genuineScroll('#vehicles .vehicle-card:first-child');
      assert.notEqual((await matrix(firstCardArt)).e, initialX);
      const boxes = await Promise.all((await entrants.all()).map(card => card.boundingBox()));
      for (const [i,box] of boxes.entries()) {
        assert.ok(box.x >= 0 && box.x + box.width <= width);
        if (i) assert.ok(box.y > boxes[i-1].y + boxes[i-1].height);
      }
      await page.locator('.vehicle-head a').focus();
      for (const card of await entrants.all()) {
        await page.keyboard.press('Tab');
        assert.equal(await card.evaluate(el=>el===document.activeElement), true);
        const box = await card.boundingBox();
        const headerBox = await header.boundingBox();
        assert.ok(box.y + box.height > headerBox.height && box.y < height, `focused simulator is visible at ${width}px`);
      }
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForFunction(() => document.documentElement.dataset.motion === 'off');
      assert.equal(await firstCardArt.evaluate(el => getComputedStyle(el).transform), 'none');
      assert.equal(await header.getAttribute('data-home-scene'), null);
      await page.locator('.hero-actions a[href="#projects"]').click();
      await page.waitForURL('**/#projects');
      const target = await page.locator('#projects').boundingBox();
      assert.ok(target.y >= (await header.boundingBox()).height - 1 && target.y < 200);
    });
  }
});

test('every existing theme reaches the opening, content chapters and the moving header', async () => {
  await withPage({ viewport: {width: 1440, height: 900}, reducedMotion: 'no-preference' }, async (page, go) => {
    await go('/');
    const palette = () => page.evaluate(() => {
      const sample=document.createElement('i');
      document.body.append(sample);
      const color=name=>{
        sample.style.color=`var(--${name})`;
        return getComputedStyle(sample).color;
      };
      const style=el=>getComputedStyle(document.querySelector(el));
      const background=el=>style(el).backgroundColor;
      const result={hero:color('hero'),heroInk:color('hero-ink'),vehicleTitle:style('#vehicles-title').color,
        paper:color('paper'),surface:color('surface'),
        mast:background('.lab-hero'),work:background('.home-directory'),
        mission:background('.mission'),values:background('.values'),
        detour:background('.home-sample'),vehicles:background('.vehicle-section'),header:background('#siteHeader')};
      sample.remove();
      return result;
    });
    const palettes = new Set();
    for (const [index, theme] of themes.entries()) {
      if(index) await themeTrigger(page).click();
      assert.equal(await themeOf(page),theme);
      await page.evaluate(() => scrollTo({top:0,behavior:'instant'}));
      await page.waitForFunction(() => document.querySelector('#siteHeader').dataset.homeScene==='arrival');
      const p = await palette();
      for (const key of ['mast','values','vehicles','header']) assert.equal(p[key],p.hero,`${theme}: ${key}`);
      for (const key of ['mission','detour']) assert.equal(p[key],p.paper,`${theme}: ${key}`);
      assert.equal(p.work,p.surface,`${theme}: work`);
      assert.equal(p.vehicleTitle,p.heroInk,`${theme}: vehicle title contrast pairing`);
      assert.equal(await page.locator(`.artwork .art-${theme}`).isVisible(),true);
      palettes.add(JSON.stringify([p.hero,p.paper,p.surface]));
    }
    assert.equal(palettes.size,themes.length);
    await page.reload();
    assert.equal(await themeOf(page),themes.at(-1));
  });
});

test('launchpad search handles multiple terms, full-width text, no results and clearing', async () => {
  for (const width of [320, 375, 430, 1440]) {
    const mobile = width < 700;
    await withPage({ viewport: { width, height: 667 }, isMobile: mobile, hasTouch: mobile,
      reducedMotion: 'reduce' }, async (page, go) => {
      await go('/');
      const query = page.getByRole('searchbox', { name: '体験を検索' });
      const clear = page.getByRole('button', { name: 'クリア', exact: true });
      const results = page.locator('#launchResults');
      const status = page.locator('#launchSearchStatus[role="status"]');
      assert.equal(await results.isVisible(), false);

      for (const [terms, matches] of [
        ['渋谷', ['/shibuya/walk', '/shibuya']],
        [' 渋谷　 一人称 ', ['/shibuya/walk']],
        ['３Ｄ　箱庭', ['/sky-isle']],
        ['天体 観察', ['/stars']],
        ['３８Ｆ 窓辺', ['/38f']],
        ['ゴジラ', ['/kaiju']],
      ]) {
        await query.fill(terms);
        assert.deepEqual(await hrefsOf(results.getByRole('link')), matches, terms);
        assert.equal(await status.textContent(), `${matches.length}件の体験が見つかりました。`, terms);
        for (const control of [query, clear, ...(await results.getByRole('link').all())]) {
          const box = await control.boundingBox();
          assert.ok(box && box.height >= 44 && box.x >= 0 && box.x + box.width <= width, `search at ${width}px`);
        }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      }
      await query.fill('渋谷 現れない検索語');
      assert.equal(await results.isVisible(), false);
      assert.equal(await results.locator('a').count(), 0);
      assert.match(await status.textContent(), /見つかりません/);
      await query.fill('渋谷');
      if (mobile) await clear.tap();
      else await clear.click();
      assert.equal(await query.inputValue(), '');
      assert.equal(await query.evaluate(input => input === document.activeElement), true);
      assert.equal(await results.isVisible(), false);
      assert.equal(await status.textContent(), '');
    });
  }
});

test('catalog search filters rendered groups and can open a result on mobile', async () => {
  await withPage({ viewport: { width: 320, height: 667 }, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce' }, async (page, go) => {
    await go('/catalog');
    const query = page.getByRole('searchbox', { name: '体験を検索' });
    const jumps = page.getByRole('navigation', { name: '体験の分類' });
    const status = page.locator('#catalog-status[role="status"]');
    const results = page.locator('.catalog-section li a:visible');
    assert.deepEqual(await hrefsOf(jumps.getByRole('link')), ['#vehicles', '#animals', '#small-plays', '#annex']);
    await query.fill('３Ｄ　箱庭');
    assert.deepEqual(await hrefsOf(results), ['/sky-isle']);
    assert.equal(await jumps.isVisible(), false);
    assert.equal(await status.textContent(), '1件');
    await query.fill('星空 存在しない検索語');
    assert.equal(await results.count(), 0);
    assert.match(await status.textContent(), /該当する体験がありません/);
    await query.fill('');
    assert.equal(await jumps.isVisible(), true);
    assert.deepEqual(await hrefsOf(results), Object.values(catalogGroups).flat());
    assert.equal(await status.textContent(), '');
    await query.fill('深海　ＮＥＲＥＩＤ');
    assert.deepEqual(await hrefsOf(results), ['/nereid/']);
    await results.tap();
    await page.waitForURL('**/nereid/');
  });
});

test('launchpad history records clicks, deduplicates in recency order, and restores at most four', async () => {
  await withPage({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce' }, async (page, go) => {
    await go('/');
    const recent = page.locator('#launchRecent');
    const links = recent.getByRole('link');
    const query = page.getByRole('searchbox', { name: '体験を検索' });
    const open = async (link, path) => {
      await link.tap();
      await page.waitForURL(new URL(path, base).href);
      await go('/');
    };
    assert.equal(await recent.isVisible(), false);
    await page.locator('.home-directory a[href="/catalog"]').tap();
    await page.waitForURL('**/catalog');
    await go('/');
    assert.equal(await recent.isVisible(), false, 'the directory itself is not an experience visit');

    await query.fill('渋谷 一人称');
    await open(page.locator('#launchResults a[href="/shibuya/walk"]'), '/shibuya/walk');
    assert.deepEqual(await hrefsOf(links), ['/shibuya/walk']);
    await open(page.locator('#vehicles a[href="/bayshore"]'), '/bayshore');
    for (const [terms, path] of [['旅先', '/travel'], ['占い', '/fortune'], ['天体 観察', '/stars']]) {
      await query.fill(terms);
      await open(page.locator(`#launchResults a[href="${path}"]`), path);
    }
    assert.deepEqual(await hrefsOf(links), ['/stars', '/fortune', '/travel', '/bayshore']);
    await open(links.filter({ hasText: '旅先ルーレット' }), '/travel');
    await page.reload();
    assert.deepEqual(await hrefsOf(links), ['/travel', '/stars', '/fortune', '/bayshore']);

    const historyKey = 'mentor-desk-launch-recent-v1';
    await page.evaluate(key => localStorage.setItem(key, '{invalid json'), historyKey);
    await page.reload();
    assert.equal(await recent.isVisible(), false);
    await query.fill('天体 観察');
    await open(page.locator('#launchResults a[href="/stars"]'), '/stars');
    assert.deepEqual(await hrefsOf(links), ['/stars']);
  });
});

test('mobile control labels cannot be selected, and keyboard focus and search still work', async () => {
  await withPage({ viewport:{width:375,height:760},isMobile:true,hasTouch:true,reducedMotion:'no-preference' }, async (page, go) => {
    await go('/');
    assert.equal(await page.evaluate(() => matchMedia('(any-pointer: coarse)').matches),true);
    const theme = page.locator('#themeButton');
    for (const selector of ['#themeButton','#catalogTab','#motionToggle','#detourNext','.kaiju-feature strong']) {
      assert.equal(await page.locator(selector).evaluate(el => getComputedStyle(el).userSelect),'none',selector);
    }
    await theme.tap();
    assert.equal(await themeOf(page),'wa');
    assert.equal(await page.evaluate(() => getSelection().toString()),'');
    const query = page.getByRole('searchbox',{name:'体験を検索'});
    await query.fill('ゴジラ');
    await query.press('ControlOrMeta+a');
    assert.equal(await query.evaluate(el => el.value.slice(el.selectionStart,el.selectionEnd)),'ゴジラ');
    await page.evaluate(() => document.activeElement.blur());
    await theme.focus();
    await page.keyboard.press('Tab');
    const style=await page.locator(':focus-visible').evaluate(el => getComputedStyle(el).outlineStyle);
    assert.notEqual(style,'none');
  });
});

test('header dropdowns are vertical, exclusive and keyboard friendly on mobile', async () => {
  await withPage({ viewport: { width: 320, height: 667 }, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce' }, async (page, go) => {
    await go('/');
    const simulator = page.locator('#simulatorTab');
    const catalog = page.locator('#catalogTab');
    const simulatorLinks = page.locator('#simulatorMenu a');
    const catalogLinks = page.locator('#catalogMenu a');
    assert.equal(await simulatorLinks.first().isVisible(), false);
    assert.equal(await catalogLinks.first().isVisible(), false);
    assert.deepEqual(await hrefsOf(simulatorLinks), ['/simulators', '/bayshore', '/train', '/flight', '/simulators/others']);
    assert.deepEqual(await hrefsOf(catalogLinks), ['/catalog', '/catalog#animals', '/catalog#small-plays', '/catalog#annex']);
    async function assertVertical(links) {
      const boxes = await Promise.all((await links.all()).map(item => item.boundingBox()));
      for (const [i, box] of boxes.entries()) {
        assert.ok(box && box.x >= 0 && box.x + box.width <= 320 && box.height >= 44);
        if (i) assert.ok(box.y >= boxes[i - 1].y + boxes[i - 1].height - 1);
      }
    }
    await simulator.focus();
    await page.keyboard.press('Enter');
    await assertVertical(simulatorLinks);
    await page.keyboard.press('Tab');
    await simulatorLinks.first().and(page.locator(':focus')).waitFor();
    await page.keyboard.press('Escape');
    await simulatorLinks.first().waitFor({ state: 'hidden' });
    await simulator.and(page.locator(':focus')).waitFor();
    await simulator.tap();
    await catalog.tap();
    await simulatorLinks.first().waitFor({ state: 'hidden' });
    await assertVertical(catalogLinks);
    await page.touchscreen.tap(4, 4); // Outside the full-width mobile dropdown.
    await catalogLinks.first().waitFor({ state: 'hidden' });
    await catalog.tap();
    await page.locator('#catalogMenu a[href="/catalog#annex"]').tap();
    await page.waitForURL('**/catalog#annex');
    assert.equal(await page.locator('#catalogMenu a[href="/catalog"]').getAttribute('aria-current'), 'page');
    await page.locator('#siteHeader').getByRole('link', { name: '渋谷さんぽ', exact: true }).tap();
    await page.waitForURL('**/shibuya/walk');
    assert.equal(await page.locator('#siteHeader a[href="/shibuya/walk"]').getAttribute('aria-current'), 'page');
  });
});

test('header dropdowns and catalog routes still work with JavaScript disabled', async () => {
  await withPage({ javaScriptEnabled: false, viewport: { width: 375, height: 667 } }, async (page, go) => {
    await go('/');
    const versionLink = page.locator('footer .site-version').getByRole('link', { name: '確認API', exact: true });
    assert.equal(await versionLink.isVisible(), true);
    assert.equal(await versionLink.getAttribute('href'), '/api/version');
    assert.equal(await page.getByRole('searchbox', { name: '体験を検索' }).count(), 0);
    await page.locator('#simulatorTab').click();
    await page.locator('#simulatorMenu a[href="/simulators"]').click();
    await page.waitForURL('**/simulators');
    await page.locator('#catalogTab').click();
    await page.locator('#catalogMenu a[href="/catalog#animals"]').click();
    await page.waitForURL('**/catalog#animals');
    assert.equal(await page.getByRole('searchbox', { name: '体験を検索' }).count(), 0);
    await page.locator('#animals a[href="/aquarium"]').click();
    await page.waitForURL('**/aquarium');
  });
});

test('version API and the home and Shibuya footers report the same build without caching', async () => {
  await withPage({ viewport: { width: 320, height: 667 }, reducedMotion: 'reduce' }, async (page, go) => {
    const endpoint = new URL('/api/version', base).href;
    const response = await page.request.get(endpoint + '?check=1');
    assert.equal(response.status(), 200);
    assert.equal(response.headers()['cache-control'], 'no-store');
    assert.match(response.headers()['content-type'], /^application\/json\b/);
    const version = await response.json();
    assert.match(version.cloudflare.versionId, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
    assert.equal(new Date(version.cloudflare.createdAt).toISOString(), version.cloudflare.createdAt);
    if (process.env.EXPECTED_BUILD_COMMIT) assert.equal(version.commit, process.env.EXPECTED_BUILD_COMMIT);
    const head = await page.request.head(endpoint);
    assert.equal(head.status(), 200);
    assert.equal(head.headers()['cache-control'], 'no-store');
    assert.equal(await head.text(), '');
    const post = await page.request.post(endpoint);
    assert.equal(post.status(), 405);
    assert.equal(post.headers().allow, 'GET, HEAD');
    assert.equal(post.headers()['cache-control'], 'no-store');

    for (const path of ['/', '/shibuya']) {
      await go(path);
      const badge = page.locator('footer .site-version');
      assert.equal(await badge.count(), 1, path);
      assert.ok((await badge.textContent()).includes(version.cloudflare.versionId.slice(0, 8)));
      assert.equal(await badge.locator('.site-version-worker-time').getAttribute('datetime'), version.cloudflare.createdAt);
      if (version.committedAt) {
        assert.equal(new Date(version.committedAt).toISOString(), version.committedAt);
        assert.equal(await badge.locator('.site-version-commit-time').getAttribute('datetime'), version.committedAt);
      } else {
        assert.match(await badge.textContent(), /コミット日時不明/);
      }
      assert.equal(await badge.getByRole('link', { name: '確認API', exact: true }).getAttribute('href'), '/api/version');
      if (version.commit) {
        const repo = 'https://github.com/yosuke6868/rockin_site';
        assert.match(version.commit, /^[0-9a-f]{40}$/);
        assert.equal(version.github.commitUrl, repo + '/commit/' + version.commit);
        assert.equal(version.github.compareUrl, repo + '/compare/' + version.commit + '...main');
        assert.equal(await badge.getByRole('link', { name: version.commit.slice(0, 8), exact: true }).getAttribute('href'), version.github.commitUrl);
        assert.equal(await badge.getByRole('link', { name: 'mainと比較', exact: true }).getAttribute('href'), version.github.compareUrl);
      } else {
        assert.match(await badge.textContent(), /GitHubコミット不明/);
        assert.equal(await badge.getByRole('link', { name: 'mainと比較', exact: true }).count(), 0);
      }
    }
  });
});

test('the homepage shows the deployed commit time below the brand on mobile and desktop', async () => {
  for (const width of [320, 1440]) {
    await withPage({viewport:{width,height:740}}, async (page, go) => {
      const response = await page.request.get(new URL('/api/version', base).href);
      const version = await response.json();
      for (const path of ['/', '/index.html']) {
        await go(path);
        const stamp = page.locator('#siteHeader .home-commit-stamp');
        const brand = await page.locator('#siteHeader .site-name').boundingBox();
        const date = await stamp.boundingBox();
        const tools = await page.locator('#siteHeader .desk-nav-tools').boundingBox();
        assert.ok(date && date.x <= brand.x && date.y >= brand.y + brand.height
          && date.x + date.width <= tools.x && date.y + date.height <= 56, `top-left stamp at ${width}px`);
        if (version.committedAt) {
          assert.equal(await stamp.locator('time').getAttribute('datetime'), version.committedAt);
          assert.match(await stamp.textContent(), /JST/);
        } else {
          assert.equal(await stamp.textContent(), 'コミット日時 不明');
        }
      }
      await go('/shibuya');
      assert.equal(await page.locator('#siteHeader .home-commit-stamp').count(), 0);
    });
  }
});

test('one press advances and saves the theme, wraps after nine, and opens no menu', async () => {
  for (const width of [320, 375, 430, 1440]) {
    const mobile = width < 700;
    await withPage({ viewport: { width, height: mobile ? 568 : 900 }, isMobile: mobile, hasTouch: mobile,
      reducedMotion: 'reduce' }, async (page, go) => {
      await go('/index.html');
      assert.equal(await page.locator('.site-brand').getAttribute('aria-current'), 'page');
      const button = themeTrigger(page);
      const saved = () => page.evaluate(() => localStorage.getItem('mentor-desk-theme'));
      const activate = () => mobile ? button.tap() : button.click();
      assert.equal(await themeOf(page), 'american');
      assert.equal(await button.getAttribute('aria-haspopup'), null);
      await page.locator('#catalogTab').click();
      for (const id of [...themes.slice(1), themes[0]]) {
        await activate();
        assert.equal(await themeOf(page), id, `${width}px: ${id}`);
        assert.equal(await saved(), id);
        assert.equal(await page.locator('dialog[open], .site-menu[open]').count(), 0);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      }
      await button.focus();
      await page.keyboard.press('Enter');
      assert.equal(await themeOf(page), 'wa');
      assert.match(await button.getAttribute('aria-label'), /和風/);
      await page.keyboard.press('Space');
      assert.equal(await themeOf(page), 'mario');
      assert.equal(await button.evaluate(el => document.activeElement === el), true);
      await page.reload();
      assert.equal(await themeOf(page), 'mario');
      assert.equal(await saved(), 'mario');
    });
  }
});

test('original routes and aliases remain available and fixed themes preserve the saved choice', async () => {
  await withPage({ viewport: { width: 320, height: 667 } }, async (page, go) => {
    await go('/');
    const button = themeTrigger(page);
    await button.click();
    assert.equal(await themeOf(page), 'wa');

    for (const path of destinations) {
      for (const alias of [path, path + '/', path + '.html']) {
        const response = await page.request.get(new URL(alias, base).href);
        assert.equal(response.status(), 200, alias);
        assert.equal(response.headers()['cache-control'], 'no-store', alias);
        assert.equal(response.headers()['x-frame-options'], 'DENY', alias);
        const html = await response.text();
        assert.match(html, /id="siteHeader"/, alias);
        assert.equal((html.match(/class="site-version"/g) || []).length, 1, alias);
      }
      await go(path);
      assert.equal(await themeOf(page), fixedThemes[path] || 'wa', path);
      assert.equal(await button.isVisible(), !fixedThemes[path], path);
      const logo = await page.locator('.site-brand').boundingBox();
      const menu = await page.locator('#catalogTab').boundingBox();
      assert.ok(logo.x >= 0 && menu.x + menu.width <= 320, path);
    }
    await go('/');
    assert.equal(await themeOf(page), 'wa', 'fixed themes must not overwrite the saved preference');
  });
});

test('home and the simulator tab highlight the same three vehicles, with extras one link away', async () => {
  for (const width of [320, 375, 1440]) {
    await withPage({ viewport: { width, height: 900 }, isMobile: width < 700, reducedMotion: 'reduce' }, async (page, go) => {
      await go('/');
      const trio = ['/bayshore', '/train', '/flight'];
      const links = page.locator('main .vehicle-cards a');
      const paths = () => links.evaluateAll(cards => cards.map(a => a.getAttribute('href')));
      assert.deepEqual(await paths(), trio);
      assert.equal(await page.locator('#homeStudio, #homePreview').count(), 0);
      assert.ok(await page.locator('#philosophy').evaluate(philosophy =>
        philosophy.compareDocumentPosition(document.querySelector('#vehicles')) & Node.DOCUMENT_POSITION_FOLLOWING));
      await page.locator('#simulatorTab').click();
      const listing = page.locator('#simulatorMenu').getByRole('link', { name: 'シミュレータ一覧', exact: true });
      await listing.click();
      await page.waitForURL(new URL('/simulators', base).href);
      assert.equal(await page.locator('#simulatorTab').getAttribute('data-category-active'), '');
      assert.equal(await page.locator('#simulatorMenu a[href="/simulators"]').getAttribute('aria-current'), 'page');
      assert.deepEqual(await paths(), trio);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      for (const card of await links.all()) {
        const box = await card.boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= width && box.height >= 64 && box.y + box.height <= 900);
      }
      assert.ok(await links.first().locator('img').evaluate(async img => { await img.decode(); return img.naturalWidth > 0; }));
      assert.equal(await page.locator('main a[href="/ferry"], main .studio-tile').count(), 0);
      await page.locator('main a[href="/simulators/others"]').click();
      await page.waitForURL('**/simulators/others');
      await page.waitForSelector('#catalog .studio-tile');
      assert.equal(await page.locator('#catalog .studio-tile').count(), 10);
      assert.equal(await page.locator('main a[href="/ferry"]').count(), 1);
      assert.equal(await page.locator('main .vehicle-cards').count(), 0);
      await page.locator('#catalog a[href="/simulators/bus"]').click();
      await page.waitForURL('**/simulators/bus');
      await page.waitForSelector('#playStage');
      assert.equal(await page.locator('#back').getAttribute('href'), '/simulators/others#drive');
      await go('/simulators#drive');
      await page.waitForURL('**/simulators/others#drive');
    });
  }
});

test('a single vehicle switch cycles from car to train to plane and back', async () => {
  await withPage({ javaScriptEnabled: false, viewport: { width: 320, height: 667 }, reducedMotion: 'reduce' }, async (page, go) => {
    await go('/');
    await page.locator('#vehicles a[href="/bayshore"]').click();
    await page.waitForURL('**/bayshore');
    const change = page.getByRole('link', { name: '乗り物変更', exact: true });
    for (const path of ['/train', '/flight', '/bayshore']) {
      assert.equal(await page.locator('main .experience-switch').count(), 1);
      assert.equal(await page.locator('.vehicle-route, .route-arrow').count(), 0);
      assert.equal(await change.getAttribute('href'), path);
      const box = await change.boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= 320 && box.height >= 44);
      await change.click();
      await page.waitForURL(new URL(path, base).href);
    }
  });
});

test('animal changes follow fish, animals, humans with the same viewing controls', async () => {
  await withPage({ viewport: { width: 375, height: 667 } }, async (page, go) => {
    await go('/catalog#animals');
    await page.locator('#animals a[href="/aquarium"]').click();
    await page.waitForURL('**/aquarium');
    const change = page.getByRole('link', { name: '動物変更', exact: true });
    const enter = page.locator('[data-watch-enter]');
    const exit = page.locator('[data-watch-exit]');
    for (const [i, next] of ['/savanna', '/shibuya', '/aquarium'].entries()) {
      assert.equal(await change.count(), 1);
      assert.equal(await change.getAttribute('href'), next);
      await enter.click();
      assert.equal(await change.isVisible(), false);
      for (const selector of ['#siteHeader','.observation-toolbar','.observation-status','.observation-notes','.observation-camera']) {
        assert.equal(await page.locator(selector).isVisible(), false, selector);
      }
      const fullscreen = await page.locator('.observation-view').boundingBox();
      assert.equal(fullscreen.width, 375);
      assert.equal(fullscreen.height, 667);
      assert.equal(await exit.isVisible(), true);
      assert.equal(await exit.evaluate(button => document.activeElement===button), true);
      if (i%2) await exit.click();
      else await page.keyboard.press('Escape');
      assert.equal(await exit.isVisible(), false);
      assert.equal(await enter.evaluate(button => document.activeElement===button), true);
      await change.click();
      await page.waitForURL(new URL(next,base).href);
    }
  });
});

test('each experience family shares heading, switch, frame, and toolbar geometry', async () => {
  for (const width of [320, 375, 1440]) {
    await withPage({ viewport: { width, height: 820 }, reducedMotion: 'reduce' }, async (page, go) => {
      for (const [family, paths] of [
        ['sim', ['/bayshore', '/train', '/flight']],
        ['observe', ['/aquarium', '/savanna', '/shibuya']],
      ]) {
        let first;
        for (const route of paths) {
          await go(route);
          assert.equal(await page.locator('main.experience--' + family).count(), 1);
          const layout = await page.locator('main.experience').evaluate(main => {
            const rect = selector => main.querySelector(selector).getBoundingClientRect().toJSON();
            return {
              width: document.documentElement.scrollWidth,
              heading: rect('.experience-heading'),
              switch: rect('.experience-heading .experience-switch'),
              stage: rect('.experience-stage'),
              toolbar: rect('.experience-toolbar'),
              view: rect('.experience-view'),
              radius: getComputedStyle(main.querySelector('.experience-stage')).borderTopLeftRadius,
              sharedRadius: getComputedStyle(main).getPropertyValue('--experience-radius').trim(),
              status: main.querySelector('.observation-status')?.getBoundingClientRect().toJSON(),
              notes: main.querySelector('.observation-notes')?.getBoundingClientRect().toJSON(),
              notesHeading: main.querySelector('.observation-notes-heading')?.getBoundingClientRect().toJSON(),
              camera: main.querySelector('.observation-camera')?.getBoundingClientRect().toJSON(),
              canvas: rect('.experience-view canvas'),
            };
          });
          assert.equal(layout.width, width, route);
          assert.equal(layout.radius, layout.sharedRadius, route);
          assert.ok(layout.heading.bottom <= layout.stage.top && layout.toolbar.bottom <= layout.view.top + 1, route);
          assert.ok(layout.switch.right <= layout.heading.right && layout.switch.height >= 44, route);
          assert.ok(Math.abs(layout.canvas.width - layout.view.width) <= 1 && Math.abs(layout.canvas.height - layout.view.height) <= 1, route);
          if (family === 'observe') {
            assert.equal(await page.locator('.observation-notes-heading h2').textContent(), '観察メモ');
            assert.equal(await page.locator('.observation-toolbar .observation-actions [data-watch-enter]').count(), 1);
          }
          if (first) {
            if (family === 'observe') {
              for (const [part, key] of [['toolbar','height'],['view','y'],['status','y'],['status','height'],['notes','y'],['notesHeading','height'],['camera','x'],['camera','y']]) {
                assert.ok(Math.abs(layout[part][key] - first[part][key]) <= 1, route + ' ' + part + ' ' + key);
              }
            }
            for (const [part, key] of [['heading','x'],['heading','y'],['heading','width'],['switch','right'],['stage','width'],['view','width'],['view','height']]) {
              assert.ok(Math.abs(layout[part][key] - first[part][key]) <= 1, route + ' ' + part + ' ' + key);
            }
          } else first = layout;
        }
      }
    });
  }
});

test('savanna supports time of day, pause and selecting individual animals', async () => {
  await withPage({ viewport: { width: 375, height: 700 }, reducedMotion: 'reduce' }, async (page, go) => {
    await go('/savanna');
    const snapshot = () => page.locator('#savannaCanvas').evaluate(canvas => canvas.toDataURL());
    assert.equal(await page.locator('#savannaPause').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#savannaCount').textContent(), '12');
    assert.equal(await page.locator('#savannaSpecies button').count(), 4);
    assert.equal(await page.locator('#catalogTab').getAttribute('data-category-active'), '');
    const sunset = await snapshot();
    await page.getByRole('button', { name: '夜', exact: true }).click();
    assert.equal(await page.locator('html').getAttribute('data-light'), 'night');
    assert.notEqual(await snapshot(), sunset);
    await page.locator('#savannaSpecies [data-kind="zebra"]').click();
    const zebra = await page.locator('#sightingName').textContent();
    assert.match(zebra, /^シマウマ/);
    await page.locator('#savannaSpecies [data-kind="zebra"]').click();
    assert.notEqual(await page.locator('#sightingName').textContent(), zebra);
    await page.getByRole('button', { name: '動物の選択を解除' }).click();
    assert.equal(await page.locator('#sighting').isVisible(), false);
    await page.getByRole('button', { name: '再生', exact: true }).click();
    await page.waitForFunction(old => document.querySelector('#savannaCanvas').toDataURL()!==old, await snapshot());
    await page.getByRole('button', { name: '一時停止', exact: true }).click();
    const still = await snapshot();
    await page.waitForTimeout(150);
    assert.equal(await snapshot(), still);
  });
});

test('the drone board is playable without a tutorial and help opens only when requested', async () => {
  await withPage({ viewport: { width: 375, height: 667 } }, async (page, go) => {
    await page.addInitScript(() => { Math.random = () => 0.25; });
    await go('/game');
    const rules = page.locator('#rules');
    const battery = page.locator('#battery');
    assert.equal(await page.locator('dialog[open]').count(), 0);
    assert.equal(await page.locator('#board .cell').count(), 49);
    assert.equal(await battery.textContent(), '⚡ 26');
    await page.getByRole('button', { name: '右へ', exact: true }).click();
    assert.equal(await battery.textContent(), '⚡ 25');
    await page.getByRole('button', { name: '遊び方', exact: true }).click();
    assert.equal(await rules.isVisible(), true);
    await page.getByRole('button', { name: '探索に戻る', exact: true }).click();
    assert.equal(await rules.isVisible(), false);
    assert.equal(await battery.textContent(), '⚡ 25');
    await page.reload();
    assert.equal(await rules.isVisible(), false);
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

test('mobile touch steers while holding the accelerator and never selects a button label', async () => {
  await withPage({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true }, async (page, go) => {
    const cdp = await page.context().newCDPSession(page);
    const dispatch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints});
    const touch = (type, x, y) => dispatch(type, ...(type === 'touchEnd' ? [] : [{x,y,id:0}]));
    await go('/bayshore');
    const accelerator = page.locator('#gas');
    const right = page.locator('#laneRight');
    await accelerator.scrollIntoViewIfNeeded();
    const center = async (el,id) => {const b=await el.boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2,id}};
    const gas = await center(accelerator,0), steer = await center(right,1);
    await dispatch('touchStart',gas);
    await page.waitForFunction(() => document.getElementById('gas').dataset.active === 'true');
    await dispatch('touchStart',gas,steer);
    await page.waitForFunction(() => document.querySelector('#laneDots i:last-child').classList.contains('lit'));
    // Keep both fingers down past the long-press threshold.
    await page.waitForTimeout(700);
    assert.equal(await accelerator.getAttribute('data-active'), 'true');
    assert.equal(await page.evaluate(() => window.getSelection().toString()), '');
    for(const id of ['laneLeft','laneRight']){
      assert.deepEqual(await page.locator('#'+id).evaluate(e=>[
        getComputedStyle(e).userSelect,
        ...['selectstart','contextmenu'].map(type=>e.dispatchEvent(new Event(type,{bubbles:true,cancelable:true}))),
      ]),['none',false,false]);
    }
    // Cancel a steering finger independently and verify the other contact stays latched.
    await page.locator('#laneRight').evaluate(e=>e.dispatchEvent(new TouchEvent('touchcancel',{
      bubbles:true,changedTouches:[new Touch({identifier:1,target:e})],
    })));
    assert.equal(await accelerator.getAttribute('data-active'), 'true');
    await dispatch('touchEnd');
    await page.waitForFunction(() => document.getElementById('gas').dataset.active === 'false');
    assert.equal(new URL(page.url()).pathname, '/bayshore');

    await go('/');
    const heading = await page.locator('#introTitle').boundingBox();
    await touch('touchStart', 308, heading.y + 10);
    await touch('touchMove', 180, heading.y + 10);
    await touch('touchMove', 62, heading.y + 10);
    await touch('touchEnd');
    await page.waitForTimeout(120);
    assert.equal(new URL(page.url()).pathname, '/');
  });
});

test('the mobile shell fits primary controls at 320–430px, including inside scrollable experiences', async () => {
  for (const width of [320, 375, 430]) {
    await withPage({ viewport: { width, height: 667 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }, async (page, go) => {
      for (const [route, selector, scrollToControl] of [
        ['/', '.shibuya-feature'], ['/game', '[data-dir="0,1"]', true],
        ['/crab', '[data-move="up"]', true], ['/lab', '#start', true],
        ['/travel', '#spin'], ['/fortune', '#draw'],
        ['/cutie', '.fan-tabs a:first-child'],
        ...['/bayshore', '/flight', '/train'].map(route => [route, '.experience-switch']),
        ...['/shibuya', '/aquarium', '/savanna'].map(route => [route, '.animal-switch']),
        ['/shibuya', '.shibuya-walk-entry'],
      ]) {
        await go(route);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, route);
        assert.equal(await page.locator('main h1').count(), 1, route);
        const control = page.locator(selector);
        // These tools put their board or instructions before the primary control.
        if (scrollToControl) await control.scrollIntoViewIfNeeded();
        const box = await control.boundingBox();
        assert.ok(box && box.height >= 44 && box.x >= 0 && box.x + box.width <= width, route);
        assert.ok(box.y >= 0 && box.y + box.height <= 667, route + ' primary action fits in the viewport');
        assert.ok(await control.evaluate(el => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
        }), route + ' primary action is not covered by the sticky header');
      }
    });
  }
});

test('small tools retain their interactions after layout changes', async () => {
  await withPage({ viewport: { width: 375, height: 667 }, isMobile: true, reducedMotion: 'reduce' }, async (page, go) => {
    await go('/lab');
    await page.locator('[data-mode="color"]').click();
    await page.locator('#start').click();
    assert.equal(await page.locator('#colors button').count(), 4);
    assert.equal(await page.locator('#reactionArea').isVisible(), false);
    await page.locator('[data-mode="memory"]').click();
    assert.equal(await page.locator('#memoryArea').isVisible(), true);
    assert.equal(await page.locator('#colorArea').isVisible(), false);
    await go('/travel');
    await page.locator('#region').selectOption({ label: '北海道' });
    await page.locator('#spin').click();
    await page.locator('#mapLink').waitFor();
    assert.equal(await page.locator('#destination').textContent(), '北海道');
    assert.match(await page.locator('#history').textContent(), /北海道/);
    await page.reload();
    assert.match(await page.locator('#history').textContent(), /北海道/);
    await go('/fortune');
    await page.locator('#draw').click();
    await page.locator('#fortuneGrade').waitFor();
    assert.match(await page.locator('#fortuneGrade').textContent(), /吉/);
    assert.equal(await page.locator('#luckGrid .luck').count(), 3);
  });
});

test('desktop controls are beside the drone board and viewing mode uses the full window', async () => {
  await withPage({ viewport: { width: 1440, height: 820 }, reducedMotion: 'reduce' }, async (page, go) => {
    await go('/game');
    const board = await page.locator('#board').boundingBox();
    const deck = await page.locator('.drone-console').boundingBox();
    assert.ok(board.x + board.width < deck.x && deck.y + deck.height < 820);
    for (const route of ['/aquarium', '/savanna', '/shibuya']) {
      await go(route);
      await page.locator('[data-watch-enter]').click();
      const view = await page.locator('.observation-view').boundingBox();
      assert.equal(view.height, 820, route);
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#siteHeader').isVisible(), true, route);
    }
  });
});

test('both voting lists still work in isolated storage', async () => {
  await withPage({ viewport: { width: 320, height: 667 }, isMobile: true, reducedMotion: 'reduce' }, async (page, go) => {
    await go('/cutie');
    for (const [kind, chart] of [['members', '#membersChart'], ['songs', '#songsChart']]) {
      const vote = page.locator('[data-vote-kind="' + kind + '"][data-vote-id="0"]');
      const initial = await page.locator(chart + ' .chart-label strong').first().innerText();
      await vote.click();
      await page.waitForFunction(({ chart, initial }) =>
        document.querySelector(chart + ' .chart-label strong').textContent !== initial && !document.querySelector('#voteStatus').textContent.includes('送信中'),
      { chart, initial });
    }
  });
});

test('delisted pages and the board API are unreachable, including aliases', async () => {
  await withPage({ viewport: { width: 375, height: 667 } }, async (page, go) => {
    for (const route of ['/', ...destinations]) {
      const response = await page.request.get(new URL(route, base).href);
      assert.equal(response.status(), 200, route);
      assert.doesNotMatch(await response.text(), /href="\/(coaching|lexicon)(?=["/.?#])|id="communityMenu"|data-sync-enabled/, route);
    }
    for (const route of [
      '/coaching', '/coaching/', '/coaching.html', '/lexicon', '/lexicon/', '/lexicon.html',
      '/api/board', '/api/board/contents/mentor-desk-v1.json',
    ]) {
      const url = new URL(route, base).href;
      assert.equal((await page.request.get(url, { maxRedirects: 0 })).status(), 404, 'GET ' + route);
      assert.equal((await page.request.head(url, { maxRedirects: 0 })).status(), 404, 'HEAD ' + route);
    }
    const endpoint = new URL('/api/board/contents/mentor-desk-v1.json', base).href;
    const write = await page.request.put(endpoint, { data: {}, headers: { Origin: base.origin } });
    assert.equal(write.status(), 404);
  });
});

test('both driver branches have their own starts and readable route map on mobile',async()=>{
 await withPage({viewport:{width:320,height:667},isMobile:true,hasTouch:true,reducedMotion:'reduce'},async(page,go)=>{
  await go('/bayshore');
  await page.locator('#spawn').selectOption('junction');
  const progress=page.locator('#progress');
  const before=await progress.getAttribute('aria-valuenow');
  await page.locator('#course').selectOption('inner');
  assert.equal(await progress.getAttribute('aria-valuenow'),before,'branch choice preserves distance');
  assert.equal(await progress.getAttribute('aria-valuemax'),'23518');
  assert.equal(await page.locator('#routeMap').getAttribute('data-route'),'inner');
  assert.ok(await page.locator('#route-inner').evaluate(p=>p.getTotalLength()>500));
  assert.match(await page.locator('#routeStops').textContent(),/有明JCT.*レインボーブリッジ/);
  await page.locator('#spawn').selectOption('canyon');
  assert.equal(await page.locator('#course').isDisabled(),true);
  assert.match(await page.locator('#roadStatus').textContent(),/C1.*浜崎橋JCT.*一ノ橋JCT/);
  await page.locator('#spawn').selectOption('junction');
  await page.locator('#course').selectOption('bay');
  await page.locator('#spawn').selectOption('bridge');
  assert.match(await page.locator('#roadStatus').textContent(),/荒川湾岸橋.*葛西JCT/);
  assert.equal(await progress.getAttribute('aria-valuemax'),'11609');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
 });
});

test('flight opens at the new tour speeds and the atlas follows the chosen area',async()=>{
 await withPage({viewport:{width:375,height:667},isMobile:true,hasTouch:true,reducedMotion:'reduce'},async(page,go)=>{
  await go('/flight');
  assert.equal(await page.locator('#ias').textContent(),'377');
  assert.equal(await page.locator('#tour option').count(),8);
  await page.locator('#atlasToggle').click();
  assert.equal(await page.locator('#atlasPanel').isVisible(),true);
  assert.match(await page.locator('#atlasStatus').textContent(),/東京タワー.*km/);
  await page.locator('#tour').selectOption('strait');
  assert.match(await page.locator('#atlasStatus').textContent(),/湾口の白灯台.*km/);
  await page.locator('[data-mode="landing"]').click();
  assert.equal(await page.locator('#ias').textContent(),'136');
  assert.match(await page.locator('#atlasStatus').textContent(),/湾岸空港/);
  await page.locator('[data-mode="takeoff"]').click();
  assert.equal(await page.locator('#ias').textContent(),'0');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375);
 });
});

test('the Shuto network can be browsed on mobile and the two-turn Ohashi route starts from its ramp',async()=>{
 await withPage({viewport:{width:320,height:667},isMobile:true,hasTouch:true,reducedMotion:'reduce'},async(page,go)=>{
  await go('/bayshore');
  assert.equal(await page.locator('#networkLines path').count(),28);
  assert.equal(await page.locator('#networkCourse option').count(),36);
  await page.locator('.network-jump').click();
  assert.equal(new URL(page.url()).hash,'#shutoNetwork');
  await page.locator('[data-network=ohashi-n]').click();
  assert.equal(await page.locator('#networkMap').getAttribute('data-mode'),'ohashi');
  assert.match(await page.locator('#networkSummary').textContent(),/3号からC2へ下る.*2周.*70 m/);
  assert.ok(await page.locator('#networkSpiralLine').evaluate(el=>el.getTotalLength()>1000));
  await page.locator('#networkStart').selectOption('ramp-entry');
  await page.locator('#driveNetwork').click();
  assert.match(await page.locator('#roadStatus').textContent(),/大橋JCT.*ループランプ/);
  assert.match(await page.locator('#rampStatus').textContent(),/下り.*m/);
  assert.equal(await page.locator('#rampStatus').isVisible(),true);
  assert.equal(await page.locator('#legacyPicker').isVisible(),false);
  assert.equal(await page.locator('#networkPin').getAttribute('hidden'),null);
  const initial=await page.locator('#networkPin').getAttribute('transform');
  await page.locator('#pause').click();
  await page.waitForFunction(t=>document.querySelector('#networkPin').getAttribute('transform')!==t,initial);
  await page.locator('#pause').click();
  await page.locator('#networkDirection').selectOption('r');
  assert.match(await page.locator('#networkSummary').textContent(),/C2から3号へ上る/);
  await page.locator('#networkStart').selectOption('ramp-entry');
  await page.locator('#driveNetwork').click();
  assert.match(await page.locator('#rampStatus').textContent(),/上り.*m/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
 });
});

test('the Yokohama tour offers Bay Bridge directly and retains the legacy drive control',async()=>{
 await withPage({viewport:{width:1440,height:900},reducedMotion:'reduce'},async(page,go)=>{
  await go('/bayshore');
  await page.locator('[data-network=yokohama-port]').click();
  assert.match(await page.locator('#networkDirection option[value=f]').textContent(),/横浜青葉JCT.*並木/);
  const bridge=await page.locator('#networkStart option').filter({hasText:'横浜ベイブリッジ'}).getAttribute('value');
  await page.locator('#networkStart').selectOption(bridge);
  await page.locator('#driveNetwork').click();
  assert.match(await page.locator('#spawn option:checked').textContent(),/横浜ベイブリッジ/);
  assert.ok(Number(await page.locator('#progress').getAttribute('aria-valuemax'))>35000);
  await page.locator('#networkCourse').selectOption('yaesu');
  assert.match(await page.locator('#networkSummary').textContent(),/長期通行止め.*記録走行/);
  await page.locator('#driveLegacy').click();
  assert.equal(await page.locator('#legacyPicker').isVisible(),true);
  assert.match(await page.locator('#roadStatus').textContent(),/大井南/);
 });
});

test('Daikoku detour stops at the lot and resumes the drive on mobile',async()=>{
 await withPage({viewport:{width:375,height:720},isMobile:true,hasTouch:true,reducedMotion:'reduce'},async(page,go)=>{
  await go('/bayshore?trip=daikoku');
  assert.equal(await page.locator('#paChoice').isChecked(),true);
  assert.equal(await page.locator('#networkMap').getAttribute('data-mode'),'daikoku');
  assert.ok(await page.locator('#networkPaLine').evaluate(e=>e.getTotalLength()>250));
  const lot=await page.locator('#networkStart option').filter({hasText:'大黒PA・駐車場'}).getAttribute('value');
  await page.locator('#networkStart').selectOption(lot);
  await page.locator('#driveNetwork').click();
  assert.match(await page.locator('#roadStatus').textContent(),/大黒PA/);
  await page.locator('#pause').click();
  await page.locator('#paLeave').waitFor({state:'visible',timeout:12000});
  const parked=await page.locator('#progress').getAttribute('aria-valuenow');
  assert.equal(await page.locator('#speed').textContent(),'0');
  assert.equal(await page.locator('#gas').isDisabled(),true);
  await page.locator('#paLeave').click();
  await page.waitForFunction(p=>Number(document.querySelector('#progress').getAttribute('aria-valuenow'))>Number(p),parked);
  assert.equal(await page.locator('#paLeave').isVisible(),false);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375);
 });
});

test('both bridges, the Minato Mirai panorama and a live Daikoku choice are reachable',async()=>{
 await withPage({viewport:{width:1440,height:900},reducedMotion:'reduce'},async(page,go)=>{
  await go('/bayshore?trip=minato');
  assert.equal(await page.locator('#networkCourse').inputValue(),'yokohane');
  await page.locator('#driveNetwork').click();
  const watch=page.locator('#portLook'),canvas=page.locator('#dash');
  const before=await canvas.evaluate(e=>e.toDataURL());
  await watch.click();
  assert.equal(await watch.getAttribute('aria-pressed'),'true');
  await page.waitForFunction(img=>document.querySelector('#dash').toDataURL()!==img,before);
  assert.match(await page.locator('#localHint').textContent(),/みなとみらい/);
  await watch.click();
  assert.equal(await watch.getAttribute('aria-pressed'),'false');
  await page.locator('#networkCourse').selectOption('bay-west');
  assert.equal(await page.locator('#networkStart option').filter({hasText:'鶴見つばさ橋'}).count(),1);
  const bay=await page.locator('#networkStart option').filter({hasText:'横浜ベイブリッジ'}).getAttribute('value');
  await page.locator('#networkStart').selectOption(bay);
  await page.locator('#driveNetwork').click();
  const pos=await page.locator('#progress').getAttribute('aria-valuenow');
  await page.locator('#paTurn').click();
  assert.equal(await page.locator('#paTurn').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#progress').getAttribute('aria-valuenow'),pos);
  await page.locator('#paTurn').click();
  assert.equal(await page.locator('#paTurn').getAttribute('aria-pressed'),'false');
 });
});

test('crab maze shows the target, denies an underscoring shortcut, and saves a qualifying record', async () => {
  await withPage({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' },
    async (page, go) => {
      await go('/crab');
      await page.waitForSelector('.crab-cell[data-crab="true"]');
      const value = id => page.locator('#crab-' + id).textContent();
      assert.equal(await page.locator('.crab-cell:visible').count(), 99);
      assert.equal(await page.locator('.shell-value:visible').count(), 8);
      assert.equal(await page.locator('.goal-icon:visible').count(), 1);
      assert.equal(await page.locator('.goal-lock:visible').count(), 1);
      assert.equal(await value('target'), '10');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);
      await page.evaluate(() => localStorage.setItem('explorer-best', '77'));
      await page.locator('[data-move="left"]').tap();
      assert.equal(await value('left'), '28');
      await page.locator('[data-cell="11"]').tap();
      await page.locator('#crab-board').focus();
      await page.keyboard.press('ArrowDown');
      for (const key of [...Array(7).fill('Right'), 'Down', 'Down', 'Right', 'Right', 'Right']) {
        await page.keyboard.press('Arrow' + key);
      }
      assert.equal(await page.locator('#crab-result').isVisible(), false);
      assert.match(await value('status'), /あと7点/);
      assert.equal(await value('left'), '15');
      assert.equal(await value('score'), '3');
      assert.equal(await value('best'), '—');
      await page.locator('#crab-reset').tap();
      await page.locator('#crab-board').focus();
      const arrows = { r: 'ArrowRight', d: 'ArrowDown', u: 'ArrowUp' };
      for (const direction of 'rrrddrrrrdddddrrduuuur') await page.keyboard.press(arrows[direction]);
      assert.equal(await page.locator('.goal-lock:visible').count(), 0);
      assert.equal(await page.locator('#result-title').textContent(), '巣穴に帰れた！');
      assert.equal(await value('score'), '10');
      assert.equal(await value('best'), '10');
      await page.reload();
      await page.waitForSelector('.crab-cell[data-crab="true"]');
      assert.equal(await value('best'), '10');
      assert.equal(await page.evaluate(() => localStorage.getItem('explorer-best')), '77');

      await page.getByRole('button', { name: /第2ステージ/ }).tap();
      assert.equal(await value('target'), '17');
      assert.equal(await value('best'), '—');
      for (const direction of ['down', 'down', 'right', 'right']) {
        await page.locator('[data-move="' + direction + '"]').tap();
      }
      assert.equal(await page.locator('[data-crab="true"]').getAttribute('data-cell'), '9');
      assert.match(await value('status'), /ワープ A/);
      await page.locator('#crab-undo').tap();
      assert.equal(await page.locator('[data-crab="true"]').getAttribute('data-cell'), '23');
      assert.equal(await value('left'), '25');
    });
});

test('crab maze pushes and undoes the rock, can reach a perfect route, and can recover from high tide', async () => {
  await withPage({ viewport: { width: 1024, height: 800 }, reducedMotion: 'reduce' }, async (page, go) => {
    await go('/crab');
    await page.getByRole('button', { name: /第3ステージ/ }).click();
    const board = page.locator('#crab-board');
    const play = async (...moves) => {
      await board.focus();
      for (const move of moves) await page.keyboard.press('Arrow' + move);
    };
    assert.equal(await page.locator('.crab-cell .warp-mark:visible').count(), 4);
    assert.equal(await page.locator('.current-rock:visible').count(), 1);
    assert.equal(await page.locator('#crab-target').textContent(), '23');
    assert.equal(await page.locator('[data-rock="true"]').getAttribute('data-cell'), '71');
    await play('Up','Right','Right','Down','Down','Down','Right','Right','Left','Right','Right','Down');
    assert.equal(await page.locator('[data-rock="true"]').getAttribute('data-cell'), '82');
    assert.match(await page.locator('#crab-status').textContent(), /岩を1マス/);
    await page.locator('#crab-undo').click();
    assert.equal(await page.locator('[data-rock="true"]').getAttribute('data-cell'), '71');
    assert.equal(await page.locator('[data-crab="true"]').getAttribute('data-cell'), '60');
    await play('Down','Down','Right','Right','Right','Right','Right','Up','Up');
    assert.equal(await page.locator('#result-kind').textContent(), 'PERFECT ROUTE');
    assert.equal(await page.locator('#crab-best').textContent(), '24');
    assert.equal(await page.locator('#expedition-cleared').textContent(), '1 / 6');
    assert.equal(await page.locator('#result-action').textContent(), '次の深淵へ');
    await page.locator('#result-action').click();
    assert.equal(new URL(page.url()).searchParams.get('stage'), 'abyss');
    await page.getByRole('button', { name: /第3ステージ/ }).click();
    assert.equal(await page.locator('[data-rock="true"]').getAttribute('data-cell'), '71');
    await play(...Array.from({ length: 11 }, () => ['Up','Down']).flat());
    assert.equal(await page.locator('#result-kind').textContent(), 'HIGH TIDE');
    assert.equal(await page.locator('#crab-best').textContent(), '24');
    await page.locator('#crab-undo').click();
    assert.equal(await page.locator('#crab-result').isVisible(), false);
    assert.equal(await page.locator('#crab-left').textContent(), '1');
  });
});

test('crab maze follows the shared theme without resetting the current run', async () => {
  await withPage({ viewport: { width: 320, height: 667 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }, async (page, go) => {
    await go('/crab');
    const button = page.locator('#themeButton');
    const theme = () => page.locator('html').getAttribute('data-theme');
    const color = selector => page.locator(selector).evaluate(node => getComputedStyle(node).backgroundColor);
    await page.waitForSelector('.crab-cell[data-crab="true"]');
    assert.equal(await button.isVisible(), true);
    assert.equal(await theme(), 'american');
    const light = await color('.crab-scoreboard');
    const sand = await color('[data-cell="1"]');
    await page.locator('[data-move="down"]').tap();
    for (const id of themes.slice(1, 6)) {
      await button.tap();
      assert.equal(await theme(), id);
      assert.equal(await page.locator('[data-crab="true"]').getAttribute('data-cell'), '11');
      assert.equal(await page.locator('#crab-left').textContent(), '27');
      assert.equal(await color('[data-cell="1"]'), sand);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    }
    assert.equal(await theme(), 'halloween');
    assert.notEqual(await color('.crab-scoreboard'), light);
    await page.reload();
    assert.equal(await theme(), 'halloween');
    await go('/game');
    assert.equal(await theme(), 'halloween');
  });
});

test('crab expert is selectable on a 320px screen, rejects wrong-way currents, and saves only a full clear', async () => {
  await withPage({ viewport: { width: 320, height: 667 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' },
    async (page, go) => {
      await go('/crab');
      await page.evaluate(() => localStorage.setItem('mentor-desk-crab-best-v1', JSON.stringify({ abyss: 45 })));
      await page.reload();
      const expert = page.getByRole('button', { name: /鬼むずチャレンジ/ });
      const board = page.locator('#crab-board');
      const arrows = { u: 'ArrowUp', r: 'ArrowRight', d: 'ArrowDown', l: 'ArrowLeft' };
      const value = id => page.locator('#crab-' + id).textContent();
      const play = async moves => {
        await board.focus();
        for (const c of moves) await page.keyboard.press(arrows[c]);
      };

      await expert.tap();
      assert.equal(await expert.getAttribute('aria-pressed'), 'true');
      assert.match(page.url(), /\/crab\?stage=abyss$/);
      assert.equal(await page.locator('#stage-title').textContent(), '深淵の潮回廊');
      assert.equal(await page.locator('.crab-cell:visible').count(), 143);
      assert.equal(await page.locator('.crab-cell .warp-mark:visible').count(), 6);
      assert.equal(await page.locator('.crab-cell .current-mark:visible').count(), 4);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
      assert.equal(await page.locator('#crab-undo').isVisible(), false);
      assert.equal(await page.locator('#crab-distance-row').isVisible(), false);
      assert.equal(await value('target'), '49');
      assert.equal(await value('left'), '42');
      assert.equal(await value('best'), '—');

      for (let i = 0; i < 3; i++) await page.locator('[data-move="right"]').tap();
      await page.locator('[data-cell="6"]').tap();
      assert.match(await value('status'), /一方通行/);
      assert.equal(await value('left'), '39');
      assert.equal(await value('score'), '8');
      await play('lll' + 'rl'.repeat(18));
      assert.equal(await page.locator('#result-kind').textContent(), 'HIGH TIDE');
      assert.equal(await value('best'), '—');
      await page.locator('#result-action').tap();
      assert.equal(await value('left'), '42');
      assert.equal(await expert.getAttribute('aria-pressed'), 'true');

      await play('lurrrrddllllulluurrrlrruullllllddllddddrrd');
      assert.equal(await page.locator('#result-kind').textContent(), 'PERFECT ROUTE');
      assert.equal(await value('score'), '49');
      assert.equal(await value('left'), '0');
      assert.equal(await value('best'), '49');
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('mentor-desk-crab-best-v1'))),
        { abyss: 45, 'abyss-crossroads': 49 });
      await page.reload();
      await page.waitForSelector('.crab-cell[data-crab="true"]');
      assert.equal(await expert.getAttribute('aria-pressed'), 'true');
      assert.equal(await value('left'), '42');
      assert.equal(await value('best'), '49');

      await page.getByRole('button', { name: /第1ステージ/ }).tap();
      assert.equal(new URL(page.url()).searchParams.has('stage'), false);
      assert.equal(await value('target'), '10');
      assert.equal(await value('best'), '—');
      assert.equal(await page.locator('#crab-undo').isVisible(), true);
      assert.equal(await page.locator('#crab-distance-row').isVisible(), true);
    });
});


test('Shibuya renders all light modes, lets you inspect a tourist, and stages an ambulance arrival',async()=>{
 await withPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'},async(page,go)=>{
  await go('/shibuya');
  const cv=page.locator('#street');
  const picture=()=>cv.evaluate(c=>c.toDataURL());
  const night=await picture();
  assert.ok(night.length>12000);
  await page.locator('[data-light-choice=dusk]').tap();
  const dusk=await picture();
  assert.notEqual(dusk,night);
  await page.locator('[data-light-choice=day]').tap();
  const day=await picture();
  assert.notEqual(day,dusk);
  await page.locator('#detailView').tap();
  assert.equal(await page.locator('#detailView').getAttribute('aria-pressed'),'true');
  assert.notEqual(await picture(),day);
  await page.locator('#followTourist').tap();
  assert.match(await page.locator('#personName').textContent(),/^観光客/);
  await page.locator('#watch').tap();
  assert.equal(await page.locator('#detailView').isVisible(),true);
  await page.locator('[data-watch-exit]').tap();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  await page.locator('#eventChoice').selectOption('crash');
  await page.locator('#speed').tap();
  await page.locator('#pause').tap();
  await page.locator('#eventNext').tap();
  await page.waitForFunction(()=>document.getElementById('eventHint').textContent.includes('救急車が到着'));
  assert.match(await page.locator('#eventLog').textContent(),/接触事故/);
  await page.locator('#pause').tap();
 });
});

test('Shibuya quake shows an all-red signal and resumes the same cycle',async()=>{
 await withPage({viewport:{width:1024,height:820},reducedMotion:'reduce'},async(page,go)=>{
  await go('/shibuya');
  await page.locator('#eventChoice').selectOption('quake');
  await page.locator('#speed').click();
  await page.locator('#pause').click();
  await page.locator('#eventNext').click();
  assert.match(await page.locator('#phaseName').textContent(),/地震・全方向 赤/);
  assert.equal(await page.locator('#phaseDot').getAttribute('data-tint'),'red');
  assert.equal(await page.locator('#walked').textContent(),'0');
  await page.waitForFunction(()=>document.getElementById('phaseName').textContent==='歩行者 青');
  await page.locator('#pause').click();
  assert.ok(Number(await page.locator('#seconds').textContent())>=12);
 });
});

test('Shibuya walk rotates in place, supports two touch contacts and keeps an exit in landscape',async()=>{
 await withPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'},async(page,go)=>{
  const stage=page.locator('#walkStage'),stick=page.locator('#stick'),toolbar=page.locator('#immerse');
  const mode=async value=>page.waitForFunction(v=>document.querySelector('#walkStage').dataset.immersed===String(v),value);
  await go('/shibuya/walk');await mode(false);
  await page.locator('#hold').tap();
  await page.locator('#mapToggle').tap();

  for(const [width,height] of [[568,320],[844,390],[932,430]]){
   await page.setViewportSize({width,height});await mode(true);
   const [box,view,joystick,exit,map]=await Promise.all([
    stage.boundingBox(),page.locator('#view').boundingBox(),stick.boundingBox(),toolbar.boundingBox(),page.locator('#streetMap').boundingBox(),
   ]);
   assert.equal(box.width,width);assert.equal(box.height,height);assert.ok(view.height>=height*.78);
   assert.ok(joystick.x>=0&&joystick.y+joystick.height<=height&&joystick.x+joystick.width<width/2);
   assert.ok(exit.height>=44&&exit.x+exit.width<=width&&exit.y>=0);
   assert.ok(map.x>width/2&&map.x+map.width<=width);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  }

  const cdp=await page.context().newCDPSession(page);
  const dispatch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const s=await stick.boundingBox(),v=await page.locator('#view').boundingBox();
  const move={x:s.x+s.width/2,y:s.y+s.height*.17,id:1};
  const look={x:v.x+v.width*.62,y:v.y+v.height*.40,id:2};
  const oldBearing=await page.locator('#bearing').textContent();
  await dispatch('touchStart',move);
  await page.waitForFunction(()=>parseFloat(document.querySelector('#stick').style.getPropertyValue('--sz'))<-10);
  await dispatch('touchStart',move,look);
  await dispatch('touchMove',move,{...look,x:look.x+105});
  await page.waitForFunction(old=>document.querySelector('#bearing').textContent!==old,oldBearing);
  assert.ok(await stick.evaluate(e=>parseFloat(e.style.getPropertyValue('--sz'))<-10));
  const bearing=await page.locator('#bearing').textContent();
  await page.setViewportSize({width:390,height:844});await mode(false);
  assert.equal(await stick.evaluate(e=>parseFloat(e.style.getPropertyValue('--sz'))),0);
  assert.equal(await page.locator('#bearing').textContent(),bearing);
  await dispatch('touchEnd');
  assert.equal(await page.locator('#hold').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#mapToggle').getAttribute('aria-pressed'),'true');

  await page.setViewportSize({width:844,height:390});await mode(true);
  assert.equal(await toolbar.textContent(),'ページ表示');
  await toolbar.tap();await mode(false);
  assert.equal(await toolbar.textContent(),'全画面表示');
  await toolbar.tap();await mode(true);
 });
});
