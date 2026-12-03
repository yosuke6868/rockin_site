import {canStand,clamp,physicalCastPose,gatherStreetAudience,incidentStatus,startStreetFire} from './shibuya-walk-world.mjs';

import {STREET_CATALOG,STREET_EVENT_TYPES} from './shibuya-scene-catalog.mjs';
export {STREET_EVENT_TYPES};
export const streetEventInfo=type=>STREET_CATALOG[type];
export function unseenStreetEvents(seen=[],previous=null){
 const remaining=STREET_EVENT_TYPES.filter(type=>!seen.includes(type)&&type!==previous);
 return remaining.length?remaining:STREET_EVENT_TYPES.filter(type=>type!==previous);
}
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
export function localStreetPlan(venue,previous,seen=[]){
 const allowed=unseenStreetEvents(seen,previous);
 const rotated=[...STREET_EVENT_TYPES.slice(STREET_EVENT_TYPES.indexOf(previous)+1),...STREET_EVENT_TYPES];
 return {event:rotated.find(type=>allowed.includes(type)),pace:venue==='center'?'quick':'gradual'};
}
export function startStreetEvent(world,plan,venue,source='local'){
 if(world.streetEvent||!validStreetPlan(plan,venue,world.lastStreetEvent))return null;
 const v=EVENT_VENUES[venue],kind=plan.event;
 const start=kind==='fire'?v.fire:kind==='theft'?v.route[0]:v.stage;
 if(!canStand(...start,.22))return null;
 const e={...point(start),type:kind,venue,pace:plan.pace,source:source==='ai'?'ai':'local',at:world.time,
  seedPlan:v,castPose:scriptedActors,phase:kind==='fire'?'smoke':kind==='theft'?'incident':'setup'};
 world.streetEvent=e;world.lastStreetEvent=kind;
 if(kind==='fire'){
  // Smoke is visible before the call to the existing response simulation.
  e.dispatchAt=e.at+(e.pace==='quick'?1.1:2.7);
  world.streetReport={text:v.name+'で建物から煙が上がり、消防に通報されました。',at:world.time};
 }else if(kind==='theft'){
  world.streetReport={text:v.name+'でひったくりがあり、警察官が追跡しています。',at:world.time};
 }else if(kind==='live'){
  e.performanceAt=e.at+(e.pace==='quick'?1.3:3.2);
  gatherStreetAudience(world,e,e.pace==='quick'?9:5);
  world.streetReport={text:v.name+'で路上ライブが始まり、足を止める人が増えています。',at:e.performanceAt};
 }else{
  const detail=STREET_CATALOG[kind];
  e.detail=detail;
  e.performanceAt=e.at+(e.pace==='quick'?1.25:2.7);
  if(detail.crowd)gatherStreetAudience(world,e,detail.crowd+(e.pace==='quick'?1:0));
  world.streetReport={text:v.name+'で'+detail.report,at:e.performanceAt};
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
  const [runnerActor,officer]=e.castBodies??[];
  const end=e.seedPlan.route.at(-1);
  const reached=o=>o?.streetPose&&!o.streetHidden&&!o.injury&&!o.recoil&&
   Math.hypot(o.streetPose.x-end[0],o.streetPose.z-end[1])<2.5;
  if(!police.gaitBlend&&age>7&&(!e.castBodies||reached(runnerActor)&&reached(officer))){
   e.phase='caught';
   if(!e.reported){
    e.reported=true;world.streetReport={text:e.seedPlan.name+'のひったくりで、駆けつけた警察官が容疑者を確保しました。',at:time};
   }
  }
 }else if(time>=e.performanceAt)e.phase='playing';
 if(age>=(DURATIONS[e.type]??e.detail.duration??26))world.streetEvent=null;
}
export function streetEventReport(world){
 const item=world.streetReport;
 return item&&world.time>=item.at&&world.time-item.at<75?item.text:null;
}
function scriptedActors(e,t,motion=true){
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
  return e.phase==='incident'?[runner,null,victim]:[runner,police,victim];
 }
 if(e.detail)return stagedActors(e,t,motion);
 const beat=motion&&e.phase==='playing'?Math.sin(t*7):0;
 return [{x:e.x,z:e.z,yaw:Math.PI,role:'performer',look:3,
  rig:{legs:[0,0,0,0],arms:[-.76,-.91,-.95+beat*.24,-.68],torso:[0,0,beat*.095,0],offset:0}},
 {x:e.x+1.8,z:e.z+.10,yaw:Math.PI,role:'performer',look:6,
  rig:{legs:[0,0,0,0],arms:[-.62+beat*.3,-.35,-.81-beat*.23,-.45],offset:0}}];
}
// Use the identical resolved pose for Canvas and WebGL. The authored pose is
// only a movement target once the simulation has registered an actor.
export function streetEventActors(world,motion=true){
 const e=world.streetEvent,out=[];
 const script=scriptedActors(e,world.time,motion);
 for(const [i,pose] of script.entries()){
  if(!pose)continue;
  const actor=e.castBodies?.[i];
  if(!actor){if(!world.street)out.push(pose);continue}
  const a=physicalCastPose(actor,pose,world.time,motion);
  if(a)out.push(a);
 }
 for(const actor of world.detachedCast??[]){
  const a=physicalCastPose(actor,actor.lastMark,world.time,motion);
  if(a)out.push(a);
 }
 return out;
}
export function streetEventParticles(world,motion=true){
 const e=world.streetEvent,t=world.time;
 if(!e)return [];
 if(e.detail)return stagedEffects(e,t,motion);
 if(e.type!=='fire'||e.phase==='clear')return [];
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

export function streetEventProps(e){
 return e?.detail?.props.map(([kind,x,z])=>({kind,x:e.x+x,z:e.z+z}))??[];
}

function stagedActors(e,time,motion){
 const active=e.phase==='playing',age=time-e.at,speed=e.pace==='quick'?1.25:1;
 return e.detail.cast.map(([look,action,x0,z0,walk,delay],i)=>{
  const progress=walk?clamp((age-delay)/(walk*.86/speed),0,1):1,
   move=walk>0&&progress>0&&progress<1;
  const x=e.x+x0-walk*(1-progress),z=e.z+z0;
  // Fixed choreography runs on the pedestrian plaza. Clamp outliers to a
  // verified on-pavement mark instead of moving through adjacent shop walls.
  const pose=canStand(x,z,.18)?{x,z}:{x:e.x+x0,z:e.z+z0};
  const yaw=move?Math.PI/2:Math.atan2(-x0,-z0||.1),t=age*speed+i*.5;
  return {...pose,yaw,look,role:action,gaitBlend:move?1:0,walkingDistance:walk*progress,
   rig:move?null:streetGesture(action,motion&&active?t:0)};
 });
}
const choreo={
 shoot:[-1.1,-1.06,-1.1,-1.05,.09,0],pose:[-.74,-.16,-.84,-.25,.34,.1],
 wave:[-1.82,-.17,-.6,-.21,.45,.04],dance:[-.84,-1.16,-.45,-.58,.95,.43],
 strum:[-.72,-.77,-1.24,-.95,.42,0],clap:[-.9,-.9,-1.15,-1.18,.24,0],
 reveal:[-1.25,-.77,-.54,-.92,.64,.08],offer:[-.97,-.83,-.62,-.56,.24,0],
 browse:[-.57,-.12,-.81,-.22,.22,0],serve:[-.88,-.64,-.92,-.7,.43,0],
 wait:[-.12,-.15,-.24,-.2,.07,0],bow:[-.14,-.14,-.3,-.3,.09,.25],
 point:[-1.52,-.14,-.19,-.32,.32,0],look:[-.25,-.18,-.3,-.2,.12,.1],
 twist:[-.94,-.98,-.94,-.92,.28,0],reach:[-1.4,-.56,-.38,-.74,.48,.09],
 sweep:[-.65,-.9,-.2,-.49,.52,.1],collect:[-.67,-.29,-.44,-.41,.29,.29],
 carry:[-1.05,-1.05,-.94,-.94,.07,0],lift:[-.82,-.76,-.52,-.51,.66,.18],
 inspect:[-.79,-.68,-.73,-.7,.17,.26],search:[-.65,-.32,-.37,-.44,.41,.28],
 shelter:[-.15,-1.06,-.43,-1.05,.13,.04]
};
function streetGesture(action,t){
 const [l,r,b,c,amp,lean]=choreo[action];
 const swing=Math.sin(t*(action==='dance'?8.6:action==='sweep'?4:3.7))*amp;
 const bend=lean*(.55+.45*Math.sin(t*1.8)**2);
 const jump=action==='dance'?Math.abs(swing)*.085:0;
 return {legs:[-.12*bend,.15*bend,1.2*bend,1.2*bend],
  arms:[l+swing,r-swing*.78,b+swing*.2,c-swing*.38],lean:bend,
  torso:[swing*.12,swing*.09,swing*.06,0],offset:jump-bend*.09};
}
function stagedEffects(e,time,motion){
 const effect=e.detail.effect,t=time-e.performanceAt;
 if(!effect||t<0||!motion)return [];
 const data={
  flash:['flare',1,1.27,.16],spark:['spark',7,1.32,.28],steam:['smoke',5,1.22,.26],
  bubbles:['flare',9,1.04,.40],beacon:['flare',1,1.55,.25],rain:['water',13,0,.26]
 };
 const [type,n,height,size]=data[effect];
 if(effect==='flash'&&t%2.7>.085||effect==='beacon'&&t%1.15>.5)return [];
 return Array.from({length:n},(_,i)=>{
  const f=(t*(effect==='rain'?1.4:.6)+i/n)%1;
  return {type,x:e.x+Math.sin(i*2.18)*f*(effect==='rain'?4:1.8),z:e.z+Math.cos(i*3.41)*(effect==='rain'?3.5:f),
   y:height+(effect==='rain'?1-f:f)*(effect==='rain'?4:2.1),scale:size*(.45+f*.7),yaw:0};
 });
}
