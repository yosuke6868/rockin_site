import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALL_STARS, GOAL, LAND, SPAWN, STARS, STEP, clamp, contains, createRun, surfaceAt, tick } from '../sky-isle-model.mjs';
import { createRenderer, followCamera } from '../sky-isle-render.mjs';

function aim(state, x, z, { jump = false, time = 1.25 } = {}) {
  const events=[];
  for (let i=0;i<time/STEP;i++) {
    tick(state, {
      strafe:clamp((x-state.x)*.94,-1,1),
      forward:clamp((state.z-z)*.94,-1,1),
      jumpPressed:jump && i===0,
      jumpHeld:jump,
    });
    events.push(...state.events.splice(0));
  }
  return events;
}

test('all six stars and the beacon are reachable from a new run using only real input', () => {
  const s=createRun();
  for (const [x,z,jump,time] of [
    [0,2.3],[-9.15,6.35,false,1.85],[-7.2,1],[-7.3,-2.4,true],[-8.3,-6.3,true],
    [-5.5,-10.4,true],[-2.9,-12.1,true],[0,-9,true],[3,-6],
  ]) aim(s,x,z,{jump,time});
  assert.equal(s.stars,0b001111);
  assert.ok(aim(s,6.6,-5.7,{time:.86}).some(e=>e.type==='spring'));
  assert.equal(s.grounded,false);
  aim(s,9.65,-9.95,{time:1.4});
  assert.equal(s.y,LAND.find(p=>p.id==='spring-ledge').top);
  assert.equal(s.stars,0b101111);
  for (const [x,z,jump,time] of [
    [7,-4,true],[6.8,4.4,false,1.45],[12.2,4.4,true],[16.9,2.35,true],[22.5,.3,true],
    [16.9,2.35,true],[12.2,4.4,true],[7,4.4,true],
  ]) aim(s,x,z,{jump,time});
  assert.equal(s.stars,ALL_STARS);
  assert.equal(s.complete,false);
  assert.equal(s.falls,0);
  assert.ok(aim(s,GOAL.x,GOAL.z,{time:2}).some(e=>e.type==='win'));
  const t=s.seconds;
  tick(s,{forward:1,jumpPressed:true});
  assert.equal(s.seconds,t);
});

test('the game never counts a star twice, and a fall keeps pickups and time', () => {
  const s=createRun();
  assert.equal(aim(s,STARS[0].x,STARS[0].z).filter(e=>e.type==='star').length,1);
  assert.equal(aim(s,0,2.3).filter(e=>e.type==='star').length,0);
  aim(s,GOAL.x,GOAL.z);
  assert.equal(s.complete,false);
  const earlier=s.seconds;
  while (!s.falls && s.seconds<earlier+4) tick(s,{strafe:1});
  assert.equal(s.stars,1);
  assert.equal(s.falls,1);
  assert.ok(s.seconds>earlier);
  assert.equal(s.x,SPAWN.x);
  assert.equal(s.z,SPAWN.z);
  assert.equal(s.y,0);
});

test('jump height follows hold duration and air steering uses camera orientation', () => {
  function apex(held) {
    const s=createRun();
    let max=0;
    for(let i=0;i<120;i++) {
      tick(s,{jumpPressed:i===0,jumpHeld:i<held,forward:1,yaw:Math.PI/2});
      max=Math.max(max,s.y);
    }
    assert.ok(s.x<-4 && Math.abs(s.z-SPAWN.z)<.001);
    assert.equal(s.grounded,true);
    return max;
  }
  assert.ok(apex(100)>apex(2)+1);
  assert.ok(apex(100)<LAND.find(p=>p.id==='spring-ledge').top);
});

test('walk into a cliff is blocked and a chamfer does not create an invisible support', () => {
  const s=createRun(), hill=LAND.find(p=>p.id==='hill');
  aim(s,-7.1,2);
  aim(s,-7.1,-2);
  assert.equal(s.y,0);
  assert.ok(s.z>=hill.z+hill.d/2);
  aim(s,-7.1,-2,{jump:true});
  assert.equal(s.y,hill.top);
  const meadow=LAND[0], x=meadow.x+meadow.w/2-.02, z=meadow.z+meadow.d/2-.02;
  assert.equal(contains(meadow,x,z),false);
  assert.equal(surfaceAt(x,z),null);
});

test('the follow camera stays finite near walls and the water', () => {
  const s=createRun();
  for(const azimuth of [-4,0,1,4,15]) {
    for(const p of [...LAND,{x:9,z:6,top:-.7}]) {
      const camera=followCamera(s,azimuth,.59,{x:p.x,y:p.top,z:p.z},true);
      assert.ok(camera.eye.every(Number.isFinite));
      assert.ok(camera.eye[1]>=.55);
      assert.notDeepEqual(camera.eye,camera.target);
    }
  }
});

test('no-WebGL mode paints the same 3D scene into a bounded software buffer', () => {
  let image;
  const ctx={
    createImageData: (w,h) => ({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),
    putImageData: (result) => { image=result; },
  };
  const canvas={clientWidth:390,clientHeight:630,getContext:type=>type==='2d'?ctx:null};
  const render=createRenderer(canvas,true);
  const s=createRun();
  assert.equal(render.fps,30);
  render.draw(s,{eye:[22,17,29],target:[1,-1.9,-2.1]},0,[],true);
  assert.ok(canvas.width*canvas.height<=165000);
  assert.ok(new Uint32Array(image.data.buffer).some(pixel=>pixel!==0));
  const islands = image.data.reduce((n,r,i)=>i%4===0&&image.data[i+1]>r&&r>image.data[i+2]+18?n+1:n,0);
  assert.ok(islands>150);
});
