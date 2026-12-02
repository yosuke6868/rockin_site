import assert from 'node:assert/strict';
import test from 'node:test';
import {createDrawClock,createFrameMeter} from '../flight-performance.mjs';

function schedule(hz, accepts, duration=10000, jitter=()=>0){
 const times=[];
 for(let i=0;i<hz*duration/1000;i++){
  const now=i*1000/hz+jitter(i);
  if(accepts(now))times.push(now);
 }
 return {fps:times.length*1000/duration,maxGap:Math.max(...times.slice(1).map((t,i)=>t-times[i]))};
}
test('ideal 60 Hz comparison reproduces legacy 20 FPS without claiming a device result',()=>{
 let last=0;
 const old=schedule(60,now=>{if(now-last<=35)return false;last=now;return true});
 const clock=createDrawClock(),next=schedule(60,now=>clock.take(now));
 assert.equal(old.fps,19.9); // Starts empty at t=0, first legacy draw is at t=50.
 assert.equal(old.maxGap,50);
 assert.equal(next.fps,60);
 assert.ok(next.maxGap<16.67);
});
test('renders each slower callback and caps fast displays near 60 on average',()=>{
 for(const hz of [30,40,50,60,75,90,120,144,240]){
  const clock=createDrawClock(),result=schedule(hz,now=>clock.take(now));
  assert.ok(Math.abs(result.fps-Math.min(hz,60))<=.1,`refresh ${hz}: ${result.fps}`);
  assert.ok(result.maxGap<=Math.max(1,Math.ceil(hz/60))*1000/hz+.001,`gap at ${hz} Hz`);
 }
});
test('normal rAF jitter does not build a cooldown and a late callback draws at most once',()=>{
 const clock=createDrawClock();
 const result=schedule(60,now=>clock.take(now),10000,i=>Math.sin(i*.81)*.9);
 assert.equal(result.fps,60);
 assert.ok(result.maxGap<18);
 assert.equal(clock.take(15000),true);
 assert.equal(clock.take(15000),false);
 assert.equal(clock.take(15000+1000/60),true);
});
test('paused/finished redraws can bypass the deadline and resets redraw on resume',()=>{
 const clock=createDrawClock();
 assert.equal(clock.take(100),true);
 assert.equal(clock.take(105),false);
 assert.equal(clock.take(105,true),true);
 assert.equal(clock.take(109),false);
 clock.reset();
 assert.equal(clock.take(110),true);
});
test('meter reports completed frame cadence, p95 gap, and average CPU time separately',()=>{
 const meter=createFrameMeter(200);
 assert.equal(meter.record(10,100),null);
 for(let i=1;i<9;i++)assert.equal(meter.record(10+i*20,3),null);
 assert.deepEqual(meter.record(210,12),{fps:45,p95Ms:40,drawMs:4});
 meter.reset();
 assert.equal(meter.record(6000,200),null); // Hidden/paused time must not appear in the next sample.
 assert.equal(meter.record(6050,5),null);
 assert.deepEqual(meter.record(6200,7),{fps:10,p95Ms:150,drawMs:6});
});
