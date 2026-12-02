import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WORLD,TOURS,DISTRICTS,LANDMARKS,BRIDGES,generateWorld,landAt} from '../flight-world.mjs';
import {start,advance} from '../flight-sim.mjs';

test('five distinct tours start inside the expanded bay and keep the same runway',()=>{
 assert.equal(TOURS.length,5);
 assert.equal(new Set(TOURS.map(p=>p.x+','+p.z)).size,5);
 for(const p of TOURS){
  const f=start('night',p.id);
  assert.deepEqual([f.x,f.y,f.z,f.tour],[p.x,p.y,p.z,p.id]);
  assert.ok(f.x>WORLD.minX&&f.x<WORLD.maxX&&f.z>WORLD.minZ&&f.z<WORLD.maxZ);
  assert.equal(start('takeoff',p.id).x,0);
  advance(f,2);
  assert.equal(f.result,null);
 }
 const beyond={...start(),x:22000,z:19000};advance(beyond,.1);
 assert.equal(beyond.result,null,'an area outside the old map is flyable');
 const edge={...start(),x:WORLD.maxX+20};advance(edge,.1);
 assert.equal(edge.result?.kind,'miss');
});
test('world generates districts, persistent city blocks, roads and reflections',()=>{
 const a=generateWorld(),b=generateWorld();
 assert.ok(a.count>15000);
 assert.ok(a.roads.length>350&&a.edges.length>1500);
 assert.equal(a.count,b.count);
 assert.deepEqual(a.tiles[10],b.tiles[10]);
 assert.equal(DISTRICTS.length,7);assert.equal(LANDMARKS.length,5);assert.equal(BRIDGES.length,3);
 for(const t of a.tiles)for(const o of t.b)assert.ok(landAt(o.x,o.z)>=0,'building belongs on land');
});
