import {test} from 'node:test';
import assert from 'node:assert/strict';
import {beginSwing,resolveSwing,newTraffic,newWalker,stepTraffic,emergencyVehicles,emergencyCrewPose,policeVisibilityWarnings} from '../shibuya-walk-world.mjs';

test('ordinary police warn and visibly stage before starting a pursuit in Center Street',()=>{
 const p=newWalker({x:-104,z:29,yaw:-Math.PI/2}),s=newTraffic();
 s.people=[{path:{length:1,list:[{x:-104.9,z:29,a:-104.9,b:30,d:1,start:0,yaw:0}]},p:0,speed:0,layer:0,scale:1}];
 assert.ok(beginSwing(p,s.time));
 stepTraffic(s,.05,p);stepTraffic(s,.05,p);
 assert.equal(resolveSwing(p,s),'hit');
 let warning, first, chase;
 for(let k=0;k<170;k++){
  stepTraffic(s,.05,p);
  if(!warning&&policeVisibilityWarnings(s,p,.66).some(w=>w.role==='police'&&w.side==='rear'))warning=s.time;
  const u=emergencyVehicles(s).find(v=>v.role==='police');
  const o=u&&emergencyCrewPose(u,s.time);
  if(!o)continue;
  if(!first)first={at:s.time,d:Math.hypot(o.x-p.x,o.z-p.z)};
  if(!chase&&o.encounter==='arrest')chase=s.time;
 }
 assert.ok(warning&&warning<first.at-3);
 assert.ok(first.d>12);
 assert.ok(chase-first.at>=1.45);
});

test('a vehicle blocking an on-screen pursuer causes an ahead warning until the view clears',()=>{
 const p=newWalker({x:0,z:0,yaw:0,pitch:0}),s=newTraffic();
 const officer={crewRole:'police',streetPose:{x:0,z:20,yaw:Math.PI,encounter:'arrest'}};
 const unit={role:'police',axis:'ns',crew:officer,parked:{x:9,z:19,at:0}};
 s.time=9;s.wanted={until:20};
 s.incidents=[{x:0,z:0,at:0,yaw:0,axis:'ns',sign:1,offset:1,teams:{police:unit}}];
 assert.deepEqual(policeVisibilityWarnings(s,p,.66),[]);
 s.street={hit:()=>({body:{kind:'vehicle'}})};
 assert.deepEqual(policeVisibilityWarnings(s,p,.66),[{side:'ahead',role:'police',distance:20}]);
 assert.deepEqual(policeVisibilityWarnings(s,{...p,yaw:Math.PI},.66),[{side:'rear',role:'police',distance:20}]);
});
