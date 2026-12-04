import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bindIslePointers, dragLook, turnLook } from '../sky-isle-input.mjs';
import { createRun, tick } from '../sky-isle-model.mjs';
import { followCamera } from '../sky-isle-render.mjs';

class Target extends EventTarget {
  capture=new Set();
  style={setProperty:(key,value)=>this.style[key]=value};
  emit(type, fields) {
    const e=Object.assign(new Event(type,{cancelable:true}),fields);
    this.dispatchEvent(e);
    return e;
  }
  focus() {}
  getBoundingClientRect() { return {left:0,top:0,width:100,height:100}; }
  setPointerCapture(id) { this.capture.add(id); }
  hasPointerCapture(id) { return this.capture.has(id); }
  releasePointerCapture(id) { this.capture.delete(id); this.emit('lostpointercapture',{pointerId:id}); }
}
const touch=(identifier,clientX,clientY)=>({identifier,clientX,clientY});
const mouse=(pointerId,buttons,clientX=50,clientY=50)=>({pointerId,button:0,buttons,pointerType:'mouse',clientX,clientY});
function fixture() {
  const root=new Target(), canvas=new Target(), stick=new Target(), jump=new Target();
  const drags=[]; let jumps=0;
  const input=bindIslePointers({root,canvas,stick,jump,canPlay:()=>true,onOrbitStart(){},
    onJump:()=>{ jumps++; },onDrag:(dx,dy)=>drags.push([dx,dy])});
  return {root,canvas,stick,jump,input,drags,jumps:()=>jumps};
}

test('touch move + jump work together, and a release outside resets only its own control', () => {
  const {root,stick,jump,input,jumps}=fixture();
  const f1=touch(24,50,10), f2=touch(37,60,60);
  // The duplicate pointer stream from a touch does not own the joystick.
  stick.emit('pointerdown',{...mouse(5,1,50,10),pointerType:'touch'});
  assert.equal(input.y,0);
  assert.ok(stick.emit('touchstart',{changedTouches:[f1]}).defaultPrevented);
  assert.equal(input.y,-1);
  jump.emit('touchstart',{changedTouches:[f2]});
  assert.equal(jumps(),1);
  assert.equal(input.jumpHeld,true);
  root.emit('touchend',{touches:[f2],changedTouches:[f1]});
  assert.equal(input.y,0);
  assert.equal(stick.style['--stick-y'],'0px');
  assert.equal(input.jumpHeld,true);
  root.emit('touchcancel',{touches:[],changedTouches:[f2]});
  assert.equal(input.jumpHeld,false);
});

test('touchcancel clears the joystick, and a move without the old contact clears stale input', () => {
  const {root,stick,input}=fixture();
  const f=touch(24,90,50);
  stick.emit('touchstart',{changedTouches:[f]});
  assert.equal(input.x,1);
  root.emit('touchcancel',{touches:[],changedTouches:[f]});
  assert.equal(input.x,0);
  stick.emit('touchstart',{changedTouches:[f]});
  root.emit('touchmove',{touches:[touch(25,90,50)]});
  assert.equal(input.x,0);
});

test('mouse release, missed mouse-up, lost capture, and focus/reset cleanup all stop motion', () => {
  const {root,stick,input}=fixture();
  const start=()=>stick.emit('pointerdown',mouse(1,1,50,10));
  start();
  assert.equal(input.y,-1);
  root.emit('pointerup',mouse(1,0,300,300));
  assert.equal(input.y,0);
  start();
  root.emit('pointermove',mouse(1,0,80,10));
  assert.equal(input.y,0);
  start();
  stick.releasePointerCapture(1);
  assert.equal(input.y,0);
  start();
  input.clear();
  assert.equal(input.y,0);
  assert.equal(stick.capture.size,0);
});

test('mouse and touch use the same look deltas, and neither arm steals the other', () => {
  const {root,canvas,stick,input,drags}=fixture();
  canvas.emit('pointerdown',mouse(3,1,20,20));
  root.emit('pointermove',mouse(3,1,40,10));
  root.emit('pointerup',mouse(3,0));
  const f=touch(1,90,50), cam=touch(2,20,20);
  stick.emit('touchstart',{changedTouches:[f]});
  canvas.emit('touchstart',{changedTouches:[cam]});
  root.emit('touchmove',{touches:[f,touch(2,40,10)]});
  assert.deepEqual(drags,[[20,-10],[20,-10]]);
  root.emit('touchend',{touches:[f],changedTouches:[cam]});
  assert.equal(input.x,1);
});

test('right/left and up/down rotate the actual line of sight in the input direction', () => {
  const s=createRun();
  const look=(dx,dy)=>{
    const {yaw,pitch}=dragLook(0,.59,dx,dy);
    const {eye,target}=followCamera(s,yaw,pitch,s,false);
    return {x:target[0]-eye[0],vertical:(target[1]-eye[1])/Math.hypot(target[2]-eye[2],target[0]-eye[0])};
  };
  assert.ok(look(40,0).x>0 && look(-40,0).x<0);
  assert.ok(look(0,-40).vertical>look(0,0).vertical);
  assert.ok(look(0,40).vertical<look(0,0).vertical);
  assert.equal(turnLook(0,.1),-.1);
  assert.equal(turnLook(0,-.1),.1);
});

test('after sprint release the hero stops in under one tenth of a second on land', () => {
  const s=createRun();
  for(let i=0;i<45;i++) tick(s,{forward:1,run:true});
  assert.ok(s.vz<-9);
  const z=s.z;
  for(let i=0;i<11;i++) tick(s,{});
  assert.equal(s.vz,0);
  assert.ok(z-s.z<.42);
  const stopped=s.z;
  for(let i=0;i<60;i++) tick(s,{});
  assert.equal(s.z,stopped);
});

test('release during a jump no longer glides for the rest of the airtime', () => {
  const s=createRun();
  for(let i=0;i<30;i++) tick(s,{forward:1,run:true});
  tick(s,{forward:1,jumpPressed:true,jumpHeld:true});
  for(let i=0;i<27;i++) tick(s,{jumpHeld:true});
  assert.equal(s.grounded,false);
  assert.equal(s.vz,0);
});
