import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const config = JSON.parse(readFileSync(new URL('wrangler.json', root), 'utf8'));
const rules = config.rules.filter(rule => rule.type === 'Text').flatMap(rule => rule.globs);
const isText = path => rules.some(glob => glob.startsWith('**/') && (glob.startsWith('**/*')
  ? path.endsWith(glob.slice(4)) : path === glob.slice(3)));
const build = {sha:'a'.repeat(40),committedAt:'2026-12-04T16:19:20.000Z'};
const hooks = registerHooks({
  resolve(spec, context, next) {
    if (spec === 'cloudflare:workers' || spec === './build-commit.generated.mjs') {
      return {url:'data:text/javascript,'+(spec==='cloudflare:workers'?'export class DurableObject {}':'export default '+JSON.stringify(build)),shortCircuit:true};
    }
    const resolved = next(spec, context);
    if (context.parentURL===new URL('worker.js',root).href && resolved.url.startsWith(root.href) && isText(resolved.url.slice(root.href.length))) {
      return {...resolved,url:resolved.url+'?worker-text'};
    }
    return resolved;
  },
  load(url, context, next) {
    if (!url.startsWith(root.href)) return next(url,context);
    if (/\.(webp|png|mp3)$/.test(url)) return {format:'module',source:'export default new Uint8Array()',shortCircuit:true};
    if (url.endsWith('?worker-text')) return {format:'module',source:'export default '+JSON.stringify(readFileSync(new URL(url),'utf8')),shortCircuit:true};
    return next(url,context);
  }
});
let worker;
try { worker = (await import('../worker.js')).default; } finally { hooks.deregister(); }
const origin = 'https://mentor-desk-sync.sakana-lab.workers.dev';
const get = (path, method='GET') => worker.fetch(new Request(origin+path,{method}), {});

test('restored public pages return actual HTML and exclude delisted navigation', async () => {
  for(const path of ['/','/index.html','/catalog','/bayshore','/train','/flight','/ferry','/simulators','/shibuya','/aquarium','/savanna','/stars','/sky-isle','/chaos-roulette','/phase-lock','/game','/crab','/lab','/travel','/fortune','/cutie','/beppan/dossier']) {
    const r = await get(path);
    assert.equal(r.status,200,path);
    assert.match(r.headers.get('content-type'),/text\/html/,path);
    assert.doesNotMatch(await r.text(),/href="\/(coaching|lexicon)(?=["/.?#])|id="communityMenu"|data-sync-enabled/,path);
  }
  for (const path of ['/home.css','/experience.css','/aquarium.js','/cutie-magazine.js']) assert.equal((await get(path)).status,200,path);
  assert.equal((await (await get('/api/version')).json()).commit,build.sha);
});

test('private pages and sync endpoints stay closed on all methods', async () => {
  for(const path of ['/coaching','/coaching/','/coaching.html','/lexicon','/lexicon/','/lexicon.html','/api/board','/api/board/contents/mentor-desk-v1.json']) {
    for (const method of ['GET','HEAD','POST','PUT','DELETE','OPTIONS']) {
      assert.equal((await get(path,method)).status,404,method+' '+path);
    }
  }
});

test('migrated walk keeps its public redirect and data bindings are unchanged', async () => {
  const r=await get('/shibuya/walk?scene=night');
  assert.equal(r.status,302);
  assert.equal(r.headers.get('location'),'https://web-playground.sakana-lab.workers.dev/shibuya/walk/?scene=night');
  assert.equal(config.name,'mentor-desk-sync');
  assert.equal(config.main,'worker.js');
  assert.equal(config.workers_dev,true);
  assert.equal(config.preview_urls,false);
  assert.deepEqual(config.durable_objects.bindings,[
    {name:'CUTIE_VOTES',class_name:'CutieVotes'},
    {name:'AQUARIUM',class_name:'Aquarium'},
    {name:'SHIBUYA_BROADCAST',class_name:'ShibuyaNpcBudget'}
  ]);
  assert.deepEqual(config.migrations,[
    {tag:'cutie-votes-v1',new_sqlite_classes:['CutieVotes']},
    {tag:'aquarium-v1',new_sqlite_classes:['Aquarium']},
    {tag:'shibuya-npc-budget-v1',new_sqlite_classes:['ShibuyaNpcBudget']}
  ]);
});
