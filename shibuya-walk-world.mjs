// A fictional, compressed walking map. Coordinates are world metres, north is +z.
export const MAP={west:-158,east:102,south:-114,north:144};
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const yawWrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const smooth=t=>{const u=clamp(t,0,1);return u*u*(3-2*u)};
export const terrain=(x,z)=>4.1*smooth((z-33)/79)*smooth((-x-20)/77);
export const START={x:23.5,z:-21,yaw:-.70,pitch:.035};
export const STREET_STAMINA=8;
const ENCOUNTER={policePace:2.72,riotPace:3.02,firePace:2.90,crowdPace:1.28,arrestTime:2.20,counterWindup:.85,counterPause:2.10,
 counterGuard:1.08,maxCrowd:2};
export const ELECTION_STAND={x:17.4,z:-16.0,yaw:Math.PI};
const ELECTION_SHAPE={w:1.12,h:.63,r:0};
export function electionSpeaker(time,motion,world){
 const gesture=motion?.46+.35*Math.sin(time*2.1)*Math.sin(time*.56)**2:0;
 const pose={x:ELECTION_STAND.x+.07,z:ELECTION_STAND.z+.23,yaw:ELECTION_STAND.yaw,
  rig:{legs:[0,0,0,0],arms:[-.73-gesture,-.40,-1.02+.31*gesture,-.72],torso:[.04*gesture,0,0,.09*gesture],offset:0}};
 return world?.speaker?physicalCastPose(world.speaker,pose,time,motion):pose;
}
export const SIGHTS=[
 {id:'hachi',name:'駅前広場',x:25,z:-23,r:12,tip:'待ち合わせの広場。正面にスクランブル交差点。'},
 {id:'cross',name:'スクランブル交差点',x:0,z:0,r:10,tip:'大画面と二方向の車列が見える交差点。'},
 {id:'gate',name:'センター街入口',x:-20,z:29,r:11,tip:'アーチをくぐって、看板の連なる通りへ。'},
 {id:'arcade',name:'センター街の路地',x:-103,z:29,r:15,tip:'小さな店が並ぶ歩行者通り。'},
 {id:'inok',name:'井の頭通り',x:-121,z:69,r:14,tip:'センター街と坂の上を結ぶ通り。'},
 {id:'slope',name:'スペイン坂',x:-75,z:94,r:13,tip:'足元が緩やかに上がり、ネオンの上が見えてくる。'},
 {id:'east',name:'東口ガード下',x:76,z:15,r:16,tip:'高架下から見上げる、もうひとつの駅前。'},
];
export const ROADS=[
 {id:'avenue',x:-10,z:-129,w:20,d:286,kind:'main',axis:'z'},
 {id:'cross',x:-175,z:-9,w:291,d:18,kind:'main',axis:'x'},
 {id:'center',x:-160,z:25,w:150,d:9,kind:'walk',axis:'x'},
 {id:'inok',x:-160,z:63,w:150,d:13,kind:'side',axis:'x'},
 {id:'north',x:-164,z:109,w:154,d:9,kind:'side',axis:'x'},
 {id:'slope',x:-80,z:31,w:10,d:112,kind:'walk',axis:'z'},
 {id:'westlane',x:-125,z:10,w:9,d:129,kind:'side',axis:'z'},
 {id:'middlelane',x:-47,z:10,w:7,d:99,kind:'walk',axis:'z'},
 {id:'south',x:-163,z:-50,w:242,d:9,kind:'side',axis:'x'},
 {id:'southwest',x:-96,z:-114,w:9,d:104,kind:'side',axis:'z'},
 {id:'southmid',x:-48,z:-111,w:9,d:100,kind:'walk',axis:'z'},
 {id:'eastnorth',x:42,z:8,w:9,d:145,kind:'side',axis:'z'},
 {id:'eastpass',x:16,z:35,w:95,d:9,kind:'walk',axis:'x'},
 {id:'eaststreet',x:13,z:77,w:100,d:12,kind:'side',axis:'x'},
];
export const PLAZAS=[
 {x:12,z:-37,w:34,d:27,id:'hachi'},{x:-115,z:81,w:24,d:24,id:'park'},
 {x:55,z:10,w:47,d:21,id:'east'},{x:-40,z:79,w:22,d:21,id:'pocket'},
];
export function seeded(initial){let k=initial>>>0;return ()=>{k=(Math.imul(k,1664525)+1013904223)>>>0;return k/4294967296}}
const ranges=[
 // Explicit block bands leave gaps for alleys as well as the named streets.
 {xs:[[-155,-129],[-112,-84],[-68,-49],[-39,-13]],zs:[[13,23],[36,59],[80,105],[120,139]],area:'west'},
 {xs:[[-155,-102],[-83,-52],[-35,-13]],zs:[[-112,-77],[-71,-54],[-39,-13]],area:'south'},
 {xs:[[15,39],[54,67],[83,103]],zs:[[14,31],[46,60],[63,73],[93,116],[123,139]],area:'east'},
 {xs:[[14,39],[49,69],[82,104]],zs:[[-113,-89],[-80,-54],[-45,-14]],area:'station'},
];
const LANDMARKS=[
 {id:'q',name:'CROSS VISION',x:-36,z:11,w:22,d:13,h:38,facade:2,screen:1,led:0,texture:3},
 {id:'magnet',name:'NEON CORNER',x:14,z:12,w:23,d:17,h:27,facade:7,screen:2,led:1,texture:1},
 {id:'west',name:'STUDIO 109',x:-63,z:-38,w:14,d:19,h:27,facade:3,led:4,texture:3},
 {id:'station',name:'SHIBUYA STATION',x:48,z:-37,w:21,d:24,h:21,facade:1,led:3,texture:2},
 {id:'tower',name:'NORTH TOWER',x:53,z:91,w:13,d:21,h:53,facade:3,led:6,texture:2},
];
function overlaps(a,b,margin=0){return a.x<b.x+b.w+margin&&a.x+a.w>b.x-margin&&a.z<b.z+b.d+margin&&a.z+a.d>b.z-margin}
export function makeDistrict(){
 const rng=seeded(312904),buildings=LANDMARKS.map(b=>({...b,base:terrain(b.x+b.w/2,b.z+b.d/2),seed:10+b.h}));
 for(const {xs,zs,area} of ranges)for(const [x0,x1] of xs)for(const [z0,z1] of zs){
  const W=x1-x0,D=z1-z0,n=W>28?3:W>19?2:1;
  for(let i=0;i<n;i++){
   const gap=1.35+1.6*rng(),x=x0+i*W/n+gap/2,z=z0+rng()*Math.min(3,D*.16);
   const w=W/n-gap,d=D-(z-z0)-rng()*Math.min(6,D*.28)-.7;
   const b={x,z,w,d,h:5.3+rng()*(area==='west'&&z0>33?12:29),facade:Math.floor(rng()*8),texture:Math.floor(rng()*4),led:Math.floor(rng()*12),seed:Math.floor(rng()*400)};
   if(PLAZAS.some(p=>overlaps(p,b,1))||buildings.some(k=>overlaps(b,k,1.1)))continue;
   b.base=terrain(x+w/2,z+d/2);
   buildings.push(b);
  }
 }
 const distant=[];
 for(let i=0;i<97;i++){
  const dir=i*Math.PI*2/97,rx=172+rng()*85,rz=163+rng()*65,x=-24+Math.sin(dir)*rx,z=17+Math.cos(dir)*rz;
  distant.push({x,z,w:8+rng()*19,d:7+rng()*18,h:20+rng()*83,base:0,facade:Math.floor(rng()*8),texture:Math.floor(rng()*4),seed:i+100});
 }
 return {buildings,distant};
}
export const DISTRICT=makeDistrict();
export const eyeHeight=1.68;
// Cap the horizontal field of view so objects at the edge of a very wide
// phone viewport still look in proportion.
export const verticalTan=aspect=>aspect<1?.82:Math.min(.66,1.12/aspect);
export function canStand(x,z,margin=.38){
 if(x<MAP.west+margin||x>MAP.east-margin||z<MAP.south+margin||z>MAP.north-margin)return false;
 return !DISTRICT.buildings.some(b=>x>b.x-margin&&x<b.x+b.w+margin&&z>b.z-margin&&z<b.z+b.d+margin);
}
export function newWalker(origin=START){return {...origin,pitch:origin.pitch??0,step:0,bob:0,walked:0,seen:new Set(),swingAt:-Infinity,swingPending:false,swingQueued:0,stamina:STREET_STAMINA,arrestProgress:0}}
function slide(x,z,dx,dz){
 if(canStand(x+dx,z))x+=dx;
 if(canStand(x,z+dz))z+=dz;
 return {x,z};
}
function walkGoal(p,strafe,forward,dt,fast){
 const d=Math.hypot(strafe,forward);
 if(d>1){strafe/=d;forward/=d}
 const c=Math.cos(p.yaw),s=Math.sin(p.yaw),speed=fast?7.1:4.35,distance=speed*clamp(dt,0,.055);
 const dx=(strafe*c+forward*s)*distance,dz=(forward*c-strafe*s)*distance;
 return slide(p.x,p.z,dx,dz);
}
function moveTo(p,goal){
 const step=Math.hypot(p.x-goal.x,p.z-goal.z);
 p.x=goal.x;p.z=goal.z;
 p.walked+=step;p.step+=step*3.1;p.bob+=(Math.min(1,step*11)-p.bob)*.30;
 const found=[];
 for(const a of SIGHTS)if(!p.seen.has(a.id)&&Math.hypot(p.x-a.x,p.z-a.z)<a.r){p.seen.add(a.id);found.push(a)}
 return found;
}
export function moveWalker(p,strafe,forward,dt,fast=false){return moveTo(p,walkGoal(p,strafe,forward,dt,fast))}
const crossing=[
 [[-15,-12],[15,-12]], [[15,12],[-15,12]], [[-13,13],[-13,-13]],[[13,-13],[13,13]],
 [[-14,-13],[14,13]],[[14,-12],[-14,12]],
];
const loops=[
 [[-15,14],[-15,29],[-68,29],[-123,29],[-120,69],[-77,69],[-77,113],[-45,113],[-44,69],[-44,29]],
 [[-148,29],[-124,29],[-122,69],[-77,69],[-76,113],[-124,113],[-122,68],[-145,68]],
 [[14,-12],[33,-18],[44,-17],[45,-7],[45,37],[76,39],[77,11],[47,10],[27,10],[13,12]],
 [[-13,-12],[-40,-12],[-43,-42],[-43,-52],[-77,-49],[-95,-44],[-94,-12]],
];
const makePath=(pts,loop=false)=>{
 const list=[];let length=0;
 for(let i=0;i<pts.length-1;i++){
  const [x,z]=pts[i], [a,b]=pts[i+1],d=Math.hypot(a-x,b-z);
  if(d>0){list.push({x,z,a,b,d,start:length,yaw:Math.atan2(a-x,b-z)});length+=d}
 }
 const corners=list.map((n,j)=>{
  const prev=list[j-1]??(loop?list.at(-1):null);
  if(!prev)return null;
  const half=Math.min(.91,prev.d*.21,n.d*.21);
  const ax=n.x-(prev.a-prev.x)*half/prev.d,az=n.z-(prev.b-prev.z)*half/prev.d;
  const bx=n.x+(n.a-n.x)*half/n.d,bz=n.z+(n.b-n.z)*half/n.d;
  const turn={half,ax,az,bx,bz,x:n.x,z:n.z};
  return [.15,.33,.5,.67,.85].every(t=>{const p=onTurn(turn,t);return canStand(p.x,p.z,.39)})?turn:null;
 });
 return {list,length,corners,loop};
};
const paths=loops.map(a=>makePath([...a,a[0]],true));
const plazaPath=makePath([[19,-17],[27,-20],[37,-24],[38,-32],[27,-33],[17,-26],[19,-17]],true);
const crossings=crossing.map(a=>makePath(a));
function onTurn(c,t){
 const u=1-t;
 return {x:u*u*c.ax+2*t*u*c.x+t*t*c.bx,z:u*u*c.az+2*t*u*c.z+t*t*c.bz,
  yaw:Math.atan2(u*(c.x-c.ax)+t*(c.bx-c.x),u*(c.z-c.az)+t*(c.bz-c.z))};
}
export function positionOn(path,t){
 const p=clamp(t,0,path.length),found=path.list.findIndex(k=>p<k.start+k.d),i=found<0?path.list.length-1:found,n=path.list[i];
 const local=p-n.start,q=local/n.d;
 const here=path.corners?.[i],next=path.corners?.[i+1]??(path.loop&&i===path.list.length-1?path.corners[0]:null);
 if(here&&local<here.half)return onTurn(here,.5+local/(2*here.half));
 if(next&&n.d-local<next.half)return onTurn(next,.5-(n.d-local)/(2*next.half));
 return {x:n.x+(n.a-n.x)*q,z:n.z+(n.b-n.z)*q,yaw:n.yaw};
}

export function trafficPhase(t,held){
 if(held)return {walk:true,ns:'red',ew:'red',name:'歩行者青に固定',left:null};
 const n=((t%64)+64)%64;
 if(n<22)return {walk:true,ns:'red',ew:'red',name:'歩行者が横断中',left:Math.ceil(22-n)};
 if(n<25)return {walk:false,ns:'red',ew:'red',name:'切替 · 全方向赤',left:Math.ceil(25-n)};
 if(n<40)return {walk:false,ns:n<38?'green':'amber',ew:'red',name:'南北の車が通行',left:Math.ceil(40-n)};
 if(n<43)return {walk:false,ns:'red',ew:'red',name:'切替 · 全方向赤',left:Math.ceil(43-n)};
 if(n<60)return {walk:false,ns:'red',ew:n<58?'green':'amber',name:'東西の車が通行',left:Math.ceil(60-n)};
 return {walk:false,ns:'red',ew:'red',name:'切替 · 全方向赤',left:Math.ceil(64-n)};
}
const CARS=['#e7d1c4','#9bc5de','#a4a9be','#d7989f','#7e9ac7','#8698ae','#ddd8d5','#c9b57e'];
const COATS=['#cba491','#527da1','#778569','#ca838d','#818ca5','#b9af9d','#c1d1dc','#5a7489','#a98fc1','#355385'];
export function newTraffic(){
 const r=seeded(62587),cars=[],people=[];
 for(let lane=0;lane<8;lane++)for(let i=0;i<5;i++){
  const axis=lane<4?'ns':'ew',sign=lane%4<2?1:-1;
  const p=-22-i*(9+r()*2),color=CARS[(r()*CARS.length)|0],van=r()<.23;
  const promo=lane===7&&i===0;
  cars.push({lane,axis,sign,offset:-(lane%2?5.6:2.7)*sign,p,speed:0,color,van:van||promo,promo,taxi:!van&&!promo&&(i+2*lane)%7===0});
 }
 for(let i=0;i<58;i++){
  const path=i<3?plazaPath:paths[i%paths.length],start=r()*path.length;
  people.push({path,onCross:false,p:i===0?0:i===1?9:i===2?34:start,speed:1.04+r()*.81,color:COATS[i%COATS.length],layer:r()*.64-.32,scale:.86+r()*.26});
 }
 for(let i=0;i<36;i++){
  const path=crossings[i%crossings.length];people.push({path,onCross:true,p:i<14?r()*path.length:0,wait:r()*5,speed:1.62+r()*.59,color:COATS[(i*7+3)%COATS.length],layer:r()*3.4-1.7,scale:.84+r()*.25,side:i%2?1:-1});
 }
 for(const o of people){o.gaitDistance=o.p;o.gaitBlend=o.p>0||!o.onCross?1:0}
 return {time:0,signalTime:0,held:false,cars,people,incidents:[],roadblocks:[]};
}
const stopLine=axis=>axis==='ns'?-13.5:-14.5;
function blockedAhead(s,car){
 let limit=Infinity;
 for(const b of s.roadblocks??[])if(b.lane===car.lane&&car.p<b.p+4.6)limit=Math.min(limit,b.p-7);
 return limit;
}
export function phaseOf(s){
 const phase=trafficPhase(s.signalTime,s.held);
 if(s.held&&s.cars.some(c=>c.p>stopLine(c.axis)+.02&&c.p<17&&blockedAhead(s,c)>=17))
  return {...phase,walk:false,name:'交差点の車が通過中'};
 return phase;
}
export function trafficHold(s,flag){
 const next=Boolean(flag);
 if(s.held&&!next)s.signalTime=0;
 s.held=next;
}
export function stepTraffic(s,dt,player=null){
 const step=clamp(dt,0,.055),before=s.time;
 s.time+=step;
 if(!s.held)s.signalTime+=step;
 if(s.incidents?.length)s.incidents=s.incidents.filter(i=>{
  if(!expiredIncident(i,s.time))return true;
  const o=i.rescue?.patient;
  if(o?.carriedPose){o.streetPose={x:o.carriedPose.x,z:o.carriedPose.z};o.carriedPose=null}
  return false;
 });
 wantedHealth(s,player);
 if(player&&!player.custody)dispatchReinforcement(s,player);
 const phase=phaseOf(s),street=new StreetGrid(),units=emergencyVehicles(s,before);
 street.add(ELECTION_STAND,ELECTION_STAND,'prop',ELECTION_SHAPE);
 for(const car of s.cars)street.add(car,carPose(car),'vehicle',vehicleShape(car));
 for(const b of roadBarricades(s))street.add(b,b,'barrier',vehicleShape(b));
 for(const u of units)street.add(u.actor,u,'vehicle',vehicleShape(u.actor));
 for(const i of s.incidents??[]){
  const j=i.rescue;
  if(j?.cart&&['approach','loading','transport','boarding'].includes(j.stage)&&!i.teams.ambulance.wreck)street.add(j,j.cart,'stretcher',TROLLEY_SHAPE);
  if(j&&i.teams.ambulance.wreck&&!['departed','aborted'].includes(j.stage)){
   if(j.patient.carriedPose){j.patient.streetPose=j.patient.carriedPose;j.patient.carriedPose=null;}
   rescueStage(j,'aborted',s.time);
  }
 }
 if(player)street.add(player,player,'player',{r:PLAYER_RADIUS,w:PLAYER_RADIUS,h:PLAYER_RADIUS});
 const cast=registerStreetCast(s,street);
 for(const u of units){
  for(const pose of emergencyCrewPoses(u,before)){
   if(pose.exiting)continue;
   if(pose.actor.streetPose)street.add(pose.actor,pose,'person',personShape(pose.actor));
   else spawnPerson(street,pose.actor,pose);
  }
 }
 for(const o of s.people){
  if(o.carriedPose||o.injury?.loaded)continue;
  if(o.streetPose)street.add(o,o.streetPose,'person',personShape(o));
  else spawnPerson(street,o,wishPedestrian(o,before));
 }
 for(let lane=0;lane<8;lane++){
  const ordered=s.cars.filter(c=>c.lane===lane).sort((a,b)=>b.p-a.p);
  let lead=Infinity;
  for(const car of ordered){
   if(carStoppedByCrash(car,s.time)||carStoppedByPunch(car,s.time)){car.speed=0;lead=car.p-(car.van?8.3:7.3);continue}
   const stop=stopLine(car.axis),signal=phase[car.axis];
   const max=signal==='green'||car.p>stop+.02?lead:Math.min(lead,stop);
   const limit=Math.max(car.p,Math.min(max,blockedAhead(s,car)));
   const b=street.bodies.get(car),start=car.p;
   car.speed=Math.min(11,car.speed+step*4.2);
   const next=Math.min(start+car.speed*step,limit),goal=carPose(car,next);
   const hit=street.hit(b,goal,vehicleObstacles);
   car.p=start+(next-start)*castFraction(b,goal,hit);
   if(car.p-start<car.speed*step*.9)car.speed=0;
   street.move(b,carPose(car));lead=car.p-(car.van?8.3:7.3);
  }
  for(const car of ordered)if(car.p>143&&car.damage?.hits!==CAR_BREAK_HITS){
   car.p=Math.min(-145,ordered.at(-1).p-12);car.speed=4;car.damage=null;
   const b=street.bodies.get(car),pose=carPose(car);
   street.move(b,pose);b.oldX=pose.x;b.oldZ=pose.z;
  }
 }
 stepResponders(s,before,step,street);
 for(const o of cast)stepCastActor(s,o,street,step);
 const bold=aggressors(s,player,street);
 for(const o of s.people){
  if(o.carriedPose||o.injury?.loaded)continue;
  const b=street.bodies.get(o),raw=personPose(o),catchingUp=b&&Math.hypot(b.x-raw.x,b.z-raw.z)>2.05;
  const injured=downed(o,s.time),reacting=injured||o.recoil&&s.time-o.recoil.at<REACTION_TIME;
  if(!injured&&o.injury){o.injury=null;o.streetPose&&delete o.streetPose.lift}
  if(!reacting)o.recoil=null;
  if(o.watch&&(reacting||s.time-o.watch.at>=o.watch.until)){
   if(reacting)o.watch.at+=step;
   else o.watch=null;
  }
  const waiting=o.onCross&&o.p<=0;
  let walking=true;
  if(!reacting&&!o.watch){
   if(waiting){
    o.wait=Math.max(0,o.wait-step);
    if(!phase.walk||o.wait>0||phase.left!==null&&phase.left<Math.ceil(o.path.length/o.speed)+1)walking=false;
   }
   if(walking&&!catchingUp){
    if(o.onCross){
     o.p+=o.speed*step;
     if(o.p>=o.path.length+5){o.p=0;o.side*=-1;o.wait=1.9+Math.abs(o.layer)*1.6}
    }else o.p=(o.p+o.speed*step)%o.path.length;
   }
  }
  let wish=wishPedestrian(o,s.time);
  if(!b){o.streetHidden=true;continue}
  o.streetHidden=false;
  const hunting=bold.has(o)&&!player.custody&&!reacting;
  if(hunting)wish=confront(s,player,o,b,street,'counter');
  else o.action=null;
  const pace=reacting?4.65:hunting?ENCOUNTER.crowdPace:(o.watch?.speed??o.speed??1.5);
  const travel=walking||o.watch||reacting||hunting?moveStreetPerson(street,b,wish,pace,step,!reacting):0;
  updateGait(o,step,travel);
  o.streetPose={x:b.x,z:b.z,gathered:!hunting&&!reacting&&wish.gathered&&gap(b,wish)<.66,
   ...(hunting?{yaw:wish.yaw,encounter:'counter'}:{})};
 }
 for(const a of emergencyVehicles(s)){
  if(riotDoorsOpen(a)&&a.actor.squad&&a.actor.riotExitSide===undefined)chooseRiotExit(a,street);
  for(const raw of wishCrews(a,s.time)){
   if(raw.exiting)continue;
   const o=raw.actor;
   const b=street.bodies.get(o)??(a.role==='riot'&&!o.streetPose?
    spawnRiotOfficer(street,o,raw):spawnPerson(street,o,raw));
   if(!b){o.streetHidden=true;continue}
   o.streetHidden=false;
   let wish=raw,pace=raw.tilt||raw.recoil>0?4.65:1.65,role=null;
   if(raw.reactionTime===undefined){
    if(a.role==='riot'&&!o.riotCleared){
     const target=riotStaging(a,o);
     if(!o.riotExitAt)o.riotExitAt=s.time;
     o.riotCleared=gap(b,target)<.35||s.time-o.riotExitAt>1.25;
     wish={...target,yaw:faces(b,target)};pace=2.85;
    }else if(isPolice(a.role)&&player&&!player.custody&&wantedNow(s)&&(a.role==='riot'?gap(b,player)<56:gap(a,player)<42)&&gap(s.wanted,player)<38){
     role=a.role==='riot'&&o.riotIndex%3===2?'counter':'arrest';
     wish=confront(s,player,o,b,street,role);pace=a.role==='riot'?ENCOUNTER.riotPace:ENCOUNTER.policePace;
    }else if(a.role==='riot'&&a.actor.squad){
     const target=riotStaging(a,o,true);
     wish={...target,yaw:faces(b,target)};pace=1.55;
    }else if(a.role==='fire'){
     pace=ENCOUNTER.firePace;
    }else if(a.role==='ambulance'){
     wish=updateTransport(s,a,b,street,step)??raw;
     if(wish.assisting){pace=2.34;role='medic'}
     else if(!a.incident.rescue&&a.routeTime>RESPONSE_ROLES.ambulance.arrive+1.35){
      // Even for a car-only incident, the medic walks up to check the scene.
      const target=a.incident,d=gap(b,target);
      if(d>1.9){
       const targetX=target.x+(b.x-target.x)*1.7/d,targetZ=target.z+(b.z-target.z)*1.7/d;
       if(canStand(targetX,targetZ,.31)){wish={x:targetX,z:targetZ,yaw:faces(b,target)};pace=2.15}
      }
     }
    }
    if(role!=='arrest'&&role!=='counter')o.action=null;
   }else o.action=null;
   const progress=moveStreetPerson(street,b,wish,pace,step,!raw.tilt);
   updateGait(o,step,progress);
   o.streetPose={x:b.x,z:b.z,...(role?{yaw:wish.yaw,encounter:role}:{})};
  }
 }
 s.street=street;
}
function updateGait(o,dt,travel){
 o.gaitDistance=(o.gaitDistance??Math.max(0,o.p-travel))+travel;
 const target=travel>.00001?1:0;
 o.gaitBlend=(o.gaitBlend??target)+(target-(o.gaitBlend??target))*(1-Math.exp(-dt*(target?6.3:8.0)));
}
export function carPose(o,position=o.p){
 return o.axis==='ns'?{x:o.offset,z:position*o.sign,yaw:o.sign>0?0:Math.PI}:{x:position*o.sign,z:-o.offset,yaw:o.sign>0?Math.PI/2:-Math.PI/2};
}
export const VEHICLE_DIMENSIONS=[
 {length:4.63,width:1.78,height:1.44,axles:[-1.39,1.31],track:1.51},
 {length:5.27,width:1.95,height:1.99,axles:[-1.535,1.675],track:1.67},
 {length:4.40,width:1.70,height:1.75,axles:[-1.35,1.40],track:1.47},
];
export const vehicleType=(van,taxi)=>taxi?2:van?1:0;
export const CRASH_RECOVERY=.94,CRASH_STOP=3.8;
export const CAR_BREAK_HITS=3,INCIDENT_TIME=23,PUNCH_BRAKE=1.65;
export const carStoppedByCrash=(car,time)=>car.crashAt!==undefined&&time-car.crashAt<CRASH_STOP;
export const carStoppedByPunch=(car,time)=>Boolean(car.damage&&(car.damage.hits===CAR_BREAK_HITS||time-car.damage.at<PUNCH_BRAKE));
export function crashHazards(car,time,motion=true){
 const at=Math.max(carStoppedByCrash(car,time)?car.crashAt:-Infinity,carStoppedByPunch(car,time)&&time-car.damage.at<INCIDENT_TIME?car.damage.at:-Infinity);
 return Number.isFinite(at)&&(!motion||((time-at)%.84)<.47);
}
export function crashView(p,time,motion){
 if(!motion)return p;
 const t=(time-(p.crash?.at??-Infinity))/CRASH_RECOVERY;
 if(t<0||t>=1){
  const hit=time-(p.personStrike?.at??-Infinity);
  if(hit<0||hit>=1.3)return p;
  const follow=smooth(hit/.32)*(1-smooth((hit-.81)/.49));
  return {...p,cameraLift:-.07*follow,pitch:clamp(p.pitch-.27*follow,-1,1.24),bob:0};
 }
 const jump=Math.sin(Math.PI*clamp(t/.38,0,1))*.29,down=Math.sin(Math.PI*clamp((t-.24)/.76,0,1));
 return {...p,cameraLift:jump-down*.43,pitch:clamp(p.pitch+(.12*jump-.64*down)*p.crash.force,-1,1.24),bob:0};
}
// A single ground-plane contact model for both renderers. Vehicles/barriers use
// cardinal rectangles, people use circles, and every displacement is swept.
const PERSON_RADIUS=.33,PLAYER_RADIUS=.28,CONTACT_GAP=.012;
const RESPONSE_VANS={fire:{length:5.52,width:2.04},ambulance:{length:5.46,width:1.98},riot:{length:5.27,width:1.95}};
const vehicleShape=actor=>{
 const {length,width}=actor.dimensions??RESPONSE_VANS[actor.role]??VEHICLE_DIMENSIONS[vehicleType(actor.van,actor.taxi)];
 return {w:(actor.axis==='ns'?width:length)*.5,h:(actor.axis==='ns'?length:width)*.5,r:0};
};
const personShape=o=>{
 const r=PERSON_RADIUS*(o.scale??1);
 return {w:r,h:r,r};
};
function overlapsBody(a,x,z,b){
 const dx=Math.abs(x-b.x),dz=Math.abs(z-b.z);
 if(a.r&&b.r)return dx*dx+dz*dz<(a.r+b.r-1e-6)**2;
 if(!a.r&&!b.r)return dx<a.w+b.w-1e-6&&dz<a.h+b.h-1e-6;
 const box=a.r?b:a,r=a.r||b.r,u=Math.max(0,dx-box.w),v=Math.max(0,dz-box.h);
 return u*u+v*v<(r-1e-6)**2;
}
function sweepCircle(x,z,dx,dz,r){
 const k=dx*dx+dz*dz,c=x*x+z*z-r*r,dot=x*dx+z*dz;
 if(k<1e-12||dot>=0)return null;
 const dd=dot*dot-k*c;
 if(dd<0)return null;
 const t=c<=0?0:(-dot-Math.sqrt(dd))/k;
 if(t>1)return null;
 const u=x+dx*t,v=z+dz*t,l=Math.hypot(u,v)||1;
 return {t,nx:u/l,nz:v/l};
}
function sweepRect(x,z,dx,dz,w,h){
 if(Math.abs(x)>w+Math.abs(dx)||Math.abs(z)>h+Math.abs(dz)||(!dx&&!dz))return null;
 let enter=0,exit=1,nx=0,nz=0;
 if(Math.abs(dx)<1e-8){if(Math.abs(x)>=w)return null}
 else{
  const n=-Math.sign(dx),lo=(n*w-x)/dx,hi=(-n*w-x)/dx;
  if(lo>enter){enter=lo;nx=n}
  exit=Math.min(exit,hi);
 }
 if(Math.abs(dz)<1e-8){if(Math.abs(z)>=h)return null}
 else{
  const n=-Math.sign(dz),lo=(n*h-z)/dz,hi=(-n*h-z)/dz;
  if(lo>enter){enter=lo;nx=0;nz=n}
  exit=Math.min(exit,hi);
 }
 if(exit<enter||exit<=1e-7)return null;
 if(!nx&&!nz){
  if(w-Math.abs(x)<h-Math.abs(z))nx=Math.sign(x)||-Math.sign(dx)||1;
  else nz=Math.sign(z)||-Math.sign(dz)||1;
  if(dx*nx+dz*nz>=0)return null;
 }
 return {t:enter,nx,nz};
}
function sweepBodies(a,goal,b,relative=false){
 const bx=relative?b.oldX:b.x,bz=relative?b.oldZ:b.z;
 const x=a.x-bx,z=a.z-bz,dx=goal.x-a.x+bx-b.x,dz=goal.z-a.z+bz-b.z;
 if(a.r&&b.r)return sweepCircle(x,z,dx,dz,a.r+b.r);
 if(!a.r&&!b.r)return sweepRect(x,z,dx,dz,a.w+b.w,a.h+b.h);
 const box=a.r?b:a,r=a.r||b.r;
 let first=sweepRect(x,z,dx,dz,box.w+r,box.h);
 const test=h=>{if(h&&(!first||h.t<first.t))first=h};
 test(sweepRect(x,z,dx,dz,box.w,box.h+r));
 if(Math.abs(x)>box.w-r-Math.abs(dx)&&Math.abs(z)>box.h-r-Math.abs(dz)){
  for(const sx of [-1,1])for(const sz of [-1,1])test(sweepCircle(x-sx*box.w,z-sz*box.h,dx,dz,r));
 }
 return first;
}
class StreetGrid{
 constructor(){this.cells=new Map();this.bodies=new Map()}
 key(x,z){return Math.floor(x*.25)+Math.floor(z*.25)*1024}
 add(actor,pose,kind,shape){
  const b={actor,kind,...shape,x:pose.x,z:pose.z,oldX:pose.x,oldZ:pose.z};
  this.bodies.set(actor,b);this.move(b,pose);
  return b;
 }
 move(b,{x,z}){
  const key=this.key(x,z);
  if(key!==b.key){
   this.cells.get(b.key)?.delete(b);
   if(!this.cells.has(key))this.cells.set(key,new Set());
   this.cells.get(key).add(b);b.key=key;
  }
  b.x=x;b.z=z;
 }
 *near(a,goal,pad=3){
  // Maximum other half extent is 2.64m, with extra room for relative sweeps.
  const minX=Math.floor((Math.min(a.x,goal.x)-a.w-pad)*.25),maxX=Math.floor((Math.max(a.x,goal.x)+a.w+pad)*.25);
  const minZ=Math.floor((Math.min(a.z,goal.z)-a.h-pad)*.25),maxZ=Math.floor((Math.max(a.z,goal.z)+a.h+pad)*.25);
  for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){
   const cell=this.cells.get(x+z*1024);
   if(cell)for(const b of cell)if(b!==a)yield b;
  }
 }
 occupied(a,x,z,accept=()=>true){
  const probe={...a,x,z};
  for(const b of this.near(probe,probe))if(b!==a&&accept(b)&&overlapsBody(a,x,z,b))return true;
  return false;
 }
 hit(a,goal,accept=()=>true,relative=false){
  let first=null,t=1;
  for(const b of this.near(a,goal,relative?4:3)){
   if(!accept(b))continue;
   const hit=sweepBodies(a,goal,b,relative);
   if(hit&&hit.t<t){first={...hit,body:b};t=hit.t}
  }
  return first;
 }
}
const castFraction=(a,goal,hit)=>hit?Math.max(0,hit.t-CONTACT_GAP/(Math.hypot(goal.x-a.x,goal.z-a.z)||1)):1;
const onSegment=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const vehicleObstacles=b=>b.kind!=='player';
function spawnPerson(grid,actor,wish){
 const shape=personShape(actor);
 const free=(x,z)=>canStand(x,z,.38)&&!grid.occupied(shape,x,z);
 if(free(wish.x,wish.z))return grid.add(actor,wish,'person',shape);
 // Sidewalk routes share starting points. Reserve a free place before showing anyone.
 for(let range=.44;range<=5.4;range+=.44)for(let j=0;j<12;j++){
  const angle=wish.yaw+(j+.5)*Math.PI/6,x=wish.x+Math.sin(angle)*range,z=wish.z+Math.cos(angle)*range;
  if(free(x,z))return grid.add(actor,{x,z},'person',shape);
 }
 return null;
}
function registerStreetCast(s,street){
 const e=s.streetEvent;
 if(s.activeCast!==e){
  for(const o of s.activeCast?.castBodies??[])if(o?.injury&&!o.injury.loaded)(s.detachedCast??=new Set()).add(o);
  s.activeCast=e;
 }
 const marks=e?.castPose?.(e,s.time,false)??[],active=[];
 for(const [i,mark] of marks.entries()){
  if(!mark)continue;
  const pool=e.castBodies??=[];
  const o=pool[i]??={p:0,scale:1,crewRole:mark.role==='police'?'police':null};
  o.lastMark={...mark,raised:e.type==='live'?.17:0};
  active.push(o);
 }
 for(const o of s.detachedCast??[]){
  if(o.carriedPose||downed(o,s.time))active.push(o);
  else s.detachedCast.delete(o);
 }
 // The speaker stands on the podium, so that single supporting slab must
 // not prevent their body from occupying or stepping off it.
 const speaker=s.speaker??={p:0,scale:1,onPodium:true};
 speaker.lastMark={...electionSpeaker(s.time,false),raised:.28};
 active.unshift(speaker);
 for(const o of active){
  if(o.carriedPose||o.injury?.loaded)continue;
  const mark=o.lastMark,shape=personShape(o);
  if(o.streetPose)street.add(o,o.streetPose,'person',shape);
  else if(o.onPodium&&!street.occupied(shape,mark.x,mark.z,b=>b.actor!==ELECTION_STAND))
   street.add(o,mark,'person',shape);
  else if(!o.onPodium)spawnPerson(street,o,mark);
 }
 return active;
}
function stepCastActor(s,o,street,step){
 if(o.carriedPose||o.injury?.loaded)return;
 const b=street.bodies.get(o);
 o.streetHidden=!b;
 if(!b)return;
 const mark=o.lastMark,injured=downed(o,s.time),reacting=injured||o.recoil&&s.time-o.recoil.at<REACTION_TIME;
 if(!injured)o.injury=null;
 if(!reacting)o.recoil=null;
 const wish=injuredPose(o,reactPerson(o,mark,s.time),s.time);
 const pace=reacting?4.65:mark.role==='runner'||mark.role==='police'?4.9:1.7;
 const travel=moveStreetPerson(street,b,wish,pace,step,!reacting,o.onPodium?x=>x.actor!==ELECTION_STAND:undefined);
 updateGait(o,step,travel);
 o.streetPose={x:b.x,z:b.z,yaw:travel>.00001&&gap(b,wish)>.18?Math.atan2(b.x-b.oldX,b.z-b.oldZ):wish.yaw};
}
export function physicalCastPose(actor,mark,time,motion=true){
 if(actor.injury?.loaded||actor.streetHidden&&!actor.carriedPose)return null;
 const raw=injuredPose(actor,reactPerson(actor,{...mark},time),time);
 const a=actor.carriedPose?raw:{...raw,...actor.streetPose};
 const reacting=raw.reactionTime!==undefined||raw.injured;
 const moving=!reacting&&(actor.gaitBlend??0)>.05;
 const rig=reacting||moving||!mark.rig?pedestrianRig(actor,mark.look??1,motion,raw.recoil,{...a,gaitBlend:reacting?0:actor.gaitBlend,walkingDistance:actor.gaitDistance}):mark.rig;
 const raised=actor.carriedPose?0:actor.lastMark.raised??0;
 const onStage=actor.onPodium?Math.abs(a.x-ELECTION_STAND.x)<=1.10&&Math.abs(a.z-ELECTION_STAND.z)<=.62:
  raised>0&&gap(a,actor.lastMark)<.8;
 return {...a,look:mark.look,role:mark.role,actor,rig,raised:onStage?raised:0,
  gaitBlend:reacting?0:mark.gaitBlend?actor.gaitBlend??0:0};
}
function moveStreetPerson(grid,b,wish,speed,dt,detour,accept){
 const dx=wish.x-b.x,dz=wish.z-b.z,d=Math.hypot(dx,dz);
 if(d<.001||speed<=0)return 0;
 const scale=Math.min(1,speed*dt/d),ux=dx*scale,uz=dz*scale;
 const tryMove=(x,z)=>{
  const goal=slide(b.x,b.z,x,z);
  return onSegment(b,goal,castFraction(b,goal,grid.hit(b,goal,accept)));
 };
 let next=tryMove(ux,uz);
 const sidestep=detour?b.actor.sidestep:null;
 if(sidestep?.left>0){
  sidestep.left-=dt;
  const past=tryMove(sidestep.x*speed*dt,sidestep.z*speed*dt);
  if(Math.hypot(past.x-b.x,past.z-b.z)>speed*dt*.50){
   const moved=Math.hypot(past.x-b.x,past.z-b.z);
   grid.move(b,past);return moved;
  }
  sidestep.left=0;
 }
 if(detour&&Math.hypot(next.x-b.x,next.z-b.z)<Math.hypot(ux,uz)*.86){
  let best=Math.hypot(next.x-wish.x,next.z-wish.z)-.24*Math.hypot(next.x-b.x,next.z-b.z),direction=null;
  // Keep right on head-on encounters. Try a left turn if the right is boxed in.
  for(const [c,s] of [[.48,.877],[.12,.993],[.48,-.877],[.12,-.993]]){
   const x=c*ux+s*uz,z=c*uz-s*ux,alt=tryMove(x,z);
   const score=Math.hypot(alt.x-wish.x,alt.z-wish.z)-.36*Math.hypot(alt.x-b.x,alt.z-b.z)+(s<0?.004:0);
   if(score<best-1e-5){next=alt;best=score;direction={x,z}}
  }
  if(direction){
   const n=Math.hypot(direction.x,direction.z);
   b.actor.sidestep={x:direction.x/n,z:direction.z/n,left:.44};
  }
 }
 const moved=Math.hypot(next.x-b.x,next.z-b.z);
 grid.move(b,next);
 return moved;
}
// Player-vehicle strikes use relative motion with the same vehicle dimensions.
function carContact(start,goal,a,b,car,padding=PLAYER_RADIUS){
 const {w,h}=vehicleShape(car);
 return sweepRect(start.x-a.x,start.z-a.z,goal.x-b.x-start.x+a.x,goal.z-b.z-start.z+a.z,w+padding,h+padding);
}
export function stepWalkTraffic(p,s,strafe,forward,dt,fast=false){
 const step=clamp(dt,0,.055),previous=s.cars.map(c=>c.p),unitsBefore=new Map(emergencyVehicles(s).map(a=>[a.actor,a]));
 stepTraffic(s,step,p);
 if(p.custody)return {found:[],impact:null};
 const recovering=p.crash&&s.time-p.crash.at<CRASH_RECOVERY;
 const elapsed=recovering?s.time-p.crash.at:0;
 const decay=recovering?Math.exp(-5.3*elapsed):0;
 const dazed=p.streetHit&&s.time<p.streetHit.lockedUntil;
 const recoil=dazed?step*Math.exp(-8*(s.time-p.streetHit.at)):0;
 let goal=recovering?slide(p.x,p.z,p.crash.vx*step*decay,p.crash.vz*step*decay):
  dazed?slide(p.x,p.z,p.streetHit.vx*recoil,p.streetHit.vz*recoil):walkGoal(p,strafe,forward,step,fast);
 const playerBody=s.street.bodies.get(p);
 const person=s.street.hit(playerBody,goal,b=>b.kind==='person'||b.kind==='stretcher'||b.kind==='prop',true);
 if(person)goal=onSegment(p,goal,castFraction(p,goal,person));
 let first=null;
 for(const [i,car] of s.cars.entries()){
  const prev=car.p<previous[i]?car.p:previous[i]; // Ignore the end-of-map wrap.
  const a=carPose(car,prev),b=carPose(car);
  const hit=carContact(p,goal,a,b,car);
  if(hit&&(!first||hit.t<first.t))first={...hit,car,prev,speed:(car.p-prev)/(step||1)};
 }
 for(const a of emergencyVehicles(s)){
  const prev=unitsBefore.get(a.actor)??a;
  const hit=carContact(p,goal,prev,a,a.actor);
  if(hit&&(!first||hit.t<first.t))first={...hit,car:a.actor,unit:a,previousUnit:prev,speed:Math.hypot(a.x-prev.x,a.z-prev.z)/(step||1)};
 }
 for(const a of roadBarricades(s)){
  const hit=carContact(p,goal,a,a,a);
  if(hit&&(!first||hit.t<first.t))first={...hit,car:a,speed:0};
 }
 if(!first)return {found:moveTo(p,goal),impact:null};
 const {t,nx,nz,car,prev,speed,unit,previousUnit}=first;
 const contact=slide(p.x,p.z,(goal.x-p.x)*t+nx*.012,(goal.z-p.z)*t+nz*.012);
 const found=moveTo(p,contact);
 if(speed<.55)return {found,impact:null}; // Parked and queued cars are solid without a crash.
 let impactPose;
 if(unit){
  if(car.departure){
   const u=car.departure;
   u.d=Math.max(0,u.d-gap(previousUnit,unit)*(1-t));u.brakeUntil=s.time+CRASH_STOP;
   impactPose=onSegment(previousUnit,unit,t);
  }else{
   const hitTime=responseTimeAt(unit.incident,car,previousUnit.routeTime,unit.routeTime,t);
   car.trafficDelay=(car.trafficDelay??0)+unit.routeTime-hitTime;
   brakeResponse(car,s.time,CRASH_STOP);impactPose=responseUnit(unit.incident,car,hitTime);
  }
 }else{
  car.p=prev+(car.p-prev)*t;car.speed=0;impactPose=carPose(car);
 }
 car.crashAt=s.time;
 if(!unit&&!s.incidents?.some(i=>i.car===car))startIncident(s,impactPose,'crash',car);
 if(recovering)return {found,impact:null};
 const force=clamp(speed/11,.32,1),push=5+8*force;
 const sideways=car.axis==='ns'?Math.sign(p.x-impactPose.x)||1:Math.sign(p.z-impactPose.z)||1;
 const vx=nx*push+(car.axis==='ns'&&nz?sideways*push*.56:0);
 const vz=nz*push+(car.axis==='ew'&&nx?sideways*push*.56:0);
 p.crash={at:s.time,car,vx,vz,force};p.swingAt=-Infinity;p.swingPending=false;p.swingQueued=0;
 return {found,impact:p.crash};
}
export function personPose(o){
 const reverse=o.onCross&&o.side<0;
 const v=positionOn(o.path,reverse?o.path.length-o.p:o.p);
 return {x:v.x+Math.cos(v.yaw)*o.layer,z:v.z-Math.sin(v.yaw)*o.layer,yaw:v.yaw+(reverse?Math.PI:0)};
}
export const PEDESTRIAN_LOOKS=8;
// Local model-space joint heights, shared by the software rig and the mesh.
export const WALK_JOINTS=Object.freeze({hip:.865,knee:.489,ankle:.113,shoulder:1.234,elbow:.984});
const RIG_ZERO=Object.freeze([0,0,0,0]);
const RIG_NEUTRAL=Object.freeze({legs:RIG_ZERO,arms:RIG_ZERO,offset:0,lean:0});
export const FIRE_CREW_RIG=Object.freeze({legs:RIG_ZERO,arms:Object.freeze([-1.23,-1.20,-.29,-.38])});
function solveLeg(delta,z){
 const a=WALK_JOINTS.hip-WALK_JOINTS.knee,b=WALK_JOINTS.knee-WALK_JOINTS.ankle;
 const d=Math.min(a+b,Math.hypot(delta,z)),k=Math.acos(clamp((d*d-a*a-b*b)/(2*a*b),-1,1));
 return [Math.atan2(-z,delta)-Math.atan2(b*Math.sin(k),a+b*Math.cos(k)),k];
}
export const PED_RIDE_HEIGHT=.052;
const STANCE=.61;
function stepFoot(s,cycle,pace,blend){
 const f=(s%1+1)%1,span=cycle*STANCE*.5;
 const t=clamp((f-STANCE)/(1-STANCE),0,1),supporting=f<STANCE;
 const v=supporting?f/STANCE:0,t2=t*t,t3=t2*t,m=-cycle*(1-STANCE);
 // Both ends of the swing have the same backward velocity as the planted foot.
 const z=(supporting?span-cycle*f:span*(-1+6*t2-4*t3)+m*(2*t3-3*t2+t))*blend;
 const angle=(supporting?-.155*(1-smooth(v/.23))+.235*smooth((v-.69)/.31)
  :.235*(1-smooth(t/.60))-.155*smooth((t-.45)/.55))*blend;
 const si=Math.sin(angle),plant=Math.max(0,.093*(Math.cos(angle)-1)+Math.max(.168*si,-.075*si));
 const flying=supporting?0:(.072+pace*.024)*Math.sin(Math.PI*t)**1.7*blend;
 return {z,lift:plant+flying,air:flying,angle};
}
export function pedestrianRig(o,index,motion,recoil,pose){
 if(pose?.tilt)return {legs:RIG_ZERO,arms:pose.injured?[-.13,.10,-.31,-.23]:motion?[-.83,-.41,-.58,-.43]:RIG_ZERO,
  offset:(pose.lift??0)+(pose.injured?.044:.15)*Math.abs(Math.sin(pose.tilt))+(motion&&pose.injured?(pose.breathing??0)*.012:0),lean:0,tilt:pose.tilt};
 if(pose?.angry){
  const shake=motion?Math.sin(pose.reactionTime*9)*.35:0;
  return {legs:RIG_ZERO,arms:[-1.77-shake,-.89+shake,-.83,-1.16],offset:0,lean:0};
 }
 const medic=pose?.encounter==='medic',push=[-1.02,-1.04,-.42,-.39];
 if(pose?.encounter){
  const active=o.action,kind=pose.encounter,t=active?pose.time-active.at:0;
  if(active&&kind==='arrest'){
   const f=smooth(t/ENCOUNTER.arrestTime);
   return {legs:RIG_ZERO,arms:[-.46-.76*f,-.38-.56*f,-.81+.45*f,-.85+.31*f],offset:0,lean:.085*f};
  }
  if(active&&kind==='counter'){
   const windup=ENCOUNTER.counterWindup,load=smooth(t/(windup-.18))*(1-smooth((t-(windup-.18))/.18));
   const swing=smooth((t-(windup-.18))/.18)*(1-smooth((t-windup)/.22));
   return {legs:RIG_ZERO,arms:[-1.15+.48*load-1.05*swing,-1.14,-1.14+.91*swing,-1.06],offset:0,lean:.10*swing-.07*load};
  }
 }
 if(!motion)return medic?{...RIG_NEUTRAL,arms:push}:RIG_NEUTRAL;
 if(recoil>.01)return {legs:RIG_ZERO,arms:[-.30-recoil*.58,-.37-recoil*.64,-.52-recoil*.55,-.57-recoil*.49],offset:-recoil*.06,lean:recoil};
 const standing=o.onCross&&(o.p<=0||o.p>=o.path.length);
 const blend=pose?.gathered?0:pose?.gaitBlend??o.gaitBlend??(standing?0:1);
 if(blend<.018){
  if(pose?.time===undefined)return RIG_NEUTRAL;
  const t=pose.time*.97+index*.87,wave=pose.gathered&&(index%4===1||index%4===2);
  const arms=medic?push:wave?[-.90+.14*Math.sin(t*2.4),-.14,-.97,-.35]:RIG_ZERO;
  return {legs:RIG_ZERO,arms,offset:0,lean:0,torso:[0,Math.cos(t)*.013,.006*Math.sin(t*1.35),.036*Math.sin(t*.61)]};
 }
 const pace=clamp(((o.speed??1.44)-1.0)/1.2,0,1),cycle=1.00+.23*pace+.034*(index%5);
 const distance=(pose?.walkingDistance??o.gaitDistance??o.p)/(o.scale??1);
 const s=((distance/cycle+index*.173)%1+1)%1,turn=s*Math.PI*2;
 const l=stepFoot(s,cycle,pace,blend),r=stepFoot(s+.5,cycle,pace,blend);
 const {hip,ankle}=WALK_JOINTS,length=hip-ankle;
 const reach=f=>f.lift+Math.sqrt(Math.max(.10,(length-.016)**2-f.z*f.z));
 const leftReach=reach(l),rightReach=reach(r),d=Math.max(0,.027-Math.abs(leftReach-rightReach));
 const root=Math.min(leftReach,rightReach)-d*d/.108;
 const left=solveLeg(root-l.lift,l.z),right=solveLeg(root-r.lift,r.z);
 const arm=Math.cos(turn-.10)*(.20+pace*.14)*blend,flex=.14+.07*pace;
 const reserved=index%8===1||index%8===6,amp=reserved?.62:1;
 const twist=Math.sin(turn+.14)*(.055+pace*.020)*blend,roll=Math.sin(turn-.5)*.034*blend;
 return {legs:[left[0],right[0],left[1],right[1]],ankles:[l.angle,r.angle],
  arms:medic?push:[arm*amp-.037*blend,-arm*amp-.037*blend,-flex*blend-Math.max(0,-arm)*.51,-flex*blend-Math.max(0,arm)*.51],
  offset:(root-length)*blend,lean:0,torso:[twist,roll,Math.cos(turn*2)*.0065*blend,-twist*.62],
  feet:[l,r]};
}
// Each nearby grounded shoe contributes its own small contact patch.
export function pedestrianFootContacts(p,rig,scale){
 if(!rig.feet||rig.tilt)return [];
 const sn=Math.sin(p.yaw),cs=Math.cos(p.yaw),out=[];
 for(let i=0;i<2;i++){
  const f=rig.feet[i];if(f.air>.020)continue;
  const x=(i===0?-.108:.108)*scale,z=(f.z+.045)*scale;
  out.push({x:p.x+x*cs+z*sn,z:p.z+z*cs-x*sn,yaw:p.yaw,scale:scale*.25});
 }
 return out;
}
export function preparePedestrianRig(rig){
 if(rig===RIG_NEUTRAL)return null;
 const yz=(a,p)=>[Math.cos(a),Math.sin(a),p];
 const {hip,knee,ankle,shoulder,elbow}=WALK_JOINTS;
 return {
  leg:[0,1].map(i=>[yz(rig.legs[i],hip),yz(rig.legs[i+2],knee),yz((rig.ankles?.[i]??0)-rig.legs[i]-rig.legs[i+2],ankle)]),
  arm:[0,1].map(i=>[yz(rig.arms[i],shoulder),yz(rig.arms[i+2],elbow)]),
 };
}
export function bendPedestrianYZ(y,z,part,right,chains,out=[0,0],normal=null){
 if(chains&&part>.36&&part<.425){
  const side=right?1:0,base=y,leg=part>.395;
  const rotations=leg?chains.leg[side]:chains.arm[side];
  if(leg&&(part>.406||base<.173)){
   const [c,s,p]=rotations[2],v=y-p,m=part>.406?1:smooth((.176-base)/.085);
   y+=(p+c*v-s*z-y)*m;z+=(s*v+c*z-z)*m;
   if(normal){const [a,b]=normal;normal[0]+=(c*a-s*b-a)*m;normal[1]+=(s*a+c*b-b)*m}
  }
  const joint=leg?WALK_JOINTS.knee:WALK_JOINTS.elbow,feather=leg?.06:.045;
  const w=smooth((joint+feather-base)/(2*feather));
  if(w>0){
   const [c,s,p]=rotations[1],v=y-p;
   y+=(p+c*v-s*z-y)*w;z+=(s*v+c*z-z)*w;
   if(normal){const [a,b]=normal;normal[0]+=(c*a-s*b-a)*w;normal[1]+=(s*a+c*b-b)*w}
  }
  const [c,s,p]=rotations[0],v=y-p;
  y=p+c*v-s*z;z=s*v+c*z;
  if(normal){const [a,b]=normal;normal[0]=c*a-s*b;normal[1]=s*a+c*b}
 }
 out[0]=y;out[1]=z;return out;
}
export function pedestrianUpper(base,part,torso,out=[0,0,0]){
 const weight=part>.369&&part<.395?.88:smooth((base-.82)/.47);
 const neck=smooth((base-1.30)/.12);
 out[0]=torso[0]*weight+torso[3]*neck;
 out[1]=torso[1]*weight*(1-.55*neck);
 out[2]=torso[2]*weight*(1-.42*neck);
 return out;
}
// Fictional arcade action. A swing resolves once and cannot target through a facade.
export const SWING_TIME=.154,SWING_COOLDOWN=.165,SWING_CONTACT=.052;
export const REACTION_TIME=3.9;
const PERSON_PUNCH_REACH=2.15,PERSON_PUNCH_PUSH=1.02;
export function beginSwing(p,time){
 if(!playerCanPunch(p,time)||p.swingPending||time-p.swingAt+1e-8<SWING_COOLDOWN)return false;
 p.swingAt=time;p.swingPending=true;
 return true;
}
export function queueSwing(p,time){
 if(!playerCanPunch(p,time))return false;
 if(!p.swingQueued&&beginSwing(p,time))return true;
 p.swingQueued=Math.min(2,(p.swingQueued??0)+1);return false;
}
export function drainSwing(p,time){
 if(!p.swingQueued||!beginSwing(p,time))return false;
 p.swingQueued--;return true;
}
function witnessPose(o,time){
 const a=personPose(o);
 const w=o.watch;if(!w)return a;
 const t=time-w.at-w.delay,arrive=clamp(t/w.travel,0,1),leave=clamp((time-w.at-w.until+w.travel)/w.travel,0,1);
 const f=arrive*(1-leave),x=a.x+(w.x-a.x)*f,z=a.z+(w.z-a.z)*f;
 const gathered=t>=w.travel&&leave===0;
 if(t<=0)return a;
 const heading=Math.atan2(w.x-a.x,w.z-a.z),enter=smooth((t-w.travel+.64)/.64);
 const approach=yawWrap(heading+yawWrap(w.yaw-heading)*enter);
 const yaw=leave>0?yawWrap(w.yaw+yawWrap(heading+Math.PI-w.yaw)*smooth(leave*w.travel/.50)):approach;
 const ease=leave>0?smooth(leave*w.travel/.32)*smooth((1-leave)*w.travel/.35):smooth(t/.30)*smooth((w.travel-t)/.38);
 return {x,z,yaw,gathered,gaitBlend:ease,walkingDistance:(arrive+leave)*w.travel*w.speed};
}
function wishPedestrian(o,time){const a=reactPerson(o,witnessPose(o,time),time);return injuredPose(o,a,time)}
export function posedPedestrian(o,time){
 const wish=o.lastMark?injuredPose(o,reactPerson(o,{...o.lastMark},time),time):wishPedestrian(o,time);
 if(o.carriedPose||!o.streetPose)return wish;
 return {...wish,...o.streetPose,walkingDistance:o.gaitDistance,gaitBlend:o.gaitBlend};
}
function reactPerson(o,a,time){
 if(!o.recoil||time-o.recoil.at>=REACTION_TIME)return {...a,recoil:0,time};
 const r=o.recoil,t=Math.max(0,time-r.at),fall=smooth(t/.30)*(1-smooth((t-.91)/.67)),angry=t>=1.50&&t<3.62;
 const displaced=smooth(t/.25)*(1-smooth((t-3.16)/.74)),yawMix=smooth(t/.15)*(1-smooth((t-3.37)/.53));
 const anchor=1-smooth((t-3.16)/.74);
 const x=a.x+((r.baseX??a.x)-a.x)*anchor+r.x*displaced,z=a.z+((r.baseZ??a.z)-a.z)*anchor+r.z*displaced;
 if(canStand(x,z,.16)){a.x=x;a.z=z}
 return {...a,yaw:yawWrap(a.yaw+yawWrap(r.yaw-a.yaw)*yawMix),tilt:-1.50*fall,angry,reactionTime:t,recoil:.16*Math.sin(Math.min(t/.30,1)*Math.PI)};
}
export function swingFocus(p,s){
 const sn=Math.sin(p.yaw),cs=Math.cos(p.yaw);
 const reach=1.66,goal={x:p.x+sn*reach,z:p.z+cs*reach};
 const open=(x,z)=>[.25,.5,.75,1].every(t=>canStand(p.x+(x-p.x)*t,p.z+(z-p.z)*t,.06));
 let atCar=null,carDepth=Infinity,best=null,score=Infinity;
 if(p.pitch> .40||p.pitch<-.96)return null;
 const checkCar=(o,a)=>{
  const hit=carContact(p,goal,a,a,o,.095);
  if(!hit||hit.t>=carDepth)return;
  const x=p.x+sn*reach*hit.t,z=p.z+cs*reach*hit.t;
  if(!open(x,z))return;
  atCar={actor:o,pose:a,kind:'car',x,z,nx:hit.nx,nz:hit.nz};carDepth=hit.t;
 };
 for(const o of s.cars)checkCar(o,carPose(o));
 const responders=emergencyVehicles(s);
 for(const a of responders)checkCar(a.actor,a);
 if(Math.abs(p.pitch)<=.64){
  const checkPerson=(o,a)=>{
   const x=a.x-p.x,z=a.z-p.z,f=x*sn+z*cs,l=Math.abs(x*cs-z*sn);
   if(f<.20||f>PERSON_PUNCH_REACH||f-.17>carDepth*reach||l>.31+f*.17||!open(a.x,a.z))return;
   const v=f+l*2.15;if(v<score){best={actor:o,pose:a,kind:'person'};score=v}
  };
  for(const o of s.people)if(!o.streetHidden&&!o.carriedPose&&!o.injury?.loaded)checkPerson(o,posedPedestrian(o,s.time));
  if(s.street)for(const b of s.street.near({...p,w:PLAYER_RADIUS,h:PLAYER_RADIUS},goal)){
   const o=b.actor;
   if(b.kind==='person'&&o.lastMark&&!o.streetHidden&&!o.carriedPose&&!o.injury?.loaded)checkPerson(o,b);
  }
  for(const a of responders)for(const crew of emergencyCrewPoses(a,s.time))if(!crew.exiting)checkPerson(crew.actor,crew)
 }
 return best??atCar;
}
export const swingTarget=(p,s)=>swingFocus(p,s)?.actor??null;
export function resolveSwing(p,s){
 if(!playerCanPunch(p,s.time)||!p.swingPending||s.time-p.swingAt<SWING_CONTACT)return null;
 p.swingPending=false;
 const point=swingFocus(p,s);
 if(!point)return 'miss';
 const target=point.actor;
 if(point.kind==='car'){
  if(target.damage?.hits===CAR_BREAK_HITS)return 'wreck';
  const hits=(target.damage?.hits??0)+1;
  if(target.role&&!point.pose.arrived)brakeResponse(target,s.time,PUNCH_BRAKE);
  target.damage={hits,at:s.time,x:point.x,z:point.z,nx:point.nx,nz:point.nz};
  target.speed=0;p.carStrike={at:s.time,hits,car:target};
  if(hits===CAR_BREAK_HITS){
   if(target.role)target.wreck={...point.pose,stopped:true,wrecked:true};
   closeLane(s,target,point.pose);reportOffense(s,p,target,target.role?3:2);
   if(!target.role){
    // An impact can escalate into a fire without recalling the original crowd.
    const existing=s.incidents?.find(i=>i.car===target&&i.kind==='crash');
    if(existing)s.incidents.splice(s.incidents.indexOf(existing),1);
    const scene=startIncident(s,point.pose,'wreck',target,!existing);
    if(existing)scene.watchers=existing.watchers;
   }
  }
  return hits===CAR_BREAK_HITS?'break':'car';
 }
 const a=point.pose,dx=a.x-p.x,dz=a.z-p.z,d=Math.max(.1,Math.hypot(dx,dz));
 reportOffense(s,p,target,target.crewRole?2:1);target.action=null;target.sidestep=null;
 const q=slide(a.x,a.z,PERSON_PUNCH_PUSH*dx/d,PERSON_PUNCH_PUSH*dz/d);
 target.recoil={at:s.time,x:q.x-a.x,z:q.z-a.z,baseX:a.x,baseZ:a.z,yaw:Math.atan2(-dx,-dz)};
 p.personStrike={actor:target,at:s.time};
 if(!target.crewRole){
  target.injury??={at:s.time,x:a.x,z:a.z,dx:q.x-a.x,dz:q.z-a.z,yaw:Math.atan2(-dx,-dz)};
  requestMedical(s,a,target);
 }else requestMedical(s,a,null);
 return 'hit';
}
const POLICE_AT=5.1,FIRE_AT=7.7,COOL_AT=15.8;
export function incidentPhase(age){
 return age<.65?'blast':age<POLICE_AT?'dispatch':age<FIRE_AT?'police':age<COOL_AT?'suppression':'clear';
}
export function fireIntensity(age){
 return age<0||age>=COOL_AT?0:smooth(age/.44)*(1-.88*smooth((age-FIRE_AT)/(COOL_AT-FIRE_AT)))*(1-smooth((age-14.0)/1.8));
}
const BARRIER_SIZE={width:2.46,length:.45};
function closeLane(s,car,pose){
 const ns=car.axis==='ns',cross=ns?pose.x:-pose.z;
 const sign=car.role?(cross>0?-1:1):car.sign;
 const lane=car.lane??((ns?0:4)+(sign<0?2:0)+1);
 const onLane=carPose({axis:car.axis,sign,offset:car.role?-sign*5.6:car.offset},(ns?pose.z:pose.x)*sign);
 const p=(ns?pose.z:pose.x)*sign;
 (s.roadblocks??=[]).push({lane,p,...onLane,axis:car.axis,at:s.time,wreck:car.wreck});
}
export function* roadBarricades(s){
 for(const b of s.roadblocks??[])for(const side of [-1,1]){
  const span=side*4.3;
  yield {x:b.x+Math.sin(b.yaw)*span,z:b.z+Math.cos(b.yaw)*span,yaw:b.yaw,axis:b.axis,dimensions:BARRIER_SIZE};
 }
}
const RESPONSE_ROLES={
 police:{delay:1.3,arrive:POLICE_AT,stop:-5.4,approach:32},
 riot:{delay:1.25,arrive:6.1,stop:-5.1,approach:38},
 fire:{delay:2.8,arrive:FIRE_AT,stop:4.5,approach:37},
 ambulance:{delay:2.15,arrive:6.55,stop:4.7,approach:33},
};
function emergencyRoad(pos){
 let best=null,score=Infinity;
 for(const r of ROADS){
  const axis=r.axis==='z'?'ns':'ew',ns=axis==='ns',width=ns?r.w:r.d,origin=ns?r.z:r.x,end=origin+(ns?r.d:r.w);
  if(width<7||end-origin<40)continue;
  const centre=ns?r.x+r.w*.5:r.z+r.d*.5,long=ns?pos.z:pos.x,cross=ns?pos.x:pos.z;
  const reach=clamp(long,origin+6,end-6),d=Math.hypot(reach-long,cross-centre)+(r.kind==='walk'?2.8:0);
  const sign=reach-origin>end-reach?1:-1;
  const shoulder=Math.min(width*.5-1.17,width*.39),side=Math.sign(cross-centre)||1;
  const x=ns?centre+side*shoulder:reach,z=ns?reach:centre+side*shoulder;
  if(d>=score||!canStand(x,z,1.06))continue;
  score=d;best={axis,sign,centre,reach,shoulder,side,approach:Math.min(36,(sign>0?reach-origin:end-reach)-6),
   opposite:Math.min(36,(sign>0?end-reach:reach-origin)-6)};
 }
 return best;
}
function startIncident(s,pose,kind,car=null,crowd=kind!=='medical'){
 const route=(kind==='medical'||kind==='fire')&&!car?emergencyRoad(pose):null;
 const axis=car?.axis??route?.axis??(Math.abs(pose.x)<Math.abs(pose.z)?'ns':'ew');
 const sign=car?.sign??route?.sign??((axis==='ns'?pose.z:pose.x)<0?1:-1),offset=car?.offset??-sign*5.6;
 const yaw=car?.axis?pose.yaw:axis==='ns'?(sign>0?0:Math.PI):(sign>0?Math.PI/2:-Math.PI/2);
 const teams=Object.fromEntries(['police',kind==='wreck'||kind==='fire'?'fire':'ambulance'].map(role=>[role,{role,axis,van:role!=='police',crew:{crewRole:role,scale:1}}]));
 const incident={x:pose.x,z:pose.z,yaw,axis,sign,offset,kind,car,teams,at:s.time,watchers:0,route};
 (s.incidents??=[]).push(incident);
 if(crowd)gatherWitnesses(s,incident);
 return incident;
}
export function startStreetFire(s,pose){return startIncident(s,pose,'fire')}
export function gatherStreetAudience(s,pose,limit){
 const crowd={x:pose.x,z:pose.z,watchers:0};
 gatherWitnesses(s,crowd,limit,false);
 return crowd.watchers;
}
function gatherWitnesses(s,incident,limit=22,bold=true){
 const {x,z}=incident,candidates=[];
 for(let i=0;i<96;i++){
  const angle=i*2.39996,r=6.7+(i%14)*.89,a=x+r*Math.cos(angle),b=z+r*Math.sin(angle);
  if(!canStand(a,b,.52)||Math.abs(a)<10.38||Math.abs(b)<9.31)continue;
  candidates.push({x:a,z:b,yaw:Math.atan2(x-a,z-b)});
 }
 const people=s.people.filter(o=>!o.watch&&!o.recoil&&(!o.onCross||o.p>0))
  .map(o=>({o,p:personPose(o)})).map(o=>({...o,d:Math.hypot(o.p.x-x,o.p.z-z)}))
  .filter(o=>o.d<38).sort((l,r)=>l.d-r.d);
 const claimed=s.people.flatMap(o=>o.watch?[o.watch]:[]);
 for(const {o,p} of people){
  if(incident.watchers>=limit)break;
  const slots=candidates.map(c=>({c,d:Math.hypot(c.x-p.x,c.z-p.z)})).sort((a,b)=>a.d-b.d);
  const slot=slots.find(({c,d})=>d<18&&d>.68&&claimed.every(w=>Math.hypot(w.x-c.x,w.z-c.z)>.80)&&
   [.1,.2,.3,.4,.5,.6,.7,.8,.9].every(t=>canStand(p.x+(c.x-p.x)*t,p.z+(c.z-p.z)*t,.29)));
  if(!slot)continue;
  const {c,d}=slot,speed=1.62+(incident.watchers%4)*.17;
  o.watch={x:c.x,z:c.z,yaw:c.yaw,at:s.time,bold:bold&&incident.watchers%3!==1,delay:.40+(incident.watchers%6)*.29,travel:d/speed,speed,until:INCIDENT_TIME};
  claimed.push(c);incident.watchers++;
 }
}
export const PATIENT_FLOOR_TIME=8.2,PATIENT_MAX_WAIT=30,CUSTODY_TIME=2.6;
const TROLLEY_RADIUS=.87;
const TROLLEY_SHAPE={r:TROLLEY_RADIUS,w:TROLLEY_RADIUS,h:TROLLEY_RADIUS};
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const faces=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const wantedNow=s=>s.wanted&&s.time<s.wanted.until;
const isPolice=role=>role==='police'||role==='riot';
export const wantedLevel=s=>!wantedNow(s)?0:s.wanted.score>=6?3:s.wanted.score>=3?2:1;
export const playerCanPunch=(p,time)=>!p.custody&&time>=(p.streetHit?.lockedUntil??-Infinity);
function reportOffense(s,p,target,points){
 const w=wantedNow(s)?s.wanted:{score:0,reported:new Set(),deployed:0};
 if(!w.reported.has(target)){w.reported.add(target);w.score=Math.min(6,w.score+points)}
 Object.assign(w,{x:p.x,z:p.z,until:s.time+29});s.wanted=w;
}
function dispatchReinforcement(s,p){
 const w=s.wanted,level=wantedLevel(s);
 if(!level){if(w)s.wanted=null;return}
 if(level===1||w.deployed>=level-1||s.time<(w.nextUnit??0))return;
 if((s.incidents??[]).filter(i=>i.kind==='reinforcement'&&!i.teams.riot.wreck).length>=2)return;
 const route=emergencyRoad(p);if(!route)return;
 const wave=w.deployed++;
 // Use both approaches, not two vans materializing in the same lane.
 if(wave&&route.opposite>15){route.sign*=-1;route.approach=route.opposite}
 const {axis,sign,side}=route;
 const yaw=axis==='ns'?(sign>0?0:Math.PI):(sign>0?Math.PI/2:-Math.PI/2);
 const squad=Array.from({length:RIOT_SQUAD_SIZE},(_,i)=>({crewRole:'riot',riotIndex:i,scale:1.04-(i%3)*.029}));
 const riot={role:'riot',axis,van:true,crew:squad[0],squad};
 s.incidents.push({kind:'reinforcement',x:p.x,z:p.z,at:s.time,yaw,axis,sign,
  offset:-side*5.6,route,teams:{riot},wave});
 w.nextUnit=s.time+3.6;
}
function downed(o,time){
 const wound=o.injury;
 return !!wound&&!wound.loaded&&time-wound.at<PATIENT_MAX_WAIT;
}
function requestMedical(s,pose,patient){
 const local=(s.incidents??[]).find(i=>i.teams.ambulance&&!i.teams.ambulance.wreck&&
  !i.teams.ambulance.departure&&gap(i,pose)<16&&(!patient||!i.rescue||i.rescue.patient===patient));
 const incident=local??startIncident(s,pose,'medical',null,true);
 if(patient&&!incident.rescue){
  incident.rescue={stage:'waiting',patient,changed:s.time};
  patient.injury.job=incident.rescue;
 }
 return incident;
}
function expiredIncident(i,time){
 if(i.kind==='reinforcement')return time-i.at>36||i.teams.riot.wreck;
 if(i.rescue?.stage==='departed')return time-i.rescue.changed>2.8;
 const stillCaring=i.rescue&&!['waiting','aborted','departed'].includes(i.rescue.stage)&&i.teams.ambulance&&!i.teams.ambulance.wreck;
 return time-i.at>(stillCaring?59:i.rescue?.stage==='waiting'?PATIENT_MAX_WAIT+3:INCIDENT_TIME);
}
function injuredPose(o,pose,time){
 if(o.carriedPose)return {...pose,...o.carriedPose,recoil:0,angry:false,injured:true,breathing:0,time};
 if(!downed(o,time))return pose;
 const r=o.injury,elapsed=time-r.at,t=smooth(elapsed/.35),wake=1-smooth((elapsed-(PATIENT_MAX_WAIT-.9))/.9);
 const x=r.x+r.dx*t,z=r.z+r.dz*t,v=canStand(x,z,.25)?{x,z}:{x:r.x,z:r.z};
 return {...pose,...v,yaw:r.yaw,tilt:-Math.PI*.494*t*wake,gaitBlend:0,angry:false,
  injured:true,breathing:Math.sin(elapsed*3.4),recoil:0,time};
}
function threatOpen(grid,b,p){
 const trace={x:b.x,z:b.z,w:.04,h:.04,r:.04};
 if(![.34,.67,1].every(k=>canStand(b.x+(p.x-b.x)*k,b.z+(p.z-b.z)*k,.05)))return false;
 return !grid.hit(trace,p,o=>o.kind!=='player'&&o.actor!==b.actor);
}
function stopSwing(p){
 p.swingAt=-Infinity;p.swingPending=false;p.swingQueued=0;
}
function wantedHealth(s,p){
 if(!p)return;
 p.stamina??=STREET_STAMINA;
 if(p.custody&&s.time>=p.custody.until){
  const seen=p.seen;
  Object.assign(p,newWalker(),{seen,custody:null,streetHit:null,crash:null,personStrike:null,carStrike:null,streetSafeUntil:0,releasedAt:s.time});
  return;
 }
 if(!p.custody&&s.time-(p.streetHit?.at??-Infinity)>4.2)p.stamina=STREET_STAMINA;
 if(!p.stamina&&s.time>=(p.streetHit?.lockedUntil??0)){
  p.stamina=3;p.streetSafeUntil=s.time+1.25;
 }
 p.arrestProgress=0;
}
function confront(s,p,o,b,street,kind){
 const d=gap(b,p),range=kind==='arrest'?1.24:1.17,yaw=faces(b,p);
 if(d>range||!threatOpen(street,b,p)){
  o.action=null;
  return {x:p.x,z:p.z,yaw};
 }
 const here={x:b.x,z:b.z,yaw};
 if(o.action?.kind!==kind&&s.time>=(o.nextAction??0))o.action={kind,at:s.time};
 const act=o.action;
 if(!act)return here;
 const elapsed=s.time-act.at;
 if(kind==='arrest'){
  const f=clamp(elapsed/ENCOUNTER.arrestTime,0,1);
  p.arrestProgress=Math.max(p.arrestProgress??0,f);
  if(f===1&&!p.custody){
   p.custody={at:s.time,until:s.time+CUSTODY_TIME};p.arrestProgress=0;
   s.wanted=null;stopSwing(p);o.action=null;
  }
 }else if(elapsed>=ENCOUNTER.counterWindup&&!act.hit){
  act.hit=true;o.nextAction=s.time+ENCOUNTER.counterPause;
  if(s.time-(p.streetHit?.at??-Infinity)>=ENCOUNTER.counterGuard&&s.time>=(p.streetSafeUntil??0)&&!p.custody){
   p.stamina=Math.max(0,(p.stamina??STREET_STAMINA)-1);
   const kick=2.45/Math.max(d,.1);
   p.streetHit={at:s.time,lockedUntil:s.time+(p.stamina?.10:.82),
    vx:(p.x-b.x)*kick,vz:(p.z-b.z)*kick};
   if(p.stamina===0)stopSwing(p);
  }
 }else if(elapsed>ENCOUNTER.counterWindup+.22)o.action=null;
 return here;
}
function aggressors(s,p,street){
 if(!p||p.custody||!wantedNow(s)||gap(s.wanted,p)>30)return new Set();
 return new Set(s.people.filter(o=>o.watch?.bold&&!o.recoil&&!downed(o,s.time)&&street.bodies.has(o))
  .map(o=>({o,d:gap(street.bodies.get(o),p)})).filter(x=>x.d<17.5).sort((a,b)=>a.d-b.d).slice(0,ENCOUNTER.maxCrowd).map(a=>a.o));
}
function rescueStage(job,stage,time){
 job.stage=stage;job.changed=time;
}
export function rescueStretchers(s){
 return (s.incidents??[]).flatMap(i=>{
  const j=i.rescue;
  return j?.cart&&['approach','loading','transport','boarding'].includes(j.stage)&&!i.teams.ambulance?.wreck?
   [{...j.cart,stage:j.stage,patient:j.patient,at:j.changed}]:[];
 });
}
function behindAmbulance(unit,side){
 const n=Math.sin(unit.yaw),c=Math.cos(unit.yaw);
 return {x:unit.x-n*3.77+c*side,z:unit.z-c*3.77-n*side};
}
function trolleySpawn(grid,job,medic,yaw){
 for(const r of [1.28,1.65,2.15,2.65])for(const turn of [0,.72,-.72,1.57,-1.57,Math.PI]){
  const a=yaw+turn,x=medic.x+Math.sin(a)*r,z=medic.z+Math.cos(a)*r;
  if(canStand(x,z,.51)&&!grid.occupied(TROLLEY_SHAPE,x,z)){
   job.cart={x,z,yaw:a};return grid.add(job,job.cart,'stretcher',TROLLEY_SHAPE);
  }
 }
 return null;
}
function clearPavement(a,b,margin=.76){
 const n=Math.ceil(gap(a,b)/.82);
 for(let k=1;k<n;k++){
  const f=k/n;
  if(!canStand(a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f,margin))return false;
 }
 return true;
}
function stretcherRoute(a,b){
 // Search only near this call; dynamic obstacles are handled by the sweep.
 const cell=1.75,key=(x,z)=>x+1024*z,ix=v=>Math.round(v/cell);
 const sx=ix(a.x),sz=ix(a.z),tx=ix(b.x),tz=ix(b.z);
 const open=[{x:sx,z:sz,g:0,h:gap(a,b)}],visited=new Map([[key(sx,sz),0]]);
 const minX=Math.min(sx,tx)-10,maxX=Math.max(sx,tx)+10,minZ=Math.min(sz,tz)-10,maxZ=Math.max(sz,tz)+10;
 for(let it=0;open.length&&it<1700;it++){
  let score=Infinity,best=0;
  for(let q=0;q<open.length;q++)if(open[q].g+open[q].h<score){best=q;score=open[q].g+open[q].h}
  const p=open.splice(best,1)[0];
  if(p.h<3&&clearPavement({x:p.x*cell,z:p.z*cell},b)){
   const route=[b];
   let n=p;
   while(n.parent){route.push({x:n.x*cell,z:n.z*cell});n=n.parent}
   return route.reverse();
  }
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
   const x=p.x+dx,z=p.z+dz,k=key(x,z),g=p.g+Math.hypot(dx,dz)*cell;
   if(x<minX||x>maxX||z<minZ||z>maxZ||g>=(visited.get(k)??Infinity)||
    !canStand(x*cell,z*cell,.84)||dx&&dz&&!canStand((p.x+dx*.5)*cell,(p.z+dz*.5)*cell,.84))continue;
   visited.set(k,g);open.push({x,z,g,h:Math.hypot(x-tx,z-tz)*cell,parent:p});
  }
 }
 return [];
}
function nextStretcherTarget(job,cart,toward,time){
 if(clearPavement(cart,toward)){job.route=null;return toward}
 if(!job.route||gap(job.route.goal,toward)>1.9||time-job.route.at>6){
  job.route={at:time,goal:toward,next:stretcherRoute(cart,toward)};
 }
 const items=job.route.next;
 while(items.length>1&&(gap(cart,items[0])<.46||clearPavement(cart,items[1])))items.shift();
 return items[0]??toward;
}
// Keep the pusher at the rear handle, not merely within a wide circle of the bed.
export function stretcherHandlePose(cart){
 const yaw=cart.yaw;
 return {x:cart.x-Math.sin(yaw)*1.30,z:cart.z-Math.cos(yaw)*1.30,yaw,assisting:true};
}
const STRETCHER_GRIP=.39;
function updateTransport(s,unit,medic,grid,step){
 const j=unit.incident.rescue,o=j?.patient;
 if(!j||!o||j.stage==='departing'||j.stage==='departed'||j.stage==='aborted')return null;
 if(!downed(o,s.time)&&!o.carriedPose){
  rescueStage(j,'aborted',s.time);return null;
 }
 const patient=posedPedestrian(o,s.time),aim=faces(medic,patient);
 let cart=grid.bodies.get(j);
 if(!cart){
  cart=trolleySpawn(grid,j,medic,aim);
  if(!cart)return {x:patient.x,z:patient.z,yaw:aim};
  rescueStage(j,'approach',s.time);
 }
 const parked=behindAmbulance(unit,0),n=Math.sin(unit.yaw),c=Math.cos(unit.yaw);
 const handle=stretcherHandlePose({...cart,yaw:j.cart.yaw}),gripping=gap(medic,handle)<=STRETCHER_GRIP;
 const t=s.time-j.changed;
 let toward=null;
 if(j.stage==='approach'){
  toward=patient;
  if(gap(cart,patient)<1.25&&gripping&&s.time-o.injury.at>=PATIENT_FLOOR_TIME){
   j.loadedFrom={...patient};rescueStage(j,'loading',s.time);
  }
 }else if(j.stage==='loading'&&t>=.84)rescueStage(j,'transport',s.time);
 if(j.stage==='transport'){
  const along=(cart.x-unit.x)*n+(cart.z-unit.z)*c;
  const across=(cart.x-unit.x)*c-(cart.z-unit.z)*n;
  const side=Math.sign((unit.incident.x-unit.x)*c-(unit.incident.z-unit.z)*n)||1;
  toward=along>-3.54?behindAmbulance(unit,side*2.48):parked;
  if(along>-3.54&&across*side<2.13&&along> -2.94){
   const alongSafe=clamp(along,-2.94,4.1);
   toward={x:unit.x+n*alongSafe+c*side*2.49,z:unit.z+c*alongSafe-n*side*2.49};
  }
  if(gap(cart,parked)<.23&&gripping)rescueStage(j,'boarding',s.time);
 }
 if(toward&&gripping&&gap(cart,toward)>.18){
  toward=nextStretcherTarget(j,cart,toward,s.time);
  const direction=faces(cart,toward),turn=yawWrap(direction-j.cart.yaw);
  j.cart.yaw=yawWrap(j.cart.yaw+clamp(turn,-step*2.25,step*2.25));
  // Turn from the handle before rolling again; wait if the pusher loses the grip.
  if(Math.abs(turn)<.65)
   moveStreetPerson(grid,cart,{...toward,yaw:direction},j.stage==='approach'?1.84:1.61,step,true);
 }
 j.cart.x=cart.x;j.cart.z=cart.z;
 if(['loading','transport','boarding'].includes(j.stage)){
  // The rig rotates around the ankles, so its origin belongs at the back of the deck.
  const yaw=yawWrap(j.cart.yaw+Math.PI),scale=o.scale??1,feet=.79*scale;
  const pose={x:cart.x+Math.sin(yaw)*feet,z:cart.z+Math.cos(yaw)*feet,yaw,
   tilt:-Math.PI*.494,lift:.90/scale-.044,gaitBlend:0};
  if(j.stage==='loading'){
   const f=smooth((s.time-j.changed)/.84);
   pose.x=j.loadedFrom.x+(pose.x-j.loadedFrom.x)*f;
   pose.z=j.loadedFrom.z+(pose.z-j.loadedFrom.z)*f;
   pose.yaw=yawWrap(j.loadedFrom.yaw+yawWrap(yaw-j.loadedFrom.yaw)*f);
   pose.lift*=f;
  }
  o.carriedPose=pose;
 }
 if(j.stage==='boarding'&&s.time-j.changed>.86&&gripping){
  o.injury.loaded=true;o.carriedPose=null;o.streetHidden=true;
  unit.actor.departure={x:unit.x,z:unit.z,d:0,yaw:unit.yaw};
  rescueStage(j,'departing',s.time);return null;
 }
 return stretcherHandlePose(j.cart);
}
export function nearbyPatient(s,p){
 let found=null,d=13;
 for(const i of s.incidents??[]){
  const o=i.rescue?.patient;
  if(!o||o.injury?.loaded||!downed(o,s.time))continue;
  const a=posedPedestrian(o,s.time),q=gap(p,a);
  if(q<d){found={actor:o,distance:q,stage:i.rescue.stage};d=q}
 }
 return found;
}

function elapsedBrake(actor,time){
 if(actor.brakedAt===undefined)return 0;
 const t=Math.max(0,time-actor.brakedAt);
 return actor.damage?.hits===CAR_BREAK_HITS?t:Math.min(actor.brakeFor??PUNCH_BRAKE,t);
}
function brakeResponse(actor,time,duration){
 const remaining=(actor.brakedAt??-Infinity)+(actor.brakeFor??PUNCH_BRAKE)-time;
 actor.responseDelay=(actor.responseDelay??0)+elapsedBrake(actor,time);
 actor.brakedAt=time;actor.brakeFor=Math.max(remaining,duration);
}
function responseTime(i,actor,time){return time-i.at-(actor.responseDelay??0)-elapsedBrake(actor,time)-(actor.trafficDelay??0)}
export function incidentStatus(i,time){
 const age=time-i.at;
 if(i.kind==='reinforcement')return i.teams.riot.wreck?'clear':onSceneTime(i,i.teams.riot,time)>=RESPONSE_ROLES.riot.arrive?'riotOnSite':'riotDispatch';
 if(i.rescue){
  const stage=i.rescue.stage;
  if(stage==='approach')return 'stretcherOut';
  if(stage==='loading')return 'stretcherLoading';
  if(stage==='transport'||stage==='boarding')return 'stretcherReturn';
  if(stage==='departing'||stage==='departed')return 'patientTransferred';
 }
 if(i.kind!=='wreck'&&i.kind!=='fire'){
  const ambulance=i.teams.ambulance,arrived=!!(ambulance.parked||responseTime(i,ambulance,time)>=RESPONSE_ROLES.ambulance.arrive)&&!ambulance.wreck;
  return i.kind==='medical'?(arrived?'medicalOnSite':'medicalDispatch'):(arrived?'crashOnSite':'crashDispatch');
 }
 if(age<.65&&i.kind==='wreck')return 'blast';
 const fire=i.teams.fire;
 const rescue=onSceneTime(i,fire,time);
 if(fire.wreck)return age<21.6?'interrupted':'clear';
 if(rescue>=COOL_AT||age>=22.4)return 'clear';
 if(rescue>=FIRE_AT){
  if(time-(fire.crew.recoil?.at??-Infinity)<1.55)return 'crewDown';
  return 'suppression';
 }
 return onSceneTime(i,i.teams.police,time)>=POLICE_AT?'police':'dispatch';
}
function onSceneTime(i,actor,time){return actor.parked?RESPONSE_ROLES[actor.role].arrive+Math.max(0,time-actor.parked.at):responseTime(i,actor,time)}
function responseUnit(i,actor,t,time=i.at+t){
 const role=actor.role,direction=Math.sign(i.offset)||-1;
 const {delay,arrive,stop,approach}=RESPONSE_ROLES[role];
 const route=i.route,run=route?Math.min(approach,route.approach):approach;
 const drive=smooth((t-delay)/(arrive-delay)),pull=stop-(role==='riot'&&!i.wave?9:0)-run*(1-drive),lane=isPolice(role)?direction:-direction;
 const side=role==='riot'?(i.wave?1:-1):isPolice(role)?-1:1;
 const ns=i.axis==='ns',edge=route?route.centre+route.shoulder*route.side*side:ns?lane*8.14:-lane*7.24;
 const along=(route?.reach??(ns?i.z:i.x))+i.sign*pull;
 const x=ns?edge:along,z=ns?along:edge;
 return {x,z,yaw:yawWrap(i.yaw),role,actor,arrived:t>=arrive,stopped:!!actor.trafficBlocked||time-actor.brakedAt<(actor.brakeFor??PUNCH_BRAKE),
  wrecked:false,at:i.at,routeTime:t,incident:i};
}
function responseTimeAt(i,actor,from,to,f){
 if(f>=1||from>=to)return to;
 if(f<=0)return from;
 const {delay,arrive}=RESPONSE_ROLES[actor.role],drive=t=>smooth((t-delay)/(arrive-delay));
 const target=drive(from)+(drive(to)-drive(from))*f;
 let lo=from,hi=to;
 for(let k=0;k<12;k++){
  const mid=(lo+hi)*.5;
  if(drive(mid)<=target)lo=mid;else hi=mid;
 }
 return lo;
}
function stepResponders(s,before,step,street){
 for(const next of emergencyVehicles(s)){
  const o=next.actor,i=next.incident;
  if(next.wrecked)continue;
  if(o.departure){
   const d=o.departure,b=street.bodies.get(o);
   if(!b||s.time<(d.brakeUntil??0))continue;
   const velocity=Math.min(6.3,1.25+d.d*.96),goal={x:b.x+Math.sin(d.yaw)*step*velocity,z:b.z+Math.cos(d.yaw)*step*velocity};
   const f=castFraction(b,goal,street.hit(b,goal,vehicleObstacles));
   const resolved=onSegment(b,goal,f);
   d.d+=gap(b,resolved);street.move(b,resolved);
   if(d.d>=33)rescueStage(i.rescue,'departed',s.time);
   continue;
  }
  if(o.parked)continue;
  const {delay}=RESPONSE_ROLES[o.role],oldTime=Math.max(delay,responseTime(i,o,before));
  let b=street.bodies.get(o);
  if(!b){
   const shape=vehicleShape(o),at=responseUnit(i,o,delay);
   if(street.occupied(shape,at.x,at.z)){
    // Wait off-stage rather than spawning through a vehicle in the approach.
    o.trafficDelay=(o.trafficDelay??0)+Math.max(step,next.routeTime-delay+.001);continue;
   }
   b=street.add(o,at,'vehicle',shape);
  }
  const hit=street.hit(b,next,vehicleObstacles);
  o.trafficBlocked=Boolean(hit);
  if(!hit){o.blockedSince=null;street.move(b,next);continue}
  const f=castFraction(b,next,hit),t=responseTimeAt(i,o,oldTime,next.routeTime,f);
  const safe=responseUnit(i,o,t,s.time);
  street.move(b,safe);
  o.trafficDelay=(o.trafficDelay??0)+Math.max(0,next.routeTime-t);
  o.blockedSince??=s.time;
  const obstacle=hit.body;
  const permanent=obstacle.kind==='barrier'||obstacle.actor.damage?.hits===CAR_BREAK_HITS||obstacle.actor.parked;
  const distance=Math.hypot(safe.x-i.x,safe.z-i.z);
  const delayed=s.time-o.blockedSince;
  if(permanent&&distance<14||o.role==='riot'&&delayed>1.05&&distance<34||
     o.role==='ambulance'&&delayed>1.4&&distance<19){
   // Dismount at the roadblock. The truck does not jump to the intended parking spot.
   o.parked={x:safe.x,z:safe.z,at:s.time};
  }
 }
}
export function emergencyVehicles(s,time=s.time){
 const out=[];
 for(const i of s.incidents??[])for(const actor of Object.values(i.teams)){
  if(actor.wreck||actor.departure&&i.rescue.stage==='departed')continue;
  if(actor.departure){
   const d=actor.departure;
   out.push({x:d.x+Math.sin(d.yaw)*d.d,z:d.z+Math.cos(d.yaw)*d.d,yaw:d.yaw,role:actor.role,actor,
    arrived:false,departing:true,stopped:time<(d.brakeUntil??0),wrecked:false,at:i.at,routeTime:0,incident:i});
   continue;
  }
  const {delay,arrive}=RESPONSE_ROLES[actor.role];
  const t=responseTime(i,actor,time);
  if(t<delay)continue;
  const u=responseUnit(i,actor,t,time);
  if(actor.parked){
   u.x=actor.parked.x;u.z=actor.parked.z;u.arrived=true;u.stopped=true;
   u.routeTime=arrive+Math.max(0,time-actor.parked.at);
  }
  out.push(u);
 }
 for(const b of s.roadblocks??[])if(b.wreck)out.push(b.wreck);
 return out;
}
export const beaconActive=(a,time,motion=true)=>!a.wrecked&&(!motion||((time-a.at+(a.role==='fire'?.27:a.role==='ambulance'?.55:0))%1.05)<.62);
function medicExitPose(unit,progress){
 const actor=unit.actor.crew, sn=Math.sin(unit.yaw),cs=Math.cos(unit.yaw);
 const point=(side,along,width)=>({x:unit.x+cs*side*width+sn*along,z:unit.z-sn*side*width+cs*along});
 const toward=Math.sign((unit.incident.x-unit.x)*cs-(unit.incident.z-unit.z)*sn)||1;
 // Only choose a side with clearance all the way from the ambulance to the shoulder.
 // Lock it at arrival so a medic never switches sides mid-step.
 if(!actor.medicExit){
  for(const along of [.45,-.58,1.42,-1.52]){
   for(const side of [toward,-toward]){
    if([1.12,1.38,1.72,2.14].every(width=>{const p=point(side,along,width);return canStand(p.x,p.z,.27)})){
     actor.medicExit={side,along};break;
    }
   }
   if(actor.medicExit)break;
  }
 }
 const exit=actor.medicExit;
 if(exit)return point(exit.side,exit.along,1.15+1.02*progress);
 // In a narrow spot use an accessible end of the van as a last resort.
 for(const along of [-3.24,3.17])for(const side of [toward,-toward]){
  const p=point(side,along,1.29);
  if(canStand(p.x,p.z,.30))return p;
 }
 return actor.streetPose??null;
}
function wishCrew(a,time){
 if(!a.arrived||a.wrecked)return null;
 const settle=a.routeTime-RESPONSE_ROLES[a.role].arrive;
 if(settle<.18)return null;
 const dx=a.incident.x-a.x,dz=a.incident.z-a.z,len=Math.hypot(dx,dz)||1;
 const brisk=a.role!=='ambulance',t=smooth((settle-.18)/(brisk?.58:.82)),offset=1.15+1.02*t,ns=a.actor.axis==='ns';
 const x=a.x+(ns?(Math.sign(dx)||1)*offset:dx/len*.60),z=a.z+(ns?dz/len*.60:(Math.sign(dz)||1)*offset);
 if(a.role==='ambulance'){
  const actor=a.actor.crew,exit=medicExitPose(a,t);
  if(!exit)return null;
  const pose={...exit,yaw:Math.atan2(a.incident.x-exit.x,a.incident.z-exit.z),role:a.role,actor,
   gaitBlend:Math.sin(t*Math.PI),walkingDistance:t*1.02};
  return reactPerson(actor,pose,time);
 }
 const advance=a.role==='fire'?smooth((settle-.62)/1.05):0;
 const px=x+(ns?0:clamp(a.incident.x-x,-3.4,3.4)*advance),pz=z+(ns?clamp(a.incident.z-z,-3.4,3.4)*advance:0);
 const base={x:canStand(px,pz,.29)?px:x,z:canStand(px,pz,.29)?pz:z,yaw:Math.atan2(a.incident.x-px,a.incident.z-pz),
  role:a.role,actor:a.actor.crew,gaitBlend:Math.sin(t*Math.PI),walkingDistance:t*1.02};
 if(!canStand(base.x,base.z,.20))return null;
 return reactPerson(base.actor,base,time);
}
export const RIOT_SQUAD_SIZE=20;
const RIOT_EXIT_START=.20, RIOT_EXIT_GAP=.38, RIOT_EXIT_LENGTH=.70;
export function riotDoorsOpen(unit){
 return Boolean(unit.role==='riot'&&unit.arrived&&!unit.wrecked&&
  unit.routeTime>=RESPONSE_ROLES.riot.arrive+.14);
}
function wishCrews(a,time){
 if(a.role!=='riot'||!a.actor.squad){
  const who=wishCrew(a,time);return who?[who]:[];
 }
 if(!riotDoorsOpen(a))return [];
 const t=a.routeTime-RESPONSE_ROLES.riot.arrive,out=[],blocked=[false,false];
 for(const [i,actor] of a.actor.squad.entries()){
  const elapsed=t-RIOT_EXIT_START-i*RIOT_EXIT_GAP;
  if(elapsed<0)break;
  const lane=i%2;
  if(blocked[lane]&&!actor.streetPose)continue;
  const u=clamp(elapsed/RIOT_EXIT_LENGTH,0,1);
  // Start inside the rear threshold, walk out, then join the collision grid.
  const side=a.actor.riotExitSide??0,exit=riotExitPoint(a,lane,u,side);
  const yaw=yawWrap(a.yaw+(side?side*Math.PI/2:Math.PI));
  const firstExit=!actor.streetPose;
  const base={...exit,yaw,actor,role:'riot',lift:.42*(1-u),gaitBlend:1,walkingDistance:u*.91,
   exitPast:2.42+u*.91,exiting:firstExit&&u<1};
  if(firstExit){out.push(base);if(u>=1)blocked[lane]=true}
  else out.push(reactPerson(actor,{...base,x:actor.streetPose.x,z:actor.streetPose.z,yaw:actor.streetPose.yaw??yaw},time));
 }
 return out;
}
function riotExitPoint(unit,lane,u,side){
 const sn=Math.sin(unit.yaw),cs=Math.cos(unit.yaw);
 const lateral=side?side*(.82+u*.68):(lane?1:-1)*.44;
 const rear=side?.8+lane*.86:2.42+u*.91;
 return {x:unit.x+cs*lateral-sn*rear,z:unit.z-sn*lateral-cs*rear};
}
function chooseRiotExit(unit,street){
 const shape=personShape(unit.actor.squad[0]);
 const score=side=>[0,1].filter(lane=>{
  const p=riotExitPoint(unit,lane,1,side);
  return canStand(p.x,p.z,.30)&&!street.occupied(shape,p.x,p.z);
 }).length;
 const options=[0,1,-1].map(side=>[side,score(side)]).sort((a,b)=>b[1]-a[1]);
 if(options[0][1]>0)unit.actor.riotExitSide=options[0][0];
}
function riotStaging(unit,actor,spread=false){
 const sn=Math.sin(unit.yaw),cs=Math.cos(unit.yaw),chosen=unit.actor.riotExitSide,side=chosen||(actor.riotIndex%2?1:-1);
 const offset=side*(chosen?(spread?2.18+Math.floor(actor.riotIndex/2)*.69:2.42):(spread?1.55+Math.floor(actor.riotIndex/2)*.79:1.6));
 const rear=chosen?.8+(actor.riotIndex%2)*.86:3.53;
 return {x:unit.x+cs*offset-sn*rear,z:unit.z-sn*offset-cs*rear};
}
function spawnRiotOfficer(street,actor,exit){
 const shape=personShape(actor);
 // A blocked door holds the officer at the threshold rather than making them
 // pop onto the roof or through a building. Try small offsets to either side.
 for(const offset of [0,.21,-.21,.42,-.42]){
  const x=exit.x+Math.cos(exit.yaw)*offset,z=exit.z-Math.sin(exit.yaw)*offset;
  if(canStand(x,z,.30)&&!street.occupied(shape,x,z))return street.add(actor,{x,z},'person',shape);
 }
 return null;
}
export function emergencyCrewPoses(a,time){
 const poses=[];
 for(const who of wishCrews(a,time)){
  const o=who.actor;
  if(a.role==='riot'&&a.actor.squad&&!o.streetPose){
   // Keep each person hidden until they cross the rear silhouette. Occupied
   // exits still display someone on the threshold without adding a collider.
   if(who.exitPast>=2.60)poses.push({...who,exiting:true});
  }else if(!o.streetHidden){
   poses.push(o.streetPose?{...who,...o.streetPose,walkingDistance:o.gaitDistance,gaitBlend:o.gaitBlend}:who);
  }
 }
 return poses;
}
export function emergencyCrewPose(a,time){return emergencyCrewPoses(a,time)[0]??null}
// A responder on foot may be in view even if the vehicle has left the camera.
export function visibleEmergencyCrews(units,time,visible){
 const crew=[];
 for(const unit of units)for(const who of emergencyCrewPoses(unit,time)){
  const job=unit.incident?.rescue,cart=job?.cart;
  const pushing=who.encounter==='medic'&&cart&&['approach','loading','transport','boarding'].includes(job.stage)&&
   gap(who,stretcherHandlePose(cart))<.70;
  if(visible(who,95)||pushing&&visible(cart,56))crew.push({unit,who});
 }
 return crew;
}
export function incidentLights(s,p,motion=true,vehicles=emergencyVehicles(s)){
 const points=[];
 for(const i of s.incidents??[]){
  if(i.kind!=='wreck'&&i.kind!=='fire')continue;
  const t=s.time-i.at,flame=incidentFlames(i,s.time),flash=motion&&i.kind==='wreck'?2.3*Math.max(0,1-t/.27)**2:0;
  if(flame||flash)points.push({x:i.x,z:i.z,power:flame*(motion?.78+.17*Math.sin(t*17):.82)+flash,red:false});
 }
 for(const a of vehicles){
  if(a.wrecked){const t=s.time-a.actor.damage.at;if(t<8)points.push({x:a.x,z:a.z,power:.69*(1-smooth(t/8)),red:false});continue}
  const wave=motion?Math.max(.12,Math.sin((s.time-a.at)*(a.role==='fire'?6.9:8.5))**3):.43;
  points.push({x:a.x,z:a.z,power:wave*(a.role==='fire'?.39:.49),red:true});
 }
 return points.filter(l=>Math.hypot(l.x-p.x,l.z-p.z)<55).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)).slice(0,3);
}
export function fireNozzlePose(vehicle,time,crew=emergencyCrewPose(vehicle,time)){
 const i=vehicle.incident;
 if(vehicle.role!=='fire'||!crew||crew.reactionTime<1.55||onSceneTime(i,vehicle.actor,time)>=COOL_AT||time-i.at>=22.4)return null;
 const yaw=crew.yaw,sn=Math.sin(yaw),cs=Math.cos(yaw);
 return {x:crew.x+sn*.51,z:crew.z+cs*.51,y:1.12,yaw,sn,cs};
}
export function hoseEffects(vehicle,time,motion=true){
 const i=vehicle.incident,t=time-i.at,tip=fireNozzlePose(vehicle,time);
 if(!tip)return [];
 const x=tip.x+tip.sn*.25,z=tip.z+tip.cs*.25,dx=i.x-x,dz=i.z-z,out=[],count=motion?18:11;
 for(let j=0;j<count;j++){
  const p=(j/count+(motion?t*2.0:0))%1,spread=Math.sin(j*2.7)*.11*p;
  out.push({type:'water',x:x+dx*p+spread,z:z+dz*p,y:tip.y+Math.sin(Math.PI*p)*1.37-p*.52,
   yaw:tip.yaw,scale:.42+p*.54});
 }
 return out;
}
function incidentFlames(i,time){
 const age=time-i.at,fire=i.teams?.fire;
 if(!fire)return fireIntensity(age);
 if(fire.damage?.hits===CAR_BREAK_HITS)return smooth(age/.44)*(1-smooth((age-15)/6.6));
 return fireIntensity(onSceneTime(i,fire,time))*(1-smooth((age-20)/2.4));
}
// Rendered debris is analytical and decorative. No loose physics bodies remain in traffic.
export function carDamageEffects(car,time,motion=true,pose=null,incident=null){
 const d=car.damage;if(!d)return [];
 const age=time-d.at,broken=d.hits===CAR_BREAK_HITS,effects=[];
 if(!broken){
  if(motion&&age<.32)for(let i=0;i<6;i++){
   const side=Math.sin(i*12.8),speed=1.0+(i%4)*.72;
   effects.push({type:'spark',x:d.x+(d.nx*speed-d.nz*side)*age,z:d.z+(d.nz*speed+d.nx*side)*age,
    y:.78+(1.4+(i%5)*.44)*age-2.55*age*age,yaw:i*.92,scale:(1-age/.32)*(.48+(i%3)*.22)});
  }
  return effects;
 }
 const a=pose??carPose(car),sn=Math.sin(a.yaw),cs=Math.cos(a.yaw),flame=incident?incidentFlames(incident,time):fireIntensity(age);
 if(motion&&age<1.80){
  for(let i=0;i<28;i++){
   const ang=2.4*i,speed=2.9+(i%8)*.92,v=3+(i%7)*.88,r=speed*age*(1-age*.13);
   const y=.82+v*age-5.2*age*age,type=i%3===0?'shard':'spark';
   if(y>.18)effects.push({type,x:a.x+Math.sin(ang)*r,z:a.z+Math.cos(ang)*r,y,yaw:ang+age*6,scale:(1-age/1.8)*(.65+(i%4)*.18)});
  }
  if(age<.52){
   const e=clamp(age/.52,0,1);
   for(let i=0;i<4;i++)effects.push({type:'blast',x:a.x+Math.sin(i*2.4)*e*1.0,z:a.z+Math.cos(i*2.4)*e*.9,
    y:1.2+e*1.6+(i%2)*e*.62,yaw:0,scale:(.67+e*2.4)*(1-Math.pow(e,3))});
  }
 }
 if(flame>.02){
  for(let i=0;i<(motion?14:7);i++){
   const f=(i%5-2)*.57,g=Math.sin(i*3.3)*.57,u=motion?(age*(.95+(i%3)*.26)+i*.173)%1:.32+(i%4)*.12;
   const height=(.64+1.11*flame)*u;
   effects.push({type:i%4===0?'core':'fire',x:a.x+sn*f+cs*g,z:a.z+cs*f-sn*g,
    y:.85+height,yaw:i*.36,scale:(.38+flame*.96)*Math.sin(Math.PI*(u*.86+.065))});
  }
 }
 const smokeWeight=1-smooth((age-18)/4.5);
 if(smokeWeight>.01)for(let i=0;i<(motion?12:5);i++){
  const t=motion?(age*.43+i*.149)%1:.15+i*.15;
  const swirl=Math.sin(i*3.6+(motion?age*.66:0))*.39,f=(i%3-1)*.60+t*.63;
  effects.push({type:'smoke',x:a.x+sn*f+cs*(t*2.08+swirl),z:a.z+cs*f-sn*(t*2.08+swirl),
   y:1.58+t*6.0,yaw:i*1.8,scale:(.66+t*1.53)*Math.sin(Math.PI*t)*smokeWeight});
 }
 return effects;
}
