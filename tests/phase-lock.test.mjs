import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {analyze, enumerate, withoutTwoTurnReturns} from '../scripts/analyze-phase-lock.mjs';
import {STAGES, compileStage, move, outcome, restore, startRun, transition, swipeDirection, bindBoardSwipe} from '../phase-lock.mjs';

function shortest(stage, dirs = [4, 0, 1, 2, 3]) {
  // BFS on both positions, gate phase and completed links. Never prune by turn budget.
  const first = startRun(stage);
  const key = r => [r.a, r.b, r.phase, r.link, r.pulsesLeft].join('/');
  const queue = [{run: first, path: ''}];
  const seen = new Set([key(first)]);
  for (let i = 0; i < queue.length; i++) {
    const {run, path} = queue[i];
    if (run.link === stage.links) return path;
    for (const dir of dirs) {
      const next = transition(stage, run, dir);
      const id = key(next);
      if (seen.has(id)) continue;
      seen.add(id);
      queue.push({run: next, path: path + dir});
    }
  }
  throw new Error('unreachable stage ' + stage.id);
}

test('all boards are valid and shortest solutions prove the display targets and real budgets', () => {
  const depths = [];
  for (const stage of STAGES) {
    for (const rows of stage.maps) {
      assert.equal(rows.length, stage.height);
      assert.ok(rows.every(row => row.length === stage.width && /^[.#S+\-1-4]+$/.test(row)));
      const joined = rows.join('');
      for (const label of ['S', ...Array.from({length: stage.links}, (_, i) => String(i + 1))]) {
        assert.equal(joined.split(label).length, 2, 'unique start and ordered links');
      }
    }
    const path = shortest(stage);
    depths.push(path.length);
    assert.equal(path.length, stage.par);
    const state = restore(stage, path);
    assert.equal(state.moves, path);
    assert.equal(outcome(stage, state.history.at(-1)), 'clear');
    assert.equal(state.history.at(-1).turns, path.length);
    if (stage.phased) {
      assert.ok(state.history.some(({a, b}) => /[+-]/.test(stage.layouts[0][a] + stage.layouts[1][b])));
    }
    const exactStage = {...stage, budget: path.length};
    assert.equal(outcome(exactStage, restore(exactStage, path).history.at(-1)), 'clear', 'win on the final turn');
    const shortStage = {...stage, budget: path.length - 1};
    const short = restore(shortStage, path.slice(0, -1)).history.at(-1);
    assert.equal(outcome(shortStage, short), 'out', 'one turn below the minimum cannot win');
    assert.equal(move(shortStage, short, Number(path.at(-1))), short);
  }
  assert.deepEqual(depths, [8, 34, 77, 72]);
  const zero = STAGES.find(stage => stage.id === 'zero');
  const challenge = STAGES.find(stage => stage.id === 'singularity');
  assert.equal(zero.budget, 79);
  assert.equal(challenge.budget, 73);
  assert.equal(shortest(zero, [0, 1, 2, 3]).length, 81, 'zero requires a pulse');
  assert.equal(shortest(challenge, [0, 1, 2, 3]).length, 76, 'the challenge requires its only pulse');
});

test('horizontal mirror, blocked moves and pulse are deterministic and do not mutate snapshots', () => {
  const stage = compileStage({maps: [['S+1', '...'], ['1-S', '...']], links: 1, budget: 8});
  const first = Object.freeze(startRun(stage));
  assert.equal(move(stage, first, 3), first, 'both hit the outside edge');
  assert.equal(move(stage, first, 9), first);
  const one = move(stage, first, 1);
  assert.deepEqual(one, {a: 1, b: 2, phase: 1, link: 0, turns: 1});
  const two = move(stage, one, 1);
  assert.deepEqual(two, {a: 2, b: 1, phase: 0, link: 0, turns: 2}, 'A can leave a closed gate');
  const three = move(stage, two, 1);
  assert.deepEqual(three, {a: 2, b: 0, phase: 1, link: 1, turns: 3}, 'A can wait on the target while B arrives');
  assert.equal(move(stage, three, 4), three, 'clear is terminal');
  const pulse = move(stage, first, 4);
  assert.deepEqual(pulse, {...first, phase: 1, turns: 1});
  assert.deepEqual(move(stage, pulse, 2), {a: 3, b: 5, phase: 0, link: 0, turns: 2});
  const intro = startRun(STAGES[0]);
  assert.equal(move(STAGES[0], intro, 4), intro, 'no pulse in an unphased level');
});

test('a future pair does not count until its predecessor has synchronized', () => {
  const stage = compileStage({maps: [['S21'], ['12S']], links: 2, budget: 8});
  const first = startRun(stage);
  const onFuture = move(stage, first, 1);
  assert.deepEqual([onFuture.a, onFuture.b, onFuture.link], [1, 1, 0]);
  const linked = move(stage, onFuture, 1);
  assert.equal(linked.link, 1);
  assert.equal(outcome(stage, move(stage, linked, 3)), 'clear');
});

test('replay provides exact undo state and discards invalid, blocked or overlong data', () => {
  const stage = STAGES[2];
  const path = shortest(stage);
  const mid = path.slice(0, 37);
  const restored = restore(stage, mid);
  assert.deepEqual(restored.history.at(-2), restore(stage, mid.slice(0, -1)).history.at(-1));
  for (const bad of [null, {}, '0x', '4'.repeat(stage.budget + 1), path + '4']) {
    assert.deepEqual(restore(stage, bad), {history: [startRun(stage)], moves: ''});
  }
  const intro = STAGES[0];
  assert.equal(restore(intro, '4').moves, '');
});

test('independent map parser agrees with the gameplay engine on every reachable state and input', () => {
  for (const stage of STAGES) {
    enumerate(stage, {check(s, direction, expected) {
      const run = {a:s.a, b:s.b, phase:s.p, link:s.k, turns:s.depth};
      if (stage.pulseLimit !== undefined) run.pulsesLeft = stage.pulseLimit - s.q;
      const next = transition(stage, run, direction);
      if (!expected) {
        assert.equal(next, run, stage.id);
      } else {
        const want = [expected.a, expected.b, expected.p, expected.k, s.depth + 1];
        if (stage.pulseLimit !== undefined) want.push(stage.pulseLimit - expected.q);
        assert.deepEqual(Object.values(next), want, stage.id);
      }
    }});
  }
});

test('exact branch counts distinguish tight budgets from lookahead across checkpoints', () => {
  const zero = STAGES.find(stage => stage.id === 'zero');
  const zGraph = enumerate(zero);
  const z = analyze(zero, zGraph);
  assert.deepEqual(z.lengths, {77:'3168', 78:'12672', 79:'5185152'});
  assert.equal(z.reachableUnboundedOut, 0);
  assert.deepEqual(withoutTwoTurnReturns(zGraph, 79), {77:'3168', 78:'12672', 79:'4582032'});
  assert.deepEqual([z.timed.viable, z.timed.options, z.timed.singleAmongChoices, z.timed.branching],
    [1810, 3980, 478, 942]);

  const stage = STAGES.find(stage => stage.id === 'singularity');
  const s = analyze(stage);
  assert.deepEqual(s.lengths, {72:'16', 73:'32'});
  assert.deepEqual([s.timed.viable, s.timed.options, s.timed.singleAmongChoices, s.timed.branching],
    [96, 335, 83, 89]);
  const linkTwo = Object.values(s.checkpointDistances[1]);
  const earliest = Math.min(...linkTwo.map(([t]) => t));
  assert.equal(earliest, 29);
  assert.equal(Math.min(...linkTwo.filter(([t]) => t === earliest).map(([t,d]) => t+d)), 76);
  assert.equal(Math.min(...Object.values(s.checkpointStates[1]).flat()), 30);
});

test('the special pulse stock is spent once, cannot go negative, and is restored by replay and undo', () => {
  const stage = STAGES.find(stage => stage.id === 'singularity');
  const first = Object.freeze(startRun(stage));
  assert.equal(first.pulsesLeft, 1);
  const one = move(stage, first, 4);
  assert.deepEqual(one, {...first, phase: 1, turns: 1, pulsesLeft: 0});
  assert.equal(move(stage, one, 4), one);
  assert.deepEqual(restore(stage, '4').history, [first, one]);
  assert.deepEqual(restore(stage, '44'), {history: [first], moves: ''});
  assert.deepEqual(restore(stage, '4').history.at(-2), first);
  assert.equal(startRun(STAGES.find(spec => spec.id === 'zero')).pulsesLeft, undefined);
});

test('Worker serves leisure games, browser assets and site entry points', async () => {
  const build = { sha: 'a'.repeat(40), committedAt: '2026-12-04T16:19:20.000Z' };
  const metadata = { id: '12233445-aabb-4ced-8899-00ffeeddccbb', timestamp: '2026-12-04T16:20:46.248Z' };
  const root = new URL('../', import.meta.url);
  const legacyRules = JSON.parse(readFileSync(new URL('./fixtures/legacy-worker-module-rules.json', import.meta.url), 'utf8'));
  const rules = legacyRules.filter(rule => rule.type === 'Text').flatMap(rule => rule.globs);
  const isText = path => rules.some(glob => glob.startsWith('**/') && (glob.startsWith('**/*')
    ? path.endsWith(glob.slice(4)) : path === glob.slice(3)));
  const hooks = registerHooks({
    resolve(spec, context, next) {
      if (spec === 'cloudflare:workers' || spec === './build-commit.generated.mjs') {
        return {url: 'data:text/javascript,' + (spec === 'cloudflare:workers'
          ? 'export class DurableObject {}' : 'export default ' + JSON.stringify(build)), shortCircuit: true};
      }
      const resolved = next(spec, context);
      if (context.parentURL === new URL('worker.js', root).href &&
          resolved.url.startsWith(root.href) && isText(resolved.url.slice(root.href.length))) {
        return {...resolved, url: resolved.url + '?worker-text'};
      }
      return resolved;
    },
    load(url, context, next) {
      if (!url.startsWith(root.href)) return next(url, context);
      const path = url.slice(root.href.length);
      let source;
      if (/\.(webp|png|mp3)$/.test(path)) source = 'export default new Uint8Array();';
      else if (url.endsWith('?worker-text')) {
        source = 'export default ' + JSON.stringify(readFileSync(new URL(url), 'utf8'));
      } else return next(url, context);
      return {format: 'module', source, shortCircuit: true};
    },
  });
  let worker;
  try { worker = (await import('../worker.js')).default; } finally { hooks.deregister(); }
  const get = path => worker.fetch(new Request('https://local.example' + path), { CF_VERSION_METADATA: metadata });
  const version = await get('/api/version');
  assert.equal(version.headers.get('Cache-Control'), 'no-store');
  const release = await version.json();
  assert.equal(release.commit, build.sha);
  assert.equal(release.committedAt, build.committedAt);
  assert.equal(release.cloudflare.createdAt, metadata.timestamp);
  for (const path of ['/', '/shibuya']) {
    const html = await (await get(path)).text();
    assert.ok(html.includes(`コミット日時 <time class="site-version-commit-time" datetime="${build.committedAt}"`), path);
    assert.ok(html.includes(`Worker版作成 <time class="site-version-worker-time" datetime="${metadata.timestamp}"`), path);
  }
  for (const path of ['/phase-lock', '/phase-lock/', '/phase-lock.html', '/phase-lock?stage=singularity']) {
    const page = await get(path);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /id="siteHeader"/);
    assert.match(html, /id="phase-pulse-stock"/);
    assert.match(html, /id="phase-swipe"/);
    assert.match(html, /src="\/phase-lock\.js"/);
    assert.match(html, /href="\/phase-lock\.css"/);
  }
  for (const path of ['/chaos-roulette', '/chaos-roulette/', '/chaos-roulette.html']) {
    const page = await get(path);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /id="siteHeader"/);
    assert.match(html, /きちがい<wbr>ルーレット/);
    assert.match(html, /src="\/chaos-roulette\.mjs"/);
    assert.match(html, /href="\/chaos-roulette\.css"/);
  }
  for (const path of ['/sky-isle', '/sky-isle/', '/sky-isle.html']) {
    const page = await get(path);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /id="siteHeader"/);
    assert.match(html, /id="isle-view"/);
    assert.match(html, /src="\/sky-isle\.mjs"/);
    assert.match(html, /href="\/sky-isle\.css"/);
  }
  for (const [path, source, mime] of [
    ['/sky-isle.css', 'sky-isle.css', 'text/css'],
    ['/sky-isle.mjs', 'sky-isle.mjs', 'text/javascript'],
    ['/sky-isle-input.mjs', 'sky-isle-input.mjs', 'text/javascript'],
    ['/sky-isle-model.mjs', 'sky-isle-model.mjs', 'text/javascript'],
    ['/sky-isle-render.mjs', 'sky-isle-render.mjs', 'text/javascript'],
    ['/chaos-roulette.css', 'chaos-roulette.css', 'text/css'],
    ['/chaos-roulette.mjs', 'chaos-roulette.mjs', 'text/javascript'],
    ['/phase-lock.css', 'phase-lock.css', 'text/css'],
    ['/phase-lock.js', 'phase-lock-client.js', 'text/javascript'],
    ['/phase-lock.mjs', 'phase-lock.mjs', 'text/javascript'],
  ]) {
    const response = await get(path);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Content-Type'), mime + '; charset=utf-8');
    assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.equal(await response.text(), readFileSync(new URL(source, root), 'utf8'));
  }
  const home = await (await get('/')).text();
  const catalog = await (await get('/catalog')).text();
  for (const path of ['/phase-lock', '/chaos-roulette', '/sky-isle']) {
    assert.ok(catalog.includes('href="' + path + '"'), path);
  }
  assert.match(home, /class="feature-38f" href="\/38f"/);
  assert.match(catalog, /href="\/38f"/);
  for (const method of ['GET', 'HEAD']) {
    const redirect = await worker.fetch(new Request('https://local.example/38f/?next=https://example.com', {method}), {});
    assert.equal(redirect.status, 302);
    assert.equal(redirect.headers.get('Location'), 'https://web-playground.sakana-lab.workers.dev/');
  }
  assert.equal((await get('/home-media/38f-night.svg')).headers.get('Content-Type'), 'image/svg+xml; charset=utf-8');
  assert.equal((await get('/home.css')).headers.get('Content-Type'), 'text/css; charset=utf-8');
  assert.equal((await get('/crab')).status, 200);
  assert.equal((await get('/phase-lock-typo')).status, 404);
});

test('swipe maps screen direction to one movement and ignores short or ambiguous diagonals', () => {
  for (const [dx, dy, expected] of [[0,-40,0],[40,0,1],[0,40,2],[-40,0,3],[23,0,null],[40,40,null],[30,28,null],[25,10,1]]) {
    assert.equal(swipeDirection(dx, dy), expected);
  }
});

test('opt-in board swipe ignores cancelled, short and multi-touch gestures and can be reset', () => {
  class Target {
    listeners = new Map();
    attributes = new Set();
    checked = false;
    addEventListener(type, listener) { this.listeners.set(type, listener); }
    toggleAttribute(name, enabled) { if (enabled) this.attributes.add(name); else this.attributes.delete(name); }
    emit(type, event = {}) { this.listeners.get(type)?.(event); }
  }
  const board = new Target(), toggle = new Target(), root = new Target(), inputs = [];
  const clear = bindBoardSwipe(board, toggle, dir => inputs.push(dir), root);
  const touch = (identifier, clientX, clientY) => ({identifier, clientX, clientY});
  const start = touch(1, 100, 100), right = touch(1, 160, 100);
  const begin = () => {
    root.emit('touchstart', {touches:[start]});
    board.emit('touchstart', {touches:[start],changedTouches:[start]});
  };
  const end = (t = right) => board.emit('touchend', {touches:[],changedTouches:[t]});
  begin(); end();
  assert.deepEqual(inputs, []);
  toggle.checked = true; toggle.emit('change');
  assert.ok(board.attributes.has('data-swipe'));
  begin(); end(); end();
  assert.deepEqual(inputs, [1]);
  begin(); end(touch(1, 106, 100));
  begin(); end(touch(1, 140, 140));
  begin(); end(touch(2, 160, 100));
  begin(); board.emit('touchcancel'); end();
  begin(); clear(); end();
  begin(); root.emit('touchstart', {touches:[start,touch(2,120,100)]}); end();
  begin(); toggle.checked = false; toggle.emit('change'); end();
  assert.deepEqual(inputs, [1]);
  assert.ok(!board.attributes.has('data-swipe'));
});
