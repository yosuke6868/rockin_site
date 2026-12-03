import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newTraffic,newWalker,stepTraffic,stepWalkTraffic,carPose,posedPedestrian,
 emergencyVehicles,emergencyCrewPose,VEHICLE_DIMENSIONS,vehicleType,CRASH_STOP,carStoppedByCrash} from '../shibuya-walk-world.mjs';

function pedestrian(x,z,endX=x,endZ=z+16,speed=0){
 const d=Math.hypot(endX-x,endZ-z);
 return {path:{length:d,list:[{x,z,a:endX,b:endZ,d,start:0,yaw:Math.atan2(endX-x,endZ-z)}]},p:0,layer:0,scale:1,speed};
}
function scene(axis='ns',x=-2.7,z=-12,at=0,kind='medical'){
 const roles=['police',kind==='wreck'?'fire':'ambulance'];
 return {axis,x,z,yaw:axis==='ns'?0:Math.PI/2,sign:1,offset:-2.7,at,kind,teams:Object.fromEntries(roles.map(role=>
  [role,{axis,role,van:role!=='police',crew:{crewRole:role,scale:1}}]))};
}
const car=(axis,p,offset,lane,van=false)=>({axis,sign:1,offset,lane,p,speed:0,van});
function overlaps(a,b){
 const dx=Math.abs(a.x-b.x),dz=Math.abs(a.z-b.z),eps=1e-4;
 if(a.r&&b.r)return Math.hypot(dx,dz)<a.r+b.r-eps;
 if(!a.r&&!b.r)return dx<a.w+b.w-eps&&dz<a.h+b.h-eps;
 const box=a.r?b:a;
 return Math.hypot(Math.max(0,dx-box.w),Math.max(0,dz-box.h))<(a.r||b.r)-eps;
}
function bodies(s){
 const cars=[...s.cars.map(o=>({...carPose(o),actor:o,role:'ordinary car'})),...emergencyVehicles(s)];
 const out=cars.map(a=>{
  const d=a.role==='fire'?{length:5.52,width:2.04}:a.role==='ambulance'?{length:5.46,width:1.98}:VEHICLE_DIMENSIONS[vehicleType(a.actor.van,a.actor.taxi)],ns=a.actor.axis==='ns';
  return {...a,r:0,w:(ns?d.width:d.length)/2,h:(ns?d.length:d.width)/2};
 });
 for(const o of s.people)if(!o.streetHidden)out.push({...posedPedestrian(o,s.time),r:.33*(o.scale??1),role:'civilian',actor:o});
 for(const a of cars)if(a.incident){const c=emergencyCrewPose(a,s.time);if(c)out.push({...c,r:.33,role:c.role+' crew'})}
 return out;
}
function assertSolid(s){
 const actors=bodies(s);
 for(let i=0;i<actors.length;i++)for(let j=i+1;j<actors.length;j++){
  const a=actors[i],b=actors[j];
  assert.ok(!overlaps(a,b),`${a.role} through ${b.role} at ${s.time.toFixed(3)}: (${a.x.toFixed(2)},${a.z.toFixed(2)}) (${b.x.toFixed(2)},${b.z.toFixed(2)})`);
 }
}
const steps=(s,n,inspect=()=>{})=>{for(let i=0;i<n;i++){stepTraffic(s,1/30);inspect(i)}};

test('cross-axis ordinary cars and a pedestrian are solid during a green phase',()=>{
 const s=newTraffic(),a=car('ns',-9,-2.7,0,true),b=car('ew',-8,0,4);
 a.speed=b.speed=11;s.cars=[a,b];s.people=[pedestrian(-2.7,5)];s.signalTime=28;
 steps(s,160,()=>assertSolid(s));
 assert.ok(a.p>0&&a.p<2.1); // stopped before the pedestrian
 assert.ok(b.p>8); // the perpendicular vehicle was able to clear
 s.people=[];steps(s,50,()=>assertSolid(s));assert.ok(a.p>6);
});

test('pedestrians steer around one another rather than swapping through the same footprint',()=>{
 const s=newTraffic(),a=pedestrian(25,-25,25,-17,1.5),b=pedestrian(25,-20,25,-30,1.5);
 s.cars=[];s.people=[a,b];let sideStep=false;
 steps(s,115,()=>{
  assertSolid(s);
  sideStep||=Math.abs(posedPedestrian(a,s.time).x-25)>.25;
 });
 assert.ok(sideStep);
 assert.ok(posedPedestrian(a,s.time).z>posedPedestrian(b,s.time).z+2);
});

test('responders queue behind solid traffic and another dispatched unit, then clear when space opens',()=>{
 const s=newTraffic(),a=car('ns',-26,-8.14,0,true),incident=scene(),second=scene('ns',-2.7,-11.7,.4);
 s.cars=[a];s.people=[];s.incidents=[incident,second];s.held=true;
 a.crashAt=0;
 steps(s,135,()=>assertSolid(s));
 const first=emergencyVehicles(s).find(u=>u.actor===incident.teams.police);
 assert.ok(first?.stopped&&!first.arrived);
 assert.ok(first.z<a.p-4);
 s.cars=[];steps(s,200,()=>assertSolid(s));
 const cars=emergencyVehicles(s);
 assert.ok(cars.find(u=>u.actor===incident.teams.police)?.arrived);
 assert.ok(cars.find(u=>u.actor===second.teams.police)?.stopped);
 assert.ok(cars.find(u=>u.actor===incident.teams.ambulance)?.arrived);
});

test('crew step out clear of all vehicle bodies and the moving civilian crowd',()=>{
 const s=newTraffic();s.incidents=[scene('ns',-2.7,-13,0,'wreck')];s.signalTime=15;
 const start=s.people.map(o=>o.gaitDistance);let maxCrew=0;
 steps(s,600,()=>{
  assertSolid(s);
  const n=emergencyVehicles(s).filter(a=>emergencyCrewPose(a,s.time)).length;
  maxCrew=Math.max(maxCrew,n);
 });
 const moving=s.people.filter((o,i)=>o.gaitDistance-start[i]>1.5).length;
 assert.equal(maxCrew,2);
 assert.ok(moving>36); // the city is not just frozen in place to avoid overlaps
});

test('the avatar cannot walk through a pedestrian and a moving responder still stops on impact',()=>{
 const s=newTraffic(),o=pedestrian(24,-20);
 s.people=[o];s.cars=[];
 const p=newWalker({x:24,z:-22,yaw:0});
 for(let i=0;i<24;i++)assert.equal(stepWalkTraffic(p,s,0,1,.04,true).impact,null);
 assert.ok(p.z>-21&&p.z<-20-.60);
 s.people=[];s.incidents=[scene('ns',-2.7,-13,s.time)];
 steps(s,58);
 const unit=emergencyVehicles(s).find(a=>a.role==='police');
 const d=VEHICLE_DIMENSIONS[0],q=newWalker({x:unit.x,z:unit.z+d.length/2+.48,yaw:Math.PI});
 const event=stepWalkTraffic(q,s,0,0,.055);
 assert.equal(event.impact?.car,unit.actor);
 assert.ok(carStoppedByCrash(unit.actor,s.time)&&CRASH_STOP>3);
 const stopped=emergencyVehicles(s).find(a=>a.actor===unit.actor);
 steps(s,10);
 assert.equal(emergencyVehicles(s).find(a=>a.actor===unit.actor).z,stopped.z);
});

test('an ambulance in a sustained queue near the scene stops short and lets the medic continue on foot',()=>{
 const s=newTraffic(),call=scene('ns',-2.7,-12),blocker=car('ns',-17,8.14,0,true);
 s.cars=[blocker];s.people=[];s.incidents=[call];s.held=true;
 let waited=false;
 steps(s,310,()=>{
  const vehicle=emergencyVehicles(s).find(a=>a.actor===call.teams.ambulance);
  waited||=Boolean(vehicle?.stopped&&!vehicle.arrived);
 });
 const van=emergencyVehicles(s).find(a=>a.actor===call.teams.ambulance);
 assert.ok(waited);assert.ok(van?.arrived&&van.actor.parked);
 assert.ok(van.z<blocker.p-4);
 assert.ok(emergencyCrewPose(van,s.time));
 assertSolid(s);
});
