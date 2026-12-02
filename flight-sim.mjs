import {WORLD,TOURS} from './flight-world.mjs';
export const D=Math.PI/180;
export const RW={x:0,near:-900,far:2180,half:36,aim:-520};
export const KT=1.943844,FT=3.28084;
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const angle=n=>Math.atan2(Math.sin(n),Math.cos(n));
export const lerp=(a,b,t)=>a+(b-a)*t;
const G=9.81;
export const TOUR_FLIGHT={speed:194,thrust:.76,max:236,dragScale:108};
const reset={
 night:{x:590,z:2000,y:850,speed:TOUR_FLIGHT.speed,heading:18*D,thrust:TOUR_FLIGHT.thrust,gear:false,flap:0,approach:false,ground:false},
 takeoff:{x:0,z:-816,y:0,speed:0,heading:0,thrust:0,gear:true,flap:1,approach:false,ground:true},
 landing:{x:46,z:-5160,y:248,speed:70,heading:-1*D,thrust:.43,gear:true,flap:2,approach:true,ground:false},
};
export function start(mode='night',tour='center'){
 const a=reset[mode]||reset.night,view=TOURS.find(t=>t.id===tour)||TOURS[0];
 const place=mode==='night'?{x:view.x,z:view.z,y:view.y,heading:view.bearing*D}:{};
 return {...a,...place,mode,tour:view.id,pitch:0,bank:0,vy:mode==='landing'?-3.4:0,t:0,assist:true,wheels:false,liftOff:false,takeoffDone:false,touchdown:null,result:null,stall:false,phase:mode==='takeoff'?'roll':mode==='landing'?'approach':'flight'};
}
export function inRunway(x,z){return Math.abs(x-RW.x)<=RW.half&&z>=RW.near&&z<=RW.far}
export function localizer(f){
 const dx=RW.x-f.x,dz=RW.aim-f.z;
 return {distance:Math.hypot(dx,dz),bearing:Math.atan2(dx,dz),offset:dx,glide:(RW.aim-f.z)*.051-f.y,fromSouth:f.z<RW.aim+950};
}
export function approachActive(f){return f.approach&&!f.ground&&Math.abs(angle(f.heading))<52*D&&Math.abs(f.x)<2900&&f.z<RW.aim+720&&f.y<1250}
export function gradeTouch(t){
 const penalty=Math.abs(t.x)*.92+Math.abs(t.z-RW.aim)/41+Math.max(0,t.sink-.95)*8+Math.abs(t.bank/D)*1.9+Math.abs(t.heading/D)*1.3+Math.max(0,t.speed-79)*1.2;
 const score=Math.round(clamp(100-penalty,0,100));
 return {score,rank:score>=92?'S':score>=80?'A':score>=65?'B':'C'};
}
function end(f,reason){
 f.result={kind:'miss',reason};f.phase='ended';f.speed=0;f.vy=0;f.thrust=0;
}
export function advance(f,dt,input={}){
 if(f.result||!Number.isFinite(dt)||dt<=0)return;
 if(dt>.0341){
  while(dt>.034&&dt>0&&!f.result){advance(f,.034,input);dt-=.034}
  if(dt>0&&!f.result)advance(f,dt,input);return;
 }
 f.t+=dt;
 const up=clamp(input.pitch||0,-1,1), turn=clamp(input.roll||0,-1,1), brake=!!input.brake;
 const ap=approachActive(f);
 const engine=ap&&!input.throttleManual?clamp(.41+(70-f.speed)*.047,.02,.94):f.thrust;
 if(ap&&!input.throttleManual)f.thrust=engine;
 const flap=f.flap,gear=f.gear;
 const touring=f.mode==='night'&&!f.approach&&!gear&&!flap;
 const min=55-flap*5.8;
 const speed=f.speed;
 let targetBank=turn*(f.assist?(touring?43:36):57)*D;
 const gamma=Math.atan2(f.vy,Math.max(28,speed));
 const liftScale=(speed/82)**2*(1+flap*.18)*Math.cos(f.bank);
 const base=Math.max(.30,liftScale);
 let targetPitch=0;
 if(ap){
  const distance=RW.aim-f.z;
  const slopeAlt=Math.max(0,distance*.051);
  let targetVy=-Math.max(1.45,speed*.051)+(slopeAlt-f.y)*.17;
  if(f.y<7&&distance<195)targetVy=clamp(-.82-f.y*.34,-3.4,-.82);
  targetVy=clamp(targetVy,-8.2,3.0);
  const trim=gamma+((1+clamp((targetVy-f.vy)*1.16,-3,3)/G)/base-.94)/5.7;
  const aim=clamp(-f.x/Math.max(250,(RW.aim-f.z)*.45),-.22,.22);
  if(!turn)targetBank=clamp(angle(aim-f.heading)*1.65,-.43,.43);
  targetPitch=up?gamma+(.11+up*.24):trim;
 }else if(f.assist&&!f.ground){
  const targetVy=up*(up>0?14:18);
  targetPitch=gamma+((1+clamp((targetVy-f.vy)*.58,-3.6,3.6)/G)/base-.94)/5.7;
 }else if(f.ground)targetPitch=up*13*D;
 else targetPitch=up*21*D;
 targetPitch=clamp(targetPitch,-24*D,23*D);
 f.pitch=lerp(f.pitch,targetPitch,1-Math.exp(-dt*(f.ground?3.6:2.4)));
 f.bank=lerp(f.bank,f.ground?0:targetBank,1-Math.exp(-dt*2.7));
 const drag=(speed/(touring?TOUR_FLIGHT.dragScale:93))**2*(1+flap*.32+(gear?.31:0))+.25;
 if(f.ground){
  const stopping=f.wheels&&f.approach;
  if(stopping)f.thrust=0;
  f.speed=clamp(speed+((stopping?0:engine*4.35)-.39-drag-(brake||stopping?3.75:0))*dt,0,100);
  f.heading+=turn*clamp(.20-speed*.0014,.055,.185)*dt;
  f.vy=0;
  const lift=(f.speed/82)**2*(1+flap*.18)*(.94+f.pitch*5.7);
  if(!f.wheels&&f.speed>min+9&&f.pitch>5*D&&lift>1.06&&inRunway(f.x,f.z)){
   f.ground=false;f.y=1.0;f.vy=1.8;f.liftOff=true;f.phase='flight';
  }
 }else{
  // Leaving clean cruise slows the plane naturally, without an instantaneous speed drop.
  const ceiling=touring?TOUR_FLIGHT.max:f.mode==='night'?Math.max(149,speed):149;
  f.speed=clamp(speed+(engine*4.55-drag-G*Math.sin(gamma)-(brake?.16:0))*dt,22,ceiling);
  f.heading+=G*Math.tan(f.bank)/Math.max(32,f.speed)*dt*(touring?1.23:1);
  const alpha=f.pitch-gamma;
  const stalled=f.speed<min||alpha>24*D;
  let lift=(f.speed/82)**2*(1+flap*.18)*clamp(.94+alpha*5.7,.10,2.25)*Math.cos(f.bank);
  if(stalled)lift*=clamp(f.speed/min,.38,.91)*(alpha>24*D?.75:1);
  f.stall=stalled;
  f.vy=clamp(f.vy+(lift-1)*G*dt,-39,32);
  f.y+=f.vy*dt;
 }
 const horizontal=Math.sqrt(Math.max(0,f.speed*f.speed-f.vy*f.vy));
 f.x+=Math.sin(f.heading)*horizontal*dt;f.z+=Math.cos(f.heading)*horizontal*dt;
 f.heading=angle(f.heading);
 if(!f.ground&&f.y<=0){
  const landing={x:f.x,z:f.z,sink:Math.abs(f.vy),speed:f.speed,bank:f.bank,heading:angle(f.heading)};
  f.y=0;
  if(!inRunway(f.x,f.z)){end(f,'滑走路の外に接地しました');return}
  if(!f.gear){end(f,'脚が出ていない状態で接地しました');return}
  if(landing.sink>7.2||Math.abs(landing.bank)>19*D||Math.abs(landing.heading)>29*D){end(f,'接地姿勢を保てませんでした');return}
  f.ground=true;f.wheels=true;f.vy=0;f.stall=false;f.phase='braking';f.touchdown=landing;
 }
 if(f.ground&&!inRunway(f.x,f.z)){
  end(f,'滑走路を外れました');return;
 }
 if(f.wheels&&f.speed<1.25){
  f.speed=0;f.thrust=0;f.result={kind:'landed',...gradeTouch(f.touchdown),...f.touchdown};f.phase='ended';
 }
 if(f.liftOff&&f.y>130&&!f.takeoffDone){f.takeoffDone=true;f.phase='flight'}
 if(f.x<WORLD.minX||f.x>WORLD.maxX||f.z<WORLD.minZ||f.z>WORLD.maxZ||f.y>4950){end(f,'夜景エリアの外へ出ました')}
}
