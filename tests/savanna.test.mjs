import test from 'node:test';
import assert from 'node:assert/strict';
import {WIDTH, HEIGHT, SPECIES, createSavanna, advance, describe, pickAnimal} from '../savanna-sim.mjs';

test('the same seed starts a reproducible scene with four species and 12 distinct animals', () => {
  const a=createSavanna(33), b=createSavanna(33);
  assert.deepEqual(a,b);
  assert.equal(a.animals.length,12);
  assert.equal(new Set(a.animals.map(animal=>animal.id)).size,12);
  assert.deepEqual(new Set(a.animals.map(animal=>animal.kind)),new Set(Object.keys(SPECIES)));
});

test('animals follow their routes, move in both directions and stay in frame over time', () => {
  const world=createSavanna();
  const crossed=new Set(), drinks=new Set(), directions=new Set();
  for(let n=0;n<1600;n++){
    advance(world,.25);
    for(const a of world.animals){
      if(a.state==='walk'){crossed.add(a.id);directions.add(a.facing);}
      if(a.state==='drink'){drinks.add(a.kind);assert.match(describe(a),/水/);}
      assert.ok(a.x>=0&&a.y>=0&&a.x<WIDTH&&a.y<HEIGHT);
    }
  }
  assert.equal(crossed.size,12);
  assert.deepEqual(new Set(['elephant','zebra']),drinks);
  assert.deepEqual(new Set([-1,1]),directions);
});

test('invalid steps are ignored and a big frame gap advances at most a second', () => {
  const world=createSavanna(), before=structuredClone(world);
  for (const dt of [0,-2,Infinity,NaN])advance(world,dt);
  assert.deepEqual(world,before);
  advance(world,3600);
  assert.equal(world.time,1);
});

test('hit testing selects an animal above its feet and otherwise returns null', () => {
  const world=createSavanna(), giraffe=world.animals.find(a=>a.kind==='giraffe');
  assert.equal(pickAnimal([giraffe],giraffe.x,giraffe.y-100*giraffe.size),giraffe);
  assert.equal(pickAnimal(world.animals,25,40),null);
});
