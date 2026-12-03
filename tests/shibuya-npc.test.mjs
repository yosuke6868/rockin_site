import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {LIMITS, MODEL, ShibuyaNpcBudget, shibuyaNpcResponse} from '../shibuya-npc-api.mjs';
import {newWalker,newTraffic,nearbyNpc,npcActivity,setNpcPlan,stepWalkTraffic} from '../shibuya-walk-world.mjs';

const origin='https://mentor.example';
const input={npc:'ren',topic:'plans',light:'night',walk:true,met:false,closed:false};
const day=86_400_000;
const aiAnswer={response:'{"line":"次の光を待ってる。","action":"watch"}'};

function makeGate(run=async()=>aiAnswer){
 const db=new DatabaseSync(':memory:');
 const pending=[];
 const storage={sql:{exec:(query,...args)=>{
  const st=db.prepare(query);
  if(query.startsWith('SELECT'))return {toArray:()=>st.all(...args)};
  return st.run(...args);
 }},transactionSync(fn){
  db.exec('BEGIN');
  try{const value=fn();db.exec('COMMIT');return value}
  catch(error){db.exec('ROLLBACK');throw error}
 }};
 const env={SHIBUYA_NPC_AI:'on',AI:{run}};
 const ctx={storage,waitUntil:p=>pending.push(p)};
 const gate=new ShibuyaNpcBudget(ctx,env);
 const reboot=()=>new ShibuyaNpcBudget(ctx,env);
 env.SHIBUYA_NPC_BUDGET={getByName(name){assert.equal(name,'shibuya-npc-v1');return {
  fetch:(url,init)=>gate.fetch(new Request(url,init)),
 }}};
 return {gate,env,reboot,pending};
}
const request=(data=input,overrides={})=>new Request(origin+'/api/shibuya/npc',{
 method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'203.0.113.1'},
 body:JSON.stringify(data),...overrides,
});

test('calls only the fixed Cloudflare model and validates its Japanese line and action',async()=>{
 const {env}=makeGate(async(model,body)=>{
  assert.equal(model,MODEL);assert.equal(body.max_tokens,LIMITS.outputTokens);
  assert.match(body.messages[1].content,/夜.*歩行者青/);assert.equal(body.response_format.type,'json_object');
  return aiAnswer;
 });
 const response=await shibuyaNpcResponse(request(),env);
 assert.equal(response.headers.get('Cache-Control'),'no-store');
 assert.deepEqual(await response.json(),{line:'次の光を待ってる。',action:'watch',source:'ai'});
 assert.equal((await (await shibuyaNpcResponse(request(),env)).json()).reason,'visitor-limit');
});

test('bad requests are denied before any binding is accessed',async()=>{
 const env={SHIBUYA_NPC_AI:'on',get SHIBUYA_NPC_BUDGET(){throw Error('unexpected binding access')}};
 for(const [req,status] of [
  [new Request(origin+'/api/shibuya/npc'),405],
  [request(input,{headers:{Origin:'https://wrong.example','Content-Type':'application/json'}}),403],
  [request(input,{headers:{Origin:origin,'Sec-Fetch-Site':'cross-site','Content-Type':'application/json'}}),403],
  [request(input,{headers:{Origin:origin}}),415],
  [request({...input,npc:'constructor'}),400],
  [request({...input,topic:undefined,text:'X'.repeat(81)}),400],
  [request({...input,padding:'🔥'.repeat(300)}),400],
 ]) assert.equal((await shibuyaNpcResponse(req,env)).status,status);
});

test('daily and per-visitor caps are atomic, survive eviction and reset at UTC midnight',()=>{
 const {gate,reboot}=makeGate(), start=22*day;
 assert.equal(gate.reserve('visitor',start),null);
 assert.equal(gate.reserve('visitor',start+1),'visitor-limit');
 for(let i=1;i<LIMITS.visitor;i++)assert.equal(gate.reserve('visitor',start+i*LIMITS.cooldown),null);
 assert.equal(reboot().reserve('visitor',start+3_600_000),'visitor-limit');
 for(let i=LIMITS.visitor;i<LIMITS.daily;i++)assert.equal(gate.reserve('visitor-'+i,start+3_600_000),null);
 assert.equal(reboot().reserve('fresh',start+day-1),'daily-limit');
 assert.equal(reboot().reserve('visitor',start+day),null);
});

test('concurrent requests reserve only two slots and never retry inference',async()=>{
 const release=[];
 const {env}=makeGate(()=>new Promise(resolve=>release.push(resolve)));
 const send=i=>shibuyaNpcResponse(request(input,{headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'203.0.113.'+i}}),env);
 const results=[send(1),send(2),send(3)];
 const first=await Promise.race(results);
 assert.equal((await first.json()).reason,'busy');
 assert.equal(release.length,2);
 for(const resolve of release)resolve(aiAnswer);
 assert.deepEqual((await Promise.all(results)).map(r=>r.status),[200,200,200]);
});

test('Cloudflare quota error closes the circuit for fresh visitors too',async()=>{
 let attempts=0;
 const {env}=makeGate(async()=>{attempts++;throw Object.assign(Error('Account limited'),{code:3036})});
 const send=async i=>(await shibuyaNpcResponse(request({...input,closed:true,topic:'city'},{headers:{
  Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'203.0.113.'+i,
 }}),env)).json();
 const exhausted=await send(1);
 assert.equal(exhausted.reason,'free-quota');assert.equal(exhausted.action,'wait');
 assert.equal((await send(2)).reason,'provider-paused');
 assert.equal(attempts,1);
});

test('disabled, missing, unavailable or invalid AI return a playable local decision',async()=>{
 for(const [env,reason] of [
  [{},'unavailable'],
  [makeGate(async()=>{throw Error('binding offline')}).env,'unavailable'],
  [makeGate(async()=>({response:'{"line":"hi","action":"teleport"}'})).env,'invalid-decision'],
  [makeGate(async()=>({response:'{"line":"<img onerror=x>","action":"walk"}'})).env,'invalid-decision'],
 ]){
  const result=await (await shibuyaNpcResponse(request(),env)).json();
  assert.equal(result.reason,reason);assert.equal(result.source,'local');
  assert.ok(result.line.length);assert.equal(result.action,'watch');
 }
});

test('timeout returns local without retry, keeping the provider slot until it settles',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 let finish, calls=0;
 const {gate,pending}=makeGate(()=>{calls++;return new Promise(resolve=>{finish=resolve})});
 const response=gate.fetch(new Request('https://internal/',{method:'POST',body:JSON.stringify({input,visitor:'abc'})}));
 while(!finish)await new Promise(resolve=>setImmediate(resolve));
 t.mock.timers.tick(LIMITS.timeout);
 assert.equal((await (await response).json()).reason,'timeout');
 assert.equal(gate.active,1);assert.equal(calls,1);
 finish(aiAnswer);await pending[0];assert.equal(gate.active,0);
});

test('named residents share existing bodies, pause for a chat and resume autonomous route decisions',()=>{
 const traffic=newTraffic(),player=newWalker(),actor=nearbyNpc(player,traffic);
 assert.equal(traffic.people.length,94);assert.equal(traffic.npcs.length,3);
 assert.ok(traffic.people.includes(actor));
 actor.npcTalk=true;
 const original=actor.p;
 for(let i=0;i<20;i++)stepWalkTraffic(player,traffic,0,0,.05);
 assert.equal(actor.p,original);
 actor.npcTalk=false;
 assert.equal(setNpcPlan(actor,'teleport',traffic.time),false);
 assert.ok(setNpcPlan(actor,'watch',traffic.time));
 for(let i=0;i<20;i++)stepWalkTraffic(player,traffic,0,0,.05);
 assert.equal(actor.p,original);
 assert.equal(npcActivity(actor,traffic.time),'watch');
 assert.ok(setNpcPlan(actor,'walk',traffic.time));
 for(let i=0;i<20;i++)stepWalkTraffic(player,traffic,0,0,.05);
 assert.notEqual(actor.p,original);
 actor.injury={loaded:true};assert.equal(nearbyNpc(player,traffic,actor),null);
 player.custody={};assert.equal(nearbyNpc(player,traffic),null);
});
