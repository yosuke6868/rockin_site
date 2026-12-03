import assert from 'node:assert/strict';
import test from 'node:test';
import {readCutiePosts} from '../cutie-posts.mjs';

function memoryStorage() {
  const values = new Map();
  return {get: key => values.get(key), put: (key, value) => values.set(key, value)};
}

test('recent search returns tagged posts with valid author links and shares its cached result', async () => {
  const storage = memoryStorage();
  let calls = 0;
  const upstream = async (url, options) => {
    calls++;
    assert.equal(options.headers.Authorization, 'Bearer example');
    assert.equal(url.searchParams.get('max_results'), '10');
    assert.match(url.searchParams.get('query'), /#キュースト/);
    const item = {id:'123', text:'感想 #きゅーすと', author_id:'9', created_at:'2026-11-29T10:00:00Z'};
    return Response.json({data:[item, {...item, author_id:'missing'}], includes:{
      users:[{id:'9', name:'読者', username:'reader'}],
    }});
  };
  const first = await readCutiePosts(storage, 'example', upstream, 1000);
  assert.deepEqual(first.posts.map(p => [p.id,p.username]), [['123','reader']]);
  assert.deepEqual(await readCutiePosts(storage, 'example', upstream, 2000), first);
  assert.equal(calls, 1);
});

test('a rate-limit response falls back and reserves the refresh period', async () => {
  const storage = memoryStorage();
  let calls = 0;
  const limited = () => { calls++; return new Response(null,{status:429}); };
  assert.deepEqual((await readCutiePosts(storage,'example',limited,0)).posts,[]);
  await readCutiePosts(storage,'example',limited,1000);
  assert.equal(calls,1);
  await readCutiePosts(storage,'example',limited,4 * 60 * 60 * 1000);
  assert.equal(calls,2);
});
