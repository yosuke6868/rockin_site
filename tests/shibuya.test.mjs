import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCity,seeded,PHASES,CYCLE,LANES,phaseAt,EVENTS,MAX_PEDESTRIANS} from '../shibuya-sim.mjs';
import {incidentActors, project, shakeAt, vehicleAt, viewportFor} from '../shibuya-diorama.mjs';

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
   if(city.phase.id==='quake'){
    assert.ok(city.humans.every(p=>people.get(p.id)===p.state));
    assert.ok(city.cars.every(c=>cars.get(c.id)===c.committed));
    continue;
   }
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

test('happenings appear on their own, never overlap, and manual triggering cycles every event type',()=>{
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


test('a targeted accident holds only the affected approach and the ambulance reaches its shoulder',()=>{
 const city=createCity(seeded(46));
 city.signalTime=38.3;
 const event=city.trigger('crash');
 assert.equal(event.id,'crash');
 assert.equal(city.trigger('quake'),event,'manual events must not overlap');
 assert.equal(event.lane,4);
 city.step(3);
 assert.equal(city.phase.id,'ew');
 assert.ok(city.cars.some(c=>c.lane===5&&c.position>-164));
 assert.ok(city.cars.filter(c=>c.lane===event.lane).every(c=>c.position<=-164));
 const before=incidentActors(event,event.start);
 const after=incidentActors(event,event.start+5.2);
 assert.equal(before.length,3);
 const rescue=after.find(c=>c.kind==='ambulance');
 assert.equal(rescue.arriving,false);
 assert.ok(before[2].position>rescue.position);
 const [x,y]=vehicleAt(rescue);
 assert.ok(x>event.position&&y>LANES[event.lane].y&&y<132);
 city.step(event.duration);
 assert.equal(city.event,null);
 assert.deepEqual(incidentActors(city.event,city.time),[]);
});

test('earthquake pauses people, vehicles and the signal clock and then resumes from the same phase',()=>{
 const city=createCity(seeded(98));
 city.step(5);
 const snapshot=()=>[city.humans.map(p=>[p.id,p.x,p.y]),city.cars.map(c=>[c.id,c.position]),city.walked,city.vehicles];
 const previous=snapshot(),clock=city.signalTime;
 const event=city.trigger('quake');
 assert.equal(city.phase.id,'quake');
 city.step(event.duration-1);
 assert.deepEqual(snapshot(),previous);
 assert.equal(city.signalTime,clock);
 assert.equal(city.phase.id,'quake');
 assert.deepEqual(shakeAt(event,event.start+.55,true),[0,0]);
 assert.notDeepEqual(shakeAt(event,event.start+.55),[0,0]);
 assert.deepEqual(shakeAt(event,event.start+6),[0,0]);
 city.step(1.16);
 assert.equal(city.event,null);
 assert.equal(city.phase.id,'walk');
 assert.ok(city.signalTime>clock+.1&&city.signalTime<clock+.2);
 assert.notDeepEqual(snapshot(),previous);
});

test('camera preserves the canvas aspect and the detail view enlarges the same intersection',()=>{
 for(const ratio of [9/20,1.24,1.61,2.3]){
  const wide=viewportFor(ratio), detail=viewportFor(ratio,true);
  assert.ok(Math.abs(wide.width/wide.height-ratio)<.001);
  assert.ok(Math.abs(detail.width/detail.height-ratio)<.001);
  assert.ok(detail.width<wide.width&&detail.height<wide.height);
  const cross=project(0,0);
  for(const v of [wide,detail]){
   assert.ok(cross[0]>v.x&&cross[0]<v.x+v.width);
   assert.ok(cross[1]>v.y&&cross[1]<v.y+v.height);
  }
 }
 const city=createCity(seeded(77));
 assert.ok(city.humans.some(p=>p.role==='観光客（カメラ）'));
 assert.ok(city.humans.some(p=>p.role==='観光客（旅行バッグ）'));
});
