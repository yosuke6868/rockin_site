import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {newTraffic,newWalker,stepWalkTraffic,stepTraffic,beginSwing,resolveSwing,swingFocus,carPose,electionSpeaker,emergencyVehicles,hoseEffects,canStand,visibleEmergencyCrews,startStreetFire} from '../shibuya-walk-world.mjs';
import {EVENT_VENUES,STREET_EVENT_TYPES,streetEventProps,localStreetPlan,eventVenue,startStreetEvent,advanceStreetEvent,streetEventActors,streetEventParticles,streetEventReport} from '../shibuya-walk-events.mjs';
import {createStreetDirector,DIRECTOR_FIRST,DIRECTOR_GAP} from '../shibuya-walk-director.mjs';
import {DIRECTOR_LIMITS,DirectorBudget,shibuyaDirectorResponse,streetDirectorOptions} from '../shibuya-director-api.mjs';
import {createWalkEditions} from '../shibuya-walk-editions.mjs';
import {STREET_CATALOG} from '../shibuya-scene-catalog.mjs';
import {streetPropsMesh} from '../shibuya-street-props.mjs';
import {billboardCue} from '../shibuya-walk-billboard.mjs';

const tick=(w,p,n,check=()=>{})=>{
 for(let i=0;i<n;i++){stepWalkTraffic(p,w,0,0,.05);advanceStreetEvent(w);check()}
};
for(const venue of Object.keys(EVENT_VENUES)){
 test('building fire shows smoke first -> engines -> hose in '+venue,()=>{
  const w=newTraffic(),p=newWalker(),s=startStreetEvent(w,{event:'fire',pace:'quick'},venue,'ai');
  assert.equal(s.source,'ai');assert.equal(s.phase,'smoke');assert.equal(w.incidents.length,0);
  tick(w,p,16);
  assert.ok(streetEventParticles(w).some(f=>f.type==='smoke'));assert.equal(w.incidents.length,0);
  let dispatched=false,water=false;
  tick(w,p,440,()=>{
   const engine=emergencyVehicles(w).find(v=>v.role==='fire');
   if(engine)dispatched=true;
   if(engine&&hoseEffects(engine,w.time).length)water=true;
  });
  assert.ok(dispatched);assert.ok(water);assert.match(streetEventReport(w),/消火活動/);
  tick(w,p,150);assert.equal(w.streetEvent,null);assert.deepEqual(streetEventParticles(w),[]);
 });
}
test('theft plays a pursuit on pavements and reports capture only after the pursuit finishes',()=>{
 for(const venue of Object.keys(EVENT_VENUES)){
  const w=newTraffic(),p=newWalker(),s=startStreetEvent(w,{event:'theft',pace:'quick'},venue);
  assert.match(streetEventReport(w),/追跡/);
  tick(w,p,107,()=>{
   for(const a of streetEventActors(w))assert.ok(canStand(a.x,a.z,.18));
  });
  assert.equal(s.phase,'chase');assert.deepEqual(streetEventActors(w).map(a=>a.role),['runner','police','victim']);
  tick(w,p,110);assert.equal(s.phase,'caught');assert.match(streetEventReport(w),/確保/);
  assert.ok(streetEventActors(w).slice(0,2).every(a=>a.gaitBlend===0));
  tick(w,p,240);assert.equal(w.streetEvent,null);
 }
});
test('live setup gathers local bystanders, plays, and clears without a response vehicle',()=>{
 const w=newTraffic(),p=newWalker(),s=startStreetEvent(w,{event:'live',pace:'gradual'},'station');
 assert.equal(s.phase,'setup');assert.equal(streetEventReport(w),null);
 const crowd=w.people.filter(o=>o.watch);
 assert.ok(crowd.length>=2&&crowd.length<=5&&crowd.every(o=>!o.watch.bold));
 tick(w,p,100);
 assert.equal(s.phase,'playing');assert.equal(streetEventActors(w).length,2);assert.match(streetEventReport(w),/ライブ/);
 assert.equal(emergencyVehicles(w).length,0);
 assert.equal(startStreetEvent(w,{event:'fire',pace:'quick'},'station'),null);
 tick(w,p,470);assert.equal(w.streetEvent,null);assert.equal(w.people.filter(o=>o.watch).length,0);
});

const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('director applies AI response once, waits between shows, and rotates locally when the response fails',async()=>{
 const w=newTraffic(),p=newWalker(),requests=[];
 let active=true;
 const director=createStreetDirector({isActive:()=>active,fetchScene:async(path,init)=>{
  requests.push([path,JSON.parse(init.body)]);
  return requests.length===1?Response.json({event:'live',pace:'quick',source:'ai'}):new Response(null,{status:503});
 }});
 director.tick(w,p,'day',false);assert.equal(requests.length,0);
 w.time=DIRECTOR_FIRST;active=false;director.tick(w,p,'night',true);
 assert.equal(requests.length,0);
 active=true;director.tick(w,p,'night',true);director.tick(w,p,'night',true);
 await flush();director.tick(w,p,'night',true);
 assert.equal(requests.length,1);assert.deepEqual(requests[0][1],{venue:'station',previous:null,light:'night',transit:true});
 assert.equal(w.streetEvent.type,'live');assert.equal(w.streetEvent.source,'ai');
 w.time+=30;advanceStreetEvent(w);director.tick(w,p,'night',true);assert.equal(requests.length,1);
 w.time=DIRECTOR_FIRST+DIRECTOR_GAP;director.tick(w,p,'night',true);await flush();director.tick(w,p,'night',true);
 assert.equal(w.streetEvent.type,'photo');assert.equal(w.streetEvent.source,'local');
 assert.equal(eventVenue({x:-23,z:28}),'center');
});

function budget(run){
 const db=new DatabaseSync(':memory:'),ctx={storage:{sql:{exec(query,...args){
  const statement=db.prepare(query);return query.startsWith('SELECT')?{toArray:()=>statement.all(...args)}:statement.run(...args);
 }},transactionSync(fn){db.exec('BEGIN');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}},waitUntil(){}};
 const env={SHIBUYA_DIRECTOR_AI:'on',AI:{run}};
 return ()=>new DirectorBudget(ctx,env);
}
const sample={venue:'station',light:'night',previous:null,transit:false};
test('AI deadline budget is durable, validates the plan, and does not retry a model refusal',async()=>{
 let tries=0;
 const create=budget(async(_model,input)=>{
  tries++;assert.equal(input.max_tokens,45);
  assert.equal(JSON.parse(input.messages[1].content).venue,'station');
  return {response:{event:'teleport',pace:'quick'}};
 });
 const invoke=()=>create().fetch(new Request('https://gate/director',{method:'POST',body:JSON.stringify({visitor:'a',input:sample})}));
 assert.equal((await (await invoke()).json()).source,'local');
 assert.equal((await (await invoke()).json()).source,'local');
 assert.equal(tries,1);
 const start=86400000*80,gate=create();
 for(let i=0;i<DIRECTOR_LIMITS.daily;i++)assert.equal(gate.reserve('p'+i,start),true);
 assert.equal(create().reserve('fresh',start+1000),false);
 assert.equal(create().reserve('fresh',start+86400000),true);
 for(let i=1;i<DIRECTOR_LIMITS.perVisitor;i++)assert.equal(gate.reserve('fresh',start+86400000+i*DIRECTOR_LIMITS.cooldown),true);
 assert.equal(gate.reserve('fresh',start+86400000+DIRECTOR_LIMITS.perVisitor*DIRECTOR_LIMITS.cooldown),false);
});
test('director HTTP accepts only short same-origin scene context',async()=>{
 const origin='https://walk.example',url=origin+'/api/shibuya/director';
 const req=(body,headers={Origin:origin,'Content-Type':'application/json'})=>new Request(url,{method:'POST',headers,body:JSON.stringify(body)});
 assert.equal((await shibuyaDirectorResponse(new Request(url),{})).status,405);
 assert.equal((await shibuyaDirectorResponse(req(sample,{Origin:'https://other.example'}),{})).status,403);
 assert.equal((await shibuyaDirectorResponse(req({...sample,venue:'injected'}),{})).status,400);
 assert.equal((await shibuyaDirectorResponse(req({...sample,noise:'a'.repeat(200)}),{})).status,400);
 assert.deepEqual(await (await shibuyaDirectorResponse(req(sample),{})).json(),{source:'local'});
});
test('the screen reports an actual event without playing unrelated recorded narration',()=>{
 const editions=createWalkEditions({now:()=>1000,synth:{getVoices:()=>[]}});
 const eventNews='駅前広場で消防隊が消火活動を行っています。';
 const cue=editions.resolve({...billboardCue(25),eventNews},true);
 assert.equal(cue.boardText,eventNews);assert.equal(cue.caption,eventNews);
 assert.equal(cue.voiceTrack,null);assert.equal(cue.spoken,null);
});


test('catalog contains exactly 20 different scenes and every scene reaches the shortlist',()=>{
 const seen=[],options=new Set();
 let previous=null;
 for(let i=0;i<20;i++){
  const input={venue:'station',previous,seen};
  const allowed=streetDirectorOptions(input);
  assert.ok(allowed.length>0&&allowed.length<=6);
  for(const id of allowed){assert.ok(!seen.includes(id));options.add(id)}
  const plan=localStreetPlan('station',previous,seen);
  assert.ok(allowed.includes(plan.event));
  seen.push(plan.event);previous=plan.event;
 }
 assert.equal(new Set(seen).size,20);
 assert.equal(options.size,20);
 assert.equal(STREET_EVENT_TYPES.length,20);
});

test('each additional scene has its own geometry, working choreography, and relevant bulletin',()=>{
 const shapes=new Set();
 for(const [type,definition] of Object.entries(STREET_CATALOG).filter(([,d])=>d.cast)){
  const visual=JSON.stringify(definition.props);
  assert.ok(!shapes.has(visual),type);shapes.add(visual);
  for(const venue of Object.keys(EVENT_VENUES)){
   const w=newTraffic(),event=startStreetEvent(w,{event:type,pace:'quick'},venue,'ai');
   assert.ok(event,type+'/'+venue);assert.equal(streetEventReport(w),null);
   const before=streetEventActors(w);
   for(let t=.25;t<9;t+=.25){
    w.time=t;advanceStreetEvent(w);
    const actors=streetEventActors(w);
    assert.equal(actors.length,definition.cast.length);
    assert.ok(actors.every(a=>canStand(a.x,a.z,.18)),type+'/'+venue);
   }
   assert.equal(event.phase,'playing');
   assert.notDeepEqual(streetEventActors(w),before);
   assert.ok(streetEventReport(w).includes(definition.report));
   for(const q of streetEventProps(event)){
    assert.ok(canStand(q.x,q.z,.14),type+'/'+venue+'/'+q.kind);
    const {data}=streetPropsMesh(q.kind);
    assert.ok(data.length>0&&data.every(Number.isFinite),q.kind);
   }
   w.time=40;advanceStreetEvent(w);assert.equal(w.streetEvent,null);
  }
 }
 assert.equal(shapes.size,17);
});

test('an officer on foot is visible even if the patrol car fails the view test',()=>{
 const w=newTraffic(),e=startStreetFire(w,{x:46,z:-25});
 e.teams.police.parked={x:40,z:-20,at:5.1};
 e.teams.police.crew.streetPose={x:43,z:-20,yaw:Math.PI/2};
 w.time=9;
 const units=emergencyVehicles(w),visible=a=>a.x>42&&a.z===-20;
 const vehicle=units.find(a=>a.role==='police');
 assert.ok(vehicle);assert.equal(visible(vehicle),false);
 const officer=visibleEmergencyCrews(units,w.time,visible).find(a=>a.unit===vehicle);
 assert.ok(officer);assert.equal(officer.who.x,43);
});


test('all scripted casts have stable person bodies at their rendered position',()=>{
 for(const venue of Object.keys(EVENT_VENUES))for(const type of STREET_EVENT_TYPES){
  const w=newTraffic();
  w.cars=[];w.people=[];
  startStreetEvent(w,{event:type,pace:'quick'},venue);
  for(let i=0;i<30;i++){
   stepTraffic(w,.05);advanceStreetEvent(w);
   const actors=streetEventActors(w);
   if(type!=='fire')assert.ok(actors.length>=2,type+' @ '+venue);
   for(const a of actors){
    const body=w.street.bodies.get(a.actor);
    assert.equal(body?.kind,'person',type+' @ '+venue);
    assert.deepEqual([body.x,body.z],[a.x,a.z]);
   }
  }
 }
});

test('the magician physically stops the player and takes an ordinary swipe',()=>{
 const w=newTraffic();
 w.cars=[];w.people=[];
 startStreetEvent(w,{event:'magic',pace:'quick'},'station');
 for(let i=0;i<32;i++){stepTraffic(w,.05);advanceStreetEvent(w)}
 const target=streetEventActors(w).find(a=>a.role==='reveal');
 const p=newWalker({x:target.x,z:target.z+1.4,yaw:Math.PI,pitch:0});
 for(let i=0;i<25;i++)stepWalkTraffic(p,w,0,1,.05);
 const current=streetEventActors(w).find(a=>a.role==='reveal');
 assert.ok(p.z-current.z>=.60&&p.z-current.z<.68);
 assert.equal(current.actor,target.actor);
 assert.equal(swingFocus(p,w)?.actor,target.actor);
 assert.ok(beginSwing(p,w.time));
 stepTraffic(w,.054,p);assert.equal(resolveSwing(p,w),'hit');
 assert.equal(w.incidents.find(i=>i.kind==='medical')?.rescue.patient,target.actor);
 for(let i=0;i<8;i++)stepTraffic(w,.05,p);
 const reaction=streetEventActors(w).find(a=>a.actor===target.actor);
 assert.ok(reaction.rig.tilt<-.8);
 w.streetEvent=null;stepTraffic(w,.05,p);
 assert.ok(streetEventActors(w).some(a=>a.actor===target.actor),'a patient stays visible after the event ends');
});

test('the scripted candidate and each street car are solid and targetable',()=>{
 const w=newTraffic();w.people=[];
 stepTraffic(w,0);
 const speaker=electionSpeaker(w.time,false,w);
 assert.equal(w.street.bodies.get(speaker.actor)?.kind,'person');
 const p=newWalker({x:speaker.x,z:speaker.z+1.2,yaw:Math.PI,pitch:0});
 assert.equal(swingFocus(p,w)?.actor,speaker.actor);
 for(const car of w.cars)assert.equal(w.street.bodies.get(car)?.kind,'vehicle');
 const car=w.cars.find(c=>c.p>-24);
 const body=w.street.bodies.get(car),a=carPose(car);
 const q=newWalker({x:a.x+body.w+.8,z:a.z,yaw:-Math.PI/2,pitch:0});
 assert.equal(swingFocus(q,w)?.actor,car);
});
