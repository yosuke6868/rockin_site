import {SHUTO_COORDS,ROAD_ANCHORS} from './bayshore-map.mjs';
import {networkSpec} from './shuto-network.mjs';
import {daikokuAvailable} from './yokohama-scene.mjs';

export const LANES=[-3.55,0,3.55];
const metres=6371008.8*Math.PI/180;
const [lon0,lat0]=SHUTO_COORDS.shared[0], lonScale=metres*Math.cos(lat0*Math.PI/180);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>t*t*(3-2*t);
const band=(d,a,b)=>ease(clamp((d-a)/(b-a),0,1));
function makeTrack(coords){
 let d=0;
 return coords.map(([lon,lat],i)=>{
  const x=(lon-lon0)*lonScale,n=(lat-lat0)*metres;
  if(i){const [u,v]=coords[i-1];d+=Math.hypot((lon-u)*lonScale,(lat-v)*metres)}
  return {x,n,d,lon,lat};
 });
}
export const TRACKS={
 bay:makeTrack([...SHUTO_COORDS.shared,...SHUTO_COORDS.bay.slice(1)]),
 inner:makeTrack([...SHUTO_COORDS.shared,...SHUTO_COORDS.inner.slice(1)]),
};
export const mapMetres=([lon,lat])=>({x:(lon-lon0)*lonScale,n:(lat-lat0)*metres});
export const track=id=>TRACKS[id]??networkRoute(id)?.line??TRACKS.bay;
export function station(name,id='bay'){
 const [lon,lat]=ROAD_ANCHORS[name], match=track(id).find(p=>p.lon===lon&&p.lat===lat);
 if(!match)throw new Error('Road anchor is not on route: '+name+' / '+id);
 return match.d;
}
export const FORK=station('ariake');
const ends={bay:TRACKS.bay.at(-1).d,inner:TRACKS.inner.at(-1).d};
const marks=(id,name,from,to,limit,brief,kind,code='B')=>({id,name,from,to,limit,brief,kind,code});
const COMMON=[
 marks('dock','大井南 → 大井',0,station('oi'),80,'大井ふ頭を北へ。東京港トンネルへ向かいます。','dock'),
 marks('tunnel','東京港トンネル',station('oi'),station('rinkaifukutoshin'),70,'大井から臨海副都心へ抜けるトンネル区間。','tunnel'),
 marks('city','臨海副都心 → 有明JCT',station('rinkaifukutoshin'),FORK,75,'有明JCTで湾岸線の葛西方面と11号台場線に分かれます。','city'),
];
export const SECTIONS=[
 ...COMMON,
 marks('ariake','有明 → 東雲JCT',FORK,station('shinonome'),80,'湾岸線をそのまま東へ。先に晴海線が分岐します。','east'),
 marks('east','東雲JCT → 辰巳JCT',station('shinonome'),station('tatsumi'),80,'辰巳JCTで深川線が合流する区間。','east'),
 marks('shinkiba','辰巳JCT → 新木場',station('tatsumi'),station('arakawa'),80,'東へ進むと荒川が見えてきます。','east'),
 marks('bridge','荒川湾岸橋 → 葛西JCT',station('arakawa'),ends.bay,80,'荒川を渡って葛西JCTへ。湾岸線コースの終点です。','bridge'),
];
const si=name=>station(name,'inner');
const INNER=[
 ...COMMON,
 marks('ramp','有明JCT → 台場',FORK,si('rainbow'),60,'11号台場線へ。台場を抜け、レインボーブリッジへ向かいます。','ramp','11'),
 marks('rainbow','レインボーブリッジ',si('rainbow'),si('rainbowWest'),60,'東京港を渡る区間。芝浦へ向かいます。','bridge','11'),
 marks('shibaura','橋の西側 → 芝浦JCT',si('rainbowWest'),si('shibaura'),60,'橋を降り、1号羽田線の都心方向に合流します。','ramp','11'),
 marks('haneda','芝浦JCT → 浜崎橋JCT',si('shibaura'),si('hamazaki'),60,'1号羽田線を北へ。浜崎橋JCTからC1に入ります。','canyon','1'),
 marks('canyon','浜崎橋JCT → 一ノ橋JCT',si('hamazaki'),si('ichinohashi'),60,'C1を芝公園方面へ。ビルの間を西へ進みます。','canyon','C1'),
 marks('tanimachi','一ノ橋JCT → 谷町JCT',si('ichinohashi'),si('tanimachi'),60,'麻布から六本木を回り、北へ進みます。','canyon','C1'),
 marks('miyakezaka','谷町JCT → 三宅坂JCT',si('tanimachi'),si('miyakezaka'),60,'都心環状線の西側を北上します。','loop','C1'),
 marks('takebashi','三宅坂JCT → 竹橋JCT',si('miyakezaka'),si('takebashi'),60,'皇居の北側を東へ回り込みます。','loop','C1'),
 marks('edobashi','竹橋JCT → 江戸橋JCT',si('takebashi'),si('edobashi'),60,'神田橋を経て日本橋方面へ。','canyon','C1'),
 marks('kyobashi','江戸橋JCT → 京橋JCT',si('edobashi'),si('kyobashi'),60,'都心環状線の東側を南へ進みます。','canyon','C1'),
 marks('shiodome','京橋JCT → 汐留JCT',si('kyobashi'),si('shiodome'),60,'銀座を抜けて汐留へ向かいます。','canyon','C1'),
 marks('loop','汐留JCT → 浜崎橋JCT',si('shiodome'),ends.inner,60,'浜崎橋JCTに戻り、都心環状線を1周して終了します。','loop','C1'),
];
export const END=ends.bay;
export const TUNNEL=COMMON[1];
export const BRIDGE=SECTIONS.at(-1);
export const ROUTES=[
 {id:'bay',code:'B',name:'湾岸線',course:'湾岸線 → 葛西',sections:SECTIONS,end:END},
 {id:'inner',code:'C1',name:'都心環状',course:'台場線 → C1一周',sections:INNER,end:ends.inner},
];
const routeCache=new Map();
const limitFor=(code,kind)=>kind==='parking'?18:kind==='parkramp'?35:kind==='spiral'?40:code==='B'?80:code==='C2'||code==='K7'||kind==='open'?70:60;
export const networkPath=(id,reversed=false,parking=false)=>'net-'+id+(parking?'+pa':'')+(reversed?':r':':f');
function networkRoute(id){
 if(typeof id!=='string'||!id.startsWith('net-'))return null;
 if(routeCache.has(id))return routeCache.get(id);
 const spec=networkSpec(id.slice(4,-2),id.endsWith(':r'));
 if(!spec)return null;
 const line=makeTrack(spec.coords),end=line.at(-1).d;
 const d=i=>line[i].d;
 const sections=spec.cuts.map(({a,b,code,kind,landmark,alt})=>{
  const from=spec.stops.get(a),to=spec.stops.get(b);
  const name=kind==='spiral'?'大橋JCT・ループランプ':landmark??(from&&to?from+' → '+to:from??to??spec.title);
  const brief=kind==='spiral'?'3号渋谷線とC2をつなぐ、約70 mの高低差を2周でつなぐランプです。':(landmark?'この先は'+landmark+'です。':name+'を走ります。');
  return {...marks('s'+a,name,d(a),d(b),limitFor(code,kind),brief,kind,code),alt,landmark};
 });
 const parking=spec.parking?Object.fromEntries(Object.entries(spec.parking).map(([key,index])=>[key,d(index)])):null;
 const stops=[...spec.stops.entries()].map(([i,name])=>({d:d(i),name})).sort((a,b)=>a.d-b.d);
 const ramp=spec.grades[0];
 const ohashi=ramp?{...ramp,start:d(ramp.start),end:d(ramp.end),turnFrom:d(ramp.turnFrom),lap2:d(ramp.lap2),turnTo:d(ramp.turnTo)}:null;
 const starts=[];
 for(const stop of stops){
  if(stop.d>=end-50)continue;
  const repeated=starts.some(s=>s.name===stop.name);
  starts.push({id:'at'+starts.length,name:stop.name+(repeated?'付近':''),from:stop.d});
 }
 for(const s of sections){
  if(!s.landmark||starts.some(t=>t.name===s.landmark))continue;
  starts.push({id:'scenic'+s.id,name:s.landmark,from:Math.max(0,s.from-110)});
 }
 starts.sort((a,b)=>a.from-b.from);
 if(ohashi)starts.unshift({id:'approach',name:'大橋ランプ手前',from:Math.max(0,ohashi.start-280)},{id:'ramp-entry',name:'大橋ループ入口',from:Math.max(0,ohashi.turnFrom-15)});
 if(parking)starts.unshift({id:'daikoku-approach',name:'大黒PA入口の手前',from:Math.max(0,parking.entry-220)});
 const course={id,course:spec.title,name:spec.title,code:spec.code,end,line,sections,starts,stops,ohashi,parking,entryId:spec.entryId,reversed:spec.reversed,network:true};
 routeCache.set(id,course);
 return course;
}
export const route=id=>id==='inner'?ROUTES[1]:networkRoute(id)??ROUTES[0];
export const distanceKm=d=>(d/1000).toFixed(1);
export const startsFor=id=>route(id).starts??[...COMMON,{id:'junction',name:'分岐の手前',from:FORK-320},...route(id).sections.slice(3)];
export function section(d,id='bay'){
 const list=route(id).sections;
 return list.find(s=>d<s.to)??list.at(-1);
}
export const terrainAt=(d,id)=>section(d,id).kind;

export function trackPoint(d,id='bay'){
 const line=track(id);
 let low=0,high=line.length-1;
 while(high-low>1){const m=(low+high)>>1;if(line[m].d<=d)low=m;else high=m}
 const a=line[low],b=line[high],t=(d-a.d)/(b.d-a.d);
 return {x:a.x+t*(b.x-a.x),n:a.n+t*(b.n-a.n)};
}
export function roadPose(d,id='bay'){
 // The SVG keeps the surveyed vertices. In the cockpit, blend a short
 // stretch of centreline so schematic junction joins drive as curves.
 const net=networkRoute(id),j=net?.ohashi,pause=net?.parking;
 const smoothing=pause&&d>pause.entry-14&&d<pause.merge+14?9:j&&d>j.start-40&&d<j.end+40?12:36;
 const p=trackPoint(d,id),a=trackPoint(d-smoothing,id),b=trackPoint(d+smoothing,id);
 const c=trackPoint(d-smoothing/2,id),e=trackPoint(d+smoothing/2,id);
 const length=Math.hypot(b.x-a.x,b.n-a.n)||1;
 return {
  x:(a.x+b.x+2*(c.x+p.x+e.x))/8,n:(a.n+b.n+2*(c.n+p.n+e.n))/8,
  fx:(b.x-a.x)/length,fn:(b.n-a.n)/length,
 };
}
const rainbowStart=si('rainbow'),rainbowEnd=si('rainbowWest');
export function roadHeight(d,id='bay'){
 // Illustrative grades only. The national centreline data is two-dimensional.
 const net=networkRoute(id);
 if(net){
  const p=net.parking;
  if(p&&d>=p.entry&&d<=p.merge){
   if(d<p.lot)return 8-4.8*band(d,p.entry,p.lot-6);
   if(d<=p.leave)return 3.2;
   return 3.2+4.8*band(d,p.leave+5,p.merge);
  }
  const r=net.ohashi;
  if(r&&d>=r.start&&d<=r.end){
   const t=clamp((d-r.start)/(r.end-r.start),0,1);
   const smooth=(t+ease(t))*.5;
   return r.atStart+(r.atEnd-r.atStart)*smooth;
  }
  const zones=net.sections,zone=section(d,id),i=zones.indexOf(zone),prev=zones[i-1],next=zones[i+1];
  let h=zone.alt;
  if(prev&&(d-zone.from)<180)h+=(prev.alt-zone.alt)*.5*(1-band(d,zone.from,zone.from+180));
  if(next&&(zone.to-d)<180)h+=(next.alt-zone.alt)*.5*band(d,zone.to-180,zone.to);
  if(r&&d<r.start&&r.start-d<240)h+=(r.atStart-h)*band(d,r.start-240,r.start);
  if(r&&d>r.end&&d-r.end<240)h+=(r.atEnd-h)*(1-band(d,r.end,r.end+240));
  return h;
 }
 const tunnel=-13*band(d,TUNNEL.from-250,TUNNEL.from+200)+13*band(d,TUNNEL.to-210,TUNNEL.to+220);
 if(id==='inner')return tunnel+42*band(d,rainbowStart-700,rainbowStart+80)-35*band(d,rainbowEnd-65,rainbowEnd+830);
 return tunnel+14*band(d,BRIDGE.from-440,BRIDGE.from+130)-9*band(d,BRIDGE.to-440,BRIDGE.to);
}
export function chooseRoute(r,id){
 if(route(r.path).network||!ROUTES.some(x=>x.id===id)||r.pos>=FORK||r.done)return false;
 r.path=id;
 return true;
}
export function daikokuOption(r){
 const c=route(r.path);
 if(!daikokuAvailable(c.entryId)||r.done||r.parked||r.paServed)return null;
 const detour=route(networkPath(c.entryId,c.reversed,true));
 const left=detour.parking.entry-r.pos;
 return left>12&&left<1550?{left,planned:!!c.parking,detour}:null;
}
export function chooseDaikoku(r){
 const option=daikokuOption(r);
 if(!option)return false;
 const c=route(r.path);
 r.path=option.planned?networkPath(c.entryId,c.reversed):option.detour.id;
 r.cars=r.cars.filter(car=>car.pos<option.detour.parking.entry-22||car.oncoming&&car.pos<r.pos);
 return true;
}
export function leaveDaikoku(r){
 if(!r.parked)return false;
 r.parked=false;r.paServed=true;r.speed=.75;
 return true;
}
export function seeded(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
const paint=['#82969c','#aca8b3','#d2c1ac','#57748c','#675570','#7e8c91','#aa746c','#53636a','#8f8087','#b0bab1'];
export function makeDrive(id='dock',rng,path='bay'){
 const selected=route(path),starts=startsFor(selected.id),s=starts.find(x=>x.id===id)??starts[0],station=s.from;
 const speed=selected.network?Math.min(17.4,section(station+6,selected.id).limit/3.6-.5):17.4;
 const r={path:selected.id,origin:s.id,start:station,pos:station+6,speed,x:LANES[1],lane:1,t:0,cruise:true,cars:[],traffic:rng??seeded(77891+selected.sections.indexOf(s)*9827+Number(s.id==='junction')*1787),passed:0,moves:0,rejected:0,touches:0,lastFeedback:0,feedback:'',done:false,crash:null,parked:false,paServed:Boolean(selected.parking&&station+6>selected.parking.stop),sections:new Set([section(station,selected.id).id]),spawn:0,serial:0};
 const seed=[[-84,0],[-54,2],[-33,1],[24,0],[36,1],[63,2],[83,0],[128,1],[160,2],[193,0],[240,1],[307,2],[350,1],[433,0],[510,2],[572,1],[653,0],[700,2],[755,1]];
 const entering=selected.parking&&r.pos>=selected.parking.entry-25&&r.pos<selected.parking.merge;
 if(!entering){
  for(const [d,lane] of seed)if(!inRestArea(selected,r.pos+d))add(r,r.pos+d,lane,false);
  for(let i=0;i<13;i++){
   const p=r.pos-100+i*56+(i%3)*9;
   if(!inRestArea(selected,p))add(r,p,i%2,true);
  }
 }
 return r;
}
function add(r,pos,lane,oncoming){
 const q=r.traffic;
 const roll=q(),kind=roll<.14?'truck':roll<.33?'van':roll<.42?'taxi':'sedan';
 const target=oncoming?18+q()*10:lane===0?15.5+q()*5:lane===1?18.5+q()*4:21+q()*4;
 const limit=section(pos,r.path).limit/3.6;
 r.cars.push({id:++r.serial,pos,lane,x:oncoming?10.7+3.55*lane:LANES[lane],oncoming,kind,coat:paint[Math.floor(q()*paint.length)],target:Math.min(target,limit+3.5),speed:Math.min(target,limit),brake:false,wasAhead:pos>r.pos,passed:false});
}
export function inRestArea(course,d){
 const p=course.parking;
 return !!p&&d>=p.entry&&d<p.merge;
}
export function laneChange(r,delta){
 if(r.done||r.parked||inRestArea(route(r.path),r.pos)||![-1,1].includes(delta))return false;
 const target=r.lane+delta;
 if(target<0||target>=LANES.length)return false;
 if(r.cars.some(c=>!c.oncoming&&c.lane===target&&c.pos-r.pos<Math.max(12,(r.speed-c.speed)*2+10)&&r.pos-c.pos<Math.max(9,(c.speed-r.speed)*2+8))){
  r.rejected++;r.feedback='隣の車線に車がいます';r.lastFeedback=r.t;return false;
 }
 if(Math.abs(r.x-LANES[r.lane])>1.9)return false;
 r.lane=target;r.moves++;r.feedback=target===0?'左車線へ':target===2?'右車線へ':'中央車線へ';r.lastFeedback=r.t;return true;
}
export function lead(r,lane=r.lane){
 let best=null;
 for(const c of r.cars)if(!c.oncoming&&c.lane===lane&&c.pos>r.pos&&(!best||c.pos<best.pos))best=c;
 return best;
}
export function advance(r,dt,ctrl={}){
 if(r.done||r.parked||!Number.isFinite(dt)||dt<=0)return;
 if(dt>.0471){while(dt>.047&&!r.done&&!r.parked){advance(r,.047,ctrl);dt-=.047}if(dt>0&&!r.done)advance(r,dt,ctrl);return}
 r.t+=dt;
 const course=route(r.path),zone=section(r.pos,r.path),v=r.speed,near=lead(r),gap=near?near.pos-r.pos:Infinity;
 const next=course.sections[course.sections.indexOf(zone)+1];
 const inPA=inRestArea(course,r.pos),p=course.parking;
 if(inPA)r.lane=1;
 const stopping=inPA&&!r.paServed&&p.stop-r.pos<66;
 let wanted=zone.limit/3.6-.4;
 if(next&&next.limit<zone.limit&&zone.to-r.pos<225)wanted=Math.min(wanted,Math.sqrt((next.limit/3.6-.4)**2+1.6*Math.max(0,zone.to-r.pos-25)));
 const following=gap<95?Math.max(0,near.speed+(gap-13-v*.74)*.29):Infinity;
 if(r.cruise&&!ctrl.gas)wanted=Math.min(wanted,following);
 let accel=ctrl.brake?-5.25:ctrl.gas?1.97-v*.016:r.cruise?clamp((wanted-v)*1.08,-3.8,1.7):-.42-v*.012;
 if(r.cruise&&!ctrl.gas&&gap<7+v*.16&&v>near.speed)accel=Math.min(accel,-5.8);
 if(inPA&&!ctrl.brake){
  if(stopping)wanted=Math.min(wanted,Math.sqrt(3.6*Math.max(0,p.stop-r.pos-.4)));
  if(r.cruise||ctrl.gas)accel=clamp((wanted-v)*1.5,-5.7,1.5);
  else if(stopping&&v>wanted)accel=Math.min(accel,(wanted-v)*1.9);
 }
 r.speed=clamp(v+accel*dt,0,33);
 r.pos+=(v+r.speed)*.5*dt;
 r.x+=(LANES[r.lane]-r.x)*(1-Math.exp(-dt*2.8));
 r.sections.add(zone.id);
 if(stopping&&r.pos>=p.stop-1.1){
  r.pos=p.stop;r.speed=0;r.x=0;r.lane=1;r.parked=true;r.cars=[];
  return;
 }
 if(inPA){
  r.cars=[];
  return;
 }
 if(p)r.cars=r.cars.filter(c=>!inRestArea(course,c.pos));
 // Simple lane chaining keeps each NPC's following decision consistent.
 for(let lane=0;lane<3;lane++){
  const row=r.cars.filter(c=>!c.oncoming&&c.lane===lane).sort((a,b)=>b.pos-a.pos);
  for(let i=0;i<row.length;i++){
   const c=row[i],front=row[i-1],bumper=front?front.pos:Infinity;
   const playerAhead=Math.abs(r.x-c.x)<2.3&&r.pos>c.pos;
   const obstacle=Math.min(bumper,playerAhead?r.pos:Infinity);
   const target=Math.min(c.target,section(c.pos,r.path).limit/3.6+.7,Math.max(0,1.3*(obstacle-c.pos-9)));
   c.brake=c.speed>target+.9;
   c.speed=clamp(c.speed+clamp((target-c.speed)*1.4,-6.5,2.1)*dt,0,33);
   c.pos+=c.speed*dt;
  }
 }
 for(const c of r.cars){
  if(c.oncoming){c.pos-=c.speed*dt;continue}
  if(c.wasAhead&&!c.passed&&c.pos<r.pos-2){r.passed++;c.passed=true}
  const bumper=c.kind==='truck'?5.7:c.kind==='van'?4.65:4.4;
  if(Math.abs(c.pos-r.pos)<bumper&&Math.abs(c.x-r.x)<1.82){
   r.crash={x:c.x,offset:c.pos-r.pos,impact:Math.abs(r.speed-c.speed)};
   r.touches++;r.speed=0;r.done=true;c.brake=true;
   return;
  }
 }
 r.cars=r.cars.filter(c=>c.pos>r.pos-195&&c.pos<r.pos+1120);
 if(r.t>=r.spawn){
  const q=r.traffic,l=Math.floor(q()*3),x=r.pos+800+q()*150;
  if(!inRestArea(course,x)&&!r.cars.some(c=>!c.oncoming&&c.lane===l&&Math.abs(c.pos-x)<52))add(r,x,l,false);
  const y=r.pos+640+q()*310,n=q()<.5?0:1;
  if(!inRestArea(course,y)&&!r.cars.some(c=>c.oncoming&&c.lane===n&&Math.abs(c.pos-y)<44))add(r,y,n,true);
  r.spawn=r.t+1.3+q()*1.4;
 }
 if(r.pos>=course.end){r.done=true;r.pos=course.end;r.speed=0;r.sections.add(course.sections.at(-1).id)}
}
