import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ROUTE,MAX_SPEED,GOAL,BRAKE,createRun,step,finish,report,curveAt,speedLimit,brakeDistance} from '../train-sim.mjs';

test('hold accelerates, release brakes to zero, and holding again restarts',()=>{
 const s=createRun();
 step(s,2,false);assert.equal(s.elapsed,0);
 step(s,5,true);const v=s.speed,d=s.position;
 assert.equal(s.mode,'running');assert.ok(v>6);
 step(s,1,false);assert.ok(s.speed<v);assert.ok(s.position>d);
 step(s,8,false);const stopped=s.position;assert.equal(s.speed,0);
 step(s,2,false);assert.equal(s.position,stopped);
 step(s,.25,true);assert.ok(s.speed>0&&s.position>stopped);
 step(s,20,true);assert.ok(s.speed*3.6<=MAX_SPEED+.000001);
});
test('stop distance and score use real distance, time and overspeed',()=>{
 const s={...createRun(),mode:'running',position:GOAL-brakeDistance(11),speed:11,elapsed:ROUTE.target-11/BRAKE};
 step(s,13.1,false);assert.equal(s.mode,'finished');
 assert.ok(Math.abs(s.result.offset)<.02);
 assert.ok(Math.abs(s.result.late)<1.3);assert.equal(s.result.grade,'S');
 const bad=report({...s,position:GOAL+28,elapsed:ROUTE.target+40,overspeed:33});assert.ok(bad.points<20);
});
test('short stop can be corrected, manual confirmation is local, and terminal stops overruns',()=>{
 const short={...createRun(),mode:'running',position:GOAL-9,elapsed:160};
 step(short,3,false);assert.equal(short.mode,'running');
 step(short,1,true);step(short,4,false);assert.ok(short.position>GOAL-9);assert.ok(finish(short));
 const distant={...createRun(),mode:'running',position:GOAL-120};
 assert.equal(finish(distant),false);
 const over={...createRun(),mode:'running',position:GOAL+149,speed:15};
 step(over,1,true);assert.equal(over.mode,'finished');assert.equal(over.result.grade,'—');
});
test('complete one-button session can reach the stop within tolerance without speeding',()=>{
 const s=createRun();
 const dt=.04;let p=false;
 for(let i=0;i<12000&&s.mode!=='finished';i++){
  const v=s.speed, d=GOAL-s.position, lim=speedLimit(s.position)/3.6;
  let cap=lim-.18;
  for(const [boundary,speed] of [[1930,60],[2225,40]])if(s.position<boundary)cap=Math.min(cap,Math.sqrt((speed/3.6-.3)**2+2*BRAKE*Math.max(0,boundary-s.position-5)));
  if(d<Math.max(0,brakeDistance(v)+.24))p=false;
  else if(v<cap-.70)p=true;
  else if(v>=cap-.03)p=false;
  step(s,dt,p);
 }
 assert.equal(s.mode,'finished');
 assert.ok(Math.abs(s.result.offset)<2);
 assert.equal(s.overspeed,0);
 assert.ok(s.elapsed>125&&s.elapsed<185);
 assert.notEqual(curveAt(545),curveAt(1430));
});
