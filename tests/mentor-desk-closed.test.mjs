import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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

test('the deployed entry cannot serve the old static assets and keeps data namespaces', () => {
  const config = JSON.parse(readFileSync(new URL('../wrangler.json', import.meta.url), 'utf8'));
  assert.equal(config.main, 'retired-worker.mjs');
  assert.equal(config.assets, undefined);
  assert.equal(config.ai, undefined);
  assert.equal(config.preview_urls, false);
  assert.deepEqual(config.durable_objects.bindings.map(b => b.class_name).sort(), ['Aquarium', 'CutieVotes', 'ShibuyaNpcBudget']);
  assert.deepEqual(config.migrations.flatMap(m => m.new_sqlite_classes).sort(), ['Aquarium', 'CutieVotes', 'ShibuyaNpcBudget']);
});
