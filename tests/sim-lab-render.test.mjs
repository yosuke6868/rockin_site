import assert from 'node:assert/strict';
import {test} from 'node:test';
import {SIMS} from '../sim-lab-catalog.mjs';
import {createStudioRun} from '../sim-lab-model.mjs';
import {studioPreview} from '../sim-lab-preview.mjs';
import {studioRenderer} from '../sim-lab-render.mjs';
function canvas(width,height){
 let stack=0,count=0;
 const draw=(...args)=>{count++;for(const x of args)if(typeof x==='number')assert.ok(Number.isFinite(x),'all coordinates are finite')};
 const gradient={addColorStop(p,c){assert.ok(p>=0&&p<=1);assert.match(c,/^#[\da-f]{6}([\da-f]{2})?$/i)}};
 const ctx={save(){stack++},restore(){assert.ok(stack>0);stack--},beginPath(){},closePath(){},clip(){},stroke(){},fill(){},measureText(v){return {width:String(v).length*10}},createLinearGradient(...a){draw(...a);return gradient},createRadialGradient(...a){draw(...a);return gradient},drawImage(c,...a){draw(...a)}};
 for(const name of ['setTransform','setLineDash','transform','translate','rotate','scale','arc','ellipse','fillRect','strokeRect','moveTo','lineTo','fillText','bezierCurveTo','quadraticCurveTo'])ctx[name]=draw;
 return {width,height,getContext:()=>ctx,get state(){return [stack,count]}};
}
test('original scenes and live previews render in both landscape and narrow viewports',()=>{
 const before=globalThis.document;
 globalThis.document={createElement:()=>canvas(0,0)};
 try{
  for(const [w,h] of [[940,455],[302,185]])for(const spec of SIMS){
   const el=canvas(w,h),paint=studioRenderer(el);
   paint(createStudioRun(spec.id,true));
   assert.equal(el.state[0],0,spec.id);
   const first=el.state[1];
   paint(studioPreview(spec.id,3.5));
   assert.equal(el.state[0],0,spec.id);
   assert.ok(el.state[1]-first>=45&&el.state[1]-first<10000,spec.id);
  }
 }finally{globalThis.document=before}
});
