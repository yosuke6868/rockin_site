import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MAP,START,SIGHTS,DISTRICT,canStand,newWalker,moveWalker,newTraffic,stepTraffic,stepWalkTraffic,trafficHold,phaseOf,trafficPhase,carPose,carStoppedByCrash,crashHazards,crashView,CRASH_RECOVERY,CRASH_STOP,personPose,terrain,verticalTan,beginSwing,resolveSwing,swingTarget,posedPedestrian,pedestrianRig,preparePedestrianRig,bendPedestrianYZ,WALK_JOINTS,PEDESTRIAN_LOOKS} from '../shibuya-walk-world.mjs';
import {VERTEX_FLOATS,WALK_ATLAS_SIZE,buildCityMesh,urbanFacadePlan,urbanMeshBatches,urbanBatchVisible,nearbyFacadeLamps,pedestrianMesh,carMesh,carHazardMesh,CAR_RIDE_HEIGHT,SIGNALS} from '../shibuya-walk-mesh.mjs';
import {clipWalkFace,walkSoftwareSize,createSoftwareRenderer} from '../shibuya-walk-software.mjs';
import {createWalkRenderer} from '../shibuya-walk-render.mjs';
import {swingFocus,carDamageEffects,carStoppedByPunch,CAR_BREAK_HITS,PUNCH_BRAKE,INCIDENT_TIME,SWING_COOLDOWN,VEHICLE_DIMENSIONS,vehicleType,REACTION_TIME,incidentPhase,emergencyVehicles,emergencyCrewPose,hoseEffects,incidentLights} from '../shibuya-walk-world.mjs';
import {damagedCarMesh,carDamageParticleMesh,emergencyVehicleMesh,emergencyBeaconMesh,emergencyCrewMesh} from '../shibuya-walk-mesh.mjs';
import {positionOn,yawWrap,pedestrianFootContacts,incidentStatus,beaconActive,queueSwing,drainSwing,roadBarricades} from '../shibuya-walk-world.mjs';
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
function crashFixture(lane=0,p=-28){
 const s=newTraffic(),car=s.cars.find(c=>c.lane===lane);
 s.cars=[car];s.signalTime=car.axis==='ns'?26:44;
 car.p=p;car.speed=11;
 const pose=carPose(car,p+VEHICLE_DIMENSIONS[vehicleType(car.van,car.taxi)].length*.5+.46);
 return {s,car,player:newWalker({...pose,yaw:pose.yaw+Math.PI})};
}
test('a moving vehicle hits a stationary player on all four approaches and recovers afterward',()=>{
 for(const lane of [0,2,4,6]){
  const {s,car,player}=crashFixture(lane),x=player.x,z=player.z;
  const follow={...car,p:car.p-8.7};s.cars.push(follow);
  const hit=stepWalkTraffic(player,s,0,0,.055).impact;
  assert.equal(hit?.car,car);assert.equal(car.speed,0);
  assert.ok(car.p>-28&&car.p<-27.45);assert.ok(carStoppedByCrash(car,s.time));
  const pop=crashView(player,s.time+.15,true),settle=crashView(player,s.time+.53,true);
  assert.ok(pop.cameraLift>0&&settle.cameraLift<0);assert.equal(crashView(player,s.time+.15,false),player);
  assert.ok(crashHazards(car,s.time)&&!crashHazards(car,s.time+.55)&&crashHazards(car,s.time+.55,false));
  const stop=car.p;
  for(let i=0;i<34;i++)assert.equal(stepWalkTraffic(player,s,0,1,.025,true).impact,null);
  assert.ok(Math.hypot(player.x-x,player.z-z)>1.8);
  assert.equal(car.p,stop);assert.ok(follow.p<=stop-7.3+1e-7);
  assert.ok(s.time-hit.at<CRASH_RECOVERY);
  const before={x:player.x,z:player.z};
  while(s.time-hit.at<CRASH_STOP+.04)stepWalkTraffic(player,s,0,0,.035);
  assert.ok(car.p>stop);assert.equal(crashView(player,s.time,true),player);
  stepWalkTraffic(player,s,0,-1,.04);
  assert.ok(Math.hypot(player.x-before.x,player.z-before.z)>.15);
 }
});
test('the car sweep detects crossing paths without ghost hits at lane edges, wall blocking or track wrap',()=>{
 const {s,car}=crashFixture();car.p=-28;
 const near=newWalker({x:car.offset+1.46,z:-25.38,yaw:-Math.PI/2});
 assert.equal(stepWalkTraffic(near,s,0,0,.04).impact,null);
 assert.equal(stepWalkTraffic(near,s,0,1,.05,true).impact?.car,car);
 const wrapped=crashFixture(0,142.9),center=newWalker({x:wrapped.car.offset,z:0,yaw:0});
 assert.equal(stepWalkTraffic(center,wrapped.s,0,0,.055).impact,null);assert.ok(wrapped.car.p< -100);
 const west={s:newTraffic(),car:{lane:0,axis:'ns',sign:1,p:23.5,offset:13.3,speed:11},player:newWalker({x:13.3,z:26.35,yaw:0})};
 west.s.cars=[west.car];west.s.signalTime=27;
 assert.ok(stepWalkTraffic(west.player,west.s,0,0,.055).impact);
 for(let i=0;i<22;i++){
  stepWalkTraffic(west.player,west.s,0,0,.045);
  assert.ok(canStand(west.player.x,west.player.z));
 }
});
test('a red-light queue blocks the avatar without launching or firing the hazards',()=>{
 const {s,car}=crashFixture(0,-13.5);s.signalTime=0;car.speed=0;s.people=[];
 const player=newWalker({x:car.offset+1.45,z:car.p,yaw:-Math.PI/2});
 for(let i=0;i<20;i++)assert.equal(stepWalkTraffic(player,s,0,1,.04,true).impact,null);
 assert.ok(player.x-car.offset>VEHICLE_DIMENSIONS[vehicleType(car.van,car.taxi)].width*.5+.28);assert.equal(car.crashAt,undefined);
 const x=player.x;stepWalkTraffic(player,s,0,-1,.04);
 assert.ok(player.x>x+.1);
 for(const [van,taxi] of [[false,false],[true,false],[false,true]]){
  const lamps=carHazardMesh(van,taxi).data;
  assert.equal(lamps.length,120*VERTEX_FLOATS);assert.ok(lamps.every(Number.isFinite));
 }
});
test('procedural city and models have finite WebGL vertices and bounded batches',()=>{
 for(const m of [carMesh(),carMesh(true),carMesh(false,true,true),pedestrianMesh()]){
  assert.equal(m.data.length%(VERTEX_FLOATS*3),0);
  assert.ok(m.data.length<VERTEX_FLOATS*90000);
  assert.ok(m.data.every(Number.isFinite));
 }
 assert.ok(carMesh(false,false).data.length<carMesh().data.length);
 assert.ok(pedestrianMesh(false).data.length<pedestrianMesh().data.length*.4);
 assert.equal(WALK_ATLAS_SIZE,2048);
});
test('detail follows the walkable streets and most unrelated geometry is culled',()=>{
 const city=buildCityMesh(),batches=urbanMeshBatches(city.data);
 assert.ok(city.data.length<VERTEX_FLOATS*230000);
 assert.ok(batches.every(b=>b.data.length<VERTEX_FLOATS*9000&&b.data.every(Number.isFinite)));
 assert.equal(batches.reduce((n,b)=>n+b.data.length,0),city.data.length,'no vertices lost to chunking');
 const center=DISTRICT.buildings.flatMap(urbanFacadePlan).filter(f=>f.road==='center');
 assert.ok(center.length>=9&&new Set(center.map(f=>f.tile)).size>=6);
 assert.ok(center.some(f=>f.x<-95&&f.sign===1)&&center.some(f=>f.x<-95&&f.sign===-1),'both sides of the far arcade');
 for(const p of [{x:23,z:-21,yaw:-.7},{x:-103,z:29,yaw:-Math.PI/2},{x:75,z:27,yaw:.4}]){
  const visible=batches.filter(b=>urbanBatchVisible(b,p.x,1.68,p.z,Math.sin(p.yaw),Math.cos(p.yaw),0,1,.65,.82));
  const submitted=visible.reduce((n,b)=>n+b.data.length,0);
  assert.ok(submitted>0&&submitted<city.data.length*.49);
  assert.ok(nearbyFacadeLamps(p).length>0);
 }
});
test('eight original pedestrian silhouettes have varied fabrics and cheaper distant meshes',()=>{
 const close=[],far=[];
 for(let i=0;i<PEDESTRIAN_LOOKS;i++){
  const a=pedestrianMesh(true,i).data,b=pedestrianMesh(false,i).data,mid=pedestrianMesh('mid',i).data;
  assert.ok(a.length/VERTEX_FLOATS<16000&&mid.length/VERTEX_FLOATS<4450&&b.length/VERTEX_FLOATS<2200);
  assert.ok(a.length>mid.length*3&&mid.length>b.length*1.8);
  for(const mesh of [a,mid,b]){assert.equal(mesh.length%(VERTEX_FLOATS*6),0);assert.ok(mesh.every(Number.isFinite))}
  const part=new Set(),tiles=new Set();
  for(let k=0;k<a.length;k+=VERTEX_FLOATS){
   part.add(a[k+9]);tiles.add(Math.floor(a[k+6]*8)+8*Math.floor(a[k+7]*8));
  }
  assert.ok(part.has(.31)&&part.has(.34)&&part.has(.345)&&part.has(.38)&&part.has(.403)&&part.has(.415));
  assert.ok(tiles.has(53)&&tiles.has(57)&&tiles.has(58));
  close.push(a.slice(0,VERTEX_FLOATS*6).join(','));far.push(b.slice(0,VERTEX_FLOATS*6).join(','));
 }
 assert.equal(new Set(close).size,8);assert.equal(new Set(far).size,8);
});
test('vehicle curves keep smooth paint normals, recessed wheel wells and economical distant silhouettes',()=>{
 for(const [i,{length,width,height,axles}] of VEHICLE_DIMENSIONS.entries()){
  const van=i===1,taxi=i===2;
  for(const close of [false,true]){
   const mesh=carMesh(van,close,taxi).data,paint=[],vertices=[];
   assert.equal(mesh.length%(6*VERTEX_FLOATS),0);
   assert.ok(mesh.length/VERTEX_FLOATS<(close?28500:9500));
   for(let i=0;i<mesh.length;i+=VERTEX_FLOATS){
    const v=mesh.slice(i,i+VERTEX_FLOATS);vertices.push(v);
    if(v[9]===5)paint.push(v);
   }
   for(const axle of axles){
    const lip=paint.filter(([x,,z])=>x>width*.5-.12&&Math.abs(z-axle)<.027);
    assert.ok(lip.length>0&&lip.every(([,y])=>y>.64));
    assert.ok(vertices.some(([x,y,z,,,,,,,kind])=>x>.45&&x<width*.5-.18&&Math.abs(y-.255)<.0001&&Math.abs(z-axle)<.027&&kind===5.42));
   }
   const hood=paint.filter(([x,y,z])=>Math.abs(x)<.01&&y<1.05&&z>1.59);
   assert.ok(new Set(hood.map(([,y])=>y.toFixed(3))).size>=(close?9:4));
   assert.ok(paint.every(v=>Math.abs(Math.hypot(...v.slice(10))-1)<.0001));
   const tyreBottom=vertices.reduce((min,v)=>Math.min(min,v[1]),1);
   assert.ok(Math.abs(tyreBottom+CAR_RIDE_HEIGHT-.032)<.002);
   const end=Math.max(...paint.map(v=>v[2]));
   assert.ok(Math.abs(end-length*.5)<.06);
   assert.ok(Math.abs(Math.max(...paint.map(v=>v[1]))+CAR_RIDE_HEIGHT-height)<.02);
   assert.ok(paint.some(([x,y])=>x>width*.32&&y+CAR_RIDE_HEIGHT>height-.095),'full-width roof');
   const rearGlass=vertices.filter(v=>v[9]===6&&Math.floor(v[6]*8)+8*Math.floor(v[7]*8)===59);
   assert.ok(rearGlass.length>=(close?180:72)&&rearGlass.every(v=>v[2]<0));
   assert.ok(Math.max(...rearGlass.map(v=>v[0]))>width*.34,'wide, separately modeled rear glass');
   if(i===0){
    const deck=paint.filter(([x,y,z])=>x>.34&&x<.70&&z< -1.57&&z> -2.13&&y>.80&&y<.98);
    assert.ok(deck.length>20&&Math.max(...deck.map(v=>v[1]))-Math.min(...deck.map(v=>v[1]))<.07,'a broadly level, independent sedan trunk');
    assert.ok(Math.min(...rearGlass.map(v=>v[2]))> -1.51,'the rear window stops before the trunk');
   }else{
    assert.ok(Math.min(...rearGlass.map(v=>v[2]))<-length*.44,'back glass on the tall tailgate');
   }
  }
 }
});
test('the gait plants the heel and toe without feet sliding and keeps the swing continuous',()=>{
 const actor={onCross:false,p:0,speed:1.45,scale:.93},swing=[],angles=[];
 let prev;
 for(let i=0;i<=320;i++){
  actor.p=i*.004;
  const rig=pedestrianRig(actor,0,true,0),chains=preparePedestrianRig(rig);
  const sole=i=>Math.min(...[-.075,.168].map(z=>bendPedestrianYZ(.020,z,.415,i===1,chains)[0]))+rig.offset;
  assert.ok(Math.abs(Math.min(sole(0),sole(1))-.020)<.013);
  swing.push(Math.max(sole(0),sole(1))-.020);angles.push(...rig.ankles);
  const contact=rig.feet.map(f=>[f.air,actor.p+f.z*actor.scale]);
  if(prev)for(let j=0;j<2;j++)if(!contact[j][0]&&!prev[j][0])assert.ok(Math.abs(contact[j][1]-prev[j][1])<.001);
  prev=contact;
  assert.ok(pedestrianFootContacts({x:0,z:0,yaw:0},rig,actor.scale).length>0);
  assert.ok(rig.legs[2]>=0&&rig.legs[3]>=0&&rig.arms.every(Number.isFinite));
 }
 assert.ok(Math.max(...swing)>.072&&Math.min(...angles)<-.13&&Math.max(...angles)>.21);
 assert.equal(preparePedestrianRig(pedestrianRig({onCross:true,p:0},0,true,0)),null);
 assert.equal(preparePedestrianRig(pedestrianRig(actor,0,false,.2)),null);
 assert.ok(pedestrianRig(actor,0,true,.25).arms[2]<-.5);
});
test('walking paths round safe corners without resetting a stride at the loop seam',()=>{
 const s=newTraffic(),actor=s.people[0],path=actor.path;
 const corner=path.list.find((_,i)=>i>0&&path.corners[i]);assert.ok(corner);
 const l=positionOn(path,corner.start-.06),r=positionOn(path,corner.start+.06);
 assert.ok(Math.abs(yawWrap(l.yaw-r.yaw))<.17&&canStand(l.x,l.z)&&canStand(r.x,r.z));
 actor.p=path.length-.017;actor.gaitDistance=800;
 const before=posedPedestrian(actor,s.time);stepTraffic(s,.035);
 const after=posedPedestrian(actor,s.time);
 assert.ok(actor.p<.08&&actor.gaitDistance>800&&actor.gaitDistance<800.07);
 assert.ok(Math.abs(yawWrap(after.yaw-before.yaw))<.30);
});
test('an injured civilian lies still while awaiting rescue instead of getting up immediately',()=>{
 const s=newTraffic(),p=newWalker({x:25,z:-24,yaw:0}),path={length:8,list:[{x:25,z:-22.7,a:25,b:-14.7,d:8,start:0,yaw:0}]};
 const o={path,onCross:false,p:0,speed:1.3,layer:0,scale:1};
 s.people=[o];
 assert.equal(swingTarget(p,s),o);
 assert.ok(beginSwing(p,s.time));assert.equal(resolveSwing(p,s),null);
 tick(s,.12);assert.equal(resolveSwing(p,s),'hit');assert.equal(resolveSwing(p,s),null);
 assert.equal(beginSwing(p,s.time),false);
 const progress=o.p;
 tick(s,.36);
 assert.equal(o.p,progress);
 const fallen=posedPedestrian(o,s.time);
 assert.ok(fallen.z>personPose(o).z+.4&&fallen.tilt< -1.4&&!fallen.angry);
 assert.ok(pedestrianRig(o,0,false,0,fallen).tilt< -1.4);
 assert.ok(crashView(p,s.time,true).pitch<p.pitch-.20);
 assert.equal(crashView(p,s.time,false),p);
 assert.notEqual(swingTarget(p,s),o);
 tick(s,1.54);
 const still=posedPedestrian(o,s.time);
 assert.ok(still.injured&&still.tilt< -1.4&&!still.angry);
 assert.equal(o.p,progress);
 assert.notEqual(posedPedestrian(o,s.time+.21).breathing,still.breathing);
});
test('arcade targeting ignores actors behind the camera or inside solid geometry',()=>{
 const s=newTraffic(),p=newWalker({x:-25,z:9.92,yaw:0}),make=(x,z)=>({path:{length:1,list:[{x,z,a:x,b:z+1,d:1,start:0,yaw:0}]},onCross:false,p:0,layer:0});
 s.people=[make(-25,8.7),make(-25,11.25),make(-20,10)];
 assert.equal(swingTarget(p,s),null);
});
test('three aimed punches break one car, and leave a solid wreck and barricades after the incident ends',()=>{
 const s=newTraffic(),car={lane:0,axis:'ns',sign:1,offset:-2.7,p:-13.5,speed:0},follow={...car,p:-21.9};
 s.cars=[car,follow];s.people=[];
 const p=newWalker({x:-.98,z:-12.1,yaw:-Math.PI/2,pitch:-.17});
 assert.equal(swingFocus(p,s)?.actor,car);
 const hit=()=>{
  assert.ok(beginSwing(p,s.time));assert.equal(resolveSwing(p,s),null);
  tick(s,.09);const result=resolveSwing(p,s);assert.equal(resolveSwing(p,s),null);return result;
 };
 assert.equal(hit(),'car');assert.equal(car.damage.hits,1);assert.ok(carStoppedByPunch(car,s.time));
 assert.equal(carDamageEffects(car,s.time).filter(e=>e.type==='spark').length,6);
 assert.ok(!carStoppedByPunch(car,s.time+PUNCH_BRAKE+.01));
 assert.equal(beginSwing(p,s.time),false);tick(s,SWING_COOLDOWN);
 assert.equal(hit(),'car');assert.equal(car.damage.hits,2);tick(s,SWING_COOLDOWN);
 assert.equal(hit(),'break');assert.equal(car.damage.hits,CAR_BREAK_HITS);
 const blast=carDamageEffects(car,s.time+.12);
 assert.ok(blast.length<=60&&['blast','shard','spark','fire','smoke'].every(type=>blast.some(e=>e.type===type)));
 assert.ok(carDamageEffects(car,s.time+.6,false).every(e=>['smoke','core','fire'].includes(e.type)));
 const brokenAt=car.damage.at;s.signalTime=28;tick(s,1.5);
 assert.equal(car.p,-13.5);assert.equal(car.speed,0);assert.ok(follow.p<=car.p-7.3);
 assert.equal(hit(),'wreck');assert.equal(car.damage.at,brokenAt);
 tick(s,INCIDENT_TIME-2);assert.equal(car.p,-13.5);
 tick(s,45);
 assert.equal(s.incidents.length,0);assert.equal(car.damage.hits,CAR_BREAK_HITS);
 assert.equal(car.damage.at,brokenAt);assert.ok(carStoppedByPunch(car,s.time));
 assert.equal(car.p,-13.5);assert.ok(follow.p<=car.p-7.3);assert.equal(follow.speed,0);
 assert.deepEqual(carDamageEffects(car,s.time),[]);
 assert.equal(s.roadblocks.length,1);
 const barricades=[...roadBarricades(s)];
 assert.equal(barricades.length,2);
 const block=barricades[0],walk=newWalker({x:block.x,z:block.z-1.3,yaw:0});
 for(let i=0;i<30;i++)stepWalkTraffic(walk,s,0,1,.04);
 assert.ok(walk.z<block.z-.48);
 const other={...car,lane:1,offset:-5.6,p:-20,damage:null,speed:0};
 s.cars.push(other);s.signalTime=27;tick(s,3);
 assert.ok(other.p>car.p);
 trafficHold(s,true);tick(s,5);assert.equal(phaseOf(s).walk,true);
});
test('a wreck attracts nearby pedestrians, then police and a fire truck arrive and the flames subside',()=>{
 const s=newTraffic(),car={lane:0,axis:'ns',sign:1,offset:-2.7,p:-13.5,speed:0,damage:{hits:2,at:0}};
 s.cars=[car];s.held=true;
 s.people=Array.from({length:13},(_,i)=>{
  const x=-11.4+(i%3)*.36,z=-23+i*.71;
  return {path:{length:10,list:[{x,z,a:x,b:z+10,d:10,start:0,yaw:0}]},p:0,speed:1.3,layer:0,scale:1};
 });
 const p=newWalker({x:-.98,z:-12.1,yaw:-Math.PI/2,pitch:-.17});
 assert.ok(beginSwing(p,s.time));tick(s,.135);assert.equal(resolveSwing(p,s),'break');
 assert.equal(s.incidents.length,1);
 const scene=s.incidents[0];assert.ok(scene.watchers>=11&&scene.watchers<=22);assert.equal(incidentPhase(s.time-scene.at),'blast');
 assert.deepEqual(emergencyVehicles(s),[]);
 const watchers=s.people.filter(o=>o.watch);
 for(const o of watchers){
  assert.ok(canStand(o.watch.x,o.watch.z,.30));
  assert.ok(Math.abs(o.watch.x)>10.3&&Math.abs(o.watch.z)>9.3);
  assert.ok(Math.hypot(o.watch.x-scene.x,o.watch.z-scene.z)>6.6);
 }
 tick(s,5.5);
 assert.equal(incidentPhase(s.time-scene.at),'police');
 assert.ok(emergencyVehicles(s).find(o=>o.role==='police')?.arrived);
 assert.equal(emergencyVehicles(s).find(o=>o.role==='fire')?.arrived,false);
 tick(s,3.1);
 const fire=emergencyVehicles(s).find(o=>o.role==='fire');assert.ok(fire?.arrived);
 const crew=emergencyCrewPose(fire,s.time),water=hoseEffects(fire,s.time);
 assert.ok(crew&&Math.hypot(crew.x-fire.x,crew.z-fire.z)>1.25);
 assert.ok(water.length>10&&water.every(o=>o.type==='water'&&o.y>0));
 assert.equal(incidentPhase(s.time-scene.at),'suppression');
 assert.ok(watchers.some(o=>posedPedestrian(o,s.time).gathered));
 assert.ok(incidentLights(s,p).some(a=>!a.red));
 tick(s,8.0);
 assert.equal(incidentPhase(s.time-scene.at),'clear');assert.deepEqual(hoseEffects(fire,s.time),[]);
 assert.ok(carDamageEffects(car,s.time).every(e=>e.type==='smoke'));
 tick(s,7);
 assert.deepEqual(emergencyVehicles(s),[]);assert.ok(s.people.every(o=>!o.watch));
 for(const role of ['fire','police','ambulance']){
  const m=emergencyVehicleMesh(role),far=emergencyVehicleMesh(role,false),b=emergencyBeaconMesh(role),c=emergencyCrewMesh(role);
  assert.ok(m.data.length>far.data.length&&far.data.length>b.data.length);
  assert.ok([m,far,b,c].every(x=>x.data.length>0&&x.data.every(Number.isFinite)));
 }
});
test('both emergency vehicles can be damaged and destroyed without dispatching another incident',()=>{
 const s=newTraffic(),car={lane:0,axis:'ns',sign:1,offset:-2.7,p:-13.5,speed:0,damage:{hits:2,at:0}};
 s.held=true;s.people=[];s.cars=[car];
 const p=newWalker({x:-.98,z:-12.1,yaw:-Math.PI/2,pitch:-.17});
 const punch=()=>{assert.ok(beginSwing(p,s.time));tick(s,.135);return resolveSwing(p,s)};
 assert.equal(punch(),'break');tick(s,8.8);
 const i=s.incidents[0];
 for(const role of ['police','fire']){
  const a=emergencyVehicles(s).find(v=>v.role===role);assert.ok(a.arrived);
  if(role==='fire')assert.ok(hoseEffects(a,s.time).length>0);
  const dx=role==='fire'?-1:1;
  p.x=a.x+dx*1.50;p.z=a.z+.19;p.yaw=-dx*Math.PI/2;p.pitch=-.18;
  assert.equal(swingFocus(p,s)?.actor,a.actor);
  for(let hit=1;hit<=3;hit++){
   assert.equal(punch(),hit===3?'break':'car');
   assert.equal(a.actor.damage.hits,hit);tick(s,.61);
  }
  const after=emergencyVehicles(s).find(v=>v.role===role);
  assert.equal(after.actor,a.actor);assert.ok(after.wrecked&&after.stopped);
  assert.deepEqual([after.x,after.z],[a.x,a.z]);
  assert.ok(!beaconActive(after,s.time));assert.equal(emergencyCrewPose(after,s.time),null);
  assert.ok(carDamageEffects(after.actor,s.time,true,after).some(q=>q.type==='fire'||q.type==='core'));
  assert.equal(s.incidents.length,1);
 }
 assert.equal(incidentStatus(i,s.time),'interrupted');
 assert.deepEqual(hoseEffects(emergencyVehicles(s).find(a=>a.role==='fire'),s.time),[]);
 const snapshot=emergencyVehicles(s).map(a=>[a.role,a.x,a.z]);
 tick(s,INCIDENT_TIME+40);
 assert.equal(s.incidents.length,0);assert.equal(s.roadblocks.length,3);
 assert.deepEqual(emergencyVehicles(s).map(a=>[a.role,a.x,a.z]),snapshot);
 assert.ok(emergencyVehicles(s).every(a=>carDamageEffects(a.actor,s.time,true,a).length===0));
});
test('fast taps buffer two punches and wreck a car in under half a second',()=>{
 const s=newTraffic(),car={lane:0,axis:'ns',sign:1,offset:-2.7,p:-13.5,speed:0};
 s.cars=[car];s.people=[];
 const p=newWalker({x:-.98,z:-12.1,yaw:-Math.PI/2,pitch:-.17}),hits=[];
 for(let i=0;i<10;i++)queueSwing(p,s.time);
 assert.equal(p.swingQueued,2);
 for(let i=0;i<60;i++){
  stepTraffic(s,.01);
  const result=resolveSwing(p,s);if(result)hits.push([result,s.time]);
  drainSwing(p,s.time);
 }
 assert.deepEqual(hits.map(h=>h[0]),['car','car','break']);
 assert.ok(hits[2][1]<.50&&hits[1][1]-hits[0][1]>=SWING_COOLDOWN-.012);
 tick(s,.22);assert.equal(drainSwing(p,s.time),false);assert.equal(resolveSwing(p,s),null);
});
test('a traffic impact attracts a sidewalk crowd without making an ordinary crash a permanent closure',()=>{
 const {s,car,player}=crashFixture(0,-13.5);
 assert.equal(stepWalkTraffic(player,s,0,0,.055).impact?.car,car);
 const event=s.incidents[0];
 assert.equal(event.kind,'crash');assert.ok(event.watchers>=10);
 assert.equal(incidentStatus(event,s.time),'crashDispatch');assert.equal(s.roadblocks.length,0);
 const candidates=s.people.filter(o=>o.watch);
 for(const o of candidates){
  assert.ok(Math.abs(o.watch.x)>10.38&&Math.abs(o.watch.z)>9.31);
  assert.ok(candidates.every(q=>q===o||Math.hypot(o.watch.x-q.watch.x,o.watch.z-q.watch.z)>.80));
 }
 tick(s,12);
 assert.ok(s.people.filter(o=>posedPedestrian(o,s.time).gathered).length>=6);
 assert.equal(incidentStatus(event,s.time),'crashOnSite');
 assert.equal(s.roadblocks.length,0);assert.ok(car.p>-13);
});
test('punching a civilian calls police and an ambulance, with one dispatch for nearby repeated hits',()=>{
 const s=newTraffic();s.cars=[];
 const o={path:{length:7,list:[{x:25,z:-23.1,a:25,b:-16.1,d:7,start:0,yaw:0}]},p:0,speed:0,layer:0,scale:1};
 s.people=[o];
 const p=newWalker({x:25,z:-24,yaw:0});
 const hit=()=>{assert.ok(beginSwing(p,s.time));tick(s,.09);return resolveSwing(p,s)};
 assert.equal(hit(),'hit');
 assert.equal(s.incidents.length,1);const event=s.incidents[0];
 assert.equal(event.kind,'medical');assert.equal(incidentStatus(event,s.time),'medicalDispatch');
 tick(s,.15);assert.equal(hit(),'hit');assert.equal(s.incidents.length,1);
 tick(s,7.7);
 const units=emergencyVehicles(s);
 assert.deepEqual(units.map(u=>u.role),['police','ambulance']);
 assert.ok(units.every(u=>u.arrived&&emergencyCrewPose(u,s.time)));
 assert.equal(incidentStatus(event,s.time),'stretcherOut');
 assert.equal(s.roadblocks.length,0);assert.ok(incidentLights(s,p,true,units).every(l=>l.red));
});
test('police officers and firefighters use the same hit reactions, and a fallen firefighter drops the hose',()=>{
 const s=newTraffic(),car={lane:0,axis:'ns',sign:1,offset:-2.7,p:-13.5,speed:0,damage:{hits:2,at:0}};
 s.cars=[car];s.people=[];
 const p=newWalker({x:-.98,z:-12.1,yaw:-Math.PI/2,pitch:-.17});
 assert.ok(beginSwing(p,s.time));tick(s,.09);assert.equal(resolveSwing(p,s),'break');tick(s,8.8);
 for(const role of ['police','fire']){
  const a=emergencyVehicles(s).find(v=>v.role===role),person=emergencyCrewPose(a,s.time);
  assert.ok(person);if(role==='fire')assert.ok(hoseEffects(a,s.time).length>0);
  const side=Math.sign(person.x-a.x);
  p.x=person.x+side*1.02;p.z=person.z;p.yaw=-side*Math.PI/2;p.pitch=-.17;
  assert.equal(swingFocus(p,s)?.actor,person.actor);
  assert.ok(beginSwing(p,s.time));tick(s,.09);assert.equal(resolveSwing(p,s),'hit');
  tick(s,.33);
  const fallen=emergencyCrewPose(a,s.time);
  assert.ok(fallen.tilt< -1.4&&pedestrianRig(fallen.actor,0,true,0,fallen).tilt< -1.4);
  assert.equal(a.actor.damage,undefined);
  if(role==='fire'){
   assert.equal(incidentStatus(a.incident,s.time),'crewDown');
   assert.deepEqual(hoseEffects(a,s.time),[]);
  }
  tick(s,1.31);assert.ok(emergencyCrewPose(a,s.time).angry);
  if(role==='fire')assert.ok(hoseEffects(a,s.time).length>0);
 }
 assert.ok(s.incidents.some(i=>i.kind==='medical'&&i.teams.ambulance));
});
test('punches respect reach, face direction, building walls, and cars between the avatar and pedestrians',()=>{
 const s=newTraffic(),car={lane:4,axis:'ew',sign:1,offset:0,p:1,speed:0};
 const standing=(x,z)=>({path:{length:1,list:[{x,z,a:x,b:z+1,d:1,start:0,yaw:0}]},onCross:false,p:0,layer:0});
 s.cars=[car];s.people=[standing(0,-.56)];
 const p=newWalker({x:0,z:1.55,yaw:Math.PI,pitch:0});
 assert.equal(swingFocus(p,s)?.actor,car);
 s.people=[standing(0,1.24)];assert.equal(swingFocus(p,s)?.actor,s.people[0]);
 s.people=[];p.yaw=0;assert.equal(swingFocus(p,s),null);
 p.yaw=Math.PI;p.z=3.6;assert.equal(swingFocus(p,s),null);
 // Place a fixture on the other side of the solid face of NEON CORNER.
 p.x=13.52;p.z=17;p.yaw=Math.PI/2;s.cars=[{...car,axis:'ns',offset:15.4,p:17}];
 assert.equal(swingFocus(p,s),null);
});
test('higher car damage changes the geometry without mutating the shared original',()=>{
 const data=carMesh(false,false).data,copy=data.slice();
 const dent=damagedCarMesh(data,false,1).data,wreck=damagedCarMesh(data,false,3).data;
 assert.deepEqual(data,copy);assert.equal(wreck.length,data.length);assert.ok(wreck.every(Number.isFinite));
 const delta=model=>model.reduce((sum,v,i)=>i%VERTEX_FLOATS<3?sum+Math.abs(v-data[i]):sum,0);
 assert.ok(delta(wreck)>delta(dent)*2);assert.ok(delta(dent)>3);
 for(const kind of ['spark','smoke'])assert.ok(carDamageParticleMesh(kind).data.every(Number.isFinite));
 const truck=emergencyVehicleMesh('fire').data,trucks=damagedCarMesh(truck,true,3,false,true).data;
 assert.ok(truck.some((x,i)=>i%VERTEX_FLOATS===0&&x>.93&&truck[i+1]>1.35&&x-trucks[i]>.085),'upper shutters buckle too');
});
test('Canvas fallback clips near faces, caps pixel work and renders the same camera',()=>{
 const near=clipWalkFace([[-1,1,1,0,0],[1,1,1,1,0],[1,-1,-1,1,1],[-1,-1,-1,0,1]]);
 assert.equal(near.length,4);
 assert.ok(near.every(v=>v[2]>0&&v.every(Number.isFinite)));
 assert.ok(near.some(v=>v[4]>0&&v[4]<1));
 for(const [w,h] of [[1920,1080],[320,640],[1440,3040]])assert.ok(walkSoftwareSize(w,h).reduce((a,b)=>a*b)<=260000);
 let frame,atlas=new Uint8ClampedArray(WALK_ATLAS_SIZE*WALK_ATLAS_SIZE*4).fill(255);
 const noop=()=>{},gradient=()=>({addColorStop:noop});
 const at=new Proxy({getImageData:()=>({data:atlas}),createLinearGradient:gradient},{get:(o,k)=>o[k]??noop});
 const g={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:x=>{frame=Buffer.from(x.data)}};
 const view={width:180,height:96,getContext:()=>g,ownerDocument:{createElement:()=>({getContext:()=>at})}};
 const render=createSoftwareRenderer(view),p=newWalker(),s=newTraffic();
 render(p,s,0,false);
 const night=frame;assert.ok(new Set(new Uint32Array(night.buffer,night.byteOffset,night.length/4)).size>70);
 render(p,s,1,false);assert.notDeepEqual(frame,night);
 p.yaw+=1.3;render(p,s,0,false);assert.notDeepEqual(frame,night);
 const q=newWalker({x:-1.03,z:-10.35,yaw:Math.atan2(-1.67,-3.15),pitch:-.235});
 const car={axis:'ns',p:-13.5,offset:-2.7,sign:1,color:'#6798b9'};s.cars=[car];s.people=[];
 render(q,s,1,false);const before=frame;
 car.damage={at:0,hits:CAR_BREAK_HITS,x:-1.8,z:-11.6,nx:1,nz:0};s.time=.19;
 render(q,s,1,true);assert.notDeepEqual(frame,before);
 const kind='medical',roles=['police','ambulance'];
 s.cars=[];s.incidents=[{x:-2.7,z:-13,axis:'ns',sign:1,offset:-2.7,yaw:0,kind,at:0,teams:Object.fromEntries(roles.map(role=>
  [role,{role,van:role!=='police',axis:'ns',crew:{crewRole:role,scale:1}}]))}];
 s.time=9;
 const approach=newWalker({x:0,z:-27,yaw:0,pitch:-.10});
 assert.equal(emergencyVehicles(s).filter(a=>beaconActive(a,s.time,false)).length,2);
 assert.doesNotThrow(()=>render(approach,s,.62,false)); // Must paint visible, flashing responder geometry.

});
test('wide screens preserve proportions and WebGL confines the reflection to a scaled first pass',()=>{
 assert.equal(verticalTan(16/9)*(16/9),1.12);assert.ok(verticalTan(932/370)*(932/370)<1.13);
 const calls=[],sizes=[],uniforms=[],grad=()=>({addColorStop(){}});
 let target=null,texUnit=0,id=0;const tags=new Map();
 const g=new Proxy({
  getShaderPrecisionFormat:()=>({precision:1}),getShaderParameter:()=>true,getProgramParameter:()=>true,
  getUniformLocation:(_p,n)=>n,getAttribLocation:(_p,n)=>['aPosition','aColor','aUv','aFlags','aNormal','aPoint'].indexOf(n)%5,
  bindFramebuffer:(_type,f)=>{target=f},viewport:(_x,_y,w,h)=>sizes.push([w,h]),
  checkFramebufferStatus:()=>g.FRAMEBUFFER_COMPLETE,
  activeTexture:n=>{texUnit=n},drawArrays:()=>calls.push(target),
  uniform1i:(n,v)=>{if(n==='uReflection')uniforms.push([target,v,texUnit])},
 },{get:(obj,k)=>obj[k]??(String(k).startsWith('create')?()=>({id:++id}):String(k).toUpperCase()===k?(tags.has(k)?tags.get(k):tags.set(k,tags.size).get(k)):()=>{})});
 const a=new Proxy({createLinearGradient:grad},{get:(o,k)=>o[k]??(()=>{})});
 const canvas={width:1200,height:560,getContext:()=>g,ownerDocument:{createElement:()=>({getContext:()=>a})}};
 const draw=createWalkRenderer(canvas),p=newWalker(),s=newTraffic();
 draw(p,s,0,true);
 assert.deepEqual(sizes,[[512,239],[1200,560]]);
 assert.ok(calls.some(t=>t!==null)&&calls.at(-1)===null);
 assert.deepEqual(uniforms.map(([t,v])=>[t!==null,v]),[[true,0],[false,1]]);
 sizes.length=0;draw(p,s,1,true);assert.deepEqual(sizes,[[1200,560]]);
 canvas.width=520;canvas.height=650;sizes.length=0;
 draw(newWalker({x:-103,z:29,yaw:-Math.PI/2,pitch:.05}),s,0,true);
 assert.deepEqual(sizes,[[177,221],[520,650]],'bounded portrait reflections also reach western backstreets');
 canvas.width=1200;canvas.height=560;

 const q=newWalker({x:-1.03,z:-10.35,yaw:Math.atan2(-1.67,-3.15),pitch:-.235});
 const car={axis:'ns',p:-13.5,offset:-2.7,sign:1,color:'#6798b9'};s.cars=[car];s.people=[];
 calls.length=0;draw(q,s,1,true);const before=calls.length;
 car.damage={at:0,hits:CAR_BREAK_HITS,x:-1.8,z:-11.6,nx:1,nz:0};s.time=.19;
 calls.length=0;draw(q,s,1,true);assert.ok(calls.length>=before+12);
});
test('Worker and observation link serve the separate walk without replacing the diorama',()=>{
 const read=x=>readFileSync(new URL('../'+x,import.meta.url),'utf8');
 const html=read('shibuya.html'),worker=read('worker.js'),legacyRules=JSON.parse(read('tests/fixtures/legacy-worker-module-rules.json'));
 assert.match(html,/href="\/shibuya\/walk">一人称で歩く/);
 assert.match(html,/id="street"/);
 assert.match(worker,/url\.pathname==='\/shibuya\/walk'/);
 for(const p of ['input','world','mesh','render','software'])assert.ok(legacyRules.some(r=>r.globs.includes('**/shibuya-walk-'+p+'.mjs')));
 assert.match(worker,/'\/shibuya-walk-input\.mjs':\[walkInput/);
 assert.match(read('shibuya-walk.html'),/id="fullScreen"/);
 assert.match(read('shibuya-walk.html'),/href="\/shibuya\/walk.webmanifest"/);
 assert.match(worker,/start_url:'\/shibuya\/walk',scope:'\/shibuya\/',display:'standalone'/);
 assert.ok(readFileSync(new URL('../shibuya-media/street-surfaces.webp',import.meta.url)).length<50000);
});
