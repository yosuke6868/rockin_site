export const ROUTE={start:'潮見台',finish:'夕凪',distance:2410,target:168};
export const MAX_SPEED=88;
export const BRAKE=.94;
export const PLATFORM=2225;
export const GOAL=ROUTE.distance;
// All services use the same track, physical limits and stopping target.
export const SERVICE_STOPS=[
 {name:'市街地入口',position:285},{name:'鉄橋通過',position:1060},
 {name:'減速区間',position:1930},{name:'ホーム入口',position:PLATFORM},{name:'夕凪駅 停車',position:GOAL}
];
export const SERVICES=[
 {id:'regular',name:'標準ダイヤ',target:168,pace:'目安 63 km/h',times:[27,73,124,143,168]},
 {id:'relaxed',name:'ゆとりダイヤ',target:181,pace:'目安 56 km/h',times:[27,78,136,157,181]},
 {id:'tight',name:'時刻厳守',target:148,pace:'制限速度を活用',times:[27,64,105,124,148]}
];
export const serviceFor=id=>SERVICES.find(s=>s.id===id)||SERVICES[0];
export function serviceRows(run){
 const service=serviceFor(run.serviceId);
 return SERVICE_STOPS.map((stop,i)=>({...stop,planned:service.times[i],actual:i===SERVICE_STOPS.length-1?(run.result?run.elapsed:null):run.passTimes?.[i]??null}));
}
export function cleanRunLog(data){
 return Array.isArray(data)?data.filter(row=>row&&SERVICES.some(s=>s.id===row.serviceId)&&['simple','manual'].includes(row.mode)&&Number.isInteger(row.points)&&row.points>=0&&row.points<=100&&Number.isFinite(row.late)&&Math.abs(row.late)<=86400&&Number.isFinite(row.offset)&&Math.abs(row.offset)<=150&&['S','A','B','C','—'].includes(row.grade)).slice(0,12).map(({serviceId,mode,points,late,offset,grade})=>({serviceId,mode,points,late,offset,grade})):[];
}
export function appendRunLog(log,run,mode){
 if(!run.result)return cleanRunLog(log);
 const {points,late,offset,grade}=run.result;
 return cleanRunLog([{serviceId:serviceFor(run.serviceId).id,mode,points,late,offset,grade},...cleanRunLog(log)]);
}

export const RIVER={from:805,to:1060};
export const CURVES=[
 {from:72,to:550,shift:-70},
 {from:405,to:780,shift:48},
 {from:1110,to:1560,shift:111},
 {from:1640,to:2055,shift:-103},
 {from:2010,to:2270,shift:26},
];
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const smooth=t=>t*t*(3-2*t);
export function curveAt(m){
 let x=0;for(const {from,to,shift} of CURVES)x+=shift*smooth(clamp((m-from)/(to-from),0,1));
 return x;
}
export function heightAt(m){return .8*Math.sin(m*.006)+.4*Math.cos(m*.011)}
export const SPEED_ZONES=[{from:-Infinity,limit:50},{from:285,limit:80},{from:1930,limit:60},{from:PLATFORM,limit:40}];
export function speedLimit(m){
 for(let i=1;i<SPEED_ZONES.length;i++)if(m<SPEED_ZONES[i].from)return SPEED_ZONES[i-1].limit;
 return SPEED_ZONES[SPEED_ZONES.length-1].limit;
}
export function brakeDistance(mps){return mps*mps/(2*BRAKE)}
// Advise before a lower limit, allowing a short reaction margin at the current speed.
export function approachRestriction(position,speed){
 if(!Number.isFinite(position)||!Number.isFinite(speed)||speed<=0)return null;
 for(let i=1;i<SPEED_ZONES.length;i++){
  const {from,limit}=SPEED_ZONES[i];
  if(from<=position||limit>=SPEED_ZONES[i-1].limit||speed*3.6<=limit+.5)continue;
  const distance=from-position;
  const braking=Math.max(0,brakeDistance(speed)-brakeDistance(limit/3.6));
  if(distance<=braking+12+speed*.6)return {limit,distance};
 }
 return null;
}
export function report(s){
 const offset=s.position-GOAL, late=s.elapsed-serviceFor(s.serviceId).target;
 const points=Math.round(Math.max(0,100-Math.min(65,Math.abs(offset)*5)-Math.min(30,Math.abs(late)*.65)-Math.min(20,s.overspeed*1.2)));
 const grade=Math.abs(offset)>32?'—':points>=90?'S':points>=77?'A':points>=60?'B':'C';
 return {offset,late,points,grade,overspeed:s.overspeed};
}
export const NOTCHES=[-3,-2,-1,0,1,2];
export function notchInput(value){return typeof value==='boolean'?(value?2:-3):NOTCHES.includes(value)?value:-3}
export function routeTelemetry(position,speed){
 const next=SPEED_ZONES.slice(1).find(z=>z.from>position);
 return {nextLimit:next?.limit??null,nextDistance:next?Math.max(0,next.from-position):null,braking:brakeDistance(Math.max(0,speed)),progress:clamp(position/GOAL,0,1)};
}
export function createRun(serviceId='regular'){return {mode:'ready',position:0,speed:0,elapsed:0,overspeed:0,rest:0,held:false,result:null,serviceId:serviceFor(serviceId).id,passTimes:Array(4).fill(null)}}
export function finish(s){
 if(s.mode==='running'&&s.speed<.05&&s.position>=GOAL-32){
  s.speed=0;s.mode='finished';s.held=false;s.result=report(s);return true;
 }
 return false;
}
export function step(s,dt,held){
 if(s.mode==='finished'||!Number.isFinite(dt)||dt<=0)return;
 if(dt>.0601){
  while(dt>.06&&s.mode!=='finished'){step(s,.06,held);dt-=.06}
  if(dt>0&&s.mode!=='finished')step(s,dt,held);return;
 }
 const notch=notchInput(held);
 s.held=notch>0;
 if(s.mode==='ready'){if(!s.held)return;s.mode='running'}
 const v=s.speed,previousPosition=s.position,previousTime=s.elapsed;
 const acceleration=notch>0?(1.34-.28*v/(MAX_SPEED/3.6))*(notch===2?1:.53):notch===0?-.05:-([.32,.63,BRAKE][-notch-1]);
 s.speed=clamp(v+acceleration*dt,0,MAX_SPEED/3.6);
 s.position+=(s.speed+v)*.5*dt;
 s.elapsed+=dt;
 if(Array.isArray(s.passTimes)&&s.position>previousPosition){
  for(let i=0;i<4;i++){
   const boundary=SERVICE_STOPS[i].position;
   if(s.passTimes[i]===null&&previousPosition<boundary&&s.position>=boundary)s.passTimes[i]=previousTime+dt*(boundary-previousPosition)/(s.position-previousPosition);
  }
 }
 if(s.speed*3.6>speedLimit(s.position)+1)s.overspeed+=dt;
 const terminal=GOAL+150;
 if(s.position>=terminal){s.position=terminal;s.speed=0;finish(s);return}
 s.rest=s.speed===0&&!s.held?s.rest+dt:0;
 const offset=s.position-GOAL;
 if(s.rest>=1.15&&(Math.abs(offset)<=2||offset>15))finish(s);
}
