import {test} from 'node:test';
import {DISTRICTS} from '../flight-world.mjs';
import assert from 'node:assert/strict';
import {createFacadeRenderer,facadeProfile} from '../city-facade.mjs';

const square=[[10,20],[50,20],[50,88],[10,88]];
const drawer=()=>{
 const calls=[];
 const g=Object.fromEntries(['save','restore','beginPath','moveTo','lineTo','closePath','clip','drawImage','transform'].map(name=>[name,(...a)=>calls.push([name,...a])]));
 const stamps=[];
 const draw=createFacadeRenderer(()=>{
  const ops=[];
  const ctx={fillRect:(...a)=>ops.push(a),createLinearGradient:()=>({addColorStop(){}})};
  const image={getContext:()=>ctx,ops};
  stamps.push(image);
  return image;
 });
 return {calls,g,stamps,draw};
};
test('near facades use deterministic cached art and bounded variants per material',()=>{
 const {g,stamps,draw}=drawer();
 for(let seed=0;seed<120;seed++)assert.equal(draw(g,square,{seed}),true);
 assert.equal(stamps.length,4);
 assert.notDeepEqual(stamps[0].ops,stamps[1].ops);
 draw(g,square,{seed:4,side:true});
 draw(g,square,{seed:4,palette:'dusk'});
 assert.equal(stamps.length,6);
 assert.deepEqual([stamps[0].width,stamps[0].height],[96,144]);
});
test('tiny, near-clipped and offscreen facades take the cheap caller fallback',()=>{
 const {g,stamps,calls,draw}=drawer();
 for(const [quad,bounds] of [
  [square,[60,120,0,200]],
  [[[0,0],[3,0],[3,8],[0,8]]],
  [[null,...square.slice(1)]],
  [[[0,0],[16,16],[34,34],[18,18]]],
 ])assert.equal(draw(g,quad,{},bounds),false);
 assert.deepEqual([stamps,calls],[[],[]]);
});
test('skewed facades project two triangles and leave the canvas state balanced',()=>{
 const {g,calls,draw}=drawer(),skew=[[10,20],[50,25],[48,70],[13,88]];
 assert.equal(draw(g,square,{}),true);
 assert.equal(calls.filter(([name])=>name==='clip').length,0);
 assert.equal(calls.filter(([name])=>name==='drawImage').length,1);
 calls.length=0;
 assert.equal(draw(g,skew,{}),true);
 assert.equal(calls.filter(([name])=>name==='clip').length,2);
 assert.equal(calls.filter(([name])=>name==='drawImage').length,2);
 assert.equal(calls.filter(([name])=>name==='save').length,calls.filter(([name])=>name==='restore').length);
});
test('building profiles preserve distinct architectural uses',()=>{
 assert.equal(facadeProfile({style:'house',height:8,seed:0}),'house');
 assert.equal(facadeProfile({style:'warehouse',height:24,seed:0}),'warehouse');
 assert.equal(facadeProfile({style:'icon',height:220,seed:7}),'tower');
 assert.equal(facadeProfile({style:'glass',height:50,seed:1}),'glass');
});
test('every flight district palette can cache a distinct facade',()=>{
 const {draw,g,stamps}=drawer(),accents=new Set(DISTRICTS.map(region=>region.accent));
 for(const palette of accents)assert.equal(draw(g,square,{palette}),true);
 assert.equal(stamps.length,accents.size);
 // Unknown optional data must not abort a full canvas frame.
 assert.equal(draw(g,square,{palette:'invalid',profile:'invalid'}),true);
 assert.equal(stamps.length,accents.size);
});
