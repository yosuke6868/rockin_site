import {SIMS,byId,CATEGORIES,LEGACY} from '/sim-lab-catalog.mjs';
import {createStudioRun,startStudio,tickStudio,useControl,studioHud,controlActive,STUDIO_RECORDS,readStudioRecords,saveStudioRecord,studioBest} from '/sim-lab-model.mjs';
import {formatTime} from '/sim-lab-common.mjs';
import {studioRenderer} from '/sim-lab-render.mjs';
import {fillThumbnail,mountMarquee} from '/sim-lab-preview.mjs';
import {createDrawClock} from '/flight-performance.mjs';

const $=key=>document.getElementById(key);
const url=id=>'/simulators/'+id;
const spec=byId(location.pathname.split('/').filter(Boolean)[1]);
let records={};
try{records=readStudioRecords(JSON.parse(localStorage.getItem(STUDIO_RECORDS)||'{}'))}catch{}
const set=(id,v)=>{const n=$(id),t=String(v);if(n.textContent!==t)n.textContent=t};
const press=(n,v)=>{const k=String(v);if(n.getAttribute('aria-pressed')!==k)n.setAttribute('aria-pressed',k)};
const node=(tag,cls,text)=>{
 const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;
};
const list=(pairs)=>{
 const f=document.createDocumentFragment();
 for(const [k,v] of pairs){const item=node('div');item.append(node('dt',null,k),node('dd',null,v));f.append(item)}
 return f;
};
if(spec)play(spec);else collection();

function collection(){
 const mount=$('catalog'),nav=$('categoryLinks'),canvases=[];
 const intro={
  drive:'自分でハンドルや計器を操る。',
  operate:'ゲートや信号を切り替え、街の仕事を回す。',
  play:'ルールは短く。いい記録を狙うと奥が深い。',
  study:'星の動きや植物の変化を眺め、手を入れる。',
 };
 for(const [id,name] of Object.entries(CATEGORIES)){
  const a=node('a',null,name);a.href='#'+id;nav.append(a);
  const s=node('section','shelf');s.id=id;s.setAttribute('aria-labelledby',id+'-shelf');
  const h=node('div','shelf-title'),label=node('h3',null,name);label.id=id+'-shelf';h.append(label,node('p',null,intro[id]));
  const m=node('div','studio-grid');
  for(const entry of SIMS.filter(x=>x.category===id)){
   const c=node('a','studio-tile');c.href=url(entry.id);c.style.setProperty('--tone',entry.color);c.style.setProperty('--tint',entry.dark);
   const f=node('figure'),art=node('canvas');art.width=520;art.height=275;art.setAttribute('aria-hidden','true');
   f.append(art,node('span',null,'NEW'));
   const caption=node('div','tile-copy'),best=studioBest(records,entry.id,false);
   caption.append(node('small',null,best?'自己ベスト '+best.score+'点':entry.spot),node('strong',null,entry.title),node('p',null,entry.goal));
   c.append(f,caption);m.append(c);canvases.push({art,id:entry.id});
  }
  s.append(h,m);
  if(id==='drive'){
   const legacy=node('div','legacy');
   for(const item of LEGACY){
    const a=node('a');a.href=item.href;a.style.setProperty('--tone',item.color);
    a.append(node('small',null,item.en),node('strong',null,item.title),node('span',null,item.info));legacy.append(a);
   }
   s.append(legacy);
  }
  mount.append(s);
 }
 if('IntersectionObserver' in window){
  const titles=new Map(canvases.map(e=>[e.art,e.id]));
  const observer=new IntersectionObserver(entries=>{
   for(const e of entries)if(e.isIntersecting){observer.unobserve(e.target);fillThumbnail(e.target,titles.get(e.target))};
  },{rootMargin:'170px'});
  for(const item of canvases)observer.observe(item.art);
 }else for(const item of canvases)fillThumbnail(item.art,item.id);
 mountMarquee($('cover'),{ids:['crane','balloon','scope','lock'],title:$('coverTitle'),category:$('coverCategory'),host:document.querySelector('.hero-view')});
 const anchor=location.hash.slice(1);
 if(CATEGORIES[anchor])requestAnimationFrame(()=>$(anchor)?.scrollIntoView());
}

function play(entry){
 $('collection').hidden=true;$('routeLoading').hidden=true;$('playStage').hidden=false;
 $('studio').style.setProperty('--tone',entry.color);$('studio').style.setProperty('--tint',entry.dark);
 document.title=entry.title+' | Mentor Desk';
 set('playTitle',entry.title);set('playGoal',entry.goal);set('playTag',CATEGORIES[entry.category]+' · '+entry.en);
 $('back').href='/simulators#'+entry.category;
 set('stageBrief',entry.goal);set('instruction',entry.note);set('expertNote','上級 · '+entry.expert);
 const next=SIMS[(SIMS.findIndex(x=>x.id===entry.id)+1)%SIMS.length];
 $('next').href=url(next.id);set('next','次は '+next.title);
 const stage=$('stage'),view=studioRenderer(stage),clock=createDrawClock();
 stage.setAttribute('aria-label',entry.title+'の現在の様子');
 const pointer=new Map(),keySet=new Set(),pulses=new Map(),bindings=new Map(),buttons=new Map(),active=new Set();
 const toggles=new Set(['plow','high','low','fill','drain','branch0','branch1','red','gold','mint','track','fan','shade','heat']);
 let run=createStudioRun(entry.id),paused=false,dirty=true,raf=0,last=0,lastUI=-Infinity,shown=false,onstage=true;
 const drive=()=>run.phase==='running'&&!paused;
 const mapsNames={ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Space:'スペース'};
 const all=[];
 for(const group of entry.groups){
  const panel=node('div','control-group'),line=node('div');
  panel.dataset.wide=String(group.items.length>2);panel.setAttribute('role','group');panel.setAttribute('aria-label',group.label);
  panel.append(node('p',null,group.label));
  line.style.setProperty('--buttons',group.items.length);
  for(const c of group.items){
   const b=node('button',null,c.label);b.type='button';
   if(c.hold||toggles.has(c.id))b.setAttribute('aria-pressed','false');
   bindings.set(c.key,c);buttons.set(c.id,{element:b,hold:c.hold});
   all.push((mapsNames[c.key]??c.key.toUpperCase())+' '+c.label);
   if(c.hold){
    b.addEventListener('pointerdown',e=>{
     if(!drive()||e.pointerType==='mouse'&&e.button!==0)return;
     e.preventDefault();pointer.set(e.pointerId,c.id);
     try{b.setPointerCapture(e.pointerId)}catch{}
     changed();
    });
    const clear=e=>{if(pointer.delete(e.pointerId))changed()};
    for(const n of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,clear);
    b.addEventListener('contextmenu',e=>e.preventDefault());
    b.addEventListener('click',e=>{if(e.detail===0&&drive()){pulses.set(c.id,run.time+.255);changed()}});
   }else b.addEventListener('click',()=>command(c.id));
   line.append(b);
  }
  panel.append(line);$('controls').append(panel);
 }
 set('keyboardNote','キー操作　'+all.join('　')+'　P 一時停止');
 const meters=Array.from({length:3},()=>{
  const d=node('div'),term=node('dt'),value=node('dd'),number=node('span'),unit=node('small');
  value.append(number,unit);d.append(term,value);$('meters').append(d);return [term,number,unit];
 });
 function showResult(){
  if(shown||!run.result)return;
  shown=true;clear();
  const r=run.result,better=saveStudioRecord(records,run);
  let stored=better;
  if(better)try{localStorage.setItem(STUDIO_RECORDS,JSON.stringify(records))}catch{stored=false}
  set('resultTitle',r.title);set('grade',r.grade);set('score',r.success?r.score+' / 100':'未達成');
  set('resultNote',formatTime(r.time)+' 経過'+(stored?' · 自己ベスト更新':better?' · 今回の記録はページ内のみ':''));
  $('resultDetails').replaceChildren(list(r.details));$('result').hidden=false;
  set('announce',r.title+(r.success?'。'+r.score+'点。':'。'));$('result').focus({preventScroll:false});
 }
 function tracked(){
  active.clear();
  for(const k of keySet)active.add(k);
  for(const k of pointer.values())active.add(k);
  for(const [k,n] of pulses)if(n>run.time)active.add(k);else pulses.delete(k);
  return active;
 }
 function sync(t){
  lastUI=t;const info=studioHud(run),{phase}=run;
  $('stageStart').hidden=phase!=='ready';
  document.querySelector('.machine').dataset.phase=paused?'paused':phase;
  set('phaseLabel',paused?'一時停止':phase==='ready'?'準備中':phase==='running'?'進行中':run.result?.success?'クリア':'終了');
  $('pause').disabled=phase!=='running';set('pause',paused?'再開':'一時停止');press($('pause'),paused);
  press($('normal'),!run.hard);press($('hard'),run.hard);
  set('stageBrief',run.hard?entry.expert:entry.goal);
  const note=run.noticeUntil>run.time&&run.notice;
  set('statusLine',paused?'一時停止中':phase==='done'?run.result.title:note||info.statusLine);
  $('statusLine').dataset.tone=note?run.noticeTone:'info';
  for(const [i,a] of meters.entries())for(const [j,n] of a.entries())if(n.textContent!==String(info.meters[i]?.[j]??''))n.textContent=info.meters[i]?.[j]??'';
  $('progress').value=info.progress*100;
  const current=tracked();
  for(const [k,b] of buttons){
   b.element.disabled=!drive();
   if(b.element.hasAttribute('aria-pressed'))press(b.element,b.hold?drive()&&current.has(k):controlActive(run,k));
  }
  const best=studioBest(records,run.id,run.hard);
  set('best',best?'自己ベスト '+best.score+'点 · '+formatTime(best.time):'まだ記録がありません');
 }
 function changed(){dirty=true;sync(performance.now());wake()}
 function clear(){pointer.clear();keySet.clear();pulses.clear();last=0}
 function reset(hard=run.hard,focus=false){
  clear();paused=false;run=createStudioRun(entry.id,hard);shown=false;
  clock.reset();$('result').hidden=true;changed();if(focus)$('begin').focus({preventScroll:true});
 }
 function command(k){if(drive()){useControl(run,k);showResult();changed()}}
 function pause(){if(run.phase==='running'){clear();paused=!paused;clock.reset();changed()}}
 $('begin').addEventListener('click',()=>{
  if(!view||run.phase!=='ready')return;
  startStudio(run);set('announce','開始しました');changed();
  stage.tabIndex=-1;stage.focus({preventScroll:true});
 });
 $('pause').addEventListener('click',pause);
 $('restart').addEventListener('click',()=>reset(undefined,true));$('retry').addEventListener('click',()=>reset(undefined,true));
 $('normal').addEventListener('click',()=>{if(run.hard)reset(false)});
 $('hard').addEventListener('click',()=>{if(!run.hard)reset(true)});
 const keyOf=e=>e.code==='Space'?'Space':e.key.length===1?e.key.toLowerCase():e.key;
 window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(keyOf(e)==='p'){if(!e.repeat)pause();return}
  const c=bindings.get(keyOf(e));if(!c||!drive())return;
  if(keyOf(e)==='Space'&&e.target instanceof HTMLButtonElement)return;
  e.preventDefault();
  if(c.hold){if(!keySet.has(c.id)){keySet.add(c.id);changed()}}
  else if(!e.repeat)command(c.id);
 });
 window.addEventListener('keyup',e=>{const c=bindings.get(keyOf(e));if(c&&keySet.delete(c.id))changed()});
 window.addEventListener('blur',()=>{if(drive()){clear();changed()}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&drive()){clear();paused=true;clock.reset()}changed()});
 function fit(){
  const b=stage.getBoundingClientRect();if(b.width<=0||b.height<=0)return;
  const dpr=Math.min(1.5,window.devicePixelRatio||1,1500/b.width,1000/b.height);
  stage.width=Math.round(b.width*dpr);stage.height=Math.round(b.height*dpr);changed();
 }
 function wake(){if(!raf&&!document.hidden&&(dirty||drive()))raf=requestAnimationFrame(frame)}
 function frame(now){
  raf=0;
  if(document.hidden)return;
  const moving=drive();
  if(moving){
   const dt=last?Math.min(.5,(now-last)*.001):1/60,current=tracked();
   tickStudio(run,Math.min(dt,.25),current);
   if(dt>.25)tickStudio(run,dt-.25,current);
   if(run.phase==='done'){showResult();dirty=true;lastUI=-Infinity}
  }
  last=drive()?now:0;
  if(now-lastUI>95)sync(now);
  if(onstage&&(dirty||moving)&&clock.take(now,dirty)){view?.(run);dirty=false}
  else if(dirty&&!onstage)dirty=false;
  wake();
 }
 if('ResizeObserver'in window)new ResizeObserver(fit).observe(stage);else window.addEventListener('resize',fit);
 if('IntersectionObserver'in window)new IntersectionObserver(e=>{onstage=e[0].isIntersecting;if(onstage)changed()}).observe(stage);
 if(!view){$('begin').disabled=true;set('announce','このブラウザでは描画できません')}
 reset();fit();
}
