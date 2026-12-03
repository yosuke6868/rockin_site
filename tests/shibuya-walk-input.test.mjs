import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bindWalkDrag} from '../shibuya-walk-input.mjs';

function emit(target,type,fields={}){
 const event=Object.assign(new Event(type,{cancelable:true}),fields);
 target.dispatchEvent(event);return event;
}
function control(scope,{capture=false,preferTouch=true}={}){
 const target=new EventTarget(),calls=[];
 let captured=null;
 target.contains=child=>child===target;
 target.setPointerCapture=id=>{if(!capture)throw new Error('Pointer capture unavailable');captured=id};
 target.hasPointerCapture=id=>captured===id;
 target.releasePointerCapture=id=>{captured=null;emit(target,'lostpointercapture',{pointerId:id})};
 const release=bindWalkDrag(target,scope,{
  preferTouch,ready:()=>true,start:e=>calls.push(['start',e.clientX]),
  move:e=>calls.push(['move',e.clientX]),end:()=>calls.push(['end']),
 });
 return {target,calls,release,lose(id){captured=null;emit(target,'lostpointercapture',{pointerId:id})}};
}
const pointer=(id,x=1,buttons=1,pointerType='mouse')=>({pointerId:id,clientX:x,clientY:0,button:0,buttons,pointerType});
const touch=(target,identifier,clientX=1)=>({target,identifier,clientX,clientY:0});

test('with no capture, a release over another control ends the stick and the next drag works',()=>{
 const scope=new EventTarget(),{target,calls}=control(scope);
 assert.ok(emit(target,'pointerdown',pointer(8)).defaultPrevented);
 emit(scope,'pointermove',pointer(8,28));
 emit(scope,'pointerup',pointer(2)); // The other hand is not the owner.
 emit(scope,'pointermove',pointer(8,34));
 emit(scope,'pointerup',pointer(8));
 emit(scope,'pointermove',pointer(8,50));
 emit(target,'pointerdown',pointer(9,6));
 emit(scope,'pointercancel',pointer(9));
 assert.deepEqual(calls,[['start',1],['move',28],['move',34],['end'],['start',6],['end']]);
});

test('a lost mouse release is cleared on hover or leaving the viewport',()=>{
 const scope=new EventTarget(),{target,calls}=control(scope);
 emit(target,'pointerdown',pointer(5));
 emit(scope,'pointermove',pointer(5,17,0));
 emit(target,'pointerdown',pointer(5,2));
 emit(scope,'pointerout',{...pointer(5),relatedTarget:null});
 assert.deepEqual(calls,[['start',1],['end'],['start',2],['end']]);
});

test('capture loss and lifecycle cleanup reset the active contact exactly once',()=>{
 const scope=new EventTarget(),{target,calls,release,lose}=control(scope,{capture:true});
 emit(target,'pointerdown',pointer(3));
 emit(target,'lostpointercapture',{pointerId:3}); // A capture for this ID is still valid.
 assert.deepEqual(calls,[['start',1]]);
 lose(3);
 emit(target,'pointerdown',pointer(3,2));
 release();release();
 assert.ok(!target.hasPointerCapture(3));
 emit(scope,'pointerup',pointer(3,1,0));
 assert.deepEqual(calls,[['start',1],['end'],['start',2],['end']]);
});

test('the movement thumb releases while the look finger stays active, and vice versa',()=>{
 const scope=new EventTarget();scope.ontouchstart=null;
 const stick=control(scope),look=control(scope,{preferTouch:false});
 const l=touch(stick.target,72),r=touch(look.target,41,45);
 emit(stick.target,'pointerdown',pointer(37,1,1,'touch')); // Same physical contact as l.
 assert.deepEqual(stick.calls,[]);
 emit(stick.target,'touchstart',{touches:[l],changedTouches:[l]});
 emit(look.target,'pointerdown',pointer(83,45,1,'touch'));
 emit(scope,'touchmove',{touches:[l,r],changedTouches:[r]});
 assert.deepEqual(stick.calls,[['start',1]]);
 emit(scope,'touchend',{touches:[r],changedTouches:[l]});
 emit(scope,'pointermove',pointer(83,48,1,'touch'));
 assert.deepEqual(stick.calls,[['start',1],['end']]);
 assert.deepEqual(look.calls,[['start',45],['move',48]]);
 const next=touch(stick.target,73,9);
 emit(stick.target,'touchstart',{touches:[r,next],changedTouches:[next]});
 emit(scope,'touchend',{touches:[next],changedTouches:[r]});
 emit(scope,'pointerup',pointer(83,48,0,'touch'));
 const n=touch(stick.target,73,23);
 emit(scope,'touchmove',{touches:[n],changedTouches:[n]});
 emit(scope,'touchcancel',{touches:[],changedTouches:[n]});
 assert.deepEqual(stick.calls,[['start',1],['end'],['start',9],['move',23],['end']]);
 assert.deepEqual(look.calls,[['start',45],['move',48],['end']]);
});

test('a stale touch is cleared if its end is missing from the event stream',()=>{
 const scope=new EventTarget();scope.ontouchstart=null;
 const {target,calls}=control(scope);
 const old=touch(target,4),next=touch(target,5,20),other=touch(new EventTarget(),6);
 emit(target,'touchstart',{touches:[old],changedTouches:[old]});
 emit(scope,'touchmove',{touches:[other],changedTouches:[other]});
 emit(target,'touchstart',{touches:[next,other],changedTouches:[next]});
 emit(scope,'touchend',{touches:[other],changedTouches:[next]});
 assert.deepEqual(calls,[['start',1],['end'],['start',20],['end']]);
});
