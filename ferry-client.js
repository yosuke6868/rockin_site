import {DEG,KNOTS,TELEGRAPH,STOP,DOCK_LIMITS,RECORD_KEY,getRoute,createRun,begin,setThrottle,guidance,advance,sanitizeRecords,recordArrival,bestFor} from '/ferry-sim.mjs';
import {createFerryRenderer} from '/ferry-render.mjs';
import {createDrawClock,createFrameMeter} from '/flight-performance.mjs';

const $=id=>document.getElementById(id),root=$('ferry'),canvas=$('bay');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,paint=createFerryRenderer(canvas),clock=createDrawClock();
const elements=[...document.querySelectorAll('[data-hold]')],powers=[...document.querySelectorAll('[data-power]')];
const buttons=[...document.querySelectorAll('[data-route],[data-mode]')];
const probe=new URLSearchParams(location.search).get('fps')==='1'?createFrameMeter():null;
const presses=new Map(),keys=new Set(),pulses=new Map();
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let route=getRoute('odaiba'),run=createRun(),paused=false,exterior=false,onscreen=true,dirty=true,raf=0,last=0,lastUI=-Infinity;
let resultShown=false,tracedGate=0,tracedContact=0,lastStroke=-2,audio=null,sonic=false;
let records={},photoTimer,photoRender,photoCanvas;
try{records=sanitizeRecords(JSON.parse(localStorage.getItem(RECORD_KEY)||'{}'))}catch{}
const timeText=t=>{const s=Math.floor(Math.max(0,t));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const format=(n,digits=1)=>n.toFixed(digits);
const text=(id,value)=>{const a=$(id),v=String(value);if(a.textContent!==v)a.textContent=v};
function pressed(el,on){const v=String(on);if(el.getAttribute('aria-pressed')!==v)el.setAttribute('aria-pressed',v)}
function say(message){text('announcement',message)}
function show(el,on){if(el.hidden===on)el.hidden=!on}
function phase(){
 return run.status==='sailing'&&paused?'paused':run.status;
}
function changed(){
 dirty=true;lastUI=-Infinity;syncUI(performance.now());wake();
}

const map=$('chart'),track=[];
let pointFn;
function paintChart(){
 const practice=run.mode==='practice',[minX,maxX,minZ,maxZ]=route.bounds,d=route.dock;
 const pad=practice?107:0;
 const bounds=practice?[d.x-pad,d.x+pad,d.z-pad,d.z+pad]:[minX,maxX,minZ,maxZ];
 const [l,r,b,t]=bounds,scale=Math.min(228/(r-l),261/(t-b)),mx=(l+r)*.5,mz=(b+t)*.5;
 pointFn=(x,z)=>[+(125+(x-mx)*scale).toFixed(1),+(146+(mz-z)*scale).toFixed(1)];
 const activeQ=route.quays.map(q=>{
  const x0=Math.max(q.x,l),x1=Math.min(q.x+q.w,r),z0=Math.max(q.z,b),z1=Math.min(q.z+q.l,t);
  if(x0>=x1||z0>=z1)return '';
  const [x,y]=pointFn(x0,z1),w=(x1-x0)*scale,h=(z1-z0)*scale;
  return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="2" fill="'+(q.kind==='terminal'?'#416578':'#244b5e')+'" stroke="#6890a0" stroke-opacity=".6"/>';
 }).join('');
 const area=practice?[[run.x,run.z],[d.x,d.z]]:[[route.start.x,route.start.z],...route.gate,[d.x,d.z]];
 const path=area.map(([x,z],i)=>(i?'L':'M')+pointFn(x,z).join(' ')).join(' ');
 const [dx,dy]=pointFn(d.x,d.z),w=practice?11:6;
 const spots=practice?'':route.gate.map(([x,z],i)=>{
  const [u,v]=pointFn(x,z);return '<g data-chart-gate="'+i+'"><circle cx="'+u+'" cy="'+v+'" r="9" fill="#174055" stroke="#9dd1d3"/><text x="'+u+'" y="'+(v+.5)+'" fill="#e1f6f6" font-size="10" font-weight="800" text-anchor="middle" dominant-baseline="central">'+(i+1)+'</text></g>';
 }).join('');
 const bridge=route.bridge;
 const s=Math.max(l,bridge.west),e=Math.min(r,bridge.east),bridgeVisible=bridge.z>b&&bridge.z<t&&s<e;
 const [bx,by]=pointFn(s,bridge.z),[ex]=pointFn(e,bridge.z);
 map.innerHTML='<defs><pattern id="ferry-grid" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0v22" fill="none" stroke="#577f91" opacity=".31"/></pattern></defs>'+
  '<rect width="250" height="292" fill="url(#ferry-grid)"/>'+activeQ+
  (bridgeVisible?'<path d="M'+bx+' '+by+'H'+ex+'" stroke="#b3acbb" stroke-width="2" stroke-dasharray="2 4" opacity=".80"/>':'')+
  '<path d="'+path+'" stroke="#9bc2c8" stroke-width="1.5" stroke-dasharray="4 5" fill="none"/>'+
  '<path id="shipTrail" fill="none" stroke="#5cdae0" stroke-width="1.4" opacity=".66"/>'+
  '<path id="coursePointer" fill="none" stroke="#9af3dc" stroke-dasharray="3 3" stroke-width="1.3" opacity=".62"/>'+
  spots+'<g transform="translate('+dx+' '+dy+') rotate('+(d.h/DEG)+')"><path d="M'+(-w)+' '+(w+2)+'V'+(-w+1)+'L0 '+(-w-4)+' '+w+' '+(-w+1)+'V'+(w+2)+'Z" fill="#77e5bd48" stroke="#b1ffe2" stroke-width="1.3"/></g>'+
  '<g id="mapShip"><path d="M0 -8 5.8 6 0 3.8 -5.8 6Z" fill="#b5ffee" stroke="#073f40" stroke-width="1.2"/></g>';
 track.length=0;lastStroke=-2;
 text('chartMode',practice?'DOCKING':'COURSE');
}
function redrawChart(){
 const [x,y]=pointFn(run.x,run.z),a=guidance(run),[tx,ty]=pointFn(run.x+a.dx,run.z+a.dz);
 const flag=run.status==='done'?'':('M'+x+' '+y+'L'+tx+' '+ty);
 $('coursePointer').setAttribute('d',flag);
 $('mapShip').setAttribute('transform','translate('+x+' '+y+') rotate('+(run.h/DEG).toFixed(1)+')');
 if(run.elapsed-lastStroke>=1.15){
  track.push([x,y]);if(track.length>144)track.shift();lastStroke=run.elapsed;
  $('shipTrail').setAttribute('d',track.map((p,i)=>(i?'L':'M')+p.join(' ')).join(' '));
 }
 for(const el of map.querySelectorAll('[data-chart-gate]')){
  const i=Number(el.dataset.chartGate),circle=el.firstElementChild;
  circle.setAttribute('fill',i===run.gate?'#367d78':i<run.gate?'#183646':'#174055');
  el.style.opacity=i<run.gate?'.48':'1';
 }
}
function currentLabel(){
 const {x,z}=route.current,q=Math.atan2(x,z)/DEG;
 const directions=['北','北東','東','南東','南','南西','西','北西'];
 return directions[((Math.round(q/45)%8)+8)%8]+' · '+format(Math.hypot(x,z)*KNOTS)+' kt';
}
function syncUI(now){
 lastUI=now;
 const a=guidance(run),b=((Math.round(run.h/DEG)%360)+360)%360;
 root.dataset.phase=phase();
 text('portName',route.name);text('viewName',exterior?'夜景カメラ':'操船席');
 text('shipState',run.status==='done'?'接岸完了':paused?'一時停止':run.status==='ready'?'待機中':'航行中');
 text('speedReadout',format(a.speed*KNOTS));text('bearingReadout',String(b).padStart(3,'0'));
 text('rangeLabel',a.gate?'次のゲート':'接岸枠まで');text('rangeReadout',Math.round(a.range));
 text('elapsedReadout',timeText(run.elapsed));
 text('launchHint',run.mode==='practice'?'約83 m手前から開始。舵と低速の横移動で枠へ。':route.subtitle);
 text('launchTitle',run.mode==='practice'?'接岸だけ、何度でも。':'夜の海峡へ');
 text('launch',run.mode==='practice'?'練習を始める':'出港する');
 text('pause',paused?'再開':'一時停止');$('pause').disabled=run.status!=='sailing';
 pressed($('pause'),paused);pressed($('camera'),exterior);pressed($('sound'),sonic);
 text('sound',sonic?'音 ON':'音 OFF');
 show($('launchCard'),run.status==='ready');show($('snapshot'),exterior);
 for(const button of powers)pressed(button,run.throttle===Number(button.dataset.power));
 for(const el of elements)el.dataset.held=String(canDrive()&&isActive(el.dataset.hold,now));
 for(const button of buttons)pressed(button,button.dataset.route?route.id===button.dataset.route:run.mode===button.dataset.mode);
 text('targetTitle',a.gate?'ゲート '+(run.gate+1)+' / '+route.gate.length:route.dock.name);
 const targetAngle=Math.round(Math.abs(a.rad/DEG));
 const steering=targetAngle<=7?'正面':a.rad<0?'左 '+targetAngle+'°':'右 '+targetAngle+'°';
 $('needle').style.transform='rotate('+(a.rad/DEG).toFixed(1)+'deg)';
 let cue,detail,tone='';
 if(run.status==='done'){cue='接岸完了';detail='航海おつかれさまでした'}
 else if(paused){cue='一時停止中';detail='再開するとここから続きます'}
 else if(run.contact>.80){cue='岸に接触';detail='後進して岸から離れてください';tone='warn'}
 else if(a.gate){cue='ゲート '+(run.gate+1)+' · '+steering;detail='ゲートの中央まで '+Math.round(a.range)+' m'}
 else if(a.dockDist>108){cue='接岸枠 · '+steering;detail='手前100 mで微速へ落としてください'}
 else if(a.speed>4.2){cue='減速してください';detail='低速で枠に近づくと接岸しやすくなります';tone='warn'}
 else if(a.dockDist>8){
  cue='接岸枠まで '+Math.round(a.dockDist)+' m';
  detail=a.along< -6?'通り過ぎました。後進で枠へ戻ります':steering+'に接岸枠';
 }else if(Math.abs(a.dockAngle)>DOCK_LIMITS.angle){
  cue='船首を枠の矢印に';detail='船首方位を '+Math.round(Math.abs(a.dockAngle/DEG))+'° 合わせてください';
 }else if(run.throttle!==STOP||a.speed>DOCK_LIMITS.speed){
  cue='出力を「停止」に';detail='2.0 kt以下まで惰性が落ちるのを待ちます';
 }else{cue='そのまま保持';detail='接岸判定中'}
 text('infoTag',cue);$('infoTag').dataset.tone=tone;text('steerTip',detail);
 text('currentReadout',currentLabel());text('parReadout',timeText(run.mode==='practice'?route.practicePar:route.par));
 const best=bestFor(records,run.route,run.mode);
 text('bestReadout',best?best.score+'点 · '+format(best.dockDist)+' m':'未記録');
 show($('dockAssist'),!a.gate&&(a.dockDist<155||run.mode==='practice'));
 $('dockPosition').dataset.ok=String(a.dockDist<=DOCK_LIMITS.distance);
 $('dockAngle').dataset.ok=String(Math.abs(a.dockAngle)<=DOCK_LIMITS.angle);
 $('dockSpeed').dataset.ok=String(a.speed<=DOCK_LIMITS.speed&&run.throttle===STOP);
 redrawChart();engine();
}
function finishRun(){
 if(resultShown||!run.result)return;
 resultShown=true;clearInput();
 const a=run.result,improved=recordArrival(records,run);
 let saved=improved;
 if(improved)try{localStorage.setItem(RECORD_KEY,JSON.stringify(records))}catch{saved=false}
 text('grade',a.grade);text('score',a.score);
 text('arrivalNote',(run.mode==='practice'?'接岸練習':'全ゲート通過')+' · '+route.dock.name+' · '+(saved?'自己ベスト更新':improved?'今回のベストはページ内のみ':a.collisions===0?'無接触で到着':'接岸を記録'));
 text('resultOff',format(a.dockDist)+' m');text('resultAngle',format(Math.abs(a.angle/DEG))+'°');
 text('resultContact',a.collisions===0?'なし':a.collisions+'回');text('resultTime',timeText(a.elapsed));
 show($('arrival'),true);show($('tryPractice'),run.mode!=='practice');$('arrival').focus({preventScroll:false});
 say('接岸完了。評価 '+a.grade+'、'+a.score+'点。');ping(660,.53);
}
function canDrive(){return run.status==='sailing'&&!paused}
function isActive(s,t){return keys.has(s)||[...presses.values()].includes(s)||(pulses.get(s)??0)>t}
function input(t){return {wheel:Number(isActive('starboard',t))-Number(isActive('port',t)),thruster:Number(isActive('slide-right',t))-Number(isActive('slide-left',t))}}
function clearInput(){presses.clear();keys.clear();pulses.clear();last=0}
function choose(id=run.route,mode=run.mode,focus=false){
 clearInput();paused=false;route=getRoute(id);run=createRun(route.id,mode);
 resultShown=false;tracedGate=run.gate;tracedContact=0;
 show($('arrival'),false);paintChart();clock.reset();changed();
 if(focus)$('launch').focus({preventScroll:false});
}
function departure(){
 if(!paint||!begin(run))return;
 ping(418,.36);say(run.mode==='practice'?'接岸練習を開始。':'出港しました。ゲートを順番に目指してください。');
 changed();
 canvas.tabIndex=-1;canvas.focus({preventScroll:true});
}
function pause(){
 if(run.status!=='sailing')return;
 clearInput();paused=!paused;clock.reset();changed();
}
function applyPower(n){
 if(run.status==='done')return;
 const old=run.throttle;setThrottle(run,n);if(old!==run.throttle)changed();
}
for(const button of buttons)button.addEventListener('click',()=>{
 const id=button.dataset.route??run.route,mode=button.dataset.mode??run.mode;
 if(run.route!==id||run.mode!==mode)choose(id,mode);
});
for(const b of powers)b.addEventListener('click',()=>applyPower(Number(b.dataset.power)));
for(const b of elements){
 const action=b.dataset.hold;
 b.addEventListener('pointerdown',e=>{
  if(!canDrive()||e.pointerType==='mouse'&&e.button!==0)return;
  e.preventDefault();presses.set(e.pointerId,action);
  try{b.setPointerCapture(e.pointerId)}catch{}
  changed();
 });
 const release=e=>{if(presses.delete(e.pointerId))changed()};
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,release);
 b.addEventListener('click',e=>{
  if(e.detail===0&&canDrive()){pulses.set(action,performance.now()+410);changed()}
 });
 b.addEventListener('contextmenu',e=>e.preventDefault());
}
const heldKeys={ArrowLeft:'port',a:'port',ArrowRight:'starboard',d:'starboard',q:'slide-left',e:'slide-right'};
window.addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
 const key=e.key.length===1?e.key.toLowerCase():e.key,s=heldKeys[key];
 if(s&&canDrive()){e.preventDefault();if(!keys.has(s)){keys.add(s);changed()};return}
 if(key==='p'&&run.status==='sailing'){e.preventDefault();if(!e.repeat)pause();return}
 if((key==='ArrowUp'||key==='ArrowDown')&&canDrive()){
  e.preventDefault();if(!e.repeat)applyPower(run.throttle+(key==='ArrowUp'?1:-1));
 }
});
window.addEventListener('keyup',e=>{if(keys.delete(heldKeys[e.key.length===1?e.key.toLowerCase():e.key]))changed()});
window.addEventListener('blur',()=>{clearInput();changed()});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&canDrive()){paused=true;clearInput();clock.reset()}
 changed();
});
$('launch').addEventListener('click',departure);
$('pause').addEventListener('click',pause);
$('restart').addEventListener('click',()=>choose(undefined,undefined,true));
$('again').addEventListener('click',()=>choose(undefined,undefined,true));
$('tryPractice').addEventListener('click',()=>choose(undefined,'practice',true));
$('camera').addEventListener('click',()=>{exterior=!exterior;show($('snapshotNote'),false);changed()});
$('snapshot').addEventListener('click',savePhoto);
function savePhoto(){
 if(!exterior||$('snapshot').disabled)return;
 const el=$('snapshot'),note=$('snapshotNote');
 if(!photoCanvas){
  photoCanvas=Object.assign(document.createElement('canvas'),{width:1440,height:810});
  photoRender=createFerryRenderer(photoCanvas);
 }
 if(!photoRender)return;
 el.disabled=true;show(note,false);
 const scene=route.id;
 photoRender(run,{route,exterior:true,motion:!reduced,clean:true});
 photoCanvas.toBlob(blob=>{
  el.disabled=false;
  text('snapshotNote',blob?'PNGを書き出しました':'写真の書き出しに失敗しました');show(note,true);
  clearTimeout(photoTimer);photoTimer=setTimeout(()=>show(note,false),2600);
  if(!blob)return;
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='tokyo-bay-ferry-'+scene+'.png';
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
 },'image/png');
}
$('sound').addEventListener('click',()=>{
 if(!sonic&&!activateAudio()){say('このブラウザでは音を再生できません');return}
 sonic=!sonic;changed();
});

function activateAudio(){
 if(audio){audio.ctx.resume().catch(()=>{});return true}
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!Audio)return false;
 try{
  const ctx=new Audio(),bus=ctx.createGain(),low=ctx.createOscillator(),second=ctx.createOscillator(),soft=ctx.createBiquadFilter(),voice=ctx.createGain();
  const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
  const data=buffer.getChannelData(0);
  let flow=0;for(let i=0;i<data.length;i++){flow=.91*flow+(.09*(Math.random()*2-1));data[i]=flow*.95}
  const waves=ctx.createBufferSource(),water=ctx.createGain();
  low.type='sine';second.type='triangle';low.frequency.value=33;second.frequency.value=66;
  soft.type='lowpass';soft.frequency.value=170;voice.gain.value=.12;bus.gain.value=0;water.gain.value=.11;
  waves.loop=true;waves.buffer=buffer;waves.connect(water).connect(bus);
  low.connect(soft);second.connect(soft);soft.connect(voice).connect(bus);bus.connect(ctx.destination);
  low.start();second.start();waves.start();ctx.resume().catch(()=>{});
  audio={ctx,bus,low,second,water};return true;
 }catch{return false}
}
function engine(){
 if(!audio)return;
 const {ctx,bus,low,second,water}=audio,t=ctx.currentTime,s=Math.abs(run.speed),open=sonic&&canDrive()&&!document.hidden;
 const power=run.throttle===STOP?0:Math.abs(TELEGRAPH[run.throttle].speed);
 bus.gain.setTargetAtTime(open?.40:0,t,.075);
 low.frequency.setTargetAtTime(29+power*1.9+s*.3,t,.12);
 second.frequency.setTargetAtTime(57+power*3.8+s*.6,t,.13);
 water.gain.setTargetAtTime(.14+s*.026,t,.12);
}
function ping(hz,len){
 if(!audio||!sonic||document.hidden)return;
 const {ctx}=audio,t=ctx.currentTime,o=ctx.createOscillator(),v=ctx.createGain();
 o.type='sine';o.frequency.value=hz;v.gain.setValueAtTime(.0001,t);
 v.gain.exponentialRampToValueAtTime(.08,t+.035);v.gain.exponentialRampToValueAtTime(.0001,t+len);
 o.connect(v).connect(ctx.destination);o.start(t);o.stop(t+len+.04);
}
function fit(){
 const b=canvas.getBoundingClientRect();
 if(b.width<1||b.height<1)return;
 const scale=Math.min(1.5,window.devicePixelRatio||1,1536/b.width,920/b.height);
 canvas.width=Math.max(1,Math.round(b.width*scale));canvas.height=Math.max(1,Math.round(b.height*scale));changed();
}
function wake(){if(!raf&&!document.hidden&&(dirty||canDrive()))raf=requestAnimationFrame(frame)}
function frame(now){
 raf=0;if(document.hidden)return;
 const driving=canDrive(),t=last?Math.min(.25,(now-last)/1000):1/60;
 if(driving){
  advance(run,t,input(now));
  if(run.gate>tracedGate){
   tracedGate=run.gate;ping(550,.36);
   say(tracedGate===route.gate.length?'最後のゲートを通過。接岸へ。':'ゲート '+tracedGate+' を通過。');lastUI=-Infinity;
  }
  if(run.collisions>tracedContact){tracedContact=run.collisions;ping(112,.28);say('岸に接触しました。');lastUI=-Infinity}
  if(run.status==='done'){finishRun();lastUI=-Infinity}
 }
 last=canDrive()?now:0;
 if(now-lastUI>100)syncUI(now);
 if(onscreen&&(dirty||driving)&&clock.take(now,dirty)){
  const start=probe&&driving?performance.now():0;
  if(paint)paint(run,{route,exterior,motion:!reduced});dirty=false;
  if(probe&&driving){
   const end=performance.now(),value=probe.record(end,end-start);
   if(value)text('frameStats',format(value.fps)+' FPS · P95 '+format(value.p95Ms)+' ms · 描画 '+format(value.drawMs)+' ms');
  }else if(probe)probe.reset();
 }else if(dirty&&!onscreen)dirty=false;
 wake();
}
if('IntersectionObserver' in window)new IntersectionObserver(entries=>{onscreen=entries[0].isIntersecting;if(onscreen)changed()}).observe(canvas);
if('ResizeObserver' in window)new ResizeObserver(fit).observe(canvas);else window.addEventListener('resize',fit);
choose();fit();if(probe)show($('frameStats'),true);
if(!paint){$('launch').disabled=true;text('launchHint','このブラウザでは描画できません。')}
