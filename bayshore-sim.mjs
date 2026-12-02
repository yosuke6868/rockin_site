export const LANES=[-3.55,0,3.55];
export const SECTIONS=[
 {id:'dock',name:'埠頭の灯り',from:0,to:1650,limit:80,brief:'クレーンとコンテナ列が見える港湾区間'},
 {id:'tunnel',name:'湾岸トンネル',from:1650,to:2980,limit:70,brief:'低い天井に照明が一直線に続く'},
 {id:'city',name:'臨海ジャンクション',from:2980,to:4620,limit:75,brief:'高層ビルと頭上の分岐標識'},
 {id:'bridge',name:'海上の橋',from:4620,to:6590,limit:80,brief:'港の灯りを見渡す長い海上区間'},
 {id:'east',name:'東のコンテナ埠頭',from:6590,to:9000,limit:80,brief:'トラックが行き交う広い港湾道路'},
];
export const END=SECTIONS.at(-1).to;
export const TUNNEL=SECTIONS[1];
export const BRIDGE=SECTIONS[3];
export const FORK=BRIDGE.from;
const INNER=[
 ...SECTIONS.slice(0,3),
 {id:'ramp',name:'都心連絡ランプ',from:FORK,to:5680,limit:65,brief:'湾岸線から左に分かれ、街を見下ろす高架へ登る'},
 {id:'canyon',name:'高層ビルの谷間',from:5680,to:7850,limit:65,brief:'近くに迫るガラスのビルと、何層にも重なる高架道路'},
 {id:'inner-tunnel',name:'都心アンダーパス',from:7850,to:9100,limit:60,brief:'暖色の照明が続く短い地下区間',kind:'tunnel'},
 {id:'loop',name:'都心環状・夜景デッキ',from:9100,to:12200,limit:70,brief:'タワーを右手に都心の灯りが広がる高架区間'},
];
export const ROUTES=[
 {id:'bay',code:'B',name:'湾岸線',course:'湾岸線・海上橋',sections:SECTIONS,end:END},
 {id:'inner',code:'C1',name:'都心環状',course:'都心環状・高架',sections:INNER,end:INNER.at(-1).to},
];
export const route=id=>ROUTES.find(r=>r.id===id)??ROUTES[0];
export const startsFor=id=>[...route(id).sections.slice(0,3),{id:'junction',name:'分岐の手前',from:FORK-320},...route(id).sections.slice(3)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>t*t*(3-2*t);
const band=(d,a,b)=>ease(clamp((d-a)/(b-a),0,1));
export function section(d,id='bay'){
 const list=route(id).sections;
 return list.find(s=>d<s.to)??list.at(-1);
}
export const terrainAt=(d,id)=>{const z=section(d,id);return z.kind??z.id};
export function roadCurve(d,id='bay'){
 const shared=-63*band(d,120,730)+87*band(d,960,1590)-41*band(d,1830,2530)+107*band(d,3120,3770)-124*band(d,3730,4500);
 if(id==='inner')return shared-145*band(d,FORK,FORK+740)+109*band(d,5570,6320)+73*band(d,6480,7160)-107*band(d,7280,7950)-28*band(d,7950,8840)+155*band(d,9240,10250)-177*band(d,10420,11600);
 return shared+61*band(d,4940,5810)-75*band(d,6130,6900)+97*band(d,7350,8240)-46*band(d,8260,8860);
}
export function roadHeight(d,id='bay'){
 const small=.79*Math.sin(d*.0042)+.29*Math.cos(d*.011);
 const shared=small-11*band(d,1370,1790)+11*band(d,2700,3140)+21*band(d,4300,5040);
 if(id==='inner')return shared+9*band(d,FORK,5500)-42*band(d,7200,7980)+41*band(d,8850,9640)-9*band(d,11170,12150);
 return shared-21*band(d,6110,6850);
}
export function chooseRoute(r,id){
 if(!ROUTES.some(x=>x.id===id)||r.pos>=FORK||r.done)return false;
 r.path=id;
 return true;
}
export function seeded(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
const paint=['#82969c','#aca8b3','#d2c1ac','#57748c','#675570','#7e8c91','#aa746c','#53636a','#8f8087','#b0bab1'];
export function makeDrive(id='dock',rng,path='bay'){
 const selected=route(path),starts=startsFor(selected.id),s=starts.find(x=>x.id===id)??starts[0],station=s.from;
 const r={path:selected.id,origin:s.id,start:station,pos:station+6,speed:17.4,x:LANES[1],lane:1,t:0,cruise:true,cars:[],traffic:rng??seeded(77891+selected.sections.indexOf(s)*9827+Number(s.id==='junction')*1787),passed:0,moves:0,rejected:0,touches:0,lastFeedback:0,feedback:'',done:false,crash:null,sections:new Set([section(station,selected.id).id]),spawn:0,serial:0};
 const seed=[[-84,0],[-54,2],[-33,1],[24,0],[36,1],[63,2],[83,0],[128,1],[160,2],[193,0],[240,1],[307,2],[350,1],[433,0],[510,2],[572,1],[653,0],[700,2],[755,1]];
 for(const [d,lane] of seed)add(r,r.pos+d,lane,false);
 for(let i=0;i<13;i++)add(r,r.pos-100+i*56+(i%3)*9,i%2,true);
 return r;
}
function add(r,pos,lane,oncoming){
 const q=r.traffic;
 const roll=q(),kind=roll<.14?'truck':roll<.33?'van':roll<.42?'taxi':'sedan';
 const target=oncoming?18+q()*10:lane===0?15.5+q()*5:lane===1?18.5+q()*4:21+q()*4;
 const limit=section(pos,r.path).limit/3.6;
 r.cars.push({id:++r.serial,pos,lane,x:oncoming?10.7+3.55*lane:LANES[lane],oncoming,kind,coat:paint[Math.floor(q()*paint.length)],target:Math.min(target,limit+3.5),speed:Math.min(target,limit),brake:false,wasAhead:pos>r.pos,passed:false});
}
export function laneChange(r,delta){
 if(r.done||![-1,1].includes(delta))return false;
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
 if(r.done||!Number.isFinite(dt)||dt<=0)return;
 if(dt>.0471){while(dt>.047&&!r.done){advance(r,.047,ctrl);dt-=.047}if(dt>0&&!r.done)advance(r,dt,ctrl);return}
 r.t+=dt;
 const course=route(r.path),zone=section(r.pos,r.path),v=r.speed,near=lead(r),gap=near?near.pos-r.pos:Infinity;
 const next=course.sections[course.sections.indexOf(zone)+1];
 let wanted=zone.limit/3.6-.4;
 if(next&&next.limit<zone.limit&&zone.to-r.pos<225)wanted=Math.min(wanted,Math.sqrt((next.limit/3.6-.4)**2+1.6*Math.max(0,zone.to-r.pos-25)));
 const following=gap<95?Math.max(0,near.speed+(gap-13-v*.74)*.29):Infinity;
 if(r.cruise&&!ctrl.gas)wanted=Math.min(wanted,following);
 let accel=ctrl.brake?-5.25:ctrl.gas?1.97-v*.016:r.cruise?clamp((wanted-v)*1.08,-3.8,1.7):-.42-v*.012;
 if(r.cruise&&!ctrl.gas&&gap<7+v*.16&&v>near.speed)accel=Math.min(accel,-5.8);
 r.speed=clamp(v+accel*dt,0,33);
 r.pos+=(v+r.speed)*.5*dt;
 r.x+=(LANES[r.lane]-r.x)*(1-Math.exp(-dt*2.8));
 r.sections.add(zone.id);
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
  if(!r.cars.some(c=>!c.oncoming&&c.lane===l&&Math.abs(c.pos-x)<52))add(r,x,l,false);
  const y=r.pos+640+q()*310,n=q()<.5?0:1;
  if(!r.cars.some(c=>c.oncoming&&c.lane===n&&Math.abs(c.pos-y)<44))add(r,y,n,true);
  r.spawn=r.t+1.3+q()*1.4;
 }
 if(r.pos>=course.end){r.done=true;r.pos=course.end;r.speed=0;r.sections.add(course.sections.at(-1).id)}
}
