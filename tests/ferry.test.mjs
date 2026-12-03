import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BAY_ROUTES,createRun,begin,setThrottle,advance,guidance,TELEGRAPH,STOP,DEG,DOCK_LIMITS,scoreArrival,sanitizeRecords,recordArrival,bestFor} from '../ferry-sim.mjs';
import {buildHarbour} from '../ferry-world.mjs';

const hz=30,stepFor=(r,secs,input)=>{for(let i=0;i<secs*hz;i++)advance(r,1/hz,input)};
const wrap=n=>Math.atan2(Math.sin(n),Math.cos(n));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
test('three playable routes open in water, with a separate dock practice for each',()=>{
 assert.equal(BAY_ROUTES.length,3);
 for(const route of BAY_ROUTES){
  for(const mode of ['course','practice']){
   const a=createRun(route.id,mode),prior={...a};
   stepFor(a,12,{wheel:1,thruster:1});
   assert.deepEqual(a,prior);
   assert.equal(begin(a),true);assert.equal(begin(a),false);
   stepFor(a,.5);
   assert.equal(a.collisions,0,route.id);
   assert.equal(a.status,'sailing');
   if(mode==='practice'){assert.ok(guidance(a).dockDist<84);assert.equal(a.gate,route.gate.length)}
   else assert.equal(a.gate,0);
  }
 }
});
test('five throttle notches, momentum under stop, and stronger braking in reverse',()=>{
 const r=createRun();begin(r);
 assert.equal(TELEGRAPH.length,5);
 setThrottle(r,4);stepFor(r,20);
 assert.ok(r.speed>11.9);
 const forward=r.z,early={...r};
 setThrottle(r,STOP);setThrottle(early,0);
 stepFor(r,2);stepFor(early,2);
 assert.ok(r.z-forward>17,'a ship coasts after the engine is stopped');
 assert.ok(r.speed>9&&early.speed<r.speed);
 setThrottle(early,-80);assert.equal(early.throttle,0);
 setThrottle(early,4.1);assert.equal(early.throttle,0);
});
test('rudder and low-speed sideways movement can be held independently and together',()=>{
 const left=createRun('odaiba','practice'),right={...left},both={...left},plain={...left};
 for(const r of [left,right,both,plain])begin(r);
 stepFor(plain,1.5);stepFor(left,1.5,{wheel:-1});stepFor(right,1.5,{thruster:1});
 stepFor(both,1.5,{wheel:-1,thruster:1});
 assert.ok(left.h<plain.h-.08);assert.ok(left.x<plain.x);
 assert.equal(right.h,plain.h);assert.ok(right.x>plain.x+.9);
 assert.equal(left.h,both.h);assert.ok(both.x>left.x+.9);
 const cruise=createRun();begin(cruise);cruise.speed=12;setThrottle(cruise,4);
 stepFor(cruise,1.5,{thruster:1});assert.equal(cruise.side,0);
});
test('gates validate in order and a hull strike counts once while still in contact',()=>{
 const e=createRun(),a=BAY_ROUTES[0];begin(e);
 [e.x,e.z]=a.gate[1];stepFor(e,.10);assert.equal(e.gate,0);
 [e.x,e.z]=a.gate[0];stepFor(e,.10);assert.equal(e.gate,1);
 [e.x,e.z]=a.gate[1];stepFor(e,.10);assert.equal(e.gate,2);
 Object.assign(e,{x:129.5,z:706,h:Math.PI/2,speed:7,throttle:4});
 stepFor(e,.5);
 assert.equal(e.collisions,1);
 assert.ok(e.x<131.1&&e.speed<.7);
});
test('dock requires ordered gates, aligned heading, engines stopped and stability',()=>{
 for(const {id,dock,gate} of BAY_ROUTES){
  const r=createRun(id);begin(r);
  Object.assign(r,{x:dock.x,z:dock.z,h:dock.h+20*DEG,speed:0,throttle:STOP});
  stepFor(r,2);assert.equal(r.result,null);
  r.h=dock.h;stepFor(r,2);assert.equal(r.result,null,'uncleared gates');
  r.gate=gate.length;r.speed=3;r.throttle=2;stepFor(r,.8);
  assert.equal(r.result,null);
  Object.assign(r,{x:dock.x,z:dock.z,h:dock.h,speed:0,throttle:STOP});
  stepFor(r,.8);assert.equal(r.result,null);
  stepFor(r,.5);assert.equal(r.status,'done');
  assert.ok(r.result.score>=98);assert.ok(r.result.speed<=DOCK_LIMITS.speed);
 }
});
test('scores reward alignment and control, and records are isolated by route and mode',()=>{
 const ideal={dockDist:0,angle:0,speed:0,elapsed:95,par:147,collisions:0,overspeed:0};
 const a=scoreArrival(ideal),b=scoreArrival({...ideal,dockDist:7,angle:12*DEG,speed:.8,elapsed:168,collisions:2,overspeed:8});
 assert.equal(a.score,100);assert.ok(b.score<65);
 const records=sanitizeRecords({'odaiba/course':{score:92,dockDist:3.1,elapsed:131},'odaiba/practice':{score:102,dockDist:0,elapsed:0},'unknown/course':{score:100,dockDist:0,elapsed:8}});
 assert.equal(bestFor(records,'odaiba','practice'),null);
 const run={...createRun('odaiba','practice'),status:'done',result:a};
 assert.equal(recordArrival(records,run),true);assert.equal(recordArrival(records,run),false);
 assert.equal(bestFor(records,'odaiba','course').score,92);assert.equal(bestFor(records,'odaiba','practice').score,100);
});
test('the three visual worlds have reproducible, distinct scenery and responsive budgets',()=>{
 for(const route of BAY_ROUTES){
  const a=buildHarbour(route),b=buildHarbour(route);
  assert.deepEqual(a,b);
  assert.ok(a.objects.length>=80&&a.objects.length<180);
  assert.equal(a.objects.filter(o=>o.kind==='gate').length,route.gate.length);
  for(const o of route.scenes)assert.ok(a.objects.some(p=>p.kind===o.kind&&p.x===o.x&&p.z===o.z));
 }
 assert.notEqual(buildHarbour(BAY_ROUTES[0]).theme.water,buildHarbour(BAY_ROUTES[1]).theme.water);
});

function testHelm(run,route){
 const a=guidance(run),d=route.dock;
 let power=3,wheel=0,thruster=0,delta=a.rad;
 if(a.gate)power=a.range>106&&Math.abs(delta)<.44?4:3;
 else{
  const heading=d.h+Math.atan2(a.cross,Math.max(a.along,20));
  delta=a.dockDist>145?a.rad:wrap(heading-run.h);
  if(a.along<28)delta=wrap(d.h-run.h);
  if(a.along>166)power=Math.abs(delta)<.46?4:2;
  else if(a.along>106)power=Math.abs(delta)<.40?3:2;
  else if(a.along>18)power=2;
  else{
   const coast=run.speed>0?run.speed**2/(2*.57):0;
   power=a.along>Math.max(4.0,coast+2.2)?2:a.along< -4.5&&run.speed> -1.4?0:STOP;
  }
  if(a.along<39&&Math.abs(a.cross)>.70)thruster=clamp(a.cross*.37,-1,1);
  if(a.dockDist<7.4&&Math.abs(a.dockAngle)<10*DEG&&run.speed<1.12&&run.speed>-.92){
   power=STOP;thruster=0;delta=wrap(d.h-run.h);
  }
 }
 wheel=clamp(delta*2.9-run.turn*.88,-1,1);
 setThrottle(run,power);
 return {wheel,thruster};
}
for(const route of BAY_ROUTES)for(const mode of ['course','practice'])test(`smooth helm completes ${route.id} ${mode}, with all gates and without hitting a pier`,()=>{
 const run=createRun(route.id,mode);begin(run);
 for(let i=0;i<290*hz&&run.status==='sailing';i++)advance(run,1/hz,testHelm(run,route));
 assert.equal(run.status,'done',JSON.stringify({route:route.id,mode,run,a:guidance(run)}));
 assert.equal(run.gate,route.gate.length);
 assert.equal(run.collisions,0);
 assert.ok(run.result.score>=83,JSON.stringify(run.result));
});
