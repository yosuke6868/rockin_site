import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeDrive,section,advance,lead,laneChange,roadCurve,roadHeight,SECTIONS,END,FORK,route,chooseRoute,startsFor,terrainAt} from '../bayshore-sim.mjs';
test('route has five continuous stretches including real changes in elevation',()=>{
 for(const [i,s] of SECTIONS.entries()) {assert.equal(section(s.from).id,s.id);if(i)assert.equal(s.from,SECTIONS[i-1].to)}
 assert.equal(section(1800).id,'tunnel');assert.ok(roadHeight(2180)<-10);assert.ok(roadHeight(5410)>20);
 assert.notEqual(roadCurve(700),roadCurve(4000));
});
test('cruise follows the car ahead and can finish the full route',()=>{
 const d=makeDrive();
 assert.ok(lead(d).pos-d.pos>32);
 for(let i=0;i<16000&&!d.done;i++)advance(d,.04);
 assert.equal(d.done,true);assert.equal(d.pos,END);assert.equal(d.sections.size,5);assert.equal(d.touches,0);
});
test('lane changes reject an occupied gap and ease into a clear lane',()=>{
 const d=makeDrive();d.cars=[{...d.cars[0],pos:d.pos+5,lane:0,x:-3.55}];
 assert.equal(laneChange(d,-1),false);assert.equal(d.rejected,1);
 assert.equal(laneChange(d,1),true);advance(d,1.5);
 assert.ok(d.x>3.4);assert.equal(d.moves,1);
});
test('accelerator and brake affect speed independently of cruise',()=>{
 const d=makeDrive('bridge');d.cars=[];d.cruise=false;const v=d.speed;
 advance(d,2,{gas:true});assert.ok(d.speed>v+2);advance(d,6,{brake:true});assert.equal(d.speed,0);
});
test('a rear-end collision triggers a single crash and stops the drive',()=>{
 const d=makeDrive();d.cruise=false;d.speed=28;
 const c=d.cars.find(c=>!c.oncoming&&c.lane===d.lane);Object.assign(c,{pos:d.pos+6.1,speed:4,target:4});
 d.cars=[c];advance(d,1,{gas:true});
 assert.equal(d.done,true);assert.equal(d.touches,1);assert.equal(d.speed,0);
 assert.ok(d.crash.impact>17);assert.ok(d.pos<END);
 const pos=d.pos;advance(d,10,{gas:true});assert.equal(d.pos,pos);assert.equal(d.touches,1);
});

test('the branch can be chosen before the fork without restarting the drive',()=>{
 const d=makeDrive('junction');
 advance(d,1);
 const original=[d.pos,d.speed,d.t,d.cars];
 assert.equal(chooseRoute(d,'inner'),true);
 assert.deepEqual([d.pos,d.speed,d.t,d.cars],original);
 assert.equal(d.path,'inner');
 for(let i=0;i<1500&&d.pos<FORK;i++)advance(d,.04);
 assert.ok(d.pos>=FORK&&d.pos<FORK+30);
 assert.equal(section(d.pos,d.path).id,'ramp');
 assert.equal(chooseRoute(d,'bay'),false);
 assert.equal(d.path,'inner');
});
test('the city branch joins seamlessly, has distinct scenery terrain and finishes at 12.2 km',()=>{
 const city=route('inner');
 assert.equal(city.end,12200);
 for(let i=1;i<city.sections.length;i++)assert.equal(city.sections[i].from,city.sections[i-1].to);
 assert.equal(terrainAt(8300,'inner'),'tunnel');assert.equal(terrainAt(8300,'bay'),'east');
 for(const fn of [roadCurve,roadHeight]){
  assert.equal(fn(FORK,'bay'),fn(FORK,'inner'));
  assert.ok(Math.abs(fn(FORK+.03,'bay')-fn(FORK+.03,'inner'))<.0001);
  assert.notEqual(fn(FORK+1100,'bay'),fn(FORK+1100,'inner'));
 }
 assert.ok(startsFor('inner').some(s=>s.id==='canyon'));
 assert.ok(!startsFor('inner').some(s=>s.id==='bridge'));
 const d=makeDrive('dock',undefined,'inner');
 for(let i=0;i<22000&&!d.done;i++)advance(d,.04);
 assert.equal(d.done,true);assert.equal(d.pos,city.end);assert.equal(d.crash,null);
 assert.deepEqual([...d.sections],city.sections.map(s=>s.id));
});
