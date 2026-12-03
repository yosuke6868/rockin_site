import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {newTraffic,newWalker,stepWalkTraffic,emergencyVehicles,hoseEffects,canStand} from '../shibuya-walk-world.mjs';
import {EVENT_VENUES,eventVenue,startStreetEvent,advanceStreetEvent,streetEventActors,streetEventParticles,streetEventReport} from '../shibuya-walk-events.mjs';
import {createStreetDirector,DIRECTOR_FIRST,DIRECTOR_GAP} from '../shibuya-walk-director.mjs';
import {DIRECTOR_LIMITS,DirectorBudget,shibuyaDirectorResponse} from '../shibuya-director-api.mjs';
import {createWalkEditions} from '../shibuya-walk-editions.mjs';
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
 assert.equal(w.streetEvent.type,'fire');assert.equal(w.streetEvent.source,'local');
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
