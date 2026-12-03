// The control owns one contact, even when a different finger is looking or punching.
export function bindWalkDrag(target,scope,{ready,start,move,end=()=>{},preferTouch=false}){
 const nativeTouch=preferTouch&&('ontouchstart' in scope||scope.navigator?.maxTouchPoints>0);
 let held=null;
 function clear(){
  if(!held)return;
  const old=held;held=null;
  end();
  if(old.source==='pointer'&&target.hasPointerCapture?.(old.id)){
   try{target.releasePointerCapture(old.id)}catch{}
  }
 }
 const owns=e=>held?.source==='pointer'&&held.id===e.pointerId;
 target.addEventListener('pointerdown',e=>{
  if(held||!ready()||e.button!==0||nativeTouch&&e.pointerType==='touch')return;
  e.preventDefault();
  held={source:'pointer',id:e.pointerId};
  try{target.setPointerCapture(e.pointerId)}catch{}
  start(e);
 });
 // Capture failures must not strand the drag when the pointer leaves the control.
 scope.addEventListener('pointermove',e=>{
  if(!owns(e))return;
  if(e.pointerType!=='touch'&&!(e.buttons&1)){clear();return}
  move(e);
 },true);
 for(const type of ['pointerup','pointercancel'])scope.addEventListener(type,e=>{if(owns(e))clear()},true);
 target.addEventListener('lostpointercapture',e=>{
  if(owns(e)&&!target.hasPointerCapture?.(e.pointerId))clear();
 });
 scope.addEventListener('pointerout',e=>{
  if(owns(e)&&e.pointerType!=='touch'&&!e.relatedTarget&&!target.hasPointerCapture?.(e.pointerId))clear();
 },true);
 if(nativeTouch){
  const find=(list,id)=>Array.from(list).find(t=>t.identifier===id);
  const checkTouch=e=>{
   if(held?.source!=='touch')return null;
   const touch=find(e.touches,held.id);
   if(!touch)clear();
   return touch;
  };
  // On phones use the physical thumb's identifier, independent of pointer capture.
  target.addEventListener('touchstart',e=>{
   checkTouch(e);
   if(held||!ready())return;
   const touch=Array.from(e.changedTouches).find(t=>target.contains(t.target));
   if(!touch)return;
   if(e.cancelable)e.preventDefault();
   held={source:'touch',id:touch.identifier};start(touch);
  },{passive:false});
  scope.addEventListener('touchmove',e=>{
   if(!checkTouch(e))return;
   const touch=find(e.changedTouches,held.id);
   if(touch){
    if(e.cancelable)e.preventDefault();
    move(touch);
   }
  },{capture:true,passive:false});
  for(const type of ['touchend','touchcancel'])scope.addEventListener(type,e=>{
   if(held?.source==='touch'&&find(e.changedTouches,held.id))clear();
   else checkTouch(e);
  },{capture:true,passive:true});
 }
 return clear;
}
