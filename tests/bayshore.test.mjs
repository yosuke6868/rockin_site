import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeDrive,section,advance,lead,laneChange,roadPose,roadHeight,station,track,trackPoint,TUNNEL,distanceKm,SECTIONS,END,FORK,route,chooseRoute,startsFor,terrainAt} from '../bayshore-sim.mjs';
test('the Bayshore course follows the real junction sequence and turns east toward Kasai',()=>{
 for(const [i,s] of SECTIONS.entries()) {assert.equal(section(s.from).id,s.id);if(i)assert.equal(s.from,SECTIONS[i-1].to)}
 assert.equal(distanceKm(END),'11.6');
 assert.ok(roadHeight((TUNNEL.from+TUNNEL.to)/2)<-10);
 assert.ok(roadPose(100).fn>.7,'heads north at Oi-minami');
 assert.ok(roadPose(station('tatsumi')+180).fx>.7,'heads east after Tatsumi');
 assert.ok(track('bay').length>80);
 assert.ok(station('ariake')<station('shinonome')&&station('shinonome')<station('tatsumi')&&station('tatsumi')<station('arakawa'));
});
test('cruise follows the car ahead and can finish the full route',()=>{
 const d=makeDrive();
 assert.ok(lead(d).pos-d.pos>32);
 for(let i=0;i<26000&&!d.done;i++)advance(d,.04);
 assert.equal(d.done,true);assert.equal(d.pos,END);assert.equal(d.sections.size,SECTIONS.length);assert.equal(d.touches,0);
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
test('both paths agree through Ariake and the Rainbow Bridge course completes one real C1 lap',()=>{
 const city=route('inner');
 assert.equal(distanceKm(city.end),'23.5');
 for(let i=1;i<city.sections.length;i++)assert.equal(city.sections[i].from,city.sections[i-1].to);
 assert.deepEqual(track('bay').filter(p=>p.d<=FORK),track('inner').filter(p=>p.d<=FORK));
 assert.deepEqual(trackPoint(FORK,'bay'),trackPoint(FORK,'inner'));
 const a=trackPoint(FORK+750,'bay'),b=trackPoint(FORK+750,'inner');
 assert.ok(Math.hypot(a.x-b.x,a.n-b.n)>700);
 const bridge=station('rainbow','inner')+410;
 assert.equal(terrainAt(bridge,'inner'),'bridge');
 assert.equal(terrainAt(bridge,'bay'),'east');
 assert.ok(roadPose(bridge,'inner').fx<-.45,'crosses toward Shibaura');
 assert.ok(roadHeight(bridge,'inner')>35);
 const cycleStart=trackPoint(station('hamazaki','inner'),'inner');
 const cycleEnd=trackPoint(city.end,'inner');
 assert.ok(Math.hypot(cycleStart.x-cycleEnd.x,cycleStart.n-cycleEnd.n)<.01);
 assert.ok(startsFor('inner').some(s=>s.id==='canyon'));
 assert.ok(!startsFor('inner').some(s=>s.id==='bridge'));
 const d=makeDrive('dock',undefined,'inner');
 for(let i=0;i<50000&&!d.done;i++)advance(d,.04);
 assert.equal(d.done,true);assert.equal(d.pos,city.end);assert.equal(d.crash,null);
 assert.deepEqual([...d.sections],city.sections.map(s=>s.id));
});

test('the cockpit rounds surveyed junction vertices without taking a different route',()=>{
 for(const id of ['bay','inner']){
  for(let d=0;d<route(id).end;d+=8){
   const original=trackPoint(d,id),p=roadPose(d,id),next=roadPose(d+8,id);
   assert.ok(Math.hypot(original.x-p.x,original.n-p.n)<24,'stays close to mapped centreline');
   assert.ok(p.fx*next.fx+p.fn*next.fn>Math.cos(20*Math.PI/180),'view changes smoothly');
  }
 }
});
