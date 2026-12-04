import {connectObservationWatch} from '/observation.js';
import {createCity,EVENTS} from '/shibuya-sim.mjs';
import {createDiorama,viewportFor,shakeAt,W,H} from '/shibuya-diorama.mjs';

const $=id=>document.getElementById(id);
const cv=$('street'),ctx=cv.getContext('2d',{alpha:false}),city=createCity();
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const renderCity=createDiorama(ctx,{reduced:reduce});
const stateLabel={wait:'信号が変わるのを待っています',approach:'交差点に向かっています',enter:'横断を始めました',cross:'交差点を渡っています',exit:'向こう側の歩道へ'};
let light='night',speed=1,paused=reduce,following=null,dirty=true,viewVisible=true,last=0,lastUi=-1,phaseKey='',logKey=-1,hit=[],view=viewportFor(W/H),paintedAt=0,detail=false;
let drawnSnapshot=null;
function draw(){
 hit=renderCity(city,light,view,following);
 drawnSnapshot={view,shake:shakeAt(city.event,city.time,reduce),hit};
}
function pickVisiblePerson(snapshot,rect,event,coarse,liveIds){
 if(!snapshot||rect.width<=0||rect.height<=0)return null;
 const {view,shake,hit}=snapshot,[dx,dy]=shake;
 const touch=event.pointerType==='touch'||event.pointerType==='pen'||(!event.pointerType&&(event.sourceCapabilities?.firesTouchEvents||coarse));
 const x=event.clientX-rect.left,y=event.clientY-rect.top;
 if(x<0||x>rect.width||y<0||y>rect.height)return null;
 let best=touch?22:Math.max(8,Math.min(24,32*rect.width/view.width)),id=null;
 for(const a of hit){
  if(!liveIds.has(a.id))continue;
  const px=(a.x+dx-view.x)*rect.width/view.width,py=(a.y+dy-view.y)*rect.height/view.height;
  if(px<0||px>rect.width||py<0||py>rect.height)continue;
  const d=Math.hypot(px-x,py-y);
  if(d<=best){best=d;id=a.id}
 }
 return id;
}
function fit(){
 const box=cv.getBoundingClientRect();
 const dpr=Math.min(devicePixelRatio||1,1.75);
 if(!box.width||!box.height)return;
 view=viewportFor(box.width/box.height,detail);
 drawnSnapshot=null;hit=[];
 cv.width=Math.min(1800,Math.round(box.width*dpr));cv.height=Math.min(1120,Math.round(box.height*dpr));dirty=true;
 if(paused||!viewVisible)draw();
}
function updateUi(force=false){
 const uiTick=Math.floor(city.time*5);
 if(!force&&uiTick===lastUi)return;
 lastUi=uiTick;
 const f=city.phase;
 if(phaseKey!==f.id){
  phaseKey=f.id;$('phaseName').textContent=f.label;$('phaseDetail').textContent=f.detail;
  $('phaseDot').dataset.tint=(f.id.includes('stop')||f.id==='quake')?'red':f.id.includes('amber')||f.id==='clear'?'amber':'green';
 }
 $('seconds').textContent=Math.ceil(f.left);
 $('walked').textContent=city.walked.toLocaleString('ja-JP');$('vehicles').textContent=city.vehicles.toLocaleString('ja-JP');
 $('waiting').textContent=city.humans.filter(p=>p.state==='wait').length;
 const person=city.humans.find(p=>p.id===following);
 $('personDetail').hidden=!person;
 if(person){$('personName').textContent=person.role;$('personState').textContent=stateLabel[person.state]||''}else following=null;
 const current=city.event;
 $('eventBanner').hidden=!current;$('eventNext').disabled=!!current||paused;
 if(current)$('eventName').textContent=current.name;
 $('eventChoice').disabled=!!current;
 const stamp=city.history[0]?.start??-1;
 if(logKey!==stamp){
  logKey=stamp;
  const list=$('eventLog');list.replaceChildren();
  for(const event of city.history){
   const line=document.createElement('li'),name=document.createElement('strong'),time=document.createElement('time');
   name.textContent=event.name;time.textContent=Math.floor(event.start)+'秒';
   line.append(name,time,document.createElement('br'),event.detail);list.append(line);
  }
 }
 const incident=current?.id==='crash'&&city.time-current.start>=5.2;
 $('eventHint').textContent=incident?'救急車が到着。一車線の通行を止め、現場を確認しています。':current?current.detail:city.history.length?'ふたたび、いつもどおりの交差点。':'いつもどおりの交差点。しばらく眺めると何かが起きます。';
}
function renderNow(){dirty=true;updateUi(true);if(paused||!viewVisible)draw()}
function syncPause(){
 $('pause').setAttribute('aria-pressed',String(paused));$('pause').textContent=paused?'再生':'一時停止';last=0;renderNow();
}
$('pause').addEventListener('click',()=>{paused=!paused;syncPause();startFrame()});
$('speed').addEventListener('click',()=>{speed=speed===1?2:1;$('speed').textContent=speed+'×';$('speed').setAttribute('aria-label','再生速度 '+speed+'倍。切り替える')});
connectObservationWatch($('shibuyaApp'));
document.querySelectorAll('[data-light-choice]').forEach(b=>b.addEventListener('click',()=>{
 light=b.dataset.lightChoice;document.documentElement.dataset.light=light;
 document.querySelectorAll('[data-light-choice]').forEach(e=>e.setAttribute('aria-pressed',String(e===b)));renderNow();
}));
$('density').addEventListener('change',e=>{city.density=Number(e.target.value)});
for(const event of EVENTS){
 const option=document.createElement('option');
 option.value=event.id;option.textContent=event.name;$('eventChoice').append(option);
}
$('eventNext').addEventListener('click',()=>{
 const event=city.trigger($('eventChoice').value||undefined);
 renderNow();
 if(!event)$('eventHint').textContent='いまは安全に再現できる車線がありません。車が流れてから試してください。';
});
function followPerson(tourist=false){
 const visible=new Set(hit.map(h=>h.id));
 const people=city.humans.filter(p=>visible.has(p.id)&&(!tourist||p.role.startsWith('観光客')));
 const rest=people.filter(p=>p.id!==following);
 const picked=rest.find(p=>p.state==='cross')??rest[0]??people[0];
 if(picked){following=picked.id;renderNow();$('personDetail').scrollIntoView({block:'nearest'})}
}
$('follow').addEventListener('click',()=>followPerson());
$('followTourist').addEventListener('click',()=>followPerson(true));
$('detailView').addEventListener('click',()=>{
 detail=!detail;
 const button=$('detailView');button.setAttribute('aria-pressed',String(detail));
 button.textContent=detail?'全景に戻す':'寄りで見る';
 fit();renderNow();startFrame();
});
$('unfollow').addEventListener('click',()=>{following=null;renderNow()});
cv.addEventListener('click',e=>{
 const id=pickVisiblePerson(drawnSnapshot,cv.getBoundingClientRect(),e,matchMedia('(pointer: coarse)').matches,new Set(city.humans.map(p=>p.id)));
 if(id!==null){following=id;renderNow()}
});
let raf=0, idleTimer=0;
function startFrame(){
 if(raf||idleTimer||document.hidden||paused&&!dirty)return;
 if(viewVisible||paused)raf=requestAnimationFrame(frame);
 else idleTimer=setTimeout(()=>{idleTimer=0;frame(performance.now())},200);
}
function frame(now){
 raf=0;
 if(document.hidden)return;
 if(!paused){
  if(last)city.step(Math.min(1,(now-last)/1000)*speed);
  last=now;
  if(viewVisible&&(dirty||now-paintedAt>=1000/33)){draw();dirty=false;paintedAt=now}
  updateUi();
 }
 else if(dirty){draw();dirty=false;last=0}
 startFrame();
}
document.addEventListener('visibilitychange',()=>{last=0;clearTimeout(idleTimer);idleTimer=0;startFrame()});
if('IntersectionObserver' in window)new IntersectionObserver(entries=>{viewVisible=entries[0].isIntersecting;clearTimeout(idleTimer);idleTimer=0;startFrame()}).observe(cv);
if('ResizeObserver' in window)new ResizeObserver(fit).observe(cv);
else window.addEventListener('resize',fit);
fit();syncPause();startFrame();
