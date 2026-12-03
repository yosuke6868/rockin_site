import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MAP,START,SIGHTS,DISTRICT,canStand,newWalker,moveWalker,newTraffic,stepTraffic,trafficHold,phaseOf,trafficPhase,carPose,personPose,terrain} from '../shibuya-walk-world.mjs';
import {VERTEX_FLOATS,buildCityMesh,pedestrianMesh,carMesh,SIGNALS} from '../shibuya-walk-mesh.mjs';
import {clipWalkFace,walkSoftwareSize,createSoftwareRenderer} from '../shibuya-walk-software.mjs';
const tick=(s,secs)=>{for(let i=0;i<secs*30;i++)stepTraffic(s,1/30)};
function walkTo(p,x,z){
 for(let k=0;k<3400;k++){
  const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
  if(d<.20)return;
  p.yaw=Math.atan2(dx,dz);moveWalker(p,0,1,1/40,true);
 }
 assert.fail('Blocked en route '+x+','+z+' from '+p.x+','+p.z);
}
test('the station to Center Street, Inokashira and Spain Slope forms a walkable loop',()=>{
 assert.equal(MAP.east-MAP.west,260);assert.equal(MAP.north-MAP.south,258);
 assert.ok(DISTRICT.buildings.length>70);
 for(const s of SIGHTS)assert.ok(canStand(s.x,s.z),s.id);
 const p=newWalker();
 // A walk through the middle of the scramble, up the pedestrian streets
 // and back via a different street; no teleporting or passing through walls.
 for(const [x,z] of [[23,-1],[0,0],[-12,0],[-12,29],[-121,29],[-121,69],[-75,69],[-75,96],[-75,69],[-12,69],[-12,1],[0,1],[76,1],[76,15],[76,1],[24,1],[23,-21]])walkTo(p,x,z);
 assert.equal(p.seen.size,7);assert.ok(p.walked>480);
 assert.ok(terrain(-76,95)>terrain(START.x,START.z)+1.5);
});
test('the avatar cannot tunnel across a building and still slides along a diagonal wall',()=>{
 const p=newWalker({x:-28,z:9.3,yaw:0});
 for(let i=0;i<260;i++)moveWalker(p,0,1,.030,true);
 assert.ok(p.z<10.67&&p.z>10.31);
 const old=p.x;
 for(let i=0;i<23;i++)moveWalker(p,1,1,.03);
 assert.ok(p.x>old+1.4);assert.ok(p.z<10.67);
 const edge=newWalker({x:MAP.west+1,z:30,yaw:-Math.PI/2});
 for(let i=0;i<70;i++)moveWalker(edge,0,1,.032,true);
 assert.ok(edge.x>=MAP.west+.38);
});
test('a walk signal stops both axes after the junction clears, not the crowds',()=>{
 const state=newTraffic();tick(state,28);
 assert.equal(phaseOf(state).ns,'green');
 assert.ok(state.cars.some(c=>c.axis==='ns'&&c.p>-13.5&&c.p<16));
 trafficHold(state,true);
 assert.equal(phaseOf(state).walk,false);assert.equal(phaseOf(state).name,'交差点の車が通過中');
 tick(state,33);
 assert.equal(phaseOf(state).ns,'red');assert.equal(phaseOf(state).ew,'red');
 assert.equal(phaseOf(state).walk,true);
 const before=state.people.map(p=>personPose(p)),spots=state.cars.map(p=>carPose(p));
 tick(state,5);
 assert.ok(state.people.filter((p,i)=>Math.hypot(personPose(p).x-before[i].x,personPose(p).z-before[i].z)>.35).length>58);
 assert.ok(state.cars.some(c=>c.p< -13));
 assert.ok(state.cars.every(c=>c.p<=-13+c.speed*.2||c.p>16));
 assert.ok(state.cars.every((p,i)=>p.speed===0&&Math.hypot(carPose(p).x-spots[i].x,carPose(p).z-spots[i].z)<.15));
 trafficHold(state,false);
 assert.equal(phaseOf(state).walk,true);assert.equal(phaseOf(state).left,22);
 tick(state,28);assert.equal(phaseOf(state).ns,'green');
});
test('automatic phases avoid competing green traffic',()=>{
 for(let t=0;t<64;t+=.25){
  const p=trafficPhase(t,false);
  assert.ok(!(p.ns==='green'&&p.ew==='green'));
  if(p.walk){assert.equal(p.ns,'red');assert.equal(p.ew,'red')}
 }
 assert.equal(SIGNALS.length,4);
});
test('procedural city and models have finite WebGL vertices and bounded batches',()=>{
 for(const m of [buildCityMesh(),carMesh(),carMesh(true),pedestrianMesh()]){
  assert.equal(m.data.length%(VERTEX_FLOATS*3),0);
  assert.ok(m.data.length<VERTEX_FLOATS*90000);
  assert.ok(m.data.every(Number.isFinite));
 }
});
test('Canvas fallback clips near faces, caps pixel work and renders the same camera',()=>{
 const near=clipWalkFace([[-1,1,1,0,0],[1,1,1,1,0],[1,-1,-1,1,1],[-1,-1,-1,0,1]]);
 assert.equal(near.length,4);
 assert.ok(near.every(v=>v[2]>0&&v.every(Number.isFinite)));
 assert.ok(near.some(v=>v[4]>0&&v[4]<1));
 for(const [w,h] of [[1920,1080],[320,640],[1440,3040]])assert.ok(walkSoftwareSize(w,h).reduce((a,b)=>a*b)<=260000);
 let frame,atlas=new Uint8ClampedArray(1024*1024*4).fill(255);
 const noop=()=>{},gradient=()=>({addColorStop:noop});
 const at=new Proxy({getImageData:()=>({data:atlas}),createLinearGradient:gradient},{get:(o,k)=>o[k]??noop});
 const g={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:x=>{frame=Buffer.from(x.data)}};
 const view={width:180,height:96,getContext:()=>g,ownerDocument:{createElement:()=>({getContext:()=>at})}};
 const render=createSoftwareRenderer(view),p=newWalker(),s=newTraffic();
 render(p,s,0,false);
 const night=frame;assert.ok(new Set(new Uint32Array(night.buffer,night.byteOffset,night.length/4)).size>70);
 render(p,s,1,false);assert.notDeepEqual(frame,night);
 p.yaw+=1.3;render(p,s,0,false);assert.notDeepEqual(frame,night);
});
test('Worker and observation link serve the separate walk without replacing the diorama',()=>{
 const read=x=>readFileSync(new URL('../'+x,import.meta.url),'utf8');
 const html=read('shibuya.html'),worker=read('worker.js'),config=JSON.parse(read('wrangler.json'));
 assert.match(html,/href="\/shibuya\/walk">一人称で歩く/);
 assert.match(html,/id="street"/);
 assert.match(worker,/url\.pathname==='\/shibuya\/walk'/);
 for(const p of ['world','mesh','render','software'])assert.ok(config.rules.some(r=>r.globs.includes('**/shibuya-walk-'+p+'.mjs')));
});
