import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {closedResponse} from '../mentor-desk-closed.mjs';

const host = 'https://mentor-desk-sync.sakana-lab.workers.dev';
const ask = (path, method = 'GET') => closedResponse(new Request(host + path, {method}));

test('the old home and walk redirect to their respective public destinations', async () => {
  for (const path of ['/', '/index.html']) {
    for (const method of ['GET', 'HEAD']) {
      const r = ask(path + '?next=https%3A%2F%2Fexample.org', method);
      assert.equal(r.status, 302);
      assert.equal(r.headers.get('location'), 'https://sakana-lab-studio.subtlefreesia.chatgpt.site/');
      assert.equal(r.headers.get('cache-control'), 'no-store');
      assert.equal(await r.text(), '');
    }
    assert.equal(ask(path, 'POST').status, 410);
  }
  for (const path of ['/shibuya/walk', '/shibuya/walk/']) {
    for (const method of ['GET', 'HEAD']) {
      const r = ask(path + '?next=https%3A%2F%2Fexample.org', method);
      assert.equal(r.status, 302);
      assert.equal(r.headers.get('location'), 'https://web-playground.sakana-lab.workers.dev/shibuya/walk/?next=https%3A%2F%2Fexample.org');
      assert.equal(r.headers.get('cache-control'), 'no-store');
    }
    assert.equal(ask(path, 'POST').status, 410);
  }
});

test('old programs, static assets, APIs and write methods stay gone', async () => {
  for (const path of ['/catalog', '/38f', '/shibuya', '/shibuya/walk.webmanifest', '/religion/', '/religion/style.css', '/api/version', '/api/aquarium', '/api/cutie-votes', '/api/shibuya/broadcast', '/api/shibuya/director', '/future']) {
    for (const method of ['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'OPTIONS']) {
      const r = ask(path, method);
      assert.equal(r.status, 410, method + ' ' + path);
      assert.equal(r.headers.get('cache-control'), 'no-store');
      if (method === 'HEAD') assert.equal(await r.text(), '');
    }
  }
});

test('the configured Worker retains only the endpoint and existing data namespaces', () => {
  const config = JSON.parse(readFileSync(new URL('../wrangler.json', import.meta.url), 'utf8'));
  assert.deepEqual(config, {
    name: 'mentor-desk-sync',
    main: 'retired-worker.mjs',
    compatibility_date: '2026-12-01',
    workers_dev: true,
    preview_urls: false,
    durable_objects: {bindings: [
      {name: 'CUTIE_VOTES', class_name: 'CutieVotes'},
      {name: 'AQUARIUM', class_name: 'Aquarium'},
      {name: 'SHIBUYA_BROADCAST', class_name: 'ShibuyaNpcBudget'},
    ]},
    migrations: [
      {tag: 'cutie-votes-v1', new_sqlite_classes: ['CutieVotes']},
      {tag: 'aquarium-v1', new_sqlite_classes: ['Aquarium']},
      {tag: 'shibuya-npc-budget-v1', new_sqlite_classes: ['ShibuyaNpcBudget']},
    ],
  });
});

test('the Worker entry preserves inert class exports and closes old vote sockets', async () => {
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (specifier !== 'cloudflare:workers') return next(specifier, context);
      return {
        url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }',
        shortCircuit: true,
      };
    },
  });
  try {
    const {default: worker, Aquarium, CutieVotes, ShibuyaNpcBudget} = await import('../retired-worker.mjs');
    const forbidden = new Proxy({}, {get() { assert.fail('The retired Worker must not access bindings or storage'); }});
    const request = new Request(host + '/api/aquarium', {method: 'POST'});
    assert.equal(worker.fetch(request, forbidden).status, 410);
    assert.equal(worker.fetch(new Request(host + '/'), forbidden).status, 302);
    for (const Class of [Aquarium, CutieVotes, ShibuyaNpcBudget]) {
      const response = new Class(forbidden, forbidden).fetch(request);
      assert.equal(response.status, 410);
      assert.equal(response.headers.get('cache-control'), 'no-store');
    }
    const closed = [];
    new CutieVotes(forbidden, forbidden).webSocketMessage({close: (...args) => closed.push(args)}, 'vote');
    assert.deepEqual(closed, [[1001, 'Mentor Desk is closed']]);
  } finally {
    hooks.deregister();
  }
});
