import { clamp } from './sky-isle-model.mjs';

// Yaw and pitch track the camera's position behind the player. Moving the
// viewpoint to the left / down makes the camera look to the right / up.
export const turnLook = (yaw, amount) => yaw - amount;
export function dragLook(yaw, pitch, dx, dy) {
  return {yaw:turnLook(yaw,dx*.009),pitch:clamp(pitch+dy*.006,.3,.97)};
}

export function bindIslePointers({ root, canvas, stick, jump, canPlay, onOrbitStart, onDrag, onJump }) {
  const controls = [[stick,'stick'],[jump,'jump'],[canvas,'look']];
  const active = new Map();
  let x=0, y=0;
  function paintStick(px,py) {
    stick.style.setProperty('--stick-x',px+'px');
    stick.style.setProperty('--stick-y',py+'px');
  }
  function end(role) {
    const c=active.get(role);
    if (!c) return;
    active.delete(role);
    if (role==='stick') {
      x=y=0;
      paintStick(0,0);
    }
    if (c.kind==='pointer' && c.el.hasPointerCapture(c.id)) c.el.releasePointerCapture(c.id);
  }
  function track(role,c,px,py) {
    if (role==='stick') {
      const {left,top,width,height}=c.bounds;
      const r=width*.34;
      if (!r) return;
      const sx=(px-left-width/2)/r, sy=(py-top-height/2)/r;
      const n=Math.hypot(sx,sy), d=Math.max(1,n);
      const scale=n<.12?0:clamp((n-.12)/.88,0,1)/n;
      x=sx*scale; y=sy*scale;
      paintStick(sx/d*r,sy/d*r);
    } else if (role==='look') {
      onDrag(px-c.px,py-c.py);
      c.px=px; c.py=py;
    }
  }
  function begin(el,role,kind,id,px,py) {
    const c={el,kind,id,px,py};
    active.set(role,c);
    if (role==='stick') {
      c.bounds=stick.getBoundingClientRect();
      track(role,c,px,py);
    } else if (role==='jump') onJump();
    else onOrbitStart();
    return c;
  }
  for (const [el,role] of controls) {
    // Touch events own touch contacts. Their identifiers and original targets
    // are stable even when Safari drops or retargets a pointer capture.
    el.addEventListener('touchstart',e=>{
      if (!canPlay()) return;
      if(e.cancelable) e.preventDefault();
      if (active.has(role)) return;
      const t=e.changedTouches[0];
      if (t) begin(el,role,'touch',t.identifier,t.clientX,t.clientY);
    },{passive:false});
    el.addEventListener('pointerdown',e=>{
      if (!canPlay() || e.pointerType==='touch' || e.button!==0 || active.has(role)) return;
      e.preventDefault();
      if (role==='look') canvas.focus({preventScroll:true});
      begin(el,role,'pointer',e.pointerId,e.clientX,e.clientY);
      // Window-level release handlers also work if the browser declines capture.
      try { el.setPointerCapture(e.pointerId); } catch { /* no active capture */ }
    });
    el.addEventListener('lostpointercapture',e=>{
      const c=active.get(role);
      if (c?.kind==='pointer' && c.id===e.pointerId) end(role);
    });
    el.addEventListener('contextmenu',e=>{ if (canPlay()) e.preventDefault(); });
  }
  root.addEventListener('touchmove',e=>{
    let handling=false;
    for (const [role,c] of active) {
      if (c.kind!=='touch') continue;
      const t=Array.from(e.touches).find(t=>t.identifier===c.id);
      if (!t) end(role);
      else { handling=true; track(role,c,t.clientX,t.clientY); }
    }
    if (handling && e.cancelable) e.preventDefault();
  },{capture:true,passive:false});
  for (const type of ['touchend','touchcancel']) root.addEventListener(type,e=>{
    const remaining=new Set(Array.from(e.touches,t=>t.identifier));
    for (const [role,c] of active) if (c.kind==='touch' && !remaining.has(c.id)) end(role);
  },true);
  root.addEventListener('pointermove',e=>{
    for (const [role,c] of active) {
      if (c.kind!=='pointer' || c.id!==e.pointerId) continue;
      if (!(e.buttons & 1)) end(role);
      else track(role,c,e.clientX,e.clientY);
    }
  },true);
  for (const type of ['pointerup','pointercancel']) root.addEventListener(type,e=>{
    for (const [role,c] of active) if (c.kind==='pointer' && c.id===e.pointerId) end(role);
  },true);
  return {
    get x() { return x; },
    get y() { return y; },
    get jumpHeld() { return active.has('jump'); },
    clear() { for (const role of active.keys()) end(role); },
  };
}
