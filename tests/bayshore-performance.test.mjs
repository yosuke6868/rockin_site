import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDrawClock} from '../flight-performance.mjs';
import {makeDrive,advance,laneChange} from '../bayshore-sim.mjs';

function driveFrames(take, duration=600) {
 const run=makeDrive('bridge'), drawn=[];
 let last=0;
 for(let i=1;i<=duration;i++){
  const now=i*1000/60;
  if(i===4)assert.equal(laneChange(run,-1),true);
  advance(run,last?(now-last)/1000:1/60,{gas:i<=90,brake:i>210&&i<=290});
  last=now;
  if(take(now))drawn.push(now);
 }
 return {state:{...run,traffic:undefined},drawn};
}

test('10 seconds of ideal 60 Hz permits 200 old draws versus 600 new draws without changing physics',()=>{
 let lastPaint=0;
 const before=driveFrames(now=>{
  if(now-lastPaint<=34)return false;
  lastPaint=now;return true;
 });
 const after=driveFrames(createDrawClock().take);
 assert.equal(before.drawn.length,200); // t = 1/60 s through 10 s inclusive
 assert.equal(after.drawn.length,600);
 const maxGap=drawn=>Math.max(...drawn.slice(1).map((t,i)=>t-drawn[i]));
 assert.ok(maxGap(before.drawn)<=50.001);
 assert.ok(maxGap(after.drawn)<16.67);
 assert.deepEqual(after.state,before.state);
 assert.equal(after.state.moves,1);
 assert.ok(after.state.pos>after.state.start&&!after.state.crash);
});
