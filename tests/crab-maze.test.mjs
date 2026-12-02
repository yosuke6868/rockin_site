import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BEST_KEY, DIRECTIONS, STAGES, neighbor, readBests, saveBest, shortestHome, startRun, step } from '../crab-maze.mjs';

const play = (stage, moves, from = startRun(stage)) =>
  moves.reduce((run, direction) => step(stage, run, direction), from);

function search(stage, initial = startRun(stage), canPush = true) {
  const queue = [initial];
  const seen = new Set();
  let best = -1;
  let distance = Infinity;
  for (let i = 0; i < queue.length; i++) {
    const here = queue[i];
    if (here.status === 'clear') {
      best = Math.max(best, here.score);
      distance = Math.min(distance, initial.left - here.left);
    }
    for (const direction of Object.keys(DIRECTIONS)) {
      const next = step(stage, here, direction);
      const key = [next.at, next.rock, next.mask].join('/');
      if (here === next || (!canPush && next.pushed) || seen.has(key)) continue;
      seen.add(key);
      queue.push(next);
    }
  }
  return { best, distance };
}

test('all three visible maps have paired warps, a reachable goal and a real energy tradeoff', () => {
  assert.deepEqual(STAGES.map(stage => stage.warps.filter(to => to >= 0).length), [0, 2, 4]);
  assert.deepEqual(STAGES.map(stage => stage.maximum), [18, 21, 24]);
  for (const stage of STAGES) {
    assert.ok(stage.rows.every(row => row.length === stage.width));
    assert.equal(stage.tiles.filter(tile => tile === 'S').length, 1);
    assert.equal(stage.tiles.filter(tile => tile === 'G').length, 1);
    stage.warps.forEach((to, from) => {
      if (to >= 0) assert.equal(stage.warps[to], from);
    });
    const result = search(stage);
    assert.equal(shortestHome(stage, startRun(stage)), result.distance);
    assert.ok(result.distance < stage.budget);
    assert.equal(stage.maximum, result.best);
    assert.ok(result.best < stage.shells.reduce((sum, shell) => sum + shell.value, 0));
  }
});

test('rocks and edges do not use moves, a picked up shell cannot score again', () => {
  const stage = STAGES[0];
  const run = startRun(stage);
  assert.equal(step(stage, run, 'left'), run);
  const at1 = step(stage, run, 'right');
  assert.equal(step(stage, at1, 'down'), at1);
  assert.equal(step(stage, at1, 'toString'), at1);
  const atShell = play(stage, ['right', 'right'], at1);
  const back = play(stage, ['left', 'right'], atShell);
  assert.equal(atShell.score, 2);
  assert.equal(back.score, 2);
  assert.equal(back.mask, atShell.mask);
  assert.equal(back.left, stage.budget - 5);
});

test('warp triggers on entry, costs exactly one move, and works in both directions', () => {
  const stage = STAGES[1];
  const before = play(stage, ['down', 'down', 'right']);
  assert.equal(neighbor(stage, before.at, 'right'), 24);
  const warped = step(stage, before, 'right');
  assert.deepEqual([warped.via, warped.at, warped.left, warped.score], [24, 9, before.left - 1, 2]);
  const beside = step(stage, warped, 'right');
  assert.deepEqual([beside.via, beside.at], [-1, 10]);
  const returned = step(stage, beside, 'left');
  assert.deepEqual([returned.via, returned.at, returned.left], [9, 24, beside.left - 1]);
  assert.equal(shortestHome(stage, returned), search(stage, { ...returned, left: 99 }).distance);
});

test('pushing opens an optimal route, cannot pull or push a rock into a shell', () => {
  const stage = STAGES[2];
  assert.equal(search(stage, startRun(stage), false).best, 22);
  const approach = play(stage, ['up','right','right','down','down','down','right','right','left','right','right']);
  assert.deepEqual([approach.at, approach.rock], [60, 71]);
  const pushed = step(stage, approach, 'down');
  assert.deepEqual([pushed.at, pushed.rock, pushed.pushed, pushed.left], [71, 82, true, approach.left - 1]);
  const retreat = step(stage, pushed, 'up');
  assert.deepEqual([retreat.at, retreat.rock], [60, 82]);
  const back = step(stage, retreat, 'down');
  const secondPush = step(stage, back, 'down');
  assert.deepEqual([secondPush.at, secondPush.rock], [82, 93]);
  assert.equal(step(stage, secondPush, 'down'), secondPush);
  const clear = play(stage, ['right','right','right','right','right','up','up'], secondPush);
  assert.deepEqual([clear.status, clear.score], ['clear', 24]);
  const underRock = { ...pushed, at: 82, rock: 71 };
  assert.equal(step(stage, underRock, 'up'), underRock, 'sand does not include an energy tile');
  assert.equal(shortestHome(stage, pushed), search(stage, { ...pushed, left: 99 }).distance);
});

test('clearing uses the last step if necessary, otherwise the run ends at high tide', () => {
  const stage = STAGES[0];
  const ending = { ...startRun(stage), at: stage.goal - 1, left: 1 };
  const clear = step(stage, ending, 'right');
  assert.deepEqual([clear.status, clear.left], ['clear', 0]);
  assert.equal(step(stage, clear, 'left'), clear);
  const tide = step(stage, { ...startRun(stage), left: 1 }, 'right');
  assert.deepEqual([tide.status, tide.left], ['tide', 0]);
  assert.equal(step(stage, tide, 'left'), tide);
});

test('only successful, improved records persist per stage, without touching drone scores', () => {
  const store = new Map([['explorer-best', '77']]);
  const storage = { getItem: key => store.get(key), setItem: (key, value) => store.set(key, value) };
  const [first, second] = STAGES;
  assert.deepEqual(readBests(storage), {});
  const tide = { status: 'tide', score: 18 };
  assert.deepEqual(saveBest(storage, {}, first, tide), {});
  const score = value => ({ status: 'clear', score: value });
  const best = saveBest(storage, {}, first, score(12));
  assert.equal(saveBest(storage, best, first, score(9)), best);
  const both = saveBest(storage, best, second, score(0));
  assert.deepEqual(readBests(storage), both);
  assert.equal(both[first.id], 12);
  assert.equal(both[second.id], 0);
  assert.equal(store.get('explorer-best'), '77');
  store.set(BEST_KEY, '{bad');
  assert.deepEqual(readBests(storage), {});
  assert.deepEqual(saveBest(undefined, {}, first, score(1)), { [first.id]: 1 });
});
