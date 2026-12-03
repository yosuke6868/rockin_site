import {clamp,towards,percent,complete,fail,notice,status} from './sim-lab-common.mjs';
const f=(x,d=1)=>x.toFixed(d);
const WATER={high:.86,low:.16};
const opposite=x=>x==='high'?'low':'high';
export const lock={
 make:hard=>({water:.16,high:false,low:false,valve:'',boat:0,stage:'waiting',duration:0,left:0,from:['low','high','low','high'].slice(0,hard?4:3),missteps:0}),
 tick(s,dt){
  if(s.valve){
   const destination=WATER[s.valve];
   s.water=towards(s.water,destination,(s.hard?.095:.14)*dt);
   if(s.water===destination)s.valve='';
  }
  if(s.left>0){
   s.left=Math.max(0,s.left-dt);
   if(s.left===0){
    if(s.stage==='entering')s.stage='inside';
    else if(s.stage==='leaving'){
     s.boat++;s.stage='waiting';
     if(s.boat===s.from.length)complete(s,'すべての船が通航',100-s.missteps*4-Math.max(0,s.time-(s.hard?94:64))*.53,[['通航',s.boat+' 隻'],['インターロック',s.missteps+' 回'],['操作時の水位差','基準内']]);
     else notice(s,(s.from[s.boat]==='low'?'下流':'上流')+'に次の船が到着しました');
    }
   }
  }
  if(s.time>200)fail(s,'閘門の運用時間を超過',[['通航',s.boat+' 隻']]);
 },
 use(s,k){
  const deny=m=>{s.missteps++;notice(s,m,'warn')};
  if(k==='fill'||k==='drain'){
   const end=k==='fill'?'high':'low';
   if(s.high||s.low||s.left>0)return deny('両側の扉を閉じてから給排水します。');
   s.valve=s.valve===end?'':s.water===WATER[end]?'':end;
  }else if(k==='high'||k==='low'){
   if(s.left>0)return deny('船が通過している間は扉を動かせません。');
   if(s[k]){s[k]=false;return}
   if(s[opposite(k)]||s.valve||Math.abs(s.water-WATER[k])>.026)return deny('反対側を閉じ、水位を揃えてから開けます。');
   s[k]=true;
  }else if(k==='send'){
   if(s.left>0)return;
   const from=s.from[s.boat],side=s.stage==='inside'?opposite(from):from;
   if(!s[side])return deny('船が向かう側の扉が閉まっています。');
   s.stage=s.stage==='inside'?'leaving':'entering';s.duration=s.left=s.hard?3.7:2.7;
  }
 },
 hud(s){
  const from=s.from[Math.min(s.boat,s.from.length-1)],dir=from==='low'?'下流':'上流',out=from==='low'?'上流':'下流';
  const cue=s.left>0?'船が通過しています':s.valve?(s.valve==='high'?'給水':'排水')+'中 · 水位を合わせています':s.stage==='inside'?'閘室内 · '+out+'に向けて水位を調整':dir+'で船が待機中';
  return status(s,cue,s.boat/s.from.length,[['閘室水位',f(s.water*4),'m'],['通航',s.boat+' / '+s.from.length,''],['扉',s.high?'上流 開':s.low?'下流 開':'両側 閉','']]);
 },
 active(s,k){return k==='fill'?s.valve==='high':k==='drain'?s.valve==='low':k==='high'||k==='low'?s[k]:false},
};

const travel=(t,stage,seconds)=>{t.stage=stage;t.u=0;t.seconds=seconds};
const tail=t=>t.side==='west'?'east':'west';
const outside=t=>t.stage==='approach'||t.stage==='wait'||t.stage==='enter';
export const TRAM_NAMES={west:'西',east:'東'};
export function tramTrunk(s,side){
 return s.trains.some(t=>t.side===side&&outside(t)||tail(t)===side&&t.stage==='exit');
}
export const tram={
 make:hard=>({branch:0,trains:Array.from({length:hard?8:6},(_,i)=>({id:i+1,side:i%2?'east':'west',ready:Math.floor(i/2)*(hard?10:12),lane:null,stage:'queued',u:0,seconds:1})),delivered:0,blocks:0}),
 tick(s,dt){
  for(const t of s.trains){
   if(!['approach','enter','exit'].includes(t.stage))continue;
   t.u=Math.min(1,t.u+dt/t.seconds);
   if(t.u<1)continue;
   if(t.stage==='approach')t.stage='wait';
   else if(t.stage==='enter')t.stage='hold';
   else{t.stage='arrived';s.delivered++}
  }
  if(s.delivered===s.trains.length)complete(s,'全車が終点に到着',100-s.blocks*2.25-Math.max(0,s.time-(s.hard?91:78))*.77,[['運行',s.delivered+' 本'],['信号待ちの指示',s.blocks+' 回']]);
  else if(s.time>170)fail(s,'運行時間を超過',[['運行',s.delivered+' 本']]);
 },
 use(s,k){
  if(k==='branch0'||k==='branch1'){s.branch=Number(k.at(-1));return}
  const refuse=m=>{s.blocks++;notice(s,m,'warn')};
  if(k==='west'||k==='east'){
   const t=s.trains.find(t=>t.side===k&&t.stage==='queued'&&t.ready<=s.time);
   if(!t){notice(s,TRAM_NAMES[k]+'の待機車両はまだいません。');return}
   if(tramTrunk(s,k))return refuse('同じ区間に別の列車がいます。');
   travel(t,'approach',s.hard?5.1:5.7);
  }else if(k==='enterW'||k==='enterE'){
   const side=k==='enterW'?'west':'east',t=s.trains.find(t=>t.side===side&&t.stage==='wait');
   if(!t){notice(s,TRAM_NAMES[side]+'からの列車は入線待ちではありません。');return}
   if(s.trains.some(x=>x.lane===s.branch&&(x.stage==='enter'||x.stage==='hold'||x.stage==='exit'&&x.u<.26)))return refuse('選択した線が使用中です。別の線に切り替えてください。');
   t.lane=s.branch;travel(t,'enter',2.4);
  }else if(k==='leave0'||k==='leave1'){
   const t=s.trains.find(t=>t.lane===Number(k.at(-1))&&t.stage==='hold');
   if(!t){notice(s,'選択した線に発車待ちの列車がいません。');return}
   if(tramTrunk(s,tail(t)))return refuse('行き先の単線は使用中。対向列車を空き線に入れます。');
   travel(t,'exit',s.hard?6.3:7.1);
  }
 },
 hud(s){
  const awaiting=s.trains.filter(t=>t.stage==='wait').map(t=>TRAM_NAMES[t.side]).join('・');
  const cue=awaiting?awaiting+'から入線待ち · ポイントと入線信号を操作':s.trains.some(t=>t.stage==='hold')?'交換駅に列車あり · 空いた単線へ発車':s.trains.some(t=>t.stage==='queued'&&t.ready<=s.time)?'始発ホームから列車を送り出せます':'列車が走行中';
  return status(s,cue,s.delivered/s.trains.length,[['完了',s.delivered+' / '+s.trains.length,''],['ポイント',s.branch?'下の線':'上の線',''],['運行中',s.trains.filter(t=>t.stage!=='queued'&&t.stage!=='arrived').length,'本']]);
 },
 active(s,k){return k==='branch'+s.branch},
};

export const BAG_DEST=[
 {id:'red',tag:'A',name:'青波',color:'#a2c9ff'},{id:'gold',tag:'B',name:'金岬',color:'#ffcc86'},{id:'mint',tag:'C',name:'緑野',color:'#96e7ba'},
];
export const BAG_SCAN=.34,BAG_JUNCTION=.73;
const orders=[0,1,2,0,2,2,1,0,1,2,0,2,1,1,2,0,1,2];
export const bags={
 make:hard=>({items:orders.slice(0,hard?18:12).map((tag,i)=>({p:0,tag,at:i*(hard?1.50:2.30)+.24,branch:null,done:false,id:i})),select:0,wrong:0,right:0,reserve:hard?7:12}),
 tick(s,dt,a){
  const brake=a.has('slow')&&s.reserve>0;
  if(brake)s.reserve=Math.max(0,s.reserve-dt);
  const speed=(brake?.096:s.hard?.242:.204)*dt;
  for(const b of s.items){
   if(b.done||b.at>s.time)continue;
   b.p+=speed;
   if(b.p>=BAG_JUNCTION&&b.branch===null)b.branch=s.select;
   if(b.p>=1){
    b.done=true;
    if(b.branch===b.tag){s.right++;notice(s,BAG_DEST[b.tag].name+'へ仕分け完了')}
    else{s.wrong++;notice(s,BAG_DEST[b.tag].name+'の荷物が別の出口に入りました。','warn')}
   }
  }
  if(s.right+s.wrong===s.items.length){
   if(s.right>=Math.ceil(s.items.length*.72))complete(s,'仕分けシフト終了',100-s.wrong*8-Math.max(0,s.time-(s.hard?37:42))*.65,[['正しく仕分け',s.right+' / '+s.items.length],['誤仕分け',s.wrong+' 個']]);
   else fail(s,'誤仕分けが基準を超えました',[['正しく仕分け',s.right+' / '+s.items.length]]);
  }
 },
 use(s,k){const i=BAG_DEST.findIndex(x=>x.id===k);if(i>=0)s.select=i},
 hud(s){
  const next=s.items.find(b=>!b.done&&b.p<BAG_JUNCTION&&b.p>=BAG_SCAN);
  return status(s,next?'次のタグ '+BAG_DEST[next.tag].tag+' · '+BAG_DEST[next.tag].name:'スキャナーを通ると次のタグが分かります',(s.right+s.wrong)/s.items.length,[['正しく仕分け',s.right+' / '+s.items.length,''],['次のタグ',next?BAG_DEST[next.tag].tag+' '+BAG_DEST[next.tag].name:'未検出',''],['低速残り',Math.ceil(s.reserve),'秒']]);
 },
 active(s,k){return k===BAG_DEST[s.select].id},
};

export const OBJECTS=[
 {name:'紫環星雲',x:.33,y:-.19,focus:.41,rate:.0042,color:'#d3a0ff',kind:'nebula'},
 {name:'青珠の双星',x:-.38,y:.29,focus:.68,rate:.0035,color:'#a4ccff',kind:'binary'},
 {name:'風車銀河',x:.21,y:.43,focus:.29,rate:.0047,color:'#ffc8ab',kind:'galaxy'},
];
export function skyObject(s){
 const o=OBJECTS[Math.min(s.index,OBJECTS.length-1)],t=s.time-s.started;
 const x=o.x+Math.sin(t*.069)*o.rate/.069,y=o.y+Math.sin(t*.054)*.050;
 return {...o,x,y,vx:Math.cos(t*.069)*o.rate,vy:Math.cos(t*.054)*.050*.054};
}
export const scopeError=(s,o=skyObject(s))=>({distance:Math.hypot(o.x-s.x,o.y-s.y),focus:Math.abs(o.focus-s.focus)});
export const scope={
 make:()=>({x:0,y:0,focus:.53,index:0,started:0,tracking:false,left:0,exposure:0,images:[],errors:0,precision:0}),
 tick(s,dt,a){
  const o=skyObject(s),rate=s.left>0?.102:.28;
  const side=Number(a.has('right'))-Number(a.has('left')),vert=Number(a.has('up'))-Number(a.has('down'));
  s.x=clamp(s.x+(side*rate+(s.tracking?o.vx:0))*dt,-.75,.75);
  s.y=clamp(s.y+(vert*rate+(s.tracking?o.vy:0))*dt,-.70,.70);
  s.focus=clamp(s.focus+(Number(a.has('far'))-Number(a.has('near')))*dt*.19,0,1);
  if(s.left>0){
   const e=scopeError(s),threshold=s.hard?.049:.074;
   if(e.distance>threshold*1.19||e.focus>threshold*1.24){
    s.left=0;s.errors++;notice(s,'露光中に構図がずれました。追尾を使うと安定します。','warn');return;
   }
   s.left=Math.max(0,s.left-dt);
   if(s.left===0){
    s.images.push({name:o.name,error:e.distance,color:o.color});s.precision+=e.distance+e.focus*.5;s.index++;s.started=s.time;
    if(s.index===OBJECTS.length)complete(s,'3天体の観測を記録',100-s.errors*5-s.precision*91-Math.max(0,s.time-48)*.57,[['撮影',s.images.map(x=>x.name).join('・')],['撮り直し',s.errors+' 回']]);
    else notice(s,o.name+'を撮影 · 次の天体へ');
   }
  }
  if(s.time>150)fail(s,'観測時間を終了',[['撮影済み',s.index+' / 3']]);
 },
 use(s,k){
  if(k==='track'){s.tracking=!s.tracking;return}
  if(k!=='photo'||s.left>0)return;
  const e=scopeError(s),threshold=s.hard?.049:.074;
  if(e.distance>threshold||e.focus>threshold){s.errors++;notice(s,e.distance>threshold?'天体を画面の十字に近づけてください。':'ピントを緑の目印に合わせてください。','warn');return}
  s.exposure=s.left=s.hard?2.9:1.9;
 },
 hud(s){
  const o=skyObject(s),d=scopeError(s),limit=s.hard?.049:.074;
  const x=o.x-s.x,y=o.y-s.y;
  const dir=Math.abs(x)>.029?(x<0?'左':'右'):'';
  const vert=Math.abs(y)>.029?(y<0?'下':'上'):'';
  const focus=d.focus<=limit?'良好':s.focus>o.focus?'近くへ':'遠くへ';
  const cue=s.left>0?'露光中 · あと '+f(s.left)+' 秒':d.distance<limit&&d.focus<limit?'構図・ピント良好 · 露光を開始':d.distance>=limit?o.name+'は'+dir+vert+' · 天体を十字へ':o.name+' · ピントを調整';
  return status(s,cue,s.index/3,[['撮影済み',s.index+' / 3',''],['構図のずれ',f(d.distance*22),'°'],['ピント',focus,'']]);
 },
 active(s,k){return k==='track'&&s.tracking},
};

export function greenhouseWeather(time,hard){
 const phase=Math.floor(time/17)%4;
 return (hard?
  [{name:'冷え込み',temp:11,sun:.72},{name:'強い直射',temp:38,sun:1.19},{name:'蒸し暑い雨',temp:27,sun:.53},{name:'夕方の冷風',temp:13,sun:.61}]:
  [{name:'朝の晴れ',temp:21,sun:.86},{name:'強い日差し',temp:32,sun:1.06},{name:'通り雨',temp:25,sun:.66},{name:'夕方の涼風',temp:17,sun:.74}])[phase];
}
export const greenhouse={
 make:hard=>({beds:[{water:.43,growth:0},{water:.67,growth:0},{water:.53,growth:0}],tank:hard?24:31,temp:21,fan:false,shade:false,heat:false,stress:0}),
 tick(s,dt,a){
  const w=greenhouseWeather(s.time,s.hard),sun=w.sun*(s.shade?.57:1);
  const inside=w.temp+sun*5+(s.heat?11.6:0)-(s.fan?8.1:0);
  s.temp=towards(s.temp,inside,dt*(s.fan?1.62:1.17));
  for(const [i,b] of s.beds.entries()){
   const drip=a.has('water'+i)&&s.tank>0;
   if(drip)s.tank=Math.max(0,s.tank-dt);
   const rain=w.name.includes('雨')?.0032:0;
   b.water=clamp(b.water+dt*((drip?.058:0)+rain-.0024-sun*.0025-Math.max(0,s.temp-26)*.00031),0,1);
   const waterGood=b.water>=.48&&b.water<=.81,tempGood=s.temp>=16&&s.temp<=31;
   if(waterGood&&tempGood)b.growth=clamp(b.growth+dt*(.019+(sun>.62?.003:0)),0,1);
   if(b.water<.31||b.water>.9||s.temp>36||s.temp<12)s.stress+=dt;
  }
  if(s.beds.every(b=>b.growth>=1))complete(s,'3区画の苗が収穫できました',100-s.stress*.32-Math.max(0,s.time-66)*.73,[['収穫',s.beds.length+' 区画'],['タンク残量',f(s.tank)+' 秒分'],['環境ストレス',f(s.stress)+' 秒']]);
  else if(s.time>128)fail(s,'栽培シフト終了',[['平均生育',percent(s.beds.reduce((x,b)=>x+b.growth,0)/s.beds.length)]]);
 },
 use(s,k){if(['fan','shade','heat'].includes(k))s[k]=!s[k]},
 hud(s){
  const w=greenhouseWeather(s.time,s.hard),after=s.beds.findIndex(b=>b.water<.48),wet=s.beds.findIndex(b=>b.water>.81);
  const cue=s.temp>31?'暑すぎます · 換気・遮光を調整':s.temp<16?'冷えています · 暖房を確認':after>=0?'乾いている区画 '+String.fromCharCode(65+after):wet>=0?'濡れすぎの区画 '+String.fromCharCode(65+wet):'環境が安定 · 次の天気に注意';
  return status(s,cue,s.beds.reduce((x,b)=>x+b.growth,0)/3,[['室温',f(s.temp),'℃'],['外の天気',w.name,''],['タンク',Math.ceil(s.tank),'秒分']]);
 },
 active(s,k){return ['fan','shade','heat'].includes(k)&&s[k]},
};
