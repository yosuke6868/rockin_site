// Compare two local Worker versions with the same browser and flight scenario.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const [before, after] = process.argv.slice(2);
if (!before || !after) {
 console.error('Usage: node scripts/flight-render-compare.cjs <before origin> <after origin>');
 process.exit(2);
}
const origins = { before: new URL(before), after: new URL(after) };
const profiles = [
 { name: 'desktop', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, tour: 'center' },
 { name: 'mobile-emulated', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, tour: 'south' },
];
const warmupMs = 2000, sampleMs = 6000;

async function withFlight(browser, variant, options, run) {
 const { name, tour, ...contextOptions } = options;
 const context = await browser.newContext({ ...contextOptions, reducedMotion: 'reduce' });
 try {
  const page = await context.newPage();
  const errors = [];
  const origin = origins[variant];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => new URL(route.request().url()).origin === origin.origin ? route.continue() : route.abort());
  await page.addInitScript(() => {
   // Both revisions start each windshield render by setting this transform.
   // Observe completed rAF callbacks containing it, with the FPS UI off for timing.
   const request = window.requestAnimationFrame.bind(window);
   const proto = CanvasRenderingContext2D.prototype, setTransform = proto.setTransform;
   let drawStart, watch, count = 0, samples = null;
   proto.setTransform = function (...args) {
    if (watch && this.canvas.id === 'windshield') drawStart = performance.now();
    return setTransform.apply(this, args);
   };
   window.requestAnimationFrame = callback => request(timestamp => {
    watch = true;
    drawStart = undefined;
    try { callback(timestamp); }
    finally {
     watch = false;
     if (drawStart !== undefined) {
      count++;
      if (samples) { const end = performance.now(); samples.push([end, end - drawStart]); }
     }
    }
   });
   window.flightProbe = {
    count: () => count,
    start: () => { samples = []; },
    stop: () => { const result = samples; samples = null; return result; },
   };
  });
  const response = await page.goto(new URL('/flight', origin).href);
  assert.equal(response.status(), 200);
  await page.waitForFunction(() => window.flightProbe.count() > 0);
  await page.locator('#windshield').scrollIntoViewIfNeeded();
  assert.equal(await page.locator('#pause').textContent(), '再開');
  const result = await run(page, { name, tour });
  assert.deepEqual(errors, []);
  return result;
 } finally { await context.close(); }
}

async function changeScene(page, tour, mode = 'night') {
 const count = await page.evaluate(() => window.flightProbe.count());
 if (mode !== 'night') await page.locator(`[data-mode=${mode}]`).click();
 else await page.locator('#tour').evaluate((select, id) => {
  select.value = id; select.dispatchEvent(new Event('change', { bubbles: true }));
 }, tour);
 await page.waitForFunction(n => window.flightProbe.count() > n, count);
}

async function comparePixels(page, before, after) {
 if (before === after) return { changed: 0, noticeable: 0, mean: 0 };
 return page.evaluate(async images => {
  const decode = async src => {
   const img = new Image();
   img.src = src;
   await img.decode();
   const canvas = document.createElement('canvas');
   canvas.width = img.width; canvas.height = img.height;
   const ctx = canvas.getContext('2d');
   ctx.drawImage(img, 0, 0);
   return ctx.getImageData(0, 0, img.width, img.height);
  };
  const [a, b] = await Promise.all(images.map(decode));
  if (a.width !== b.width || a.height !== b.height) throw new Error('Canvas dimensions do not match');
  let changed = 0, noticeable = 0, sum = 0;
  for (let i = 0; i < a.data.length; i += 4) {
   const delta = Math.max(...[0, 1, 2, 3].map(n => Math.abs(a.data[i + n] - b.data[i + n])));
   changed += delta > 0;
   noticeable += delta > 16;
   sum += delta;
  }
  const pixels = a.width * a.height;
  return { changed: changed / pixels * 100, noticeable: noticeable / pixels * 100, mean: sum / pixels };
 }, [before, after]);
}

async function visual(browser) {
 const scenes = [
  ...['center', 'waterfront', 'west', 'south', 'east', 'river', 'hills', 'strait'].map(tour => ({ tour })),
  { mode: 'takeoff' }, { mode: 'landing' },
 ];
 for (const profile of profiles) {
  const results = [];
  const run = (variant, reference) => withFlight(browser, variant, profile, async page => {
   const frames = [];
   for (const [index, { tour, mode }] of scenes.entries()) {
    await changeScene(page, tour, mode);
    const image = await page.locator('#windshield').evaluate(canvas => canvas.toDataURL());
    if (reference) {
     const pixels = await comparePixels(page, reference[index], image);
     results.push({ scene: tour || mode, ...pixels });
     assert.ok(pixels.noticeable <= .5 && pixels.mean <= .35, `${profile.name} visual regression: ${JSON.stringify(results.at(-1))}`);
    }
    frames.push(image);
   }
   return frames;
  });
  const reference = await run('before');
  await run('after', reference);
  console.log(`Visual match: ${profile.name}, ${scenes.length} views, worst ${Math.max(...results.map(r => r.changed)).toFixed(3)}% of pixels changed, ${Math.max(...results.map(r => r.noticeable)).toFixed(3)}% by more than 16/255`);
 }
}

async function hud(browser) {
 await withFlight(browser, 'after', profiles[1], async page => {
  const toggle = page.locator('#fpsToggle'), pause = page.locator('#pause'), readout = page.locator('#fpsReadout');
  assert.equal(await readout.isVisible(), false);
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
  assert.equal(await readout.textContent(), '一時停止中');
  await pause.click();
  await page.waitForFunction(() => /FPS.*P95/.test(document.querySelector('#fpsReadout').textContent));
  await page.evaluate(() => {
   const spacer = document.createElement('div');
   spacer.style.height = '150vh';
   document.body.append(spacer);
   window.scrollTo(0, document.body.scrollHeight);
  });
  await page.waitForFunction(() => document.querySelector('#fpsReadout').textContent.includes('計測停止'));
  const offscreen = await page.evaluate(() => window.flightProbe.count());
  await page.waitForTimeout(350);
  assert.equal(await page.evaluate(() => window.flightProbe.count()), offscreen);
  await toggle.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => /FPS.*P95/.test(document.querySelector('#fpsReadout').textContent));
  await pause.click();
  assert.equal(await readout.textContent(), '一時停止中');
  await toggle.click();
  assert.equal(await readout.isVisible(), false);
 });
 console.log('FPS HUD: show, pause, offscreen, resume, hide');
}

async function benchmark(browser, variant, profile, round) {
 return withFlight(browser, variant, profile, async (page, { name, tour }) => {
  await changeScene(page, tour);
  await page.locator('#pause').click();
  await page.locator('#windshield').scrollIntoViewIfNeeded();
  const samples = await page.evaluate(async ({ warmupMs, sampleMs }) => {
   const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
   await wait(warmupMs);
   window.flightProbe.start();
   await wait(sampleMs);
   return window.flightProbe.stop();
  }, { warmupMs, sampleMs });
  assert.ok(samples.length >= 2, 'Expected completed windshield renders');
  const gaps = samples.slice(1).map(([end], i) => end - samples[i][0]).sort((a, b) => a - b);
  const elapsed = samples.at(-1)[0] - samples[0][0];
  const n = number => Number(number.toFixed(2));
  const canvas = await page.locator('#windshield').evaluate(c => c.width + 'x' + c.height);
  return { round, profile: name, tour, variant, canvas, renders: samples.length, seconds: n(elapsed / 1000),
   fps: n(gaps.length * 1000 / elapsed), p95GapMs: n(gaps[Math.ceil(gaps.length * .95) - 1]),
   drawCpuMeanMs: n(samples.reduce((sum, [, ms]) => sum + ms, 0) / samples.length) };
 });
}

(async () => {
 const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE || undefined });
 try {
  console.log('Headless Chromium', browser.version(), '| Canvas completion cadence, not device or GPU presentation FPS');
  await visual(browser);
  await hud(browser);
  if (process.env.VISUAL_ONLY === '1') return;
  const rows = [];
  for (const [index, order] of [['before', 'after'], ['after', 'before']].entries()) {
   for (const profile of profiles) {
    for (const variant of order) rows.push(await benchmark(browser, variant, profile, index + 1));
   }
  }
  console.table(rows);
 } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
