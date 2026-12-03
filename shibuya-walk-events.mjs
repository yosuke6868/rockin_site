import {canStand,clamp,gatherStreetAudience,incidentStatus,startStreetFire} from './shibuya-walk-world.mjs';

export const STREET_EVENT_TYPES=Object.freeze(['fire','theft','live']);
// Authored pedestrian-space waypoints, in the same world coordinates as the street.
export const EVENT_VENUES=Object.freeze({
 station:{name:'駅前広場',fire:[46,-25],stage:[28,-29],route:[[26,-17],[30,-23],[34,-27],[39,-27],[43,-23]]},
 center:{name:'センター街',fire:[-29,33.5],stage:[-25,28],route:[[-19,29],[-26,29],[-34,29],[-41,29],[-47,29]]},
 east:{name:'東口広場',fire:[80,28],stage:[70,23],route:[[58,24],[64,24],[70,24],[76,24],[82,24]]},
});
const DURATIONS={fire:27,theft:20,live:27};
const point=([x,z])=>({x,z});
const isVenue=id=>typeof id==='string'&&Object.hasOwn(EVENT_VENUES,id);
const styles=['gradual','quick'];
export function eventVenue(player){
 let name='station',best=Infinity;
 for(const [id,v] of Object.entries(EVENT_VENUES)){
  const [x,z]=v.stage,d=(x-player.x)**2+(z-player.z)**2;
  if(d<best){name=id;best=d}
 }
 return name;
}
export function validStreetPlan(plan,venue,previous){
 return Boolean(plan&&STREET_EVENT_TYPES.includes(plan.event)&&isVenue(venue)&&styles.includes(plan.pace)&&plan.event!==previous);
}
export function localStreetPlan(venue,previous){
 return {event:STREET_EVENT_TYPES[(STREET_EVENT_TYPES.indexOf(previous)+1)%STREET_EVENT_TYPES.length],pace:venue==='center'?'quick':'gradual'};
}
export function startStreetEvent(world,plan,venue,source='local'){
 if(world.streetEvent||!validStreetPlan(plan,venue,world.lastStreetEvent))return null;
 const v=EVENT_VENUES[venue],kind=plan.event;
 const start=kind==='fire'?v.fire:kind==='live'?v.stage:v.route[0];
 if(!canStand(...start,.22))return null;
 const e={...point(start),type:kind,venue,pace:plan.pace,source:source==='ai'?'ai':'local',at:world.time,
  seedPlan:v,phase:kind==='fire'?'smoke':kind==='live'?'setup':'incident'};
 world.streetEvent=e;world.lastStreetEvent=kind;
 if(kind==='fire'){
  // Smoke is visible before the call to the existing response simulation.
  e.dispatchAt=e.at+(e.pace==='quick'?1.1:2.7);
  world.streetReport={text:v.name+'で建物から煙が上がり、消防に通報されました。',at:world.time};
 }else if(kind==='theft'){
  world.streetReport={text:v.name+'でひったくりがあり、警察官が追跡しています。',at:world.time};
 }else{
  e.performanceAt=e.at+(e.pace==='quick'?1.3:3.2);
  gatherStreetAudience(world,e,e.pace==='quick'?9:5);
  world.streetReport={text:v.name+'で路上ライブが始まり、足を止める人が増えています。',at:e.performanceAt};
 }
 return e;
}
const smooth=t=>{const n=clamp(t,0,1);return n*n*(3-2*n)};
function routePose(route,progress){
 const u=clamp(progress,0,1)*(route.length-1),i=Math.min(route.length-2,Math.floor(u)),r=u-i;
 const [x,z]=route[i],[a,b]=route[i+1];
 return {x:x+(a-x)*r,z:z+(b-z)*r,yaw:Math.atan2(a-x,b-z)};
}
function pursuit(e,time,offset=0){
 const age=time-e.at,quick=e.pace==='quick',delay=quick?.85:1.45,start=.6+(offset?delay:0);
 const progress=clamp((age-start)/(quick?8.2:10.1),0,1);
 const pose=routePose(e.seedPlan.route,progress);
 return {...pose,gaitBlend:Number(progress>0&&progress<1),walkingDistance:progress*25,role:offset?'police':'runner',look:offset?0:5};
}
export function advanceStreetEvent(world){
 const e=world.streetEvent,time=world.time;
 if(!e)return;
 const age=time-e.at;
 if(e.type==='fire'){
  if(!e.fire&&time>=e.dispatchAt)e.fire=startStreetFire(world,e);
  if(e.fire){
   e.phase=incidentStatus(e.fire,time);
   if(e.phase==='suppression'&&!e.reported){
    e.reported=true;world.streetReport={text:e.seedPlan.name+'で消防隊が消火活動を行っています。',at:time};
   }
  }
 }else if(e.type==='theft'){
  if(age>.8)e.phase='chase';
  const police=pursuit(e,time,1);
  if(!police.gaitBlend&&age>7){
   e.phase='caught';
   if(!e.reported){
    e.reported=true;world.streetReport={text:e.seedPlan.name+'のひったくりで、駆けつけた警察官が容疑者を確保しました。',at:time};
   }
  }
 }else if(time>=e.performanceAt)e.phase='playing';
 if(age>=DURATIONS[e.type])world.streetEvent=null;
}
export function streetEventReport(world){
 const item=world.streetReport;
 return item&&world.time>=item.at&&world.time-item.at<75?item.text:null;
}
export function streetEventActors(world,motion=true){
 const e=world.streetEvent,t=world.time;
 if(!e||e.type==='fire')return [];
 if(e.type==='theft'){
  const runner=pursuit(e,t),police=pursuit(e,t,1),[x,z]=e.seedPlan.route[0];
  const victim={x:x-.7,z:z-1.25,yaw:Math.atan2(runner.x-x,runner.z-z),role:'victim',look:2,
   rig:{legs:[0,0,0,0],arms:[-.45,-.32,-.65,-.35]}};
  // Leave a small gap once both actors stop at the end of the scene.
  if(e.phase==='caught'){
   police.x-=Math.sin(police.yaw)*1.1;police.z-=Math.cos(police.yaw)*1.1;
   runner.yaw+=Math.PI;
  }
  return e.phase==='incident'?[runner,victim]:[runner,police,victim];
 }
 const beat=motion&&e.phase==='playing'?Math.sin(t*7):0;
 return [{x:e.x,z:e.z,yaw:Math.PI,role:'performer',look:3,
  rig:{legs:[0,0,0,0],arms:[-.76,-.91,-.95+beat*.24,-.68],torso:[0,0,beat*.095,0],offset:0}},
 {x:e.x+1.8,z:e.z+.10,yaw:Math.PI,role:'performer',look:6,
  rig:{legs:[0,0,0,0],arms:[-.62+beat*.3,-.35,-.81-beat*.23,-.45],offset:0}}];
}
export function streetEventParticles(world,motion=true){
 const e=world.streetEvent,t=world.time;
 if(!e||e.type!=='fire'||e.phase==='clear')return [];
 const power=e.phase==='suppression'?1-smooth((t-e.at-9)/12):smooth((t-e.at)/2.9);
 if(power<=0)return [];
 const fx=[];
 for(let i=0;i<8;i++){
  const age=(i/8+(motion?(t-e.at)*.42:0))%1;
  fx.push({type:'smoke',x:e.x+Math.sin(i*3.5)*age+age*1.45,z:e.z+Math.cos(i*2.2)*age,y:1.5+age*6.0,
   scale:(.43+age*1.2)*(.6+.4*power)});
 }
 if(t>=e.dispatchAt)for(let i=0;i<4;i++){
  const pulse=motion?Math.sin(t*13+i)*.13:0;
  fx.push({type:'fire',x:e.x+(i-1.5)*.49,z:e.z+.2*Math.sin(i*6),y:.65+pulse,scale:power*(.62+pulse)});
 }
 return fx;
}
