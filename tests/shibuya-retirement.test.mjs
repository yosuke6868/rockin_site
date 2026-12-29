import test from 'node:test';
import assert from 'node:assert/strict';
import {retirementResponse} from '../shibuya-retirement.mjs';

const old='https://mentor-desk-sync.sakana-lab.workers.dev';
const next='https://web-playground.sakana-lab.workers.dev/shibuya/walk/';
test('production walk bookmarks use a reversible redirect to a fixed origin',()=>{
 for(const path of ['/shibuya/walk','/shibuya/walk/']){
  for(const method of ['GET','HEAD']){
   const response=retirementResponse(new Request(old+path+'?scene=center-pilot',{method}));
   assert.equal(response.status,302);
   assert.equal(response.headers.get('Location'),next+'?scene=center-pilot');
   assert.equal(response.headers.get('Cache-Control'),'no-store');
  }
 }
});
test('production home is served by the restored Worker, while other routes remain unchanged',()=>{
 assert.equal(retirementResponse(new Request(old+'/')),null);
 assert.equal(retirementResponse(new Request(old+'/index.html')),null);
 for(const path of ['/shibuya','/travel','/fortune','/api/aquarium','/api/cutie-votes','/api/version']){
  assert.equal(retirementResponse(new Request(old+path)),null);
 }
 assert.equal(retirementResponse(new Request('http://127.0.0.1:8788/shibuya/walk')),null);
});
