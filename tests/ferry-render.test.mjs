import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFerryRenderer} from '../ferry-render.mjs';
import {BAY_ROUTES,createRun,begin} from '../ferry-sim.mjs';

function mockCanvas(width=950,height=430){
 let saves=0,blits=0,paints=0;
 const verify=(...args)=>{
  for(const a of args)if(typeof a==='number'&&!Number.isFinite(a))throw new Error('Non-finite canvas argument');
  paints++;
 };
 const rect={addColorStop(p,c){assert.ok(p>=0&&p<=1);assert.match(c,/^#[a-f0-9]{6}([a-f0-9]{2})?$/i);}};
 const context={
  ...Object.fromEntries(['moveTo','lineTo','fillRect','strokeRect','arc','ellipse','bezierCurveTo','quadraticCurveTo','setTransform','transform','fillText','translate','scale'].map(name=>[name,verify])),
  beginPath(){},closePath(){},stroke(){},fill(){},clip(){},save(){saves++},restore(){assert.ok(saves>0);saves--},
  drawImage(_canvas,...args){verify(...args);blits++},
  createLinearGradient(...args){verify(...args);return rect},
  createRadialGradient(...args){verify(...args);return rect},
  measureText(text){return {width:text.length*10}},
 };
 return {width,height,getContext:()=>context,get counts(){return {saves,blits,paints}}};
}
test('all harbours render wide, narrow, from the bow and at the berth with finite drawing commands',()=>{
 const stored=globalThis.document;
 globalThis.document={createElement(){return mockCanvas()}};
 try{
  for(const [width,height] of [[950,425],[320,265],[1440,810]]){
   const canvas=mockCanvas(width,height),draw=createFerryRenderer(canvas);
   for(const route of BAY_ROUTES){
    const run=createRun(route.id);begin(run);draw(run,{route});
    assert.equal(canvas.counts.saves,0);
    const practice=createRun(route.id,'practice');
    const beginCount=canvas.counts.paints;
    draw(practice,{route,motion:false,exterior:true,clean:width===1440});
    assert.ok(canvas.counts.paints-beginCount<12500,'a near-pier frame stays within the render command budget');
    assert.equal(canvas.counts.saves,0);
    practice.h+=Math.PI*.5;draw(practice,{route,exterior:true});
    assert.equal(canvas.counts.saves,0);
   }
   assert.ok(canvas.counts.blits>100);
  }
 }finally{globalThis.document=stored}
});
