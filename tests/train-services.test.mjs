import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SERVICES,SERVICE_STOPS,serviceFor,serviceRows,createRun,step,finish,report,appendRunLog,cleanRunLog,speedLimit,brakeDistance,BRAKE,GOAL} from '../train-sim.mjs';

test('default score is unchanged; distinct targets and safe simulated runs',()=>{
 for(const [index,service] of SERVICES.entries()){
  const s=createRun(service.id),dt=.04,cap0=[63,56,88][index];let p=false;
  assert.equal(serviceRows(s).every(r=>r.actual===null),true);
  for(let i=0;i<15000&&s.mode!=='finished';i++){
   const v=s.speed,d=GOAL-s.position;let cap=Math.min(speedLimit(s.position),cap0)/3.6-.18;
   for(const [b,k] of [[1930,60],[2225,40]])if(s.position<b)cap=Math.min(cap,Math.sqrt((k/3.6-.3)**2+2*BRAKE*Math.max(0,b-s.position-5)));
   if(d<Math.max(0,brakeDistance(v)+.24))p=false;else if(v<cap-.70)p=true;else if(v>=cap-.03)p=false;
   step(s,dt,p);
  }
  assert.equal(s.mode,'finished');assert.equal(s.overspeed,0);assert.ok(Math.abs(s.result.offset)<2);assert.ok(Math.abs(s.result.late)<1);assert.equal(s.result.grade,'S');
  const rows=serviceRows(s);assert.equal(rows.length,5);assert.ok(rows.every(r=>Math.abs(r.actual-r.planned)<1.5));
  assert.equal(rows[4].actual,s.elapsed);
  for(let i=1;i<rows.length;i++)assert.ok(rows[i].actual>rows[i-1].actual);
  assert.equal(report({...s,serviceId:undefined}).late,s.elapsed-168);
 }
 assert.equal(serviceFor('unknown').id,'regular');
});
test('passage is interpolated once, stopping report is not a passage',()=>{
 const s=createRun('tight');Object.assign(s,{mode:'running',position:284.9,speed:10,elapsed:25});
 step(s,.04,0);assert.ok(s.passTimes[0]>25&&s.passTimes[0]<25.04);
 const first=s.passTimes[0];step(s,1,0);assert.equal(s.passTimes[0],first);
 assert.equal(serviceRows(s)[4].actual,null);
 Object.assign(s,{position:GOAL-3,speed:0});assert.equal(finish(s),true);
 assert.equal(serviceRows(s)[4].actual,s.elapsed);
 assert.equal(s.result.late,s.elapsed-148);
});
test('history is bounded, independent, and rejects corrupted records',()=>{
 const s=createRun('relaxed');Object.assign(s,{mode:'running',position:GOAL,speed:0,elapsed:181});finish(s);
 let log=[];for(let i=0;i<20;i++)log=appendRunLog(log,s,i%2?'manual':'simple');
 assert.equal(log.length,12);assert.equal(log[0].mode,'manual');assert.equal(log[1].mode,'simple');assert.equal(log[0].serviceId,'relaxed');
 assert.equal(cleanRunLog([null,{}, {...log[0],points:101},{...log[0],grade:'x'},log[0]]).length,1);
 assert.equal(appendRunLog(log,createRun(),'simple').length,12);assert.equal(cleanRunLog({}).length,0);
});
