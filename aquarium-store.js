import { DurableObject } from 'cloudflare:workers';
import { SPECIES, DECOR, HABITATS, ACHIEVEMENTS } from './aquarium-data.js';
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const day=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
const text=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
const number=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
function fail(message,status=400){throw Object.assign(new Error(message),{status})}
const random=n=>crypto.getRandomValues(new Uint32Array(1))[0]%n;
function newPlayer(id){return {id,name:'海の旅人',title:'わたしの小さな海',coins:100,book:SPECIES.slice(0,3).map(s=>s.id),fish:[],decor:[{id:'grass',x:.12,y:.85,size:1},{id:'rock',x:.8,y:.88,size:1}],owned:DECOR.filter(d=>!d.cost).map(d=>d.id),stats:{created:0,feeds:0,dives:0,shared:0,decorated:0,published:0},awards:[],public:false,lastFeed:0,daily:'',dive:null,receipts:[]}}
export class Aquarium extends DurableObject {
 async fetch(request){
  try{
   const url=new URL(request.url);
   if(url.pathname.endsWith('/catalog'))return reply({species:SPECIES,decor:DECOR,habitats:HABITATS,achievements:ACHIEVEMENTS});
   const token=request.headers.get('X-Aquarium-Key');
   if(!/^[a-f0-9-]{36,80}$/.test(token||''))return reply({error:'水族館の鍵が必要です'},401);
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),n=>n.toString(16).padStart(2,'0')).join('');
   const id=hash.slice(0,24), key='player:'+id;
   if(request.method==='GET'){
    const p=await this.ctx.storage.get(key)||newPlayer(id);
    return reply(await this.snapshot(p,url.searchParams.get('visit')));
   }
   const raw=await request.text();if(raw.length>16000)fail('送信内容が大きすぎます',413);
   let body;try{body=JSON.parse(raw)}catch{fail('形式を確認してください')}
   if(!body||! /^[a-f0-9-]{36}$/.test(body.op||''))fail('操作IDが必要です');
   const result=await this.ctx.storage.transaction(async tx=>{
    const p=await tx.get(key)||newPlayer(id);
    if(p.receipts.includes(body.op))return {p,message:'保存済みの操作です'};
    let shared=await tx.get('shared')||[];
    let community=await tx.get('community')||{day:day(),feeds:0};
    if(community.day!==day())community={day:day(),feeds:0};
    const a=body.action, now=Date.now();let message='保存しました';
    const spend=amount=>{if(p.coins<amount)fail('シェルが足りません。餌やり・実績・毎日のギフトで集めよう。');p.coins-=amount};
    if(a==='create'){
     if(p.fish.length>=24)fail('自分の水槽は24匹までです');
     const s=SPECIES.find(s=>s.id===body.species);if(!s||!p.book.includes(s.id))fail('まだ発見していない魚です');
     if(!/^#[0-9a-f]{6}$/i.test(body.color||'')||!['solid','stripe','spot','ring'].includes(body.pattern)||!['calm','curious','school'].includes(body.personality))fail('魚の設定を確認してください');
     const name=text(body.name,20);if(!name)fail('魚の名前を入れてください');spend(15);
     p.fish.push({id:crypto.randomUUID(),species:s.id,name,color:body.color,pattern:body.pattern,personality:body.personality,born:now,feeds:0});p.stats.created++;message=name+'が仲間になりました';
    }else if(a==='feed'){
     if(now-p.lastFeed<20000)fail('次の餌やりまで少し待ってね',429);
     const fish=body.tank==='shared'?shared:p.fish;if(!fish.length)fail('まず魚を迎えよう');
     for(const f of fish)f.feeds=Math.min(1000,(f.feeds||0)+1);
     p.lastFeed=now;p.coins+=5;p.stats.feeds++;community.feeds++;message='ごはんの時間。5シェルを獲得';
    }else if(a==='share'){
     if(shared.length>=120)fail('共有水槽は満員です。今は自分の水槽で育ててね');
     if(shared.filter(f=>f.owner===id).length>=6)fail('共有水槽への放流は1人6匹までです');
     const at=p.fish.findIndex(f=>f.id===body.fish);if(at<0)fail('魚が見つかりません');
     shared.push({...p.fish.splice(at,1)[0],owner:id,author:p.name});p.stats.shared++;message='みんなの海へ放しました。あとで連れ戻せます';
    }else if(a==='recall'){
     if(p.fish.length>=24)fail('自分の水槽が満員です');
     const at=shared.findIndex(f=>f.id===body.fish&&f.owner===id);if(at<0)fail('自分の魚だけを連れ戻せます');
     const f=shared.splice(at,1)[0];delete f.owner;delete f.author;p.fish.push(f);message='自分の水槽に戻しました';
    }else if(a==='daily'){
     if(p.daily===day())fail('今日のギフトは受取済みです');p.daily=day();p.coins+=60;message='本日のギフト：60シェル';
    }else if(a==='dive'){
     if(p.dive)fail('探索を終了してから次の航海へ進もう');
     const h=HABITATS[body.habitat];if(!h||!Number.isInteger(body.habitat)||p.book.length<h.need)fail('まだ開放されていない海です');spend(h.cost);
     p.dive={habitat:body.habitat,ready:now+15000};message='探索開始。15秒後に調査結果を回収できます';
    }else if(a==='claimDive'){
     if(!p.dive||now<p.dive.ready)fail('まだ調査中です');
     const group=SPECIES.filter(s=>s.habitat===p.dive.habitat), unseen=group.filter(s=>!p.book.includes(s.id));
     const pool=unseen.length&&random(100)<65?unseen:group;
     const weighted=pool.flatMap(s=>Array(s.rare?1:4).fill(s));
     const s=weighted[random(weighted.length)], fresh=!p.book.includes(s.id);if(fresh)p.book.push(s.id);
     const reward=8+random(13);p.coins+=reward;p.stats.dives++;p.dive=null;
     message=(fresh?'新発見！ ':'再会！ ')+s.name+'。'+reward+'シェルを獲得';
    }else if(a==='buy'){
     const d=DECOR.find(d=>d.id===body.item);if(!d||p.owned.includes(d.id))fail('この装飾は購入済みです');spend(d.cost);p.owned.push(d.id);message=d.name+'を解放しました';
    }else if(a==='layout'){
     if(!Array.isArray(body.items)||body.items.length>24)fail('装飾は24個までです');
     p.decor=body.items.map(d=>{if(!p.owned.includes(d.id)||!number(d.x,.03,.97)||!number(d.y,.35,.95)||!number(d.size,.5,1.8))fail('装飾の配置を確認してください');return {id:d.id,x:d.x,y:d.y,size:d.size}});
     p.stats.decorated=Math.max(p.stats.decorated,p.decor.length);message='水槽のレイアウトを保存しました';
    }else if(a==='profile'){
     p.name=text(body.name,16)||'海の旅人';p.title=text(body.title,30)||'わたしの小さな海';p.public=body.public===true;if(p.public)p.stats.published=1;
     for(const f of shared)if(f.owner===id)f.author=p.name;
    }else if(a==='award'){
     const award=ACHIEVEMENTS.find(x=>x.id===body.id);if(!award||p.awards.includes(award.id)||(award.key==='book'?p.book.length:p.stats[award.key]||0)<award.target)fail('この実績はまだ受け取れません');
     p.awards.push(award.id);p.coins+=award.reward;message=award.name+'：'+award.reward+'シェルを獲得';
    }else fail('不明な操作です');
    p.coins=Math.min(1000000,p.coins);p.receipts.push(body.op);p.receipts=p.receipts.slice(-150);
    await tx.put(key,p);await tx.put('shared',shared);await tx.put('community',community);
    let gallery=await tx.get('gallery')||[];gallery=gallery.filter(x=>x.id!==id);
    if(p.public)gallery.unshift({id,title:p.title,name:p.name,count:p.fish.length});
    await tx.put('gallery',gallery.slice(0,100));
    return {p,message};
   });
   return reply({...await this.snapshot(result.p),message:result.message});
  }catch(e){return reply({error:e.status?e.message:'保存できませんでした。もう一度お試しください。'},e.status||500)}
 }
 async snapshot(p,visit){
  const shared=await this.ctx.storage.get('shared')||[],gallery=await this.ctx.storage.get('gallery')||[];
  let community=await this.ctx.storage.get('community')||{day:day(),feeds:0};if(community.day!==day())community={day:day(),feeds:0};
  let guest=null;if(/^[a-f0-9]{24}$/.test(visit||'')){const other=await this.ctx.storage.get('player:'+visit);if(other?.public)guest={id:other.id,name:other.name,title:other.title,fish:other.fish,decor:other.decor}}
  const {receipts,...player}=p;
  return {player,shared,community,gallery,guest,serverTime:Date.now(),today:day()};
 }
}
