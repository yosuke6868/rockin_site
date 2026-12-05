import { ALL_STARS, GOAL, LAND, SPRING, STEP, STARS, angleDelta, clamp, createRun, tick } from './sky-isle-model.mjs';
import { bindIslePointers, dragLook, turnLook } from './sky-isle-input.mjs';
import { createRenderer, followCamera } from './sky-isle-render.mjs';

const get = id => document.getElementById('isle-' + id);
const game = document.getElementById('isle');
const canvas = get('view'), overlay = get('overlay'), start = get('start'), restart = get('restart');
const stick = get('stick'), jump = get('jump'), center = get('center'), pause = get('pause'), sound = get('sound'), note = get('note');
const compact = matchMedia('(any-pointer: coarse)').matches;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const recordKey = 'mentor.sky-isle.best-v1';
const soundKey = 'mentor.sky-isle.sound-v1';
const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key, value) => { try { localStorage.setItem(key,value); } catch { /* storage is optional */ } };
const formatTime = seconds => {
  const t = Math.max(0,Math.floor(seconds));
  return Math.floor(t/60) + ':' + String(t%60).padStart(2,'0');
};
const formatFinish = seconds => formatTime(seconds) + '.' + String(Math.floor(seconds*100)%100).padStart(2,'0');
const timeDisplay = get('time'), countDisplay = get('count');
const atlas=get('atlas'), mapButton=get('map'), mapClose=get('map-close'), mapSvg=get('map-svg'), mapTargets=get('map-targets'), waypoint=get('waypoint');
let targetId=null;
const destinationList=[...STARS.map((star,i)=>({...star,id:'star-'+i,label:(i+1)+' '+star.name,index:i})),{...SPRING,id:'spring',label:'大ジャンプのキノコ'},{...GOAL,id:'goal',label:'灯台'}];
function atlasPoint(x,z){return [24+(x+14)*9,22+(z+18)*9];}
function destinationDone(d,s){return d.index!==undefined&&!!(s.stars&(1<<d.index));}
function compass(dx,dz){if(Math.hypot(dx,dz)<.5)return '近く';const a=Math.atan2(dx,-dz);return ['北','北東','東','南東','南','南西','西','北西'][(Math.round(a/(Math.PI/4))+8)%8];}
function guidance(s,d){const dx=d.x-s.x,dz=d.z-s.z;return d.label+' · '+compass(dx,dz)+' / 水平 '+Math.round(Math.hypot(dx,dz))+' m';}
function mapMarkup(s,selected){
 const dot=(x,z,markup)=>{const [a,b]=atlasPoint(x,z);return '<g transform="translate('+a+' '+b+')">'+markup+'</g>';};
 const land=[...LAND].sort((a,b)=>a.top-b.top).map(p=>{const hw=p.w/2,hd=p.d/2,c=p.cut;const points=[[-hw+c,-hd],[hw-c,-hd],[hw,-hd+c],[hw,hd-c],[hw-c,hd],[-hw+c,hd],[-hw,hd-c],[-hw,-hd+c]].map(([x,z])=>atlasPoint(p.x+x,p.z+z).join(',')).join(' ');return '<polygon points="'+points+'" fill="'+(p.top>4?'#b4ce85':p.top>2?'#83ae70':p.top>0?'#578e65':'#326d59')+'" stroke="#d0e5ae" stroke-width="1"/>';}).join('');
 const markers=destinationList.map(d=>{const done=destinationDone(d,s),picked=selected===d.id;return dot(d.x,d.z,(picked?'<circle r="12" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 2"/>':'')+'<circle r="8" fill="'+(done?'#174a43':d.id==='goal'?'#b3d6ff':d.id==='spring'?'#ffc0a0':'#ffda85')+'" stroke="#0c2635" stroke-width="1.4"/><text text-anchor="middle" y="3.5" font-size="9" font-weight="bold" fill="'+(done?'#fff':'#18303b')+'">'+(done?'✓':d.index!==undefined?d.index+1:d.id==='goal'?'灯':'跳')+'</text>');}).join('');
 const [px,pz]=atlasPoint(s.x,s.z);
 return '<rect width="420" height="320" rx="8" fill="#0c2635"/><path d="M14 40h392M14 100h392M14 160h392M14 220h392M14 280h392" stroke="#244754" stroke-dasharray="2 5"/>'+land+markers+'<g transform="translate('+Math.max(8,Math.min(412,px))+' '+Math.max(8,Math.min(312,pz))+')"><circle r="9" fill="#fff" stroke="#0c2635" stroke-width="2"/><circle r="4" fill="#ee6949"/></g><text x="393" y="21" fill="#fff" font-size="12">N ↑</text>';
}
function updateWaypoint(){
 const d=destinationList.find(v=>v.id===targetId);
 if(!d||destinationDone(d,state)){targetId=null;waypoint.hidden=true;return;}
 waypoint.hidden=false;const label=guidance(state,d);if(waypoint.textContent!==label)waypoint.textContent=label;
}
function renderAtlas(){
 mapSvg.innerHTML=mapMarkup(state,targetId);
 get('map-progress').textContent=state.stars.toString(2).replace(/0/g,'').length+' / '+STARS.length+' 個発見 · 落水 '+state.falls+' 回';
 get('map-position').textContent='現在地 X '+state.x.toFixed(1)+' / Z '+state.z.toFixed(1)+' · 高さ '+state.y.toFixed(1)+' m';
 mapTargets.querySelectorAll('button').forEach((b,i)=>{const d=destinationList[i],done=destinationDone(d,state);b.disabled=done;b.textContent=(done?'✓ ':'')+d.label;b.setAttribute('aria-pressed',String(targetId===d.id));});
 get('map-selection').textContent=targetId?guidance(state,destinationList.find(d=>d.id===targetId)):'行き先未設定';
 get('map-clear').disabled=!targetId;
}
for(const d of destinationList){const b=document.createElement('button');b.type='button';b.textContent=d.label;b.addEventListener('click',()=>{targetId=d.id;renderAtlas();updateWaypoint();});mapTargets.appendChild(b);}
get('map-clear').addEventListener('click',()=>{targetId=null;renderAtlas();updateWaypoint();});
function openAtlas(){if(mode!=='play')return;changeMode('map');renderAtlas();}
function closeAtlas(){if(mode==='map')changeMode('play');}
mapButton.addEventListener('click',openAtlas);mapClose.addEventListener('click',closeAtlas);
let painted=-Infinity;
let mode='title', state=createRun(), yaw=0, pitch=.59, last=0, acc=0, raf=0, sceneTime=0, noteUntil=0, second=-1;
let focus={ ...state };
let jumpPressed=false, soundOn=read(soundKey)==='on', audio, effects=[], renderer, followHeading=false;
const keys = new Set();
const accepted = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
  'ShiftLeft','ShiftRight','KeyE','KeyQ','KeyR','Space','Escape']);
const tunes = {
  jump:[[540,.075]], spring:[[350,.09],[650,.11],[910,.15]], star:[[590,.10],[767,.1],[990,.17]],
  fall:[[280,.13],[155,.18]], win:[[392,.14],[523,.14],[659,.14],[784,.23],[1047,.32]],
};
function initializeAudio() {
  if (!soundOn) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    audio ||= new Audio();
    audio.resume().catch(()=>{});
  } catch { /* some browsers disable audio */ }
}
function playSound(cue) {
  if (!soundOn || audio?.state!=='running' || !tunes[cue]) return;
  const t=audio.currentTime;
  tunes[cue].forEach(([hz,duration],i) => {
    const when=t+i*.074, osc=audio.createOscillator(), g=audio.createGain();
    osc.type=cue==='fall'?'triangle':'sine';
    osc.frequency.setValueAtTime(hz,when);
    g.gain.setValueAtTime(.001,when);
    g.gain.exponentialRampToValueAtTime(.085,when+.016);
    g.gain.exponentialRampToValueAtTime(.001,when+duration);
    osc.connect(g).connect(audio.destination);
    osc.start(when);
    osc.stop(when+duration+.01);
  });
}
function syncSound() {
  sound.setAttribute('aria-pressed',String(soundOn));
  sound.setAttribute('aria-label',soundOn?'音を消す':'音を鳴らす');
}
sound.addEventListener('click',()=>{
  soundOn=!soundOn;
  write(soundKey,soundOn?'on':'off');
  syncSound();
  initializeAudio();
  if(soundOn) playSound('star');
});
syncSound();

function setNote(text, duration=2.45) {
  if (note.textContent!==text) note.textContent=text;
  noteUntil=state.seconds+duration;
}
function clearInput() {
  keys.clear();
  pointers.clear();
  jumpPressed=false;
  state.vx=state.vz=0;
}
function changeMode(next, moveFocus=true) {
  clearInput();
  mode=next;
  game.dataset.mode=next;
  overlay.hidden=next==='play'||next==='map';
  atlas.hidden=next!=='map';
  mapButton.setAttribute('aria-expanded',String(next==='map'));
  canvas.tabIndex=next==='play'?0:-1;
  restart.hidden=next!=='pause';
  painted=-Infinity;
  if (moveFocus) (next==='map'?mapClose:next==='play'?canvas:start).focus({preventScroll:true});
  ensureFrame();
}
function newRun() {
  state=createRun();
  targetId=null;updateWaypoint();
  focus={...state};
  yaw=0;
  pitch=.59;
  followHeading=false;
  sceneTime=acc=0;
  second=-1;
  effects=[];
  countDisplay.textContent='0';
  timeDisplay.textContent='0:00';
  setNote('まっすぐ進んで、最初のかけらを拾おう',4);
  initializeAudio();
  changeMode('play');
}
function openPause() {
  if (mode!=='play') return;
  get('kicker').textContent='ADVENTURE PAUSED';
  get('title').textContent='ひと休み';
  get('desc').textContent='島はここで待っています。';
  start.textContent='冒険に戻る';
  changeMode('pause',!document.hidden);
}
function win() {
  const prev=Number(read(recordKey));
  const best=prev>0?Math.min(prev,state.seconds):state.seconds;
  write(recordKey,String(best));
  get('kicker').textContent='6 / 6  ✦  ADVENTURE COMPLETE';
  get('title').textContent='灯台、点灯！';
  get('desc').textContent='タイム '+formatFinish(state.seconds)+' · 落水 '+state.falls+' 回。 ベスト '+formatFinish(best);
  start.textContent='もう一周する';
  changeMode('win');
}
start.addEventListener('click',()=>{
  if (mode==='pause') { initializeAudio(); changeMode('play'); }
  else newRun();
});
restart.addEventListener('click',newRun);
pause.addEventListener('click',openPause);
const recenter = () => { followHeading=true; };
center.addEventListener('click',recenter);
document.addEventListener('keydown',e=>{
  if (!accepted.has(e.code) || e.metaKey || e.ctrlKey || e.altKey) return;
  if (mode==='map' && e.code==='Escape' && !e.repeat) { e.preventDefault(); closeAtlas(); return; }
  if (mode==='pause' && e.code==='Escape' && !e.repeat) {
    e.preventDefault();
    changeMode('play');
    return;
  }
  if (mode!=='play' || (!game.contains(e.target) && e.target!==document.body)) return;
  if (e.code==='Space' && e.target instanceof HTMLButtonElement) return;
  e.preventDefault();
  if (e.code==='Escape'&&!e.repeat) return openPause();
  if (e.code==='KeyR') return recenter();
  if (e.code==='Space'&&!e.repeat&&!keys.has(e.code)) jumpPressed=true;
  keys.add(e.code);
});
window.addEventListener('keyup',e=>keys.delete(e.code),true);
window.addEventListener('blur',clearInput);
window.addEventListener('pagehide',clearInput);
game.addEventListener('focusout',e=>{
  if (e.relatedTarget && !game.contains(e.relatedTarget)) clearInput();
});
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) { if(mode==='map') closeAtlas(); openPause(); }
  else ensureFrame();
});
const pointers=bindIslePointers({
  root:window, canvas, stick, jump,
  canPlay:()=>mode==='play',
  onOrbitStart:()=>{ followHeading=false; },
  onDrag:(dx,dy)=>{ ({yaw,pitch}=dragLook(yaw,pitch,dx,dy)); },
  onJump:()=>{ jumpPressed=true; },
});
jump.addEventListener('click',e=>{ if(e.detail===0 && mode==='play') jumpPressed=true; });

function burst(x,y,z,color,count=8) {
  if (reducedMotion.matches) return;
  for (let i=0;i<count;i++) {
    const a=i*Math.PI*2/count;
    effects.push({x,y,z,dx:Math.sin(a)*2.5,dz:Math.cos(a)*2.5,dy:1.8+(i%3)*.8,color,age:.56});
  }
}
function consume() {
  for (const ev of state.events) {
    playSound(ev.type);
    if(ev.type==='star') {
      const {x,y,z,name}=STARS[ev.i];
      const total=state.stars.toString(2).replace(/0/g,'').length;
      countDisplay.textContent=String(total);
      setNote(state.stars===ALL_STARS?'6つそろった！ 草原の灯台へ':name+'を見つけた！');
      burst(x,y,z,'ffe36d',10);
    } else if(ev.type==='fall') {
      burst(ev.x,-.65,ev.z,'ebfcff');
      focus={...state};
      yaw=0; pitch=.59; followHeading=false;
      setNote('草原に戻った！ 集めたかけらはそのまま');
    } else if(ev.type==='spring') {
      setNote('キノコで大ジャンプ！ 空中でも進む方向を変えられる');
      burst(state.x,.25,state.z,'fff2bb');
    } else if(ev.type==='win') {
      burst(GOAL.x,1,GOAL.z,'fff09a',18);
      win();
    }
  }
  state.events.length=0;
}
function ensureFrame() {
  if (renderer && !raf && !document.hidden) raf=requestAnimationFrame(frame);
}
function frame(now) {
  raf=0;
  const elapsed=last?clamp((now-last)/1000,0,.12):0;
  last=now;
  const narrow=canvas.clientWidth<canvas.clientHeight*.85;
  if (mode==='play') {
    sceneTime+=elapsed;
    const pressed=(...codes)=>Number(codes.some(k=>keys.has(k)));
    const rotate=pressed('KeyE')-pressed('KeyQ');
    if (rotate) { followHeading=false; yaw=turnLook(yaw,rotate*elapsed*1.9); }
    if (followHeading) {
      const delta=angleDelta(state.heading+Math.PI,yaw);
      yaw+=delta*Math.min(1,elapsed*14);
      pitch+=(.59-pitch)*Math.min(1,elapsed*14);
      if (Math.abs(delta)<.024) followHeading=false;
    }
    const control={
      forward:clamp(pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown')-pointers.y,-1,1),
      strafe:clamp(pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')+pointers.x,-1,1),
      run:keys.has('ShiftLeft')||keys.has('ShiftRight'),
      jumpHeld:keys.has('Space')||pointers.jumpHeld,
      yaw,
    };
    acc+=elapsed;
    while (acc>=STEP && mode==='play') {
      control.jumpPressed=jumpPressed;
      tick(state,control);
      jumpPressed=false;
      acc-=STEP;
      if (state.events.length) consume();
    }
    const currentSecond=Math.floor(state.seconds);
    if (second!==currentSecond) {
      second=currentSecond;
      timeDisplay.textContent=formatTime(state.seconds);
    }
    updateWaypoint();
    if(note.textContent && state.seconds>noteUntil) note.textContent='';
    const damping=Math.min(1,elapsed*11);
    focus.x+=(state.x-focus.x)*damping;
    focus.y+=(state.y-focus.y)*damping;
    focus.z+=(state.z-focus.z)*damping;
  }
  if (mode==='play' || (mode==='win' && effects.length)) {
    for (const fx of effects) {
      fx.x+=fx.dx*elapsed; fx.z+=fx.dz*elapsed; fx.y+=fx.dy*elapsed;
      fx.dy-=elapsed*5; fx.age-=elapsed;
    }
    effects=effects.filter(fx=>fx.age>0);
  }
  const camera=mode==='title'
    ? (narrow?{eye:[22,17,29],target:[1,-1.9,-2.1]}:{eye:[29,19,29],target:[-7,1,2]})
    : followCamera(state,yaw,pitch,focus,narrow);
  if (now-painted>=1000/renderer.fps-2 || mode!=='play') {
    renderer.draw(state,camera,sceneTime,effects,reducedMotion.matches);
    painted=now;
  }
  if (mode==='play'||(mode==='win'&&effects.length)) ensureFrame();
  else last=0;
}

function unavailable() {
  if (raf) cancelAnimationFrame(raf);
  raf=0;
  clearInput();
  mode='error';
  game.dataset.mode='error';
  overlay.hidden=false;
  atlas.hidden=true;
  mapButton.setAttribute('aria-expanded','false');
  get('kicker').textContent='3D GRAPHICS';
  get('title').textContent='3D表示を起動できません';
  get('desc').textContent='別のブラウザで開き直してみてください。';
  start.hidden=restart.hidden=true;
}
try { renderer=createRenderer(canvas,compact); } catch (error) { console.error(error); }
if (!renderer) unavailable();
else {
  canvas.tabIndex=-1;
  start.disabled=false;
  new ResizeObserver(()=>{
    renderer?.resize();
    painted=-Infinity;
    ensureFrame();
  }).observe(canvas);
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    if(raf) cancelAnimationFrame(raf);
    raf=0;
    if(mode==='map') closeAtlas();
    if(mode==='play') openPause();
    if(raf) cancelAnimationFrame(raf);
    raf=0;
    renderer=null;
    start.disabled=true;
    restart.disabled=true;
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    try { renderer=createRenderer(canvas,compact); } catch (error) { console.error(error); }
    if (!renderer) unavailable();
    else { start.disabled=restart.disabled=false; ensureFrame(); }
  });
  ensureFrame();
}
