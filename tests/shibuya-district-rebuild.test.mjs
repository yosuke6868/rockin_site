import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DISTRICT,ROADS,canStand,START} from '../shibuya-walk-world.mjs';
import {districtBuildingProfile,scrambleCorners,buildCityMesh,VERTEX_FLOATS} from '../shibuya-walk-mesh.mjs';

test('architecture is rebuilt beyond the crossing while keeping ground-level footprints authoritative',()=>{
 const center=DISTRICT.buildings.filter(b=>!b.id&&b.x<-38&&b.z>12&&b.z<58);
 const slope=DISTRICT.buildings.filter(b=>!b.id&&b.x<-38&&b.z>79);
 assert.ok(new Set(center.map(b=>districtBuildingProfile(b).style)).size>=3);
 assert.ok(new Set(slope.map(b=>districtBuildingProfile(b).style)).size>=2);
 let setbacks=0;
 for(const b of DISTRICT.buildings){
  const p=districtBuildingProfile(b);
  assert.ok(p.podium>=3.6);
  let ceiling=p.podium;
  for(const t of p.tiers){
   assert.equal(t.lo,ceiling);assert.ok(t.hi>t.lo);
   assert.ok(t.x>=b.x&&t.z>=b.z&&t.x+t.w<=b.x+b.w+1e-8&&t.z+t.d<=b.z+b.d+1e-8);
   assert.ok(t.cut*2<Math.min(t.w,t.d));
   ceiling=t.hi;
  }
  if(p.tiers.length>1)setbacks++;
  assert.equal(canStand(b.x+b.w/2,b.z+b.d/2),false);
  if(['q','station','tower'].includes(b.id))assert.ok(ceiling>=b.h+10);
 }
 assert.ok(setbacks>20);
 assert.ok(canStand(START.x,START.z));
});
test('the crossing has four rounded kerbs outside travel lanes and city meshes stay bounded',()=>{
 const avenue=ROADS.find(r=>r.id==='avenue'),cross=ROADS.find(r=>r.id==='cross');
 assert.equal(scrambleCorners().length,4);
 for(const {sx,sz,arc,tactile} of scrambleCorners()){
  assert.ok(arc.length>=8&&tactile.length===arc.length);
  for(let i=0;i<arc.length;i++){
   assert.ok(arc[i][0]*sx>8&&arc[i][1]*sz>=cross.d/2-.16);
   assert.ok(tactile[i][0]*sx>=arc[i][0]*sx-1e-8);
   assert.ok(tactile[i][1]*sz>=arc[i][1]*sz-1e-8);
   if(i>0)assert.ok(arc[i][0]*sx>arc[i-1][0]*sx&&arc[i][1]*sz<arc[i-1][1]*sz);
  }
  assert.ok(arc[0][0]*sx<avenue.w/2);
 }
 assert.ok(buildCityMesh().data.length/VERTEX_FLOATS<210000);
});
