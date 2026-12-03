import {STREET_CATALOG,STREET_EVENT_TYPES as events} from './shibuya-scene-catalog.mjs';
// The director chooses only authored scenes. No user text, player identifiers or
// script commands are sent to the model.
export const DIRECTOR_LIMITS={daily:72,perVisitor:12,cooldown:45000,maxBytes:420,timeout:4600};
const DAY=86400000,MODEL='@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const venues=['station','center','east'],lights=['day','dusk','night'],paces=['gradual','quick'];
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(value,status=200)=>Response.json(value,{status,headers});
const local=()=>json({source:'local'});
const enabled=env=>env.SHIBUYA_DIRECTOR_AI==='on'&&typeof env.AI?.run==='function';
function context(value){
 if(!value||!venues.includes(value.venue)||!lights.includes(value.light)||typeof value.transit!=='boolean'||
  value.previous!==null&&!events.includes(value.previous))return null;
 const {venue,light,transit,previous}=value,seen=value.seen??[];
 if(Object.keys(value).some(key=>!['venue','light','transit','previous','seen'].includes(key)))return null;
 if(!Array.isArray(seen)||seen.length>=events.length||seen.some(item=>!events.includes(item))||
    new Set(seen).size!==seen.length)return null;
 return {venue,light,transit,previous,seen};
}
export function streetDirectorOptions(input){
 const index=events.indexOf(input.previous)+1;
 const rotated=[...events.slice(index),...events.slice(0,index)];
 return rotated.filter(key=>key!==input.previous&&!(input.seen??[]).includes(key)).slice(0,6);
}
async function readContext(req){
 if(!req.body||Number(req.headers.get('Content-Length'))>DIRECTOR_LIMITS.maxBytes)return null;
 const body=req.body.getReader(),out=new Uint8Array(DIRECTOR_LIMITS.maxBytes);
 let size=0;
 try{
  for(;;){
   const {done,value}=await body.read();
   if(done)break;
   if(size+value.length>out.length){void body.cancel().catch(()=>{});return null}
   out.set(value,size);size+=value.length;
  }
  return context(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(out.subarray(0,size))));
 }catch{return null}finally{body.releaseLock()}
}
function choice(response,input){
 const raw=response?.response;
 let v=raw;
 if(typeof raw==='string'){
  if(raw.length>300)return null;
  try{v=JSON.parse(raw)}catch{return null}
 }
 return v&&streetDirectorOptions(input).includes(v.event)&&paces.includes(v.pace)?
  {event:v.event,pace:v.pace,source:'ai'}:null;
}
function direct(ai,input){
 const ready=streetDirectorOptions(input).map(key=>key+'='+STREET_CATALOG[key].brief).join('、');
 const {venue,light,transit,previous}=input;
 return ai.run(MODEL,{temperature:.9,max_tokens:45,response_format:{type:'json_object'},messages:[
  {role:'system',content:`あなたは架空の渋谷散歩ゲームの演出担当。選べるイベントは${ready}。場所、時間帯、混雑に合わせて一つ選ぶ。paceはgradual（徐々に人が反応）かquick（反応が早い）。値は英語。返すのは {"event":"live","pace":"gradual"} 形式のJSONのみ。`},
  {role:'user',content:JSON.stringify({venue,light,transit,previous})},
 ]});
}
export class DirectorBudget{
 constructor(ctx,env){
  this.ctx=ctx;this.env=env;this.sql=ctx.storage.sql;this.active=0;
  this.sql.exec('CREATE TABLE IF NOT EXISTS director_budget (id TEXT PRIMARY KEY, day INTEGER NOT NULL, used INTEGER NOT NULL, until_ms INTEGER NOT NULL)');
 }
 reserve(visitor,now){
  const day=Math.floor(now/DAY);
  return this.ctx.storage.transactionSync(()=>{
   const read=id=>this.sql.exec('SELECT used, until_ms FROM director_budget WHERE id=? AND day=?',id,day).toArray()[0];
   const total=read('all'),ip=read(visitor);
   if((total?.used??0)>=DIRECTOR_LIMITS.daily||(ip?.used??0)>=DIRECTOR_LIMITS.perVisitor||
      (total?.until_ms??0)>now||(ip?.until_ms??0)>now)return false;
   if(!total)this.sql.exec('DELETE FROM director_budget WHERE day<>?',day);
   const put=(id,n,until)=>this.sql.exec('INSERT OR REPLACE INTO director_budget VALUES (?,?,?,?)',id,day,n,until);
   put('all',(total?.used??0)+1,0);put(visitor,(ip?.used??0)+1,now+DIRECTOR_LIMITS.cooldown);
   return true;
  });
 }
 async fetch(request){
  if(!enabled(this.env)||this.active>=2)return local();
  const {visitor,input}=await request.json(),now=Date.now();
  if(this.active>=2||!this.reserve(visitor,now))return local();
  this.active++;
  const pending=Promise.resolve().then(()=>direct(this.env.AI,input)).then(value=>{
   const scene=choice(value,input);
   return scene?json(scene):local();
  }).catch(error=>{
   if(Number(error?.code)===3036||/\b3036\b|daily free allocation/i.test(String(error?.message??error))){
    const day=Math.floor(now/DAY);
    this.sql.exec("UPDATE director_budget SET until_ms=? WHERE id='all' AND day=?",(day+1)*DAY,day);
   }
   return local();
  }).catch(()=>local()).finally(()=>{this.active--});
  this.ctx.waitUntil(pending);
  let timer;
  try{return await Promise.race([pending,new Promise(resolve=>{timer=setTimeout(()=>resolve(local()),DIRECTOR_LIMITS.timeout)})])}
  finally{clearTimeout(timer)}
 }
}
export async function shibuyaDirectorResponse(request,env){
 if(request.method!=='POST')return new Response(null,{status:405,headers:{...headers,Allow:'POST'}});
 if(request.headers.get('Origin')!==new URL(request.url).origin||
  request.headers.has('Sec-Fetch-Site')&&request.headers.get('Sec-Fetch-Site')!=='same-origin')
  return json({error:'Same-origin only'},403);
 if(request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return json({error:'Expected JSON'},415);
 const input=await readContext(request);
 if(!input)return json({error:'Invalid scene context'},400);
 if(!enabled(env)||!env.SHIBUYA_BROADCAST)return local();
 try{
  const ip=request.headers.get('CF-Connecting-IP')??'shared',day=Math.floor(Date.now()/DAY);
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(day+'/'+ip));
  const visitor=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
  const gate=env.SHIBUYA_BROADCAST.getByName('walk-live-event-director-v1');
  const response=await gate.fetch('https://broadcast.internal/director',{method:'POST',body:JSON.stringify({visitor,input})});
  return response.ok?response:local();
 }catch{return local()}
}
