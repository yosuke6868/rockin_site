import {test} from 'node:test';
import assert from 'node:assert/strict';
import {carPose,newTraffic,newWalker,beginSwing,resolveSwing,stepTraffic,stepWalkTraffic,emergencyVehicles,emergencyCrewPose,emergencyCrewPoses,RIOT_SQUAD_SIZE,riotDoorsOpen,
 incidentStatus,hoseEffects,wantedLevel,ELECTION_STAND} from '../shibuya-walk-world.mjs';
import {promoTruckMesh,emergencyVehicleMesh,emergencyCrewMesh,VERTEX_FLOATS} from '../shibuya-walk-mesh.mjs';
import {streetSources,streetMix,createStreetSpeakers} from '../shibuya-walk-street-audio.mjs';

const dt=1/30;
const actor=()=>({path:{length:7,list:[{x:25,z:-23.1,a:25,b:-16.1,d:7,start:0,yaw:0}]},p:0,speed:0,layer:0,scale:1});
test('different offenses bring two spaced waves, with no extra wave for repeated hits or waiting',()=>{
 const s=newTraffic(),p=newWalker({x:25,z:-24,yaw:0});
 s.cars=[];
 const walk=(n)=>{for(let i=0;i<n;i++)stepWalkTraffic(p,s,0,0,dt)};
 const hit=o=>{
  s.people=[o];
  assert.ok(beginSwing(p,s.time));
  for(let i=0;i<3;i++)stepTraffic(s,dt);
  assert.equal(resolveSwing(p,s),'hit');
  walk(6);
 };
 const one=actor();
 hit(one);hit(one);
 const waves=()=>s.incidents.filter(i=>i.kind==='reinforcement');
 assert.equal(wantedLevel(s),1);assert.equal(waves().length,0);
 hit(actor());hit(actor());
 assert.equal(wantedLevel(s),2);assert.equal(waves().length,1);
 hit(actor());hit(actor());hit(actor());
 assert.equal(wantedLevel(s),3);assert.equal(waves().length,1);
 walk(425);
 assert.equal(waves().length,2);
 assert.ok(waves()[1].at-waves()[0].at>=3.6);
 assert.ok(waves().every(i=>incidentStatus(i,s.time)==='riotOnSite'));
 const units=emergencyVehicles(s).filter(a=>a.role==='riot');
 assert.equal(units.length,2);
 assert.ok(units.every(a=>emergencyCrewPoses(a,s.time).some(c=>!c.exiting)));
 assert.ok(units.some(a=>emergencyCrewPoses(a,s.time).some(c=>c.encounter==='arrest'||c.encounter==='counter'))||p.custody||p.releasedAt);
 assert.ok(Math.hypot(units[0].x-units[1].x,units[0].z-units[1].z)>6);
 for(let i=0;i<35*30;i++)stepTraffic(s,dt);
 assert.equal(wantedLevel(s),0);assert.equal(waves().length,0);
});
test('one distinct truck rides the traffic queue with actual local attenuation and a visible livery',()=>{
 const s=newTraffic(),trucks=s.cars.filter(c=>c.promo);
 assert.equal(trucks.length,1);
 const [o]=trucks,near=carPose(o),far={x:-130,z:100,yaw:0};
 assert.equal(streetSources(s,far).truck.gain,0);
 assert.equal(streetSources(s,{...near,yaw:0}).truck.gain,.83);
 assert.ok(streetMix({x:0,z:0,yaw:0},{x:10,z:0},25).pan>.5);
 assert.ok(streetMix({x:0,z:0,yaw:Math.PI},{x:10,z:0},25).pan<-.5);
 const at=o.p;
 for(let i=0;i<4*30;i++)stepTraffic(s,dt);
 assert.ok(o.p>at&&o.p<=-14.5);
 s.signalTime=44;
 for(let i=0;i<3*30;i++)stepTraffic(s,dt);
 assert.ok(o.p>-14.5);
 o.damage={hits:3,at:s.time};
 assert.equal(streetSources(s,near).truck,null);
 const nearMesh=promoTruckMesh(),farMesh=promoTruckMesh(false);
 assert.ok(nearMesh.data.length>farMesh.data.length&&farMesh.data.length>0);
 assert.ok(nearMesh.data.some((n,i)=>i%VERTEX_FLOATS===1&&n>2.7));
 for(const m of [nearMesh,farMesh,emergencyVehicleMesh('riot'),emergencyCrewMesh('riot')])assert.ok(m.data.every(Number.isFinite));
});
test('the fire crew dismounts and briskly approaches along the shoulder while actively putting out the fire',()=>{
 const s=newTraffic(),p=newWalker({x:-.98,z:-12.1,yaw:-Math.PI/2,pitch:-.17});
 s.people=[];s.cars=[{lane:0,axis:'ns',sign:1,offset:-2.7,p:-13.5,speed:0,damage:{hits:2,at:0}}];
 const wait=secs=>{for(let i=0;i<secs/dt;i++)stepTraffic(s,dt)};
 assert.ok(beginSwing(p,s.time));wait(.1);assert.equal(resolveSwing(p,s),'break');
 const engine=()=>emergencyVehicles(s).find(a=>a.role==='fire');
 wait(8.20);
 const first=emergencyCrewPose(engine(),s.time);
 wait(1.60);
 const truck=engine(),later=emergencyCrewPose(truck,s.time);
 assert.ok(first.z-later.z>2.7&&Math.abs(first.x-later.x)<1.2);
 assert.ok(hoseEffects(truck,s.time).length>0&&s.incidents[0].kind==='wreck');
});
test('the station speech and crossing cues have separate audible areas and the chirp follows the light',()=>{
 const s=newTraffic(),atStand={...ELECTION_STAND,yaw:0},atSignal={x:11.35,z:-10.25,yaw:0};
 assert.equal(streetSources(s,atStand).election.gain,.72);
 assert.equal(streetSources(s,{...atStand,z:atStand.z+16}).election.gain,0);
 assert.ok(streetSources(s,atSignal).crossing.gain>.15);
 s.signalTime=29;
 assert.equal(streetSources(s,atSignal).crossing,null);
 const p=newWalker({...ELECTION_STAND,z:ELECTION_STAND.z-2,yaw:0});
 for(let j=0;j<25;j++)stepWalkTraffic(p,s,0,1,dt);
 assert.ok(p.z<ELECTION_STAND.z-.63&&p.z>ELECTION_STAND.z-1.3);
});
test('the actual playback controller only starts local song and speech, stops away and honors mute',async()=>{
 const starts=[],stops=[],files=[];
 const param=()=>({value:0,setTargetAtTime(){}});
 const ctx={currentTime:0,destination:{},createGain:()=>({gain:param(),connect(){return this}}),
  createBiquadFilter:()=>({frequency:param(),connect(){return this}}),
  createBuffer:(_c,length,rate)=>({length,rate,copyToChannel(_data) {}}),
  decodeAudioData:async n=>({length:n,sampleRate:1000,getChannelData:()=>new Float32Array(n)}),
  createBufferSource:()=>({connect(){},start(){starts.push(this.buffer.length)},stop(){stops.push(this.buffer.length)}})};
 const fetchAudio=async url=>{
  files.push(url);return {ok:true,arrayBuffer:async()=>url.includes('truck')?4700:17600};
 };
 const events=createStreetSpeakers(ctx,fetchAudio);
 const s=newTraffic();s.signalTime=29;
 const truck=s.cars.find(c=>c.promo);
 truck.p=-45;
 const wait=()=>new Promise(resolve=>setImmediate(resolve));
 events(s,{x:-115,z:90,yaw:0},true);await wait();
 assert.deepEqual(starts,[]);
 events(s,{...carPose(truck),yaw:0},true);await wait();
 assert.deepEqual(starts,[6350]);
 events(s,{x:-115,z:90,yaw:0},true);
 assert.deepEqual(stops,[6350]);
 events(s,{...ELECTION_STAND,yaw:0},true);await wait();
 assert.deepEqual(starts.sort((a,b)=>a-b),[6350,21800]);
 events(s,{...ELECTION_STAND,yaw:0},false);
 assert.equal(stops.at(-1),21800);
 assert.ok(files.every(x=>x.startsWith('/shibuya/')));
});


test('riot van opens only after arrival and deploys twenty independent officers through the rear',()=>{
 const s=newTraffic(),p=newWalker({x:25,z:-24,yaw:0});
 s.cars=[];s.people=[];s.wanted={x:p.x,z:p.z,score:5,until:35,deployed:0};
 const deployTimes=new Map();
 let sawBoarding=false,sawPursuit=false,firstOpen=null;
 for(let i=0;i<560;i++){
  stepTraffic(s,dt,p);
  const van=emergencyVehicles(s).find(a=>a.role==='riot');
  if(!van)continue;
  const poses=emergencyCrewPoses(van,s.time);
  if(!van.arrived){assert.equal(riotDoorsOpen(van),false);assert.deepEqual(poses,[])}
  if(riotDoorsOpen(van)&&firstOpen===null)firstOpen=s.time;
  for(const who of poses){
   if(who.exiting){sawBoarding=true;assert.ok(who.exitPast>2.5)}
   if(who.encounter==='arrest'||who.encounter==='counter')sawPursuit=true;
   if(!who.exiting&&!deployTimes.has(who.actor))deployTimes.set(who.actor,s.time);
  }
 }
 assert.ok(sawBoarding&&sawPursuit);assert.ok(firstOpen>0);
 assert.equal(deployTimes.size,RIOT_SQUAD_SIZE);
 assert.ok(Math.max(...deployTimes.values())-Math.min(...deployTimes.values())>=3.3);
 const van=emergencyVehicles(s).find(a=>a.role==='riot');
 const foot=emergencyCrewPoses(van,s.time).filter(o=>!o.exiting);
 assert.equal(foot.length,20);
 for(const [i,a] of foot.entries())for(const b of foot.slice(i+1))
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.37);
 const closed=emergencyVehicleMesh('riot',true),open=emergencyVehicleMesh('riot',true,true);
 assert.notDeepEqual(closed.data,open.data);
 for(const m of [open,emergencyVehicleMesh('riot',false,true)])assert.ok(m.data.every(Number.isFinite));
});
