import { ALL_STARS, GOAL, STEP, STARS, angleDelta, clamp, createRun, tick } from './sky-isle-model.mjs';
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
let painted=-Infinity;
let mode='title', state=createRun(), yaw=0, pitch=.59, last=0, acc=0, raf=0, sceneTime=0, noteUntil=0, second=-1;
let focus={ ...state }, orbit=null, touchJump=null, stickId=null, joystick={ x:0,y:0 };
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
  for (const [el,id] of [[canvas,orbit?.id],[stick,stickId],[jump,touchJump]]) {
    if (id!=null && el.hasPointerCapture(id)) el.releasePointerCapture(id);
  }
  orbit=touchJump=stickId=null;
  jumpPressed=false;
  resetStick();
}
function changeMode(next, moveFocus=true) {
  clearInput();
  mode=next;
  game.dataset.mode=next;
  overlay.hidden=next==='play';
  canvas.tabIndex=next==='play'?0:-1;
  restart.hidden=next!=='pause';
  painted=-Infinity;
  if (moveFocus) (next==='play'?canvas:start).focus({preventScroll:true});
  ensureFrame();
}
function newRun() {
  state=createRun();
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
document.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) openPause();
  else ensureFrame();
});
canvas.addEventListener('pointerdown',e=>{
  if (mode!=='play'||orbit||e.button!==0) return;
  e.preventDefault();
  canvas.focus({preventScroll:true});
  canvas.setPointerCapture(e.pointerId);
  orbit={id:e.pointerId,x:e.clientX,y:e.clientY};
  followHeading=false;
});
canvas.addEventListener('pointermove',e=>{
  if (e.pointerId!==orbit?.id) return;
  yaw+= (e.clientX-orbit.x)*.009;
  pitch=clamp(pitch-(e.clientY-orbit.y)*.006,.3,.97);
  orbit.x=e.clientX; orbit.y=e.clientY;
});
for (const ev of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(ev,e=>{
  if (e.pointerId===orbit?.id) orbit=null;
});
function resetStick() {
  joystick={x:0,y:0};
  stick.style.setProperty('--stick-x','0px');
  stick.style.setProperty('--stick-y','0px');
}
let stickBounds;
function moveStick(e) {
  const r = stickBounds.width*.34;
  const x=(e.clientX-(stickBounds.x+stickBounds.width/2))/r;
  const y=(e.clientY-(stickBounds.y+stickBounds.height/2))/r;
  const n=Math.hypot(x,y), d=Math.max(1,n);
  const scale=n<.12?0:clamp((n-.12)/.88,0,1)/n;
  joystick={x:x*scale,y:y*scale};
  stick.style.setProperty('--stick-x',(x/d*r)+'px');
  stick.style.setProperty('--stick-y',(y/d*r)+'px');
}
stick.addEventListener('pointerdown',e=>{
  if (mode!=='play'||stickId!=null||e.button!==0) return;
  e.preventDefault();
  stickId=e.pointerId;
  stickBounds=stick.getBoundingClientRect();
  stick.setPointerCapture(stickId);
  moveStick(e);
});
stick.addEventListener('pointermove',e=>{ if(e.pointerId===stickId) moveStick(e); });
jump.addEventListener('pointerdown',e=>{
  if (mode!=='play'||touchJump!=null||e.button!==0) return;
  e.preventDefault();
  touchJump=e.pointerId;
  jump.setPointerCapture(touchJump);
  jumpPressed=true;
});
jump.addEventListener('click',e=>{ if(e.detail===0 && mode==='play') jumpPressed=true; });
for(const ev of ['pointerup','pointercancel','lostpointercapture']) {
  stick.addEventListener(ev,e=>{ if(e.pointerId===stickId) { stickId=null; resetStick(); } });
  jump.addEventListener(ev,e=>{ if(e.pointerId===touchJump) touchJump=null; });
}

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
    if (rotate) { followHeading=false; yaw+=rotate*elapsed*1.9; }
    if (followHeading) {
      const delta=angleDelta(state.heading+Math.PI,yaw);
      yaw+=delta*Math.min(1,elapsed*14);
      pitch+=(.59-pitch)*Math.min(1,elapsed*14);
      if (Math.abs(delta)<.024) followHeading=false;
    }
    const control={
      forward:clamp(pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown')-joystick.y,-1,1),
      strafe:clamp(pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')+joystick.x,-1,1),
      run:keys.has('ShiftLeft')||keys.has('ShiftRight'),
      jumpHeld:keys.has('Space')||touchJump!=null,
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
