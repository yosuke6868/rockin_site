import test from 'node:test';
import assert from 'node:assert/strict';
import {createRun,step,notchInput,routeTelemetry,GOAL,finish} from './train-sim.mjs';
test('legacy boolean controls preserve full-power and brake physics',()=>{
 const a=createRun(),b=createRun();for(let i=0;i<200;i++){const power=i<110||i>170;step(a,.05,power);step(b,.05,power?2:-3)}assert.deepEqual(a,b);
});
test('manual notches have ordered acceleration and braking; neutral coasts',()=>{
 const runs=[-3,-2,-1,0,1,2].map(notch=>{const s=createRun();s.mode='running';s.speed=10;step(s,.05,notch);return s.speed});
 for(let i=1;i<runs.length;i++)assert.ok(runs[i]>runs[i-1]);assert.ok(runs[3]<10&&runs[3]>9.99);
});
test('invalid and neutral inputs cannot start, positive notch can',()=>{
 for(const n of [-3,-2,-1,0,99,NaN,null,false]){const s=createRun();step(s,.05,n);assert.equal(s.mode,'ready');assert.equal(s.position,0)}
 assert.equal(notchInput(99),-3);for(const n of [1,2,true]){const s=createRun();step(s,.05,n);assert.equal(s.mode,'running');assert.ok(s.position>0)}
});
test('station finish works in both modes and rejects late movement',()=>{
 for(const n of [false,-3,-1,0]){const s=createRun();s.mode='running';s.position=GOAL;s.elapsed=166.8;for(let i=0;i<30;i++)step(s,.05,n);assert.equal(s.mode,'finished');assert.equal(s.result.points,100);const pos=s.position;step(s,.05,2);assert.equal(s.position,pos)}
 const s=createRun();s.mode='running';s.position=GOAL;s.speed=2;assert.equal(finish(s),false);
});
test('route telemetry follows the actual speed zone boundaries and clamps progress',()=>{
 for(const [p,limit,d] of [[0,80,285],[284,80,1],[285,60,1645],[1930,40,295],[2225,null,null],[2560,null,null]]){
  const t=routeTelemetry(p,10);assert.equal(t.nextLimit,limit);assert.equal(t.nextDistance,d);assert.ok(t.progress>=0&&t.progress<=1);assert.ok(t.braking>53&&t.braking<54)
 }assert.equal(routeTelemetry(2560,0).progress,1);
});
test('long-step split gives the same result and maximum speed is bounded',()=>{
 const a=createRun(),b=createRun();step(a,.12,1);step(b,.06,1);step(b,.06,1);assert.deepEqual(a,b);
 for(let i=0;i<2500;i++)step(a,.05,2);assert.ok(a.speed<=88/3.6);assert.ok(a.position<=GOAL+150);
});
