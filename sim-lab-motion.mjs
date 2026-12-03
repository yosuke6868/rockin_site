import {clamp,towards,angle,deg,percent,complete,fail,notice,status} from './sim-lab-common.mjs';
const axis=(a,p,n)=>Number(a.has(p))-Number(a.has(n));
const dp=n=>n.toFixed(1);
const stops=[{x:105,name:'港口',people:5},{x:237,name:'電飾通り',people:8},{x:390,name:'東湾駅',people:11}];
export const BUS_LIGHTS=[55,179,315];
export const busRed=(t,i)=>(t+i*9+5)%27<9;
export const bus={
 make:()=>({x:0,v:0,doors:false,dwell:0,stop:0,boarded:0,red:0,rough:0,error:0}),
 tick(s,dt,a){
  const before=s.x,z=stops[s.stop];
  const pedal=s.doors?0:a.has('brake')?-1:a.has('gas')?1:0;
  const accel=pedal===-1?-(s.hard?2.48:3.3):pedal===1?1.66:-.42;
  const v=towards(s.v,pedal===1?16.8:0,Math.abs(accel)*dt);
  if(pedal===-1&&s.v>8&&z.x-s.x<35)s.rough+=dt;
  s.x+=(s.v+v)*dt/2;s.v=v;
  for(const [i,x] of BUS_LIGHTS.entries())if(before<x&&s.x>=x&&busRed(s.time,i)){s.red++;notice(s,'赤信号を通過しました','warn')}
  if(s.doors)s.dwell=Math.max(0,s.dwell-dt);
  if(s.x>z.x+19)fail(s,'停留所を通過しました',[['次の停留所',z.name],['ヒント','早めの制動で停車枠に入ろう']]);
  else if(s.time>210)fail(s,'運行時間を超過しました',[['乗車',s.boarded+' 人']]);
 },
 use(s,k){
  if(k!=='door')return;
  const z=stops[s.stop],err=Math.abs(z.x-s.x),limit=s.hard?4:6;
  if(!s.doors){
   if(s.v>.61||err>limit){notice(s,'停車枠に車体を合わせて停車してください。','warn');return}
   s.doors=true;s.dwell=1.6+z.people*.18;s.v=0;notice(s,z.name+'で乗車中');
  }else{
   if(s.dwell>.01){notice(s,'乗車が終わるまで待ってください。','warn');return}
   s.doors=false;s.boarded+=z.people;s.error+=err;s.stop++;
   if(s.stop===stops.length)complete(s,'終点・東湾駅に到着',100-s.error*1.6-s.red*13-s.rough*1.2-Math.max(0,s.time-88)*.47,[['乗車人数',s.boarded+' 人'],['停車ずれ合計',dp(s.error)+' m'],['赤信号通過',s.red+' 回']]);
   else notice(s,z.name+'を発車できます。');
  }
 },
 hud(s){
  const z=stops[Math.min(s.stop,2)],gap=z.x-s.x,road=BUS_LIGHTS.findIndex((x,i)=>x>s.x&&x-s.x<38&&busRed(s.time,i));
  const msg=s.doors?s.dwell>.01?'乗車中、あと '+Math.ceil(s.dwell)+' 秒':'乗車完了。ドアを閉めてください。':road>=0?'赤信号 · 手前で停車':Math.abs(gap)<=(s.hard?4:6)&&s.v<=.61?'停車枠内 · ドアを開ける':z.name+'の停車枠へ';
  return status(s,msg,s.stop/3,[['速度',dp(s.v*3.6),'km/h'],['停車枠まで',Math.round(gap),'m'],['停留所',s.stop+' / 3','']]);
 },
};
export const BUS_STOPS=stops;

export function tugPlane(s){
 const hx=s.x-Math.sin(s.h)*4.1,hz=s.z-Math.cos(s.h)*4.1;
 return {x:hx-Math.sin(s.plane)*11,z:hz-Math.cos(s.plane)*11,h:s.plane};
}
export const tugGoal=s=>s.hard?{x:8,z:-38,h:-.16}:{x:0,z:-34,h:0};
export const TUG_CONES=[[-15,8],[15,8],[-15,-5],[15,-5],[-17,-16],[23,-16],[-15,-27],[25,-27],[-13,-41],[27,-41]];
export const pushback={
 make:()=>({x:0,z:34,h:0,plane:0,v:0,fouls:0,contact:0}),
 tick(s,dt,a){
  s.contact=Math.max(0,s.contact-dt);
  const mot=axis(a,'forward','back'),heading=axis(a,'right','left');
  s.v=towards(s.v,mot>0?5.8:mot<0?-5.1:0,(mot?2.5:3.7)*dt);
  const v=s.v,h=angle(s.h+heading*v*.073*dt),pl=angle(s.plane+v*Math.sin(h-s.plane)*dt/11);
  const x=s.x+Math.sin(h)*v*dt,z=s.z+Math.cos(h)*v*dt,plane=tugPlane({...s,x,z,h,plane:pl});
  const edge=angle(h-pl),hits=TUG_CONES.some(([a,b])=>Math.hypot(a-plane.x,b-plane.z)<7.9||Math.hypot(a-x,b-z)<3.1);
  if(Math.abs(x)>49||z< -61||z>56||Math.abs(plane.x)>45||plane.z< -57||Math.abs(edge)>53*deg||hits){
   if(s.contact===0){s.fouls++;s.contact=1.4;notice(s,Math.abs(edge)>53*deg?'連結角が大きすぎます。前進で戻してください。':'コーン・作業境界に接触。','warn')}
   s.v=0;
   // Permit steering out of contact when the proposed pose reduces the fold.
   if(Math.abs(edge)<Math.abs(angle(s.h-s.plane))&&!hits){s.h=h;s.plane=pl}
  }else Object.assign(s,{x,z,h,plane:pl});
  if(s.time>155)fail(s,'作業時間を超過しました',[['接触',s.fouls+' 回']]);
 },
 use(s,k){
  if(k!=='secure')return;
  const p=tugPlane(s),t=tugGoal(s),d=Math.hypot(p.x-t.x,p.z-t.z),error=Math.abs(angle(p.h-t.h))/deg;
  if(d>(s.hard?3.4:5.2)||error>(s.hard?10:14)||Math.abs(s.v)>.34||Math.abs(angle(s.h-p.h))>25*deg){
   notice(s,'停止枠に機体の中心と角度を合わせてから確認。','warn');return;
  }
  complete(s,'機体を停止枠に引き渡しました',100-d*2.35-error*.76-s.fouls*13-Math.max(0,s.time-39)*.42,[['停止位置の差',dp(d)+' m'],['機首方位の差',dp(error)+'°'],['接触',s.fouls+' 回']]);
 },
 hud(s){
  const p=tugPlane(s),t=tugGoal(s),d=Math.hypot(p.x-t.x,p.z-t.z),h=Math.abs(angle(p.h-t.h))/deg;
  return status(s,d<5.2&&h<14&&Math.abs(s.v)<.34?'枠内 · 停止確認を押す':'緑の停止枠まで機体を押して誘導',1-d/57,[['機体と枠の差',dp(d),'m'],['方位差',Math.round(h),'°'],['連結角',Math.round(angle(s.h-p.h)/deg),'°']]);
 },
};

export const balloonPad=s=>s.hard?{x:10,z:123,r:10}:{x:6,z:116,r:15};
export function balloonWind(y,hard=false){
 const scale=hard?1.22:1;
 const low=clamp((40-y)/19,0,1),high=clamp((y-57)/24,0,1);
 return {x:(.06-.96*low+1.04*high)*scale,z:(2.7-.47*low+.32*high)*scale,label:low>.65?'低層 · 左へ':high>.55?'高層 · 右へ':'中層 · 前方へ'};
}
export const balloon={
 make:()=>({x:0,z:0,y:47,vy:0,heat:.52,fuel:25}),
 tick(s,dt,a){
  const burn=a.has('heat')&&s.fuel>0,bleed=a.has('vent');
  s.heat=clamp(s.heat+dt*(burn?.215:bleed?-.23:-.0095),.24,.93);
  if(burn)s.fuel=Math.max(0,s.fuel-dt);
  s.vy=towards(s.vy,(s.heat-.49)*14,2.7*dt);
  const wind=balloonWind(s.y,s.hard);
  s.x+=wind.x*dt;s.z+=wind.z*dt;s.y+=s.vy*dt;
  const target=balloonPad(s),gap=Math.hypot(s.x-target.x,s.z-target.z);
  if(s.y<=0){
   s.y=0;
   if(gap<=target.r&&s.vy>-(s.hard?2.3:3.4))complete(s,'河川敷に着陸',100-gap*1.10-Math.abs(s.vy)*3.8+Math.min(0,s.fuel-5),[['着陸場中心との差',dp(gap)+' m'],['接地速度',dp(Math.abs(s.vy))+' m/s'],['燃料残り',dp(s.fuel)+' 秒']]);
   else fail(s,gap>target.r?'着陸場の外に降りました':'降下が速すぎました',[['着陸場まで',Math.round(gap)+' m'],['接地速度',dp(Math.abs(s.vy))+' m/s']]);
  }else if(s.z>target.z+target.r+15||s.y>128)fail(s,'着陸エリアを通過しました',[['ヒント','風を読み、前もって低い高度へ']]);
 },
 use(){},
 hud(s){
  const target=balloonPad(s),wind=balloonWind(s.y,s.hard),ahead=target.z-s.z,side=target.x-s.x;
  return status(s,(ahead<41?'緑の草地へゆっくり降下':wind.label)+' · 着陸場は'+(side>2?'右':side< -2?'左':'正面'),s.z/target.z,[['高度',Math.round(s.y),'m'],['昇降',dp(s.vy),'m/s'],['着陸場まで',Math.round(Math.hypot(ahead,side)),'m']]);
 },
};

export const GRID=[
 '............',
 '.##########.',
 '.#..#..#..#.',
 '.#####.####.',
 '.#.#.###..#.',
 '.###..#.###.',
 '.#.########.',
 '.#.#..#...#.',
 '.##########.',
 '............',
];
export const SNOW_TOTAL=GRID.join('').split('#').length-1;
export const SNOW_BASE=[1,8];
const moves=[['up',0,-1],['right',1,0],['down',0,1],['left',-1,0]];
export const snow={
 make:()=>({x:1,y:8,px:1,py:8,head:'up',plow:true,cool:0,cleared:{'1,8':true},count:1,moved:0,bumps:0}),
 tick(s,dt,a){
  if(s.time>(s.hard?65:89)){fail(s,'除雪の作業時間を超過',[['道路の除雪率',percent(s.count/SNOW_TOTAL)]]);return}
  s.cool=Math.max(0,s.cool-dt);
  const dir=moves.find(([k])=>a.has(k));
  if(!dir||s.cool>0)return;
  const [key,dx,dy]=dir,nx=s.x+dx,ny=s.y+dy;
  s.head=key;s.cool=s.plow?.225:.145;
  if(GRID[ny]?.[nx]!=='#'){s.bumps++;return}
  s.px=s.x;s.py=s.y;s.x=nx;s.y=ny;s.moved++;
  if(s.plow&&!s.cleared[nx+','+ny]){s.cleared[nx+','+ny]=true;s.count++}
  const goal=s.hard?.96:.80;
  if(s.count/SNOW_TOTAL>=goal&&nx===1&&ny===8)complete(s,'除雪完了 · 車庫に帰還',100-(1-s.count/SNOW_TOTAL)*31-Math.max(0,s.time-34)*.68-Math.min(13,s.bumps*.37),[['道路の除雪率',percent(s.count/SNOW_TOTAL)],['走った区間',s.moved+' マス'],['ブレード',s.plow?'下ろした状態':'上げた状態']]);
 },
 use(s,k){if(k==='plow'){s.plow=!s.plow;notice(s,s.plow?'ブレードを下げました':'ブレードを上げました')}},
 active(s,k){return k==='plow'&&s.plow},
 hud(s){
  const coverage=s.count/SNOW_TOTAL,goal=s.hard?.96:.80;
  return status(s,coverage>=goal?'目標達成 · 緑の車庫に戻る':s.plow?'青白い道路を除雪中':'移動中 · ブレードを下げると除雪',coverage/goal,[['除雪率',percent(coverage),''],['目標',percent(goal),''],['残り',Math.max(0,Math.ceil((s.hard?65:89)-s.time)),'秒']]);
 },
};

export const CRANE_PICK=[{x:16,y:12,c:'#eaa267'},{x:24,y:8,c:'#7ed1c3'},{x:33,y:10,c:'#b3b4fe'},{x:10,y:7,c:'#f28398'}];
export const CRANE_DROP=[{x:80,y:8},{x:88,y:11},{x:70,y:8},{x:95,y:10}];
export const loadX=s=>s.x+Math.sin(s.spin)*(73-s.y)*.34;
export const crane={
 make:()=>({x:17,y:46,v:0,vy:0,spin:0,omega:0,loaded:false,index:0,faults:0,error:0,hit:0}),
 tick(s,dt,a){
  s.hit=Math.max(0,s.hit-dt);
  const vx=axis(a,'right','left'),vy=axis(a,'raise','lower'),old=s.v;
  s.v=towards(s.v,vx*(s.loaded?21:26),(vx?42:52)*dt);
  s.vy=towards(s.vy,vy*(s.loaded?19:25),47*dt);
  if(s.loaded){
   const torque=-(s.v-old)/Math.max(dt,.01)*.022-s.spin*(s.hard?4.3:5.2)-s.omega*(s.hard?1.53:1.96);
   s.omega+=torque*dt;s.spin=clamp(s.spin+s.omega*dt,-.64,.64);
  }else{s.spin=towards(s.spin,0,dt*2);s.omega=0}
  const dx=s.x+s.v*dt,dy=s.y+s.vy*dt;
  const cx=dx+Math.sin(s.spin)*(73-dy)*.34;
  const hits=cx>42&&cx<58&&dy<(s.loaded?31:25);
  if(hits){
   if(s.hit===0){s.faults++;notice(s,'中央の積み荷に接触。巻き上げて通過。','warn');s.hit=1.4}
   s.v=0;if(s.vy>0)s.y=clamp(dy,5,67);else s.vy=0;
  }else{s.x=clamp(dx,4,98);s.y=clamp(dy,5,67)}
  if(s.time>225)fail(s,'荷役シフト終了',[['移動済み',s.index+' 個']]);
 },
 use(s,k){
  if(k!=='hook')return;
  const spot=(s.loaded?CRANE_DROP:CRANE_PICK)[s.index],dx=Math.abs(loadX(s)-spot.x),dy=Math.abs(s.y-spot.y),gap=s.hard?2.05:3.3;
  if(dx>gap||dy>gap||Math.abs(s.v)>2.3||Math.abs(s.vy)>2.9||s.loaded&&Math.abs(s.spin)>.14){
   notice(s,s.loaded?'指定枠で揺れを止めてから離します。':'フックを荷物の上まで降ろし、動きを止めます。','warn');return;
  }
  if(!s.loaded){s.loaded=true;s.spin=0;notice(s,'荷物を確保。中央を越える高さまで上げます。');return}
  s.loaded=false;s.error+=dx+dy;s.index++;
  if(s.index===(s.hard?4:3))complete(s,'すべてのコンテナを引き渡し',100-s.error*1.40-s.faults*8-Math.max(0,s.time-71)*.28,[['引き渡し',s.index+' 個'],['接触',s.faults+' 回'],['据え付けのずれ合計',dp(s.error)+' m']]);
  else notice(s,'接地完了 · 次の荷物へ');
 },
 hud(s){
  const total=s.hard?4:3,spot=(s.loaded?CRANE_DROP:CRANE_PICK)[Math.min(s.index,total-1)];
  const d=Math.abs(loadX(s)-spot.x),near=d<3;
  return status(s,s.loaded?near?'指定枠付近 · 低速で荷を降ろす':'中央の積み荷を越え、緑の指定枠へ':near?'フックを下ろし、荷物をつかむ':'オレンジで示した荷物へ',s.index/total,[['移動済み',s.index+' / '+total,''],['高さ / 目標',dp(s.y)+' / '+spot.y,'m'],['目標の横ずれ',dp(d),'m']]);
 },
};
