import {DirectorBudget} from './shibuya-director-api.mjs';
// One shared editorial edition for all visitors. No player data enters the prompt.
export const EDITION_MS=2*60*60*1000;
const PER_DAY=12, TIMEOUT=4600;
const MODEL='@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const beats=['架空の駅前写真展','架空の夜道スタンプラリー','架空のレコード市','架空の路地裏ランタン展示',
 '架空の小さな本の交換会','架空の弾き語りイベント','架空の商店街アート展示'];
const adAngles=['新しい一歩','好きな街で働く','自分のペース','寄り道がきっかけ','帰り道からの転職'];
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(data,status=200,extra={})=>Response.json(data,{status,headers:{...headers,...extra}});
const local=()=>json({source:'local'});
const usable=env=>env.SHIBUYA_BROADCAST_AI==='on'&&typeof env.AI?.run==='function';

function line(value,max){
 if(typeof value!=='string'||value.length<8||value.length>max||!/[ぁ-んァ-ヶ一-龯]/.test(value)||
   /[\u0000-\u001f<>]|https?:|www\./i.test(value))throw new Error('Invalid broadcast');
 return value.trim();
}
function validate(response){
 const raw=response?.response;
 const data=typeof raw==='string'&&raw.length<=1200?JSON.parse(raw):raw;
 const ad=line(data?.ad,23), news=line(data?.news,56);
 if(!ad.includes('シブワーク'))throw new Error('Unexpected advertiser');
 return {ad,news};
}
function generate(ai,slot){
 const day=Math.floor(slot/PER_DAY);
 const topic=beats[(slot+day)%beats.length], angle=adAngles[(slot+day)%adAngles.length];
 return ai.run(MODEL,{
  max_tokens:160,temperature:.85,response_format:{type:'json_object'},
  messages:[
   {role:'system',content:'架空ゲーム「渋谷さんぽ」の街頭放送を日本語で書く。JSONのみ。キーはad,news。adは架空の転職サービス「シブワーク」のCMで23文字以内、会社名を入れる。newsはゲーム内の街の小さな出来事を伝えるアナウンスで56文字以内。実在の人物・企業・事件、事故、災害、政治、時刻、リンクは使わない。各台詞は読み上げやすい1文。'},
   {role:'user',content:`CMの切り口=${angle}。街のニュースの題材=${topic}。`},
  ],
 });
}

// Worker keeps the deployed class export name. A different singleton name and
// separate tables keep this edition cache independent of the old conversation budget.
export class ShibuyaBroadcast {
 constructor(ctx,env){
  this.ctx=ctx;this.env=env;this.sql=ctx.storage.sql;this.pending=new Map();
  this.sql.exec('CREATE TABLE IF NOT EXISTS broadcast_editions (slot INTEGER PRIMARY KEY, scripts TEXT)');
  this.sql.exec('CREATE TABLE IF NOT EXISTS broadcast_pause (day INTEGER PRIMARY KEY)');
 }
 async fetch(request){
  if(request&&new URL(request.url).pathname==='/director'){
   this.director??=new DirectorBudget(this.ctx,this.env);
   return this.director.fetch(request);
  }
  if(!usable(this.env))return local();
  const slot=Math.floor(Date.now()/EDITION_MS), day=Math.floor(slot/PER_DAY);
  const reply=scripts=>scripts?json({source:'ai',expires:(slot+1)*EDITION_MS,...scripts}):local();
  const row=this.sql.exec('SELECT scripts FROM broadcast_editions WHERE slot=?',slot).toArray()[0];
  if(row?.scripts)return reply(JSON.parse(row.scripts));
  if(this.sql.exec('SELECT day FROM broadcast_pause WHERE day=?',day).toArray().length)return local();
  let p=this.pending.get(slot);
  if(!p){
   if(row||this.pending.size)return local();
   // Claim the slot before inference, including failures and object restarts.
   this.ctx.storage.transactionSync(()=>{
    this.sql.exec('DELETE FROM broadcast_editions WHERE slot < ?',slot-48);
    this.sql.exec('DELETE FROM broadcast_pause WHERE day < ?',day);
    this.sql.exec('INSERT INTO broadcast_editions (slot) VALUES (?)',slot);
   });
   p=Promise.resolve().then(()=>generate(this.env.AI,slot)).then(result=>{
    const scripts=validate(result);
    this.sql.exec('UPDATE broadcast_editions SET scripts=? WHERE slot=?',JSON.stringify(scripts),slot);
    return scripts;
   }).catch(error=>{
    if(Number(error?.code)===3036||/\b3036\b|daily free allocation/i.test(String(error?.message??error)))
     this.sql.exec('INSERT OR IGNORE INTO broadcast_pause VALUES (?)',day);
    return null;
   }).catch(()=>null).finally(()=>this.pending.delete(slot));
   this.pending.set(slot,p);
   this.ctx.waitUntil(p);
  }
  let timer;
  try{return reply(await Promise.race([p,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),TIMEOUT)})]))}
  finally{clearTimeout(timer)}
 }
}
export async function shibuyaBroadcastResponse(request,env){
 if(request.method!=='GET')return json({error:'Method not allowed'},405,{Allow:'GET'});
 const site=request.headers.get('Sec-Fetch-Site');
 if(site&&site!=='same-origin')return json({error:'Same-origin only'},403);
 if(!usable(env)||!env.SHIBUYA_BROADCAST)return local();
 try{
  const response=await env.SHIBUYA_BROADCAST.getByName('walk-broadcast-editions-v1').fetch('https://broadcast.internal/');
  return response.ok?response:local();
 }catch{return local()}
}
