import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newTraffic,newWalker,START,stepTraffic,stepWalkTraffic,beginSwing,resolveSwing,posedPedestrian,
 emergencyVehicles,emergencyCrewPose,visibleEmergencyCrews,canStand,rescueStretchers,stretcherHandlePose,incidentStatus,nearbyPatient,swingFocus,
 PATIENT_FLOOR_TIME,PATIENT_MAX_WAIT,CUSTODY_TIME,STREET_STAMINA,playerCanPunch} from '../shibuya-walk-world.mjs';

const step=1/30, makePerson=(x,z)=>({path:{length:8,list:[{x,z,a:x,b:z+8,d:8,start:0,yaw:0}]},p:0,speed:0,layer:0,scale:1});
function fixture(crowd=false){
 const s=newTraffic(),o=makePerson(25,-23.1),p=newWalker({x:25,z:-24,yaw:0});
 s.cars=[];s.people=[o];
 if(crowd)for(let i=0;i<8;i++)s.people.push(makePerson(25+i*.64,-27.8+(i%2)*.88));
 return {s,p,o};
}
function strike(s,p){
 assert.ok(beginSwing(p,s.time));
 for(let i=0;i<3;i++)stepTraffic(s,step);
 return resolveSwing(p,s);
}
test('ambulance crew wait for a prone patient, lift them, and depart with them',()=>{
 const {s,p,o}=fixture();
 assert.equal(strike(s,p),'hit');
 const incident=s.incidents[0],stages=new Set(),origin=o.injury.at;
 let hasLift=false,loaded=false,departedDistance=0;
 for(let j=0;j<1400;j++){
  stepTraffic(s,step);
  const task=incident.rescue,patient=posedPedestrian(o,s.time);
  stages.add(task.stage);
  if(s.time-origin>1&&s.time-origin<PATIENT_FLOOR_TIME){
   assert.ok(patient.injured&&patient.tilt< -1.4);
   assert.ok(nearbyPatient(s,p));
  }
  if(task.stage==='transport'){
   const [cart]=rescueStretchers(s);
   assert.ok(cart&&cart.patient===o&&patient.lift>.7);
   assert.ok(Math.hypot(patient.x-cart.x,patient.z-cart.z)<.80);
   const fx=Math.sin(patient.yaw),fz=Math.cos(patient.yaw);
   const bedAlong=(x,z)=>(x-cart.x)*Math.sin(cart.yaw)+(z-cart.z)*Math.cos(cart.yaw);
   assert.ok(bedAlong(patient.x,patient.z)<-.73); // heels at the rear rail
   const shoulders=bedAlong(patient.x-fx*1.30,patient.z-fz*1.30);
   assert.ok(shoulders>.46&&shoulders<.62); // upper body lies on the deck
   hasLift=true;
  }
  if(task.stage==='departing'){
   assert.ok(o.injury.loaded&&o.streetHidden&&!rescueStretchers(s).length);
   loaded=true;departedDistance=Math.max(departedDistance,incident.teams.ambulance.departure.d);
  }
 }
 assert.equal(incidentStatus(incident,s.time),'patientTransferred');
 assert.ok(['approach','loading','transport','boarding','departing','departed'].every(k=>stages.has(k)));
 assert.ok(hasLift&&loaded&&departedDistance>22);
});
test('a knocked-out patient without available ambulance recovers only after the hold',()=>{
 const {s,p,o}=fixture();
 assert.equal(strike(s,p),'hit');
 s.incidents=[]; // No unit can reach this case.
 for(let i=0;i<PATIENT_FLOOR_TIME*30;i++)stepTraffic(s,step);
 assert.ok(posedPedestrian(o,s.time).tilt< -1.4);
 for(let i=0;i<PATIENT_MAX_WAIT*30;i++)stepTraffic(s,step);
 assert.ok(!o.injury&&!posedPedestrian(o,s.time).tilt);
});
test('the officer actually chases and arrests, input is disabled and the city persists on release',()=>{
 const {s,p}=fixture();
 assert.equal(strike(s,p),'hit');
 let firstReach,previous,speedPeak=0,sawChase=false;
 for(let j=0;j<26*30&&!p.custody;j++){
  stepWalkTraffic(p,s,0,0,step);
  const police=emergencyVehicles(s).find(a=>a.role==='police'),who=police&&emergencyCrewPose(police,s.time);
  firstReach??=who?.actor.action?.at;
  sawChase||=who?.encounter==='arrest'&&Math.hypot(who.x-police.x,who.z-police.z)>4;
  if(previous&&who?.encounter==='arrest')speedPeak=Math.max(speedPeak,Math.hypot(who.x-previous.x,who.z-previous.z)/step);
  previous=who?.encounter==='arrest'?who:null;
 }
 assert.ok(sawChase&&p.custody&&speedPeak>2.55&&speedPeak<=2.73);
 const arrested=p.custody.at;
 assert.ok(arrested-firstReach>=2.15);
 assert.ok(!playerCanPunch(p,s.time)&&!beginSwing(p,s.time));
 const x=p.x,z=p.z;
 stepWalkTraffic(p,s,1,1,.05,true);assert.deepEqual([p.x,p.z],[x,z]);
 while(s.time-arrested<CUSTODY_TIME+.05)stepWalkTraffic(p,s,0,0,step);
 assert.equal(p.custody,null);assert.equal(s.wanted,null);assert.equal(p.stamina,STREET_STAMINA);
 assert.deepEqual([p.x,p.z],[START.x,START.z]);assert.ok(s.incidents.length>0);
});
test('a punch interrupts an impending arrest, and a civilian counter actually costs player stamina',()=>{
 const {s,p}=fixture();
 assert.equal(strike(s,p),'hit');
 for(let j=0;j<24*30&&!p.arrestProgress;j++)stepWalkTraffic(p,s,0,0,step);
 const police=emergencyVehicles(s).find(a=>a.role==='police'),who=emergencyCrewPose(police,s.time);
 assert.ok(who&&p.arrestProgress>0);
 p.yaw=Math.atan2(who.x-p.x,who.z-p.z);p.pitch=0;
 assert.equal(swingFocus(p,s)?.actor,who.actor);
 assert.equal(strike(s,p),'hit');
 assert.equal(who.actor.action,null);
 for(let j=0;j<17;j++)stepWalkTraffic(p,s,0,0,step);
 assert.ok(!p.custody&&p.arrestProgress===0);

 const crowd=fixture(true);
 assert.equal(strike(crowd.s,crowd.p),'hit');
 let windupAt=Infinity,firstHit=Infinity,closestRivals=0;
 for(let j=0;j<180;j++){
  stepWalkTraffic(crowd.p,crowd.s,0,0,step);
  for(const o of crowd.s.people)if(o.action?.kind==='counter')windupAt=Math.min(windupAt,o.action.at);
  if(crowd.p.streetHit)firstHit=Math.min(firstHit,crowd.p.streetHit.at);
  closestRivals=Math.max(closestRivals,crowd.s.people.filter(o=>o.streetPose?.encounter==='counter').length);
 }
 assert.ok(Number.isFinite(firstHit)&&firstHit-windupAt>=.84);
 assert.equal(closestRivals,2);
 assert.ok(crowd.p.stamina>=STREET_STAMINA-3&&crowd.p.stamina<STREET_STAMINA);
 const rival=crowd.s.people.find(o=>o.streetPose?.encounter==='counter'&&
  Math.hypot(o.streetPose.x-crowd.p.x,o.streetPose.z-crowd.p.z)<1.8);
 assert.ok(rival);
 crowd.p.streetHit=null;
 crowd.p.yaw=Math.atan2(rival.streetPose.x-crowd.p.x,rival.streetPose.z-crowd.p.z);
 assert.equal(strike(crowd.s,crowd.p),'hit');
});
test('the stronger punch can intercept at two metres and pushes the target back by about a metre',()=>{
 const {s,p}=fixture(),o=makePerson(25,-22);
 s.people=[o];
 assert.equal(p.stamina,8);
 assert.equal(swingFocus(p,s)?.actor,o);
 assert.equal(strike(s,p),'hit');
 assert.ok(o.recoil.z>=1&&o.injury);
 for(let j=0;j<18;j++)stepWalkTraffic(p,s,0,0,step);
 const fallen=posedPedestrian(o,s.time);
 assert.ok(fallen.z>-21.08&&fallen.tilt< -1.4);
 assert.equal(swingFocus(p,s),null);
});


test('medic exits on the free side when the usual exit faces a building, and renders without the van',()=>{
 const {s,p}=fixture();
 assert.equal(strike(s,p),'hit');
 const i=s.incidents[0],ambulance=i.teams.ambulance;
 i.x=52;i.z=-25;i.yaw=0;i.axis='ns';ambulance.axis='ns';
 ambulance.parked={x:46.6,z:-25,at:0};
 s.time=4;
 assert.equal(canStand(ambulance.parked.x+2.17,ambulance.parked.z,.22),false);
 const van=emergencyVehicles(s).find(a=>a.role==='ambulance');
 const medic=emergencyCrewPose(van,s.time);
 assert.ok(medic&&medic.x<van.x-1);
 assert.equal(ambulance.crew.medicExit.side,-1);
 const cutoff=van.x-.85,visible=a=>a.x<cutoff;
 assert.equal(visible(van),false);
 assert.ok(visibleEmergencyCrews([van],s.time,visible).some(({who})=>who.actor===ambulance.crew));
 for(let j=0;j<15;j++)stepTraffic(s,step);
 const registered=s.street.bodies.get(ambulance.crew);
 assert.ok(registered&&canStand(registered.x,registered.z,.20));
});


test('a stretcher does not roll while the medic is nearby but off its handle',()=>{
 const {s,p}=fixture();
 assert.equal(strike(s,p),'hit');
 const i=s.incidents[0],actor=i.teams.ambulance.crew;
 let sawRoll=false;
 for(let j=0;j<600;j++){
  const old=i.rescue.cart&&{...i.rescue.cart};
  stepTraffic(s,step);
  if(old&&i.rescue.stage==='approach'&&Math.hypot(i.rescue.cart.x-old.x,i.rescue.cart.z-old.z)>1e-4){sawRoll=true;break}
 }
 assert.ok(sawRoll);
 const cart=i.rescue.cart,handle=stretcherHandlePose(cart);
 const units=emergencyVehicles(s),visibleMarker=pos=>pos.x===cart.x&&pos.z===cart.z;
 assert.equal(visibleMarker(actor.streetPose),false);
 assert.ok(visibleEmergencyCrews(units,s.time,visibleMarker).some(({who})=>who.actor===actor));
 actor.streetPose={x:handle.x+Math.cos(handle.yaw)*.65,z:handle.z-Math.sin(handle.yaw)*.65,yaw:handle.yaw};
 assert.ok(canStand(actor.streetPose.x,actor.streetPose.z,.25));
 const before={...cart};
 stepTraffic(s,step);
 assert.deepEqual(i.rescue.cart,before);
 let resumed=false;
 for(let j=0;j<180;j++){
  stepTraffic(s,step);
  if(Math.hypot(i.rescue.cart.x-before.x,i.rescue.cart.z-before.z)>1e-4){resumed=true;break}
 }
 assert.ok(resumed);
});
