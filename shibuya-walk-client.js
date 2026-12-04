import {createWalkRenderer} from '/shibuya-walk-render.mjs';
import {createSoftwareRenderer,walkSoftwareSize} from '/shibuya-walk-software.mjs';
import {MAP,ROADS,PLAZAS,DISTRICT,SIGHTS,ELECTION_STAND,carPose,clamp,yawWrap,newWalker,newTraffic,trafficHold,stepWalkTraffic,phaseOf,seeded,queueSwing,drainSwing,resolveSwing,swingFocus,incidentStatus,emergencyVehicles,policeVisibilityWarnings,SWING_TIME,SWING_COOLDOWN,CRASH_RECOVERY,CAR_BREAK_HITS,nearbyPatient,playerCanPunch,STREET_STAMINA} from '/shibuya-walk-world.mjs';
import {bindWalkDrag} from '/shibuya-walk-input.mjs';
import {billboardCue,broadcastMix,createBillboardSpeaker,createBroadcastNarrator} from '/shibuya-walk-billboard.mjs';
import {createStreetDirector} from '/shibuya-walk-director.mjs';
import {advanceStreetEvent,streetEventReport,streetEventInfo} from '/shibuya-walk-events.mjs';
import {createWalkEditions} from '/shibuya-walk-editions.mjs';
import {createStreetSpeakers} from '/shibuya-walk-street-audio.mjs';
import {createDrawClock} from '/flight-performance.mjs';

const $=id=>document.getElementById(id),surface=$('walk'),compat=$('walkCompat'),stage=$('walkStage'),view=$('view');
const stick=$('stick'),riotEdges=Object.fromEntries(['left','right','rear','ahead'].map(k=>[k,$('riot-'+k)]));
const press=(b,v)=>b.setAttribute('aria-pressed',String(v));
const write=(id,v)=>{const a=$(id);if(a.textContent!==v)a.textContent=v};
const motion=matchMedia('(prefers-reduced-motion: reduce)'),clock=createDrawClock();
const landscape=matchMedia('(orientation: landscape) and (max-height: 520px) and (max-width: 1100px), (orientation: landscape) and (max-height: 680px) and (any-pointer: coarse)');
const standApp=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const appleTouch=/iPhone|iPod|iPad/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
const isNative=()=> (document.fullscreenElement??document.webkitFullscreenElement)===stage;
const keys=new Set(),stopScrolling=new Set(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','q','e','r','f','Shift']);
const lightValues={day:1,dusk:.47,night:0},seenKey='mentor-desk:shibuya-walk:v1';
// Review starts in the real map so mobile testers can reach the pilot directly.
const reviewCenter=new URLSearchParams(location.search).get('scene')==='center-pilot';
let traffic=newTraffic(),player=reviewCenter?newWalker({x:-109.5,z:29.8,yaw:1.12,pitch:.041}):newWalker(),drawScene=null,cpu=null,compatMode=false,lastDraw=-Infinity;
let light='night',snd=false,sound=null,immersed=false,mapOpen=false,onscreen=true,raf=0,last=0,lastUI=-Infinity,lastMap=-Infinity;
let manualImmersed=standApp,keepLandscapePage=false,nativeActive=false;
let dragX=0,dragY=0,joyX=0,joyY=0,stickLimit=31,spotList=new Map(),captions=false;
let styleChanged=true;
let impactAt=-Infinity;
const editions=createWalkEditions();
const director=createStreetDirector({isActive:()=>onscreen&&!document.hidden});
let lastLiveBeat=-1,liveOrigin=-1,eventNews=null;
const liveChords=[[130.81,261.63,329.63],[110,261.63,329.63],[87.31,220,349.23],[98,246.94,392]];
let lastSiren=-Infinity,lastGroan=-Infinity,lastStreetHit=-Infinity,lastCustody=-Infinity,newsCycle=null,newsHasClosures=false;

try{
 const saved=JSON.parse(localStorage.getItem(seenKey)||'[]');
 if(Array.isArray(saved))player.seen=new Set(saved.filter(x=>SIGHTS.some(s=>s.id===x)));
 captions=localStorage.getItem('mentor-desk:shibuya-captions')==='on';
}catch{}
$('captionToggle').checked=captions;
for(const s of SIGHTS){
 const li=document.createElement('li');li.textContent=s.name;li.dataset.seen=String(player.seen.has(s.id));$('spots').append(li);spotList.set(s.id,li);
}
function openRenderer(useGPU=true){
 drawScene=null;
 if(useGPU)try{drawScene=createWalkRenderer(surface)}catch(e){console.warn('Shibuya WebGL unavailable',e)}
 compatMode=!drawScene;
 if(compatMode){
  try{cpu??=createSoftwareRenderer(compat);drawScene=cpu}catch(e){console.warn('Shibuya 2D unavailable',e)}
 }
 compat.hidden=!(compatMode&&drawScene);
 write('rendererTag',drawScene?(compatMode?'互換描画':'WebGL'):'3D OFF');
 $('walkError').hidden=Boolean(drawScene);
 for(const b of stage.querySelectorAll('button'))b.disabled=!drawScene;
 if(!drawScene)$('lockView').hidden=true;
 styleChanged=true;
}
function spotted(s){
 write('liveWalk',s.name+'に到着。');
 spotList.get(s.id).dataset.seen='true';
 try{localStorage.setItem(seenKey,JSON.stringify([...player.seen]))}catch{}
}
function setLighting(name){
 if(!Object.hasOwn(lightValues,name))return;
 light=name;
 for(const b of stage.querySelectorAll('[data-light]'))press(b,b.dataset.light===name);
 styleChanged=true;wake();
}
function setSignal(){
 trafficHold(traffic,!traffic.held);
 press($('hold'),traffic.held);
 write('hold',traffic.held?'信号を通常に戻す':'歩行者青に固定');
 write('liveWalk',traffic.held?'歩行者青に固定しました。交差点内の車が退いたあと、車は停止線で待ちます。':'信号を通常運転に戻しました。');
 lastUI=-Infinity;styleChanged=true;wake();
}
function bearing(h){
 return ['北','北東','東','南東','南','南西','西','北西'][((Math.round(h/(Math.PI/4))%8)+8)%8];
}
function area(){
 let best=null,dist=Infinity;
 for(const h of SIGHTS){
  const d=Math.hypot(player.x-h.x,player.z-h.z);
  if(d<dist){dist=d;best=h}
 }
 return dist<34?best.name:player.x< -87?'西側の路地':player.z>77?'坂の上':player.z< -35?'駅南側の路地':'渋谷の街';
}
function currentBroadcast(){
 const closed=traffic.roadblocks.length>0,cue=billboardCue(traffic.time,closed);
 if(cue.program!=='news'){newsCycle=null;return editions.resolve(cue,snd)}
 if(newsCycle!==cue.cycle){
  newsCycle=cue.cycle;newsHasClosures=closed;
  eventNews=closed?null:streetEventReport(traffic);
 }
 const chosen=closed===newsHasClosures?cue:billboardCue(traffic.time,newsHasClosures);
 return editions.resolve(eventNews?{...chosen,eventNews}:chosen,snd);
}
function updateUI(){
 const phase=phaseOf(traffic);
 director.tick(traffic,player,light,!phase.walk);
 write('zone',area());write('bearing',bearing(player.yaw));write('signalName',phase.name);
 write('signalTip',traffic.held?(phase.walk?'車は停止線で待機。人は歩き続けます。':'車が交差点を抜けると歩行者青になります。'):'自動サイクル · 切り替えまで約 '+phase.left+' 秒');
 $('signalDot').dataset.stop=String(!phase.walk);
 write('seenCount',player.seen.size+' / '+SIGHTS.length);
 const focus=swingFocus(player,traffic),aim=$('aim'),panel=$('carStrike');
 aim.dataset.target=String(Boolean(focus));aim.dataset.kind=focus?.kind??'';
 // One optional message at a time. Street events are visible in the scene itself.
 const encounter=$('streetEncounter'),hurt=traffic.time-(player.streetHit?.at??-Infinity)<.90;
 const notice=player.custody?'arrested':player.arrestProgress>.03?'arrest':hurt?'counter':null;
 encounter.hidden=!notice;
 if(notice){
  encounter.dataset.stage=notice;
  write('streetEncounterTitle',notice==='arrested'?'逮捕された':notice==='arrest'?'確保 '+Math.round(player.arrestProgress*100)+'%':'体力 '+player.stamina+' / '+STREET_STAMINA);
  write('streetEncounterDetail',notice==='arrested'?'駅前から再開します':'');
 }
 const activeSurface=compatMode?compat:surface,aspect=activeSurface.width/Math.max(1,activeSurface.height);
 const warnings=drawScene&&!mapOpen?policeVisibilityWarnings(traffic,player,aspect):[];
 for(const [side,el] of Object.entries(riotEdges)){
  const hint=warnings.find(w=>w.side===side),label=el.querySelector('span');
  if(hint){
   const message=({left:'左から',right:'右から',rear:'後方から',ahead:'前方に'})[side]+(hint.role==='riot'?'機動隊':'警察');
   if(label.textContent!==message)label.textContent=message;
  }
  if(el.hidden===Boolean(hint))el.hidden=!hint;
 }
 const struck=traffic.time-(player.carStrike?.at??-Infinity)<.86?player.carStrike:null;
 panel.hidden=Boolean(notice)||!struck;
 if(!panel.hidden){panel.dataset.stage=String(struck.hits);write('carStrikeDetail',struck.hits+' / '+CAR_BREAK_HITS)}
 const cue=currentBroadcast(),caption=$('broadcastCaption');
 // Prefetch while the weather airs, even with audio and captions off.
 if(cue.program==='weather'&&onscreen&&!document.hidden)editions.load();
 caption.hidden=!captions||!cue.program||Boolean(notice)||!panel.hidden;
 if(!caption.hidden){write('broadcastLabel',cue.label);write('broadcastWords',cue.caption)}
 updateStreetAudio();
}
const crewName=role=>role==='riot'?'機動隊員':role==='police'?'警察官':role==='fire'?'消防士':role==='ambulance'?'救急隊員':'歩行者';
function updateStreetAudio(){
 if(!snd)return;
 const scene=traffic.streetEvent;
 if(scene?.phase==='playing'&&(scene.type==='live'||scene.detail?.music)){
  if(liveOrigin!==scene.at){liveOrigin=scene.at;lastLiveBeat=-1}
  const interval=scene.detail?.music==='dance'?.33:scene.detail?.music==='march'?.40:.49;
  const beat=Math.floor((traffic.time-scene.performanceAt)/interval);
  const distance=Math.hypot(scene.x-player.x,scene.z-player.z);
  if(beat!==lastLiveBeat&&beat>=0&&distance<24){
   lastLiveBeat=beat;
   const level=.071*(1-distance/24),notes=liveChords[Math.floor(beat/4)%liveChords.length];
   arcadeSound([['triangle',notes[beat%3],notes[beat%3],.34,level],
    ['sine',notes[(beat+1)%3]*2,notes[(beat+1)%3]*2,.23,level*.25]]);
  }
 }
 const patient=nearbyPatient(traffic,player);
 if(patient&&patient.stage!=='boarding'&&traffic.time%2.7<.72&&traffic.time-lastGroan>2.45){
  lastGroan=traffic.time;
  const strength=(1-patient.distance/13)*.065;
  if(strength>.003)arcadeSound([['triangle',132,77,.62,strength],['sine',235,164,.48,strength*.48]]);
 }
 if(traffic.time-lastSiren>.96){
  const moving=emergencyVehicles(traffic).filter(o=>!o.arrived&&!o.stopped).reduce((d,o)=>Math.min(d,Math.hypot(o.x-player.x,o.z-player.z)),34);
  if(moving<34){
   lastSiren=traffic.time;
   arcadeSound([['sine',590,835,.47,.08*(1-moving/34)]],.002);
  }
 }
}
function punch(){
 if(!drawScene||!playerCanPunch(player,traffic.time)||traffic.time-(player.crash?.at??-Infinity)<CRASH_RECOVERY)return;
 if(queueSwing(player,traffic.time))$('strike').dataset.result='swing';
 styleChanged=true;wake();
}
function showImpact(){
 write('liveWalk','車と衝突しました。車が急停止し、まもなく動けるようになります。');
 styleChanged=true;
 arcadeSound([['triangle',92,39,.24,.12],['triangle',850,340,.34,.045]]);
}
function arcadeSound(tones,min=.001){
 if(!snd||!sound)return;
 const ctx=sound.ctx,t=ctx.currentTime;
 for(const [type,start,end,duration,level] of tones){
  const tone=ctx.createOscillator(),gain=ctx.createGain();tone.type=type;tone.frequency.setValueAtTime(start,t);
  tone.frequency.exponentialRampToValueAtTime(end,t+duration);gain.gain.setValueAtTime(level,t);
  gain.gain.exponentialRampToValueAtTime(Math.min(level,min),t+duration);tone.connect(gain).connect(ctx.destination);
  tone.start(t);tone.stop(t+duration);
 }
}
function animateCrash(){
 const elapsed=traffic.time-(player.crash?.at??-Infinity),edge=$('crashEdge');
 edge.hidden=motion.matches||elapsed>=.56;
 if(!edge.hidden)edge.style.opacity=String((1-elapsed/.56)*.68);
}
function animatePunch(now){
 const t=now-player.swingAt,hand=$('swingHand'),button=$('strike');
 const active=t<SWING_TIME;
 hand.hidden=!active||motion.matches;
 if(!hand.hidden){
  const u=t/SWING_TIME,reach=u<.34?Math.sin(Math.PI*u/.68):Math.max(0,(1-u)/.66)**1.65;
  hand.style.setProperty('--reach',reach);
  hand.style.setProperty('--hand-light',.67+lightValues[light]*.29);
 }
 const busy=t<SWING_COOLDOWN?'true':'false';if(button.dataset.swing!==busy)button.dataset.swing=busy;
 const hit=now-Math.max(impactAt,player.streetHit?.at??-Infinity)<.25?'true':'false';if($('aim').dataset.hit!==hit)$('aim').dataset.hit=hit;
}
function mapView(){
 const c=$('mapCanvas'),g=c.getContext('2d');
 if(!g)return;
 const x=v=>12+(v-MAP.west)/(MAP.east-MAP.west)*196;
 const z=v=>204-(v-MAP.south)/(MAP.north-MAP.south)*189;
 const rect=(a,b,w,d,style)=>{g.fillStyle=style;g.fillRect(x(a),z(b+d),x(a+w)-x(a),z(b)-z(b+d))};
 g.fillStyle='#112439';g.fillRect(0,0,220,223);
 for(let k=12;k<216;k+=16){g.fillStyle='#a1bcdb26';g.fillRect(k,10,1,199);g.fillRect(12,k,198,1)}
 g.save();g.beginPath();g.rect(12,15,196,189);g.clip();
 for(const r of ROADS)rect(r.x,r.z,r.w,r.d,r.kind==='main'?'#5e788c':r.kind==='walk'?'#6d848c':'#425e75');
 for(const p of PLAZAS)rect(p.x,p.z,p.w,p.d,'#598d8b');
 for(const b of DISTRICT.buildings)rect(b.x,b.z,b.w,b.d,'#273d59');
 g.restore();
 g.strokeStyle='#87bec592';g.strokeRect(12,15,196,189);
 for(const [i,s] of SIGHTS.entries()){
  g.textAlign='center';g.textBaseline='middle';g.font='850 8px system-ui';
  const a=x(s.x),b=z(s.z);
  g.beginPath();g.arc(a,b,6.7,0,Math.PI*2);g.fillStyle=player.seen.has(s.id)?'#9ce7d7':'#344f66';g.fill();
  g.fillStyle=player.seen.has(s.id)?'#183846':'#e3eef4';g.fillText(String(i+1),a,b+.5);
 }
 for(const event of traffic.incidents){
  if(incidentStatus(event,traffic.time)==='clear')continue;
  const a=x(event.x),b=z(event.z),medical=event.kind==='medical',riot=event.kind==='reinforcement';
  g.beginPath();g.arc(a,b,6.3,0,Math.PI*2);g.fillStyle=riot?'#95baff':medical?'#a1ded9':'#ffad66';g.fill();
  g.fillStyle='#2a2331';g.fillText(riot?'R':medical?'+':'!',a,b+.2);
 }
 const scene=traffic.streetEvent;
 write('streetMapEvent',scene?streetEventInfo(scene.type).name+' · '+scene.seedPlan.name:'');
 if(scene){
  const a=x(scene.x),b=z(scene.z),{mark,color}=streetEventInfo(scene.type);
  g.beginPath();g.arc(a,b,6.6,0,Math.PI*2);g.fillStyle=color;g.fill();
  g.fillStyle='#19243a';g.fillText(mark,a,b+.2);
 }
 for(const block of traffic.roadblocks){
  const a=x(block.x),b=z(block.z);
  g.beginPath();g.arc(a,b,5.1,0,Math.PI*2);g.fillStyle='#f26961';g.fill();
  g.fillStyle='#231b23';g.fillRect(a-2.7,b-.85,5.4,1.7);
 }
 const truck=traffic.cars.find(c=>c.promo&&c.damage?.hits!==CAR_BREAK_HITS);
 for(const [place,mark,ink] of [[ELECTION_STAND,'演','#a8e4bb'],[truck&&carPose(truck),'♪','#ffaed9']]){
  if(!place)continue;
  const a=x(place.x),b=z(place.z);
  g.beginPath();g.arc(a,b,5.6,0,Math.PI*2);g.fillStyle=ink;g.fill();
  g.fillStyle='#1d2330';g.fillText(mark,a,b+.2);
 }
 g.save();g.translate(x(player.x),z(player.z));g.rotate(player.yaw);
 g.beginPath();g.moveTo(0,-8);g.lineTo(5.7,6);g.lineTo(0,3);g.lineTo(-5.7,6);g.closePath();
 g.fillStyle='#ecfff9';g.strokeStyle='#0a403e';g.lineWidth=1.6;g.fill();g.stroke();g.restore();
 g.fillStyle='#b3e3dc';g.font='800 11px system-ui';g.textAlign='left';g.textBaseline='bottom';g.fillText('N',18,14);
}
function setMap(value){
 mapOpen=value;$('streetMap').hidden=!value;press($('mapToggle'),value);
 if(value)mapView();
}
function syncImmersed(scrollBack=false){
 const native=isNative();
 const value=Boolean(drawScene&&(native||manualImmersed||landscape.matches&&!keepLandscapePage));
 if(immersed!==value)clearPointer();
 immersed=value;stage.dataset.immersed=String(value);document.body.classList.toggle('roam-immersed',value);
 press($('immerse'),value);write('immerse',value?(landscape.matches?'ページ表示':'没入表示を終了'):(landscape.matches?'全画面表示':'没入表示'));
 press($('fullScreen'),native||standApp&&value||value&&!nativeAvailable());
 write('fullScreenLabel',native?'全画面を終了':standApp&&value?'ページ表示':'全画面');
 if(value)onscreen=true;
 fit();wake();
 if(!value&&scrollBack)stage.scrollIntoView({block:'nearest'});
}
function setImmersed(value){
 if(landscape.matches){
  keepLandscapePage=!value;
  if(!value)manualImmersed=false;
 }else manualImmersed=value;
 syncImmersed(!value);
}
function nativeAvailable(){
 return Boolean(stage.requestFullscreen&&document.fullscreenEnabled!==false||
  stage.webkitRequestFullscreen&&document.webkitFullscreenEnabled!==false);
}
function closeFullscreenTip(restoreFocus=false){
 if($('fullScreenTip').hidden)return;
 $('fullScreenTip').hidden=true;
 $('fullScreen').setAttribute('aria-expanded','false');
 if(restoreFocus)$('fullScreen').focus({preventScroll:true});
}
function leaveNative(){
 try{
  const exit=document.exitFullscreen||document.webkitExitFullscreen;
  Promise.resolve(exit?.call(document)).catch(()=>{});
 }catch{}
}
async function showFullscreen(){
 if(isNative()){leaveNative();return}
 if(standApp&&immersed){setImmersed(false);return}
 if(!standApp&&nativeAvailable()){
  try{
   if(stage.requestFullscreen&&document.fullscreenEnabled!==false)await stage.requestFullscreen({navigationUI:'hide'});
   else {stage.webkitRequestFullscreen();return}
   if(isNative())return;
  }catch{}
 }
 fallbackFullscreen();
}
function fallbackFullscreen(){
 if(!immersed)setImmersed(true);
 if(standApp)return;
 const hint=$('fullScreenTip');
 if(!hint.hidden){closeFullscreenTip();return}
 if(!appleTouch){
  write('fullScreenHead','ページ内で全画面表示中');
  write('fullScreenCopy','このブラウザではアドレスバーまで隠せません。ホーム画面に追加できる場合は、追加したアイコンから開いてみてください。');
 }
 hint.hidden=false;
 $('fullScreen').setAttribute('aria-expanded','true');
}
function nativeChanged(){
 const active=isNative();
 if(nativeActive!==active)clearPointer();
 if(nativeActive&&!active)closeFullscreenTip();
 if(active)closeFullscreenTip();
 nativeActive=active;syncImmersed();
}
for(const type of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(type,nativeChanged);
document.addEventListener('webkitfullscreenerror',()=>{if(!isNative()&&$('fullScreenTip').hidden)fallbackFullscreen()});
function clearPointer(){
 keys.clear();releaseStick();releaseLook();last=0;
}
function reset(){
 const seen=player.seen;player=newWalker();player.seen=seen;
 impactAt=-Infinity;$('strike').removeAttribute('data-result');
 clearPointer();styleChanged=true;animateCrash();updateUI();if(mapOpen)mapView();wake();
}
function look(dx,dy,f=.0044){
 player.yaw=yawWrap(player.yaw+dx*f);
 player.pitch=clamp(player.pitch-dy*f,-1.0,1.24);
 styleChanged=true;wake();
}
function setStick(h,v){
 joyX=h;joyY=v;
 stick.style.setProperty('--sx',(h*stickLimit)+'px');stick.style.setProperty('--sz',(v*stickLimit)+'px');
}
function trackStick(e){
 const b=stick.getBoundingClientRect();
 if(!b.width||!b.height){setStick(0,0);return}
 const x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
 stickLimit=Math.min(35,b.width*.29);
 const k=Math.max(stickLimit,Math.hypot(x,y));
 setStick(x/k,y/k);
}
const releaseStick=bindWalkDrag(stick,window,{
 preferTouch:true,ready:()=>Boolean(drawScene),start:e=>{trackStick(e);wake()},
 move:trackStick,end:()=>setStick(0,0),
});
const releaseLook=bindWalkDrag(surface,window,{
 ready:()=>Boolean(drawScene&&document.pointerLockElement!==surface),
 start:e=>{dragX=e.clientX;dragY=e.clientY;surface.focus({preventScroll:true})},
 move:e=>{look(e.clientX-dragX,e.clientY-dragY,e.pointerType==='touch'?.0059:.0044);dragX=e.clientX;dragY=e.clientY},
});
stick.addEventListener('contextmenu',e=>e.preventDefault());
surface.addEventListener('contextmenu',e=>e.preventDefault());
$('lockView').addEventListener('click',async()=>{
 if(document.pointerLockElement===surface){document.exitPointerLock?.();return}
 try{await surface.requestPointerLock()}catch{write('liveWalk','クリックしたままドラッグでも視点を動かせます。')}
});
document.addEventListener('pointerlockchange',()=>{
 const locked=document.pointerLockElement===surface;press($('lockView'),locked);
 write('lockView',locked?'マウス視点を解除':'マウスで見回す');if(locked)surface.focus({preventScroll:true});
 clearPointer();
});
document.addEventListener('mousemove',e=>{if(document.pointerLockElement===surface)look(e.movementX,e.movementY,.0026)});
if(!surface.requestPointerLock)$('lockView').hidden=true;
const keyOf=e=>e.key.length===1?e.key.toLowerCase():e.key;
window.addEventListener('keydown',e=>{
 const k=keyOf(e);
 if(k==='Escape'&&!$('fullScreenTip').hidden){closeFullscreenTip(true);return}
 if(k==='Escape'&&immersed&&!isNative()&&document.pointerLockElement!==surface){setImmersed(false);return}
 if(e.code==='Space'&&drawScene&&onscreen&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&
    (document.pointerLockElement===surface||!e.target.closest?.('button,a,input,textarea,select,[contenteditable]'))){
  e.preventDefault();if(!e.repeat)punch();return;
 }
 if(!drawScene||!onscreen||e.altKey||e.ctrlKey||e.metaKey||!stopScrolling.has(k)||e.target instanceof HTMLInputElement)return;
 e.preventDefault();keys.add(k);wake();
});
window.addEventListener('keyup',e=>keys.delete(keyOf(e)));
for(const type of ['blur','pagehide','orientationchange'])window.addEventListener(type,clearPointer);
for(const b of stage.querySelectorAll('[data-light]'))b.addEventListener('click',()=>setLighting(b.dataset.light));
$('hold').addEventListener('click',setSignal);
$('mapToggle').addEventListener('click',()=>setMap(!mapOpen));
$('immerse').addEventListener('click',()=>{closeFullscreenTip();if(isNative())leaveNative();else setImmersed(!immersed)});
$('fullScreen').addEventListener('click',showFullscreen);
$('fullScreenTipClose').addEventListener('click',()=>closeFullscreenTip(true));
$('resetWalk').addEventListener('click',reset);
$('strike').addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();punch()});
$('strike').addEventListener('click',e=>{if(e.detail===0)punch()});
$('captionToggle').addEventListener('change',e=>{
 captions=e.target.checked;
 if(captions)editions.load();
 try{localStorage.setItem('mentor-desk:shibuya-captions',captions?'on':'off')}catch{}
 updateUI();
});
$('sound').addEventListener('click',async()=>{
 if(snd){snd=false;refreshAudio(false);return}
 try{
  if(!sound){
   const C=window.AudioContext||window.webkitAudioContext;
   const ctx=new C(),loop=ctx.createBufferSource(),volume=ctx.createGain(),low=ctx.createBiquadFilter();
   const b=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),a=b.getChannelData(0),rng=seeded(8551);
   let sm=0;for(let i=0;i<a.length;i++){sm=sm*.95+(rng()*2-1)*.05;a[i]=sm*(.65+.35*Math.sin(i/a.length*Math.PI)**2)}
   loop.buffer=b;loop.loop=true;low.type='lowpass';low.frequency.value=230;volume.gain.value=0;
   loop.connect(low).connect(volume).connect(ctx.destination);loop.start();sound={ctx,volume,low,billboard:createBillboardSpeaker(ctx),narrator:createBroadcastNarrator(ctx),street:createStreetSpeakers(ctx)};
  }
  await sound.ctx.resume();snd=true;editions.load();sound.narrator.preload();sound.street.preload();refreshAudio(true);
 }catch{write('liveWalk','このブラウザでは環境音を再生できません。')}
});
function refreshAudio(active=onscreen&&!document.hidden){
 press($('sound'),snd);write('sound',snd?'環境音 ON':'環境音 OFF');
 const cue=currentBroadcast();
 if(sound){
  const t=sound.ctx.currentTime;
  sound.volume.gain.setTargetAtTime(snd&&active?(cue.spoken?.11:.26):0,t,.15);
  sound.low.frequency.setTargetAtTime(traffic.held?163:290,t,.68);
  const street=sound.street(traffic,player,snd&&active);
  sound.billboard(cue,street?{gain:broadcastMix.gain*(1-.49*street),pan:0}:broadcastMix,snd&&active);
  const edited=editions.play(cue,snd&&active,street);
  sound.narrator(edited?cue:currentBroadcast(),snd&&active&&!edited,street);
 }
}
function fit(){
 const b=view.getBoundingClientRect();
 if(b.width===0||b.height===0)return;
 const d=Math.min(window.devicePixelRatio||1,b.width<720?1.45:1.25,1536/b.width,1050/b.height);
 const w=Math.round(b.width*d),h=Math.round(b.height*d);
 const [cw,ch]=walkSoftwareSize(w,h);
 if(surface.width!==w||surface.height!==h){surface.width=w;surface.height=h;styleChanged=true;wake()}
 if(compatMode&&(compat.width!==cw||compat.height!==ch)){compat.width=cw;compat.height=ch;styleChanged=true;wake()}
}
function wake(){if(drawScene&&!raf&&!document.hidden&&onscreen)raf=requestAnimationFrame(frame)}
function showSwingResult(result){
 if(!result)return;
 $('strike').dataset.result=result;
 if(result==='hit'){
  impactAt=traffic.time;lastUI=-Infinity;write('liveWalk',crewName(player.personStrike.actor.crewRole)+'が倒れた。');
  arcadeSound([['triangle',214,56,.17,.080],['sine',93,43,.15,.065]]);
 }
 if(result==='car'||result==='break'){
  impactAt=traffic.time;lastUI=-Infinity;styleChanged=true;
  write('liveWalk',result==='break'?'車両を破壊しました。':`車に命中。あと${CAR_BREAK_HITS-player.carStrike.hits}発。`);
  arcadeSound(result==='break'?[['sine',118,29,.72,.21],['triangle',455,54,.57,.16],['square',785,129,.25,.045]]:[['triangle',270,81,.16,.10],['square',950,355,.105,.027]]);
 }
}
function frame(now){
 raf=0;
 if(document.hidden||!onscreen||!drawScene){last=0;return}
 const dt=last?clamp((now-last)/1000,0,.25):1/60;last=now;
 const yaw=Number(keys.has('ArrowRight')||keys.has('e'))-Number(keys.has('ArrowLeft')||keys.has('q'));
 if(yaw)player.yaw=yawWrap(player.yaw+yaw*dt*1.8);
 if(keys.has('r')!==keys.has('f'))player.pitch=clamp(player.pitch+(keys.has('r')?1:-1)*dt*1.36,-1,1.24);
 const stra=clamp(Number(keys.has('d'))-Number(keys.has('a'))+joyX,-1,1);
 const front=clamp(Number(keys.has('w')||keys.has('ArrowUp'))-Number(keys.has('s')||keys.has('ArrowDown'))-joyY,-1,1);
 const n=Math.max(1,Math.ceil(dt/.045));
 for(let i=0;i<n;i++){
  const event=stepWalkTraffic(player,traffic,stra,front,dt/n,keys.has('Shift'));
  for(const item of event.found)spotted(item);
  if(event.impact)showImpact();
  if(player.streetHit&&player.streetHit.at!==lastStreetHit){
   lastStreetHit=player.streetHit.at;lastUI=-Infinity;styleChanged=true;
   arcadeSound([['triangle',148,51,.21,.12]]);
  }
  if(player.custody&&player.custody.at!==lastCustody){
   lastCustody=player.custody.at;clearPointer();lastUI=-Infinity;styleChanged=true;
   write('liveWalk','警察に逮捕されました。駅前から再開します。');
   arcadeSound([['triangle',329,183,.20,.072],['sine',452,346,.30,.047]]);
  }
  showSwingResult(resolveSwing(player,traffic));
  if(drainSwing(player,traffic.time))$('strike').dataset.result='swing';
 }
 advanceStreetEvent(traffic);
 animatePunch(traffic.time);
 animateCrash();
 if(now-lastUI>115){lastUI=now;updateUI();if(snd)refreshAudio()}
 if(mapOpen&&now-lastMap>100){lastMap=now;mapView()}
 if((styleChanged||!compatMode||now-lastDraw>=32.5)&&clock.take(now,styleChanged)){
  drawScene(player,traffic,lightValues[light],!motion.matches,currentBroadcast());styleChanged=false;lastDraw=now;
 }
 wake();
}
surface.addEventListener('webglcontextlost',e=>{e.preventDefault();clearPointer();openRenderer(false);clock.reset();syncImmersed()});
surface.addEventListener('webglcontextrestored',()=>{clearPointer();openRenderer();styleChanged=true;clock.reset();syncImmersed()});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){clearPointer();refreshAudio(false)}
 else{if(snd||captions)editions.load();clock.reset();last=0;refreshAudio();wake()}
});
if('ResizeObserver' in window)new ResizeObserver(fit).observe(view);else window.addEventListener('resize',fit);
if('IntersectionObserver' in window)new IntersectionObserver(entries=>{
 onscreen=entries[0].isIntersecting||immersed;if(!onscreen)clearPointer();refreshAudio();wake();
}).observe(view);
landscape.addEventListener('change',()=>{
 keepLandscapePage=false;clearPointer();syncImmersed();
});
openRenderer();syncImmersed();updateUI();
if(captions)editions.load();
