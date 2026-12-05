import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BEST_KEY, ROUTE_KEY, STAGES, campaignProgress, readBests, readRouteRecords, saveBest, saveRouteRecord } from './crab-maze.mjs';
import { search } from './tests/helpers/crab-search.mjs';

const makeStorage = () => {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
};

test('legacy scores survive without awarding obsolete or below-target clears or inventing steps', () => {
  const storage = makeStorage();
  const legacy = { 'sunny-inlet': 18, abyss: 45, 'abyss-crossroads': 48 };
  storage.setItem(BEST_KEY, JSON.stringify(legacy));

  assert.deepEqual(readBests(storage), legacy);
  assert.deepEqual(readRouteRecords(storage), {});
  assert.deepEqual(campaignProgress(readBests(storage)), { cleared: 1, perfect: 1, score: 18, maximum: 193 });
});

test('best clears for all six stages survive reload and complete the expedition', () => {
  const storage = makeStorage();
  let bests = readBests(storage);
  let records = readRouteRecords(storage);

  for (const [index, stage] of STAGES.entries()) {
    // Use a real winning state from the search without keeping or reporting a move sequence.
    const { bestRun } = search(stage);
    assert.ok(bestRun, `${stage.id} is clearable`);
    bests = saveBest(storage, bests, stage, bestRun);
    records = saveRouteRecord(storage, records, stage, bestRun, bests[stage.id]);

    assert.equal(bests[stage.id], stage.maximum, stage.id);
    assert.deepEqual(records[stage.id], { score: stage.maximum, steps: stage.budget - bestRun.left }, stage.id);
    assert.equal(campaignProgress(bests).cleared, index + 1, stage.id);
  }

  assert.deepEqual(readBests(storage), bests);
  assert.deepEqual(readRouteRecords(storage), records);
  assert.deepEqual(campaignProgress(readBests(storage)), { cleared: 6, perfect: 6, score: 193, maximum: 193 });
});

test('a route record only improves on an accepted best clear', () => {
  const storage = makeStorage();
  const [stage] = STAGES;
  const old = { [stage.id]: { score: 18, steps: 28 } };
  const clear = { status: 'clear', score: 18, left: 1 };

  assert.equal(saveRouteRecord(storage, old, stage, { ...clear, status: 'tide' }, 18), old);
  assert.equal(saveRouteRecord(storage, old, stage, { ...clear, score: 17, left: 5 }, 18), old);
  assert.equal(saveRouteRecord(storage, old, stage, { ...clear, left: 0 }, 18), old);
  assert.equal(saveRouteRecord(storage, old, stage, clear, 18)[stage.id].steps, 27);
});

test('route records discard invalid data and remain usable with storage denied', () => {
  const storage = makeStorage();
  const stage = STAGES.find(entry => entry.id === 'tidal-switchback');
  storage.setItem(ROUTE_KEY, JSON.stringify({ [stage.id]: { score: 39, steps: 999 } }));
  assert.deepEqual(readRouteRecords(storage), {});

  const denied = { getItem() { throw Error('denied'); }, setItem() { throw Error('denied'); } };
  const clear = { status: 'clear', score: 39, left: 0 };
  assert.deepEqual(readRouteRecords(denied), {});
  assert.deepEqual(saveRouteRecord(denied, {}, stage, clear, 39), { [stage.id]: { score: 39, steps: 36 } });
});
