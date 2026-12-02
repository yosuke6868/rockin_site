import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BEST_KEY, CURRENTS, DIRECTIONS, STAGES, neighbor, pointsNeeded, readBests, saveBest, shortestHome, startRun, step } from '../crab-maze.mjs';

const play = (stage, moves, from = startRun(stage)) =>
  moves.reduce((run, direction) => step(stage, run, direction), from);
const abyss = STAGES.find(stage => stage.slug === 'abyss');
const route = [...'lurrrrddllllulluurrrlrruullllllddllddddrrd']
  .map(key => ({ u: 'up', r: 'right', d: 'down', l: 'left' })[key]);

function search(stage, initial = startRun(stage), {
  canPush = true, canWarp = true, skipWarp = '', canUseCurrent = true, noReturnTo, excludeGoalMask,
} = {}) {
  const stateKey = run => [run.at, run.rock, run.mask].join('/');
  const blockedKey = noReturnTo && stateKey(noReturnTo);
  const start = { run: initial, ways: 1 };
  const queue = [start];
  const seen = new Map([[stateKey(initial), start]]);
  let best = -1;
  let distance = Infinity;
  let shortestScore = -1;
  let shortestRoutes = 0;
  for (let i = 0; i < queue.length; i++) {
    const { run: here, ways } = queue[i];
    if (here.status === 'clear' && here.mask !== excludeGoalMask) {
      best = Math.max(best, here.score);
      const steps = initial.left - here.left;
      if (steps < distance) {
        distance = steps;
        shortestScore = -1;
        shortestRoutes = 0;
      }
      if (steps === distance) {
        shortestScore = Math.max(shortestScore, here.score);
        shortestRoutes += ways;
      }
    }
    for (const direction of Object.keys(DIRECTIONS)) {
      const next = step(stage, here, direction);
      if (here === next || (!canPush && next.pushed) || (!canWarp && next.via >= 0)
        || (next.via >= 0 && stage.tiles[next.via] === skipWarp)
        || (!canUseCurrent && CURRENTS[stage.tiles[next.at]])) continue;
      const key = stateKey(next);
      if (key === blockedKey) continue;
      const previous = seen.get(key);
      if (previous) {
        if (previous.run.left === next.left) previous.ways += ways;
        continue;
      }
      const state = { run: next, ways };
      seen.set(key, state);
      queue.push(state);
    }
  }
  return { best, distance, shortestScore, shortestRoutes };
}

test('all maps have paired warps, a reachable goal and a real energy tradeoff; regular stages keep their budgets', () => {
  assert.deepEqual(STAGES.map(stage => stage.warps.filter(to => to >= 0).length), [0, 2, 4, 6]);
  assert.deepEqual(STAGES.map(stage => stage.maximum), [18, 21, 24, 49]);
  assert.deepEqual(STAGES.map(stage => stage.target), [10, 17, 23, 49]);
  assert.deepEqual(STAGES.map(stage => stage.budget), [28, 28, 22, 42]);
  for (const stage of STAGES) {
    assert.ok(stage.rows.every(row => row.length === stage.width));
    assert.equal(stage.tiles.filter(tile => tile === 'S').length, 1);
    assert.equal(stage.tiles.filter(tile => tile === 'G').length, 1);
    stage.warps.forEach((to, from) => {
      if (to >= 0) assert.equal(stage.warps[to], from);
    });
    const result = search(stage);
    const withoutGate = search({ ...stage, target: 0 });
    assert.equal(shortestHome(stage, startRun(stage)), withoutGate.distance);
    assert.ok(withoutGate.shortestScore < stage.target);
    assert.ok(result.distance > withoutGate.distance);
    if (!stage.expert) assert.ok(result.distance < stage.budget);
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
  assert.equal(shortestHome(stage, returned), search({ ...stage, target: 0 }, { ...returned, left: 99 }).distance);
});

test('pushing opens an optimal route, cannot pull or push a rock into a shell', () => {
  const stage = STAGES[2];
  assert.equal(search(stage, startRun(stage), { canPush: false }).best, -1);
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
  assert.equal(shortestHome(stage, pushed), search({ ...stage, target: 0 }, { ...pushed, left: 99 }).distance);
});

test('stage two needs a warp and stage three needs both a warp and a push within budget', () => {
  assert.equal(search(STAGES[1], startRun(STAGES[1]), { canWarp: false }).best, -1);
  assert.equal(search(STAGES[2], startRun(STAGES[2]), { canWarp: false }).best, -1);
});

test('abyss still needs the whole budget and every named gimmick', () => {
  const result = search(abyss);
  assert.equal(result.best, 49);
  assert.equal(result.distance, 42);
  const win = play(abyss, route);
  assert.deepEqual([win.status, win.score, win.left], ['clear', 49, 0]);
  const ungated = { ...abyss, target: 0 };
  const shortcut = search(ungated);
  assert.equal(shortcut.distance, 9);
  assert.equal(shortcut.shortestScore, 0);
  assert.equal(search(abyss, startRun(abyss), { canPush: false }).best, -1);
  assert.equal(search(abyss, startRun(abyss), { canUseCurrent: false }).best, -1);
  for (const skipWarp of 'abc') assert.equal(search(abyss, startRun(abyss), { skipWarp }).best, -1);
});

test('abyss gains junctions without gaining area, with competitive forks that collect different shells', () => {
  assert.deepEqual([abyss.width, abyss.rows.length], [13, 11]);
  const junctions = abyss.tiles.filter((tile, at) => tile !== '#'
    && Object.keys(DIRECTIONS).filter(direction => neighbor(abyss, at, direction) >= 0).length >= 3);
  assert.equal(junctions.length, 31);

  // Score an alternate branch with the gate relaxed so near misses can reach home.
  // A branch cannot just turn back to its starting state and repeat the known route.
  const ungated = { ...abyss, target: 0 };
  const win = play(abyss, route);
  for (const [after, alternative, score] of [[0, 'right', 46], [4, 'down', 46], [19, 'left', 47], [33, 'down', 47]]) {
    const fork = play(abyss, route.slice(0, after));
    const alternate = step(abyss, fork, alternative);
    assert.notEqual(alternative, route[after]);
    assert.notEqual(alternate, fork);
    assert.equal(search(ungated, alternate, { noReturnTo: fork, excludeGoalMask: win.mask }).best, score);
  }
});

test('a one-way current rejects a wrong direction without spending any moves, and allows side exits', () => {
  const nearStart = play(abyss, ['right', 'right', 'right']);
  assert.equal(abyss.tiles[neighbor(abyss, nearStart.at, 'right')], '<');
  assert.equal(step(abyss, nearStart, 'right'), nearStart);
  const before = { ...startRun(abyss), at: 7 };
  const entered = step(abyss, before, 'left');
  assert.deepEqual([abyss.tiles[entered.at], entered.left], ['<', abyss.budget - 1]);
  assert.equal(step(abyss, entered, 'down').at, entered.at + abyss.width);
  assert.equal(shortestHome(abyss, entered), search({ ...abyss, target: 0 }, entered).distance);
});

test('a score one below the target blocks the goal without spending a step', () => {
  const stage = STAGES[0];
  const atDoor = { ...startRun(stage), at: stage.goal - 1, left: 2, score: stage.target - 1 };
  assert.equal(pointsNeeded(stage, atDoor), 1);
  assert.equal(step(stage, atDoor, 'right'), atDoor);
  const walkingAway = step(stage, atDoor, 'left');
  assert.equal(walkingAway.at, stage.goal - 2);
  assert.equal(walkingAway.left, 1);
});

test('clearing uses the last step if necessary, otherwise the run ends at high tide', () => {
  const stage = STAGES[0];
  const ending = { ...startRun(stage), at: stage.goal - 1, left: 1, score: stage.target };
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
  assert.equal(saveBest(storage, best, second, score(second.target - 1)), best);
  const both = saveBest(storage, best, second, score(second.target));
  assert.deepEqual(readBests(storage), both);
  assert.equal(both[first.id], 12);
  assert.equal(both[second.id], 17);
  assert.equal(store.get('explorer-best'), '77');
  store.set(BEST_KEY, JSON.stringify({ [first.id]: 3 }));
  assert.deepEqual(readBests(storage), { [first.id]: 3 }, 'existing scores are kept');
  store.set(BEST_KEY, '{bad');
  assert.deepEqual(readBests(storage), {});
  assert.deepEqual(saveBest(undefined, {}, first, score(first.target)), { [first.id]: 10 });
});
