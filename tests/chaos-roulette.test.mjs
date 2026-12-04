import assert from 'node:assert/strict';
import { test } from 'node:test';
import { categories, deck, createDraw, mountRoulette, nextTurn, restingAngle } from '../chaos-roulette.mjs';

test('eight sectors contribute three unique prompts each, without repeat within a cycle or across its boundary', () => {
  assert.equal(categories.length, 8);
  assert.ok(categories.every(category => category.prompts.length === 3));
  assert.equal(new Set(deck.map(entry => entry.title)).size, 24);
  for (const random of [() => 0, () => 0.999999]) {
    const draw = createDraw(random);
    let previous;
    for (let round = 0; round < 3; round++) {
      const entries = Array.from({ length: deck.length }, draw);
      assert.notEqual(entries[0], previous);
      assert.deepEqual(new Set(entries), new Set(deck));
      previous = entries.at(-1);
    }
  }
  let call = 0;
  const draw = createDraw(() => call++ < 23 ? 0.999 : 0);
  const entries = Array.from({ length: 25 }, draw);
  assert.equal(entries[23], deck[0]);
  assert.equal(entries[24], deck[1]);
});

test('all start and target sectors finish under the pointer after five or more turns', () => {
  for (let from = 0; from < 8; from++) {
    for (let to = 0; to < 8; to++) {
      const current = restingAngle(from);
      const target = nextTurn(current, to);
      assert.equal((target + to * 45) % 360, 0);
      assert.ok(target - current >= 1800 && target - current < 2160);
    }
  }
});

function fixture(options) {
  const nodes = new Map();
  const get = id => {
    if (!nodes.has(id)) nodes.set(id, { style: {}, children: [], setAttribute() {}, removeAttribute() {} });
    return nodes.get(id);
  };
  const history = get('history');
  history.prepend = item => history.children.unshift(item);
  Object.defineProperty(history, 'lastElementChild', { get: () => history.children.at(-1) });
  const button = get('spin');
  button.addEventListener = (event, handler) => { assert.equal(event, 'click'); button.click = handler; };
  mountRoulette({
    getElementById: id => get(id.slice('chaos-'.length)),
    createElement: () => ({ remove: () => history.children.pop() }),
  }, options);
  return get;
}

test('spin locks against double activation and still settles when animation is interrupted', async () => {
  const entry = deck.at(-1);
  let calls = 0;
  const get = fixture({ draw: () => { calls++; return entry; } });
  let cancel;
  get('wheel').animate = (_frames, { duration }) => {
    assert.equal(duration, 2100);
    return { finished: new Promise((_resolve, reject) => { cancel = reject; }) };
  };
  assert.equal(get('spin').disabled, false);
  const click = get('spin').click();
  await get('spin').click();
  assert.equal(calls, 1);
  cancel(new Error('interrupted'));
  await click;
  assert.equal(get('wheel').style.transform, 'rotate(45deg)');
  assert.equal(get('category').textContent, '08 / ' + entry.name);
  assert.equal(get('title').textContent, entry.title);
  assert.equal(get('prompt').textContent, entry.prompt);
  assert.equal(get('draw').textContent, '#01');
  assert.equal(get('history').children.length, 1);
  assert.equal(get('spin').textContent, 'もう一度回す');
});

test('reduced motion skips spin animation and history keeps the latest five draws', async () => {
  let cursor = 0;
  const get = fixture({ draw: () => deck[cursor++], reducedMotion: () => true });
  let animated = false;
  get('wheel').animate = () => { animated = true; };
  for (let i = 0; i < 7; i++) await get('spin').click();
  assert.equal(animated, false);
  assert.equal(get('empty').hidden, true);
  assert.equal(get('draw').textContent, '#07');
  assert.deepEqual(get('history').children.map(item => item.textContent),
    deck.slice(2, 7).reverse().map(entry => entry.title));
});
