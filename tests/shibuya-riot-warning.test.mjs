import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newWalker,newTraffic,stepTraffic,riotApproachWarnings,emergencyVehicles,emergencyCrewPoses} from '../shibuya-walk-world.mjs';

function setup(x,z){
 const p=newWalker({x,z,yaw:-.87,pitch:.03}),s=newTraffic();
 s.people=[];s.cars=[];
 s.wanted={x,z,score:6,deployed:0,reported:new Set(),until:30};
 return {s,p};
}
const tick=(s,p,to)=>{while(s.time<to-.01)stepTraffic(s,.05,p)};
test('both waves start unloading away from the player at the crossing and on Center Street',()=>{
 for(const [x,z] of [[0,0],[15,-17],[-75,29]]){
  const {s,p}=setup(x,z),dismounts=new Map();
  for(let i=0;i<280;i++){
   stepTraffic(s,.05,p);
   for(const u of emergencyVehicles(s)){
    const who=emergencyCrewPoses(u,s.time)[0];
    if(who&&!dismounts.has(u.incident.wave))dismounts.set(u.incident.wave,Math.hypot(who.x-p.x,who.z-p.z));
    for(const o of u.actor.squad)if(o.riotCleared)assert.ok(s.time-o.riotExitAt>=1.45);
   }
  }
  assert.equal(dismounts.size,2);
  assert.ok([...dismounts.values()].every(d=>d>16),JSON.stringify([...dismounts]));
 }
});
test('an offscreen second truck is flagged before its doors open, then the cue expires',()=>{
 const {s,p}=setup(0,0);
 tick(s,p,5.3);
 const second=emergencyVehicles(s).find(u=>u.incident.wave===1);
 assert.ok(second&&!second.arrived);
 assert.ok(riotApproachWarnings(s,p,.66).some(w=>w.side==='rear'));
 const yaw=Math.atan2(second.x-p.x,second.z-p.z);
 assert.ok(!riotApproachWarnings(s,{...p,yaw},.66).some(w=>Math.abs(w.distance-Math.hypot(second.x-p.x,second.z-p.z))<.001));
 assert.deepEqual(riotApproachWarnings(s,{...p,custody:{at:s.time}},.66),[]);
 tick(s,p,13.6);
 assert.deepEqual(riotApproachWarnings(s,p,.66),[]);
});
