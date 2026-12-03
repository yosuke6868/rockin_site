// Fictional, game-scale Tokyo Bay. World units are metres and seconds.
export const KNOTS=1.943844;
export const DEG=Math.PI/180;
export const TELEGRAPH=[
 {name:'後進',label:'ASTERN',speed:-4},
 {name:'停止',label:'STOP',speed:0},
 {name:'微速',label:'SLOW',speed:3.6},
 {name:'半速',label:'HALF',speed:7.2},
 {name:'全速',label:'FULL',speed:12.2},
];
export const STOP=1;
export const MODES=['course','practice'];
export const DOCK_LIMITS={distance:8,angle:14*DEG,speed:1.05,hold:1.05};
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const toward=(v,to,delta)=>v+clamp(to-v,-delta,delta);
const dir=h=>[Math.sin(h),Math.cos(h)];
const offset=(x,z,h,fwd,right=0)=>[x+Math.sin(h)*fwd+Math.cos(h)*right,z+Math.cos(h)*fwd-Math.sin(h)*right];

export const BAY_ROUTES=[
 {
  id:'odaiba',name:'お台場・光の海峡',subtitle:'レインボーブリッジの下をくぐり、対岸のターミナルへ。',level:'入門',theme:'blue',
  start:{x:0,z:-492,h:0.02},gate:[[-14,-169,50],[24,127,55],[80,400,55]],
  dock:{x:122,z:696,h:0,name:'お台場東ふ頭'},par:147,practicePar:70,
  bounds:[-370,475,-670,1050],current:{x:.13,z:.04},
  quays:[
   {x:-405,z:-630,w:152,l:345,kind:'promenade'},{x:-494,z:-235,w:230,l:945,kind:'city'},
   {x:237,z:-515,w:330,l:523,kind:'city'},{x:236,z:113,w:353,l:554,kind:'city'},
   {x:143,z:655,w:103,l:291,kind:'terminal'},{x:-515,z:957,w:1080,l:180,kind:'city'},
  ],
  bridge:{z:-26,west:-267,east:240,y:45,pylons:[-151,151],style:'suspension',name:'レインボーブリッジ'},
  scenes:[{kind:'sail',x:353,z:351,h:125,w:85},{kind:'tower',x:-365,z:578,h:185,w:58},{kind:'wheel',x:300,z:615,h:91,w:72}],
 },
 {
  id:'yokohama',name:'横浜・みなとみらい',subtitle:'観覧車とガラスのビル群を眺め、S字の航路を抜ける。',level:'中級',theme:'rose',
  start:{x:4,z:-550,h:-.28},gate:[[-83,-276,54],[-116,20,57],[-19,318,54],[79,549,49]],
  dock:{x:131,z:772,h:0,name:'みなとみらい客船ふ頭'},par:182,practicePar:72,
  bounds:[-440,445,-725,1105],current:{x:.32,z:-.18},
  quays:[
   {x:-544,z:-691,w:256,l:478,kind:'city'},{x:-568,z:-131,w:286,l:855,kind:'city'},
   {x:-581,z:723,w:330,l:322,kind:'promenade'},
   {x:240,z:-630,w:362,l:702,kind:'city'},{x:250,z:120,w:385,l:554,kind:'promenade'},
   {x:151,z:701,w:175,l:319,kind:'terminal'},{x:-400,z:1065,w:945,l:174,kind:'city'},
  ],
  bridge:{z:155,west:-284,east:253,y:43,pylons:[-198,165],style:'cable',name:'ベイブリッジ'},
  scenes:[{kind:'tower',x:-347,z:684,h:217,w:67},{kind:'wheel',x:-286,z:543,h:105,w:85},{kind:'sail',x:-396,z:476,h:150,w:104}],
 },
 {
  id:'keihin',name:'京浜運河・工業夜景',subtitle:'ガントリークレーンの間を抜け、直角に曲がって接岸。',level:'上級',theme:'amber',
  start:{x:-32,z:-517,h:.24},gate:[[28,-238,54],[76,62,51],[109,332,54],[12,577,50]],
  dock:{x:-126,z:609,h:-Math.PI/2,name:'京浜第3バース'},par:171,practicePar:78,
  bounds:[-390,386,-680,1000],current:{x:.44,z:.23},
  quays:[
   {x:-446,z:-660,w:219,l:612,kind:'industrial'},{x:-437,z:-32,w:225,l:571,kind:'industrial'},
   {x:218,z:-646,w:322,l:921,kind:'industrial'},{x:234,z:291,w:330,l:684,kind:'industrial'},
   {x:-314,z:631,w:318,l:254,kind:'terminal'},{x:-480,z:910,w:970,l:160,kind:'industrial'},
  ],
  bridge:{z:-121,west:-230,east:220,y:41,pylons:[-160,160],style:'truss',name:'京浜連絡橋'},
  scenes:[{kind:'crane',x:249,z:461,h:67,w:65},{kind:'crane',x:-239,z:312,h:77,w:81},{kind:'stacks',x:-250,z:175,h:91,w:48}],
 },
];

export const getRoute=id=>BAY_ROUTES.find(r=>r.id===id)??BAY_ROUTES[0];
export function createRun(routeId='odaiba',mode='course'){
 const route=getRoute(routeId),practice=mode==='practice',d=route.dock;
 const [x,z]=practice?offset(d.x,d.z,d.h,-82,-13):[route.start.x,route.start.z];
 return {
  route:route.id, mode:practice?'practice':'course', status:'ready',x,z,h:practice?d.h+.11:route.start.h,
  speed:practice?2.3:0,side:0,turn:0,throttle:practice?2:3,elapsed:0,
  gate:practice?route.gate.length:0,stable:0,overspeed:0,collisions:0,contact:0,result:null,
 };
}
export function begin(run){
 if(run.status!=='ready')return false;
 run.status='sailing';return true;
}
export function setThrottle(run,n){
 if(run.status==='done'||!Number.isInteger(n))return;
 run.throttle=clamp(n,0,TELEGRAPH.length-1);
}
export function guidance(run){
 const route=getRoute(run.route),d=route.dock,g=route.gate[run.gate];
 const [x,z]=g??[d.x,d.z];
 const dx=x-run.x,dz=z-run.z,rad=wrap(Math.atan2(dx,dz)-run.h);
 const dockDist=Math.hypot(run.x-d.x,run.z-d.z);
 const along=(d.x-run.x)*Math.sin(d.h)+(d.z-run.z)*Math.cos(d.h);
 const cross=(d.x-run.x)*Math.cos(d.h)-(d.z-run.z)*Math.sin(d.h);
 return {rad,dx,dz,range:Math.hypot(dx,dz),gate:g??null,dockDist,along,cross,dockAngle:wrap(d.h-run.h),speed:Math.hypot(run.speed,run.side),remaining:(run.mode==='practice'?route.practicePar:route.par)-run.elapsed};
}
function inside(run,x,z,h,route){
 const [minX,maxX,minZ,maxZ]=route.bounds;
 // Three hull samples catch the bow and stern even at oblique angles.
 for(const fwd of [-8.1,0,8.1]){
  const [a,b]=offset(x,z,h,fwd),r=4.25;
  if(a<minX+r||a>maxX-r||b<minZ+r||b>maxZ-r)return true;
  for(const q of route.quays){
   const nx=clamp(a,q.x,q.x+q.w),nz=clamp(b,q.z,q.z+q.l);
   if((a-nx)**2+(b-nz)**2<r*r)return true;
  }
 }
 return false;
}
export function scoreArrival({dockDist,angle,speed,elapsed,par,collisions,overspeed}){
 const position=Math.min(19,dockDist*1.65),heading=Math.min(12,Math.abs(angle)/DEG*.66);
 const approach=Math.min(10,Math.abs(speed)*7),late=Math.min(16,Math.max(0,elapsed-par)*.30);
 const incidents=Math.min(42,collisions*12+overspeed*.9);
 const score=Math.max(0,Math.round(100-position-heading-approach-late-incidents));
 return {score,grade:score>=92?'S':score>=82?'A':score>=66?'B':'C',dockDist,angle,speed,elapsed,collisions,overspeed};
}
function tick(run,dt,wheel,thruster,route){
 const target=TELEGRAPH[run.throttle].speed,prev=run.speed,hb=run.h;
 run.elapsed+=dt;run.contact=Math.max(0,run.contact-dt);
 const slowing=Math.abs(target)<Math.abs(prev)||target*prev<0;
 const acc=target===0?.57:slowing&&target*prev<0?1.32:.86;
 run.speed=toward(run.speed,target,acc*dt);
 const sideAvailable=Math.max(0,1-Math.abs(run.speed)/6);
 run.side=toward(run.side,1.75*thruster*sideAvailable,dt*(thruster?1.18:1.62));
 const rotation=(.077+Math.min(.23,Math.abs(run.speed)*.021))*(run.speed<-.42?-.66:1);
 run.turn=toward(run.turn,wheel*rotation,dt*.69);
 const h=wrap(hb+run.turn*dt),[hx,hz]=dir((hb+run.turn*dt*.5));
 const drift=1-Math.min(.69,Math.abs(run.speed)*.050);
 const x=run.x+(hx*(prev+run.speed)*.5+hz*run.side+route.current.x*drift)*dt;
 const z=run.z+(hz*(prev+run.speed)*.5-hx*run.side+route.current.z*drift)*dt;
 if(inside(run,x,z,h,route)){
  if(run.contact===0){run.collisions++;run.contact=1.4}
  run.speed=0;run.side=0;run.turn=0;
 }else{
  run.x=x;run.z=z;run.h=h;
 }
 let g=guidance(run);
 if(g.gate&&g.range<=g.gate[2]){
  run.gate++;g=guidance(run);
 }
 if(g.dockDist<103&&Math.abs(run.speed)>4.2)run.overspeed+=dt;
 const dockable=!g.gate&&g.dockDist<=DOCK_LIMITS.distance&&Math.abs(g.dockAngle)<=DOCK_LIMITS.angle&&g.speed<=DOCK_LIMITS.speed&&run.throttle===STOP&&thruster===0;
 run.stable=dockable?run.stable+dt:0;
 if(run.stable>=DOCK_LIMITS.hold){
  run.result=scoreArrival({dockDist:g.dockDist,angle:g.dockAngle,speed:g.speed,elapsed:run.elapsed,par:run.mode==='practice'?route.practicePar:route.par,collisions:run.collisions,overspeed:run.overspeed});
  run.status='done';run.speed=0;run.side=0;run.turn=0;
 }
}
export function advance(run,dt,{wheel=0,thruster=0}={}){
 if(run.status!=='sailing'||!Number.isFinite(dt)||dt<=0)return;
 const route=getRoute(run.route);
 wheel=Number.isFinite(wheel)?clamp(wheel,-1,1):0;
 thruster=Number.isFinite(thruster)?clamp(thruster,-1,1):0;
 const steps=Math.ceil(Math.min(dt,.25)*45);
 for(let i=0;i<steps&&run.status==='sailing';i++)tick(run,Math.min(dt,.25)/steps,wheel,thruster,route);
}

export const RECORD_KEY='mentor-desk:ferry:v1';
const keyOf=(route,mode)=>route+'/'+mode;
function validRecord(o){
 return o&&Number.isInteger(o.score)&&o.score>=0&&o.score<=100&&Number.isFinite(o.dockDist)&&o.dockDist>=0&&o.dockDist<=8&&Number.isFinite(o.elapsed)&&o.elapsed>=0;
}
export function sanitizeRecords(value){
 const result={};
 for(const {id} of BAY_ROUTES)for(const mode of MODES){
  const key=keyOf(id,mode),item=value?.[key];
  if(validRecord(item))result[key]={score:item.score,dockDist:item.dockDist,elapsed:item.elapsed};
 }
 return result;
}
export function recordArrival(records,run){
 if(run.status!=='done'||!validRecord(run.result))return false;
 const key=keyOf(run.route,run.mode),prev=records[key],{score,dockDist,elapsed}=run.result;
 if(prev&&(score<prev.score||score===prev.score&&(dockDist>prev.dockDist||dockDist===prev.dockDist&&elapsed>=prev.elapsed)))return false;
 records[key]={score,dockDist,elapsed};return true;
}
export const bestFor=(records,route,mode)=>records[keyOf(route,mode)]??null;
