import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCity,seeded,PHASES,CYCLE,LANES,phaseAt,EVENTS,MAX_PEDESTRIANS} from '../shibuya-sim.mjs';

test('signals follow the complete cycle including pedestrian clearance and amber',()=>{
 let t=0;
 for(const phase of PHASES){
  assert.equal(phaseAt(t).id,phase.id);
  assert.equal(phaseAt(t+.5).left,phase.duration-.5);
  assert.equal(phaseAt(t+phase.duration-.001).id,phase.id);
  t+=phase.duration;
 }
 assert.equal(t,CYCLE);
 assert.equal(phaseAt(CYCLE).id,'walk');
});

test('rush-hour street opens with packed corners and real queues in eight lanes',()=>{
 const city=createCity(seeded(46));
 assert.equal(city.humans.filter(p=>p.state==='wait').length,144);
 assert.equal(city.cars.length,40);
 assert.equal(LANES.length,8);
 assert.ok(city.cars.some(c=>c.kind==='bus'));
 assert.ok(city.cars.some(c=>c.kind==='taxi'));
 city.step(5);
 assert.ok(city.humans.filter(p=>p.state==='cross').length>=75);
 city.step(9);
 assert.ok(city.walked>=140);
 city.step(39);
 assert.ok(city.vehicles>=65);
 assert.ok(city.humans.filter(p=>p.state==='wait').length>=140);
});

test('people enter only on walk, vehicles enter only on their green, and the intersection clears',()=>{
 for(const seed of [1,98,105,432,99029]){
  const city=createCity(seeded(seed));
  city.density=1.8;
  for(let frame=0;frame<CYCLE*20*4;frame++){
   const people=new Map(city.humans.map(p=>[p.id,p.state]));
   const cars=new Map(city.cars.map(c=>[c.id,c.committed]));
   city.step(.05);
   for(const p of city.humans){
    if(p.state==='enter'&&people.get(p.id)==='wait')assert.equal(city.phase.id,'walk');
    if(p.state==='cross'||p.state==='enter')assert.ok(['walk','clear'].includes(city.phase.id),'pedestrian cleared before vehicle green');
   }
   for(const c of city.cars){
    if(c.committed&&!cars.get(c.id))assert.equal(city.phase.id,LANES[c.lane].axis);
    if(c.position>-149&&c.position<149){
     assert.ok(!['walk','clear'].includes(city.phase.id),'no car in the crossing during pedestrian phase');
     assert.ok(!city.phase.id.startsWith(LANES[c.lane].axis==='ns'?'ew':'ns'),'conflicting traffic clears');
    }
   }
   for(let lane=0;lane<LANES.length;lane++){
    const row=city.cars.filter(c=>c.lane===lane).sort((a,b)=>b.position-a.position);
    for(let i=1;i<row.length;i++)assert.ok(row[i-1].position-row[i].position>=57.95,'vehicles preserve lane spacing');
   }
   assert.ok(city.humans.length<=MAX_PEDESTRIANS);
  }
  assert.ok(city.walked>80);
  assert.ok(city.vehicles>40);
 }
});

test('happenings appear on their own, never overlap, and manual triggering cycles all five types',()=>{
 const automatic=createCity(seeded(3093));
 automatic.step(52);
 assert.equal(automatic.history.length,1);
 const city=createCity(seeded(63)), seen=new Set();
 for(let i=0;i<EVENTS.length;i++){
  const e=city.trigger();seen.add(e.id);assert.equal(city.trigger(),e);
  city.step(e.duration+.1);assert.equal(city.event,null);
 }
 assert.equal(seen.size,EVENTS.length);
 assert.equal(city.history.length,5);
 assert.deepEqual(city.history.map(e=>e.start),city.history.map(e=>e.start).sort((a,b)=>b-a));
});
