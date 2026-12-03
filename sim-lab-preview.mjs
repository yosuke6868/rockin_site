import {byId,CATEGORIES} from './sim-lab-catalog.mjs';
import {createStudioRun} from './sim-lab-model.mjs';
import {studioRenderer} from './sim-lab-render.mjs';
export function studioPreview(id,t=0){
 const a=createStudioRun(id);
 a.time=17+t;
 switch(id){
  case 'bus':Object.assign(a,{x:57+t*.72,v:7.5});break;
  case 'pushback':Object.assign(a,{z:16-t*.49,h:-.07,plane:.10,v:-2});break;
  case 'balloon':Object.assign(a,{x:1.5+t*.09,z:62+t*.77,y:38+Math.sin(t*.52)*2});break;
  case 'snow':Object.assign(a,{x:5,y:3,px:5,py:3,head:'right'});for(const x of [1,2,3,4,5])a.cleared[x+',3']=true;break;
  case 'crane':Object.assign(a,{x:61+Math.sin(t*.42)*12,y:36,loaded:true,index:1,spin:Math.sin(t*1.2)*.085});break;
  case 'lock':Object.assign(a,{water:.52,valve:'high',stage:'inside'});break;
  case 'tram':Object.assign(a.trains[0],{stage:'hold',lane:0});Object.assign(a.trains[1],{stage:'enter',lane:1,u:.52+Math.sin(t*.77)*.36});break;
  case 'bags':for(let i=0;i<4;i++)Object.assign(a.items[i],{p:[.17,.40,.66,.86][i],branch:i===3?0:null});a.select=(Math.floor(t*.23)+1)%3;break;
  case 'scope':Object.assign(a,{x:.19+Math.sin(t*.3)*.065,y:-.10,focus:.43});break;
  case 'greenhouse':for(const [i,b] of a.beds.entries()){b.growth=.51+i*.15;b.water=.56+i*.05}break;
 }
 return a;
}
export function fillThumbnail(canvas,id){studioRenderer(canvas)?.(studioPreview(id,2))}
export function mountMarquee(canvas,{ids,title,category,host,buttons=[],initial=0}){
 const paint=studioRenderer(canvas);
 if(!paint)return;
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 let index=initial,start=performance.now(),lastDraw=0,visible=false,id=0,lastShown=-1,hold=false;
 function update(i){
  index=(i+ids.length)%ids.length;start=performance.now();lastShown=-1;
  frame(start,true);
 }
 function frame(now,forced=false){
  if(!forced)id=0;
  const enabled=!motion.matches&&!document.hidden&&document.documentElement.dataset.motion!=='off';
  const manual=host.contains(document.activeElement)||hold;
  if(enabled&&!manual&&now-start>7900){index=(index+1)%ids.length;start=now;lastShown=-1}
  const entry=byId(ids[index]);
  if(lastShown!==index){
   title.textContent=entry.title;category.textContent=CATEGORIES[entry.category];
   host.style.setProperty('--preview-tone',entry.color);
   for(const [i,b] of buttons.entries())b.setAttribute('aria-pressed',String(i===index));
   lastShown=index;
  }
  if(forced||(visible&&enabled&&now-lastDraw>=120)){
   paint(studioPreview(ids[index],enabled?Math.max(0,Math.min(8,(now-start)/1000)):0));lastDraw=now;
  }
  if(visible&&enabled&&!id)id=requestAnimationFrame(frame);
 }
 const wake=()=>{if(!id)id=requestAnimationFrame(frame)};
 for(const [i,b] of buttons.entries())b.addEventListener('click',()=>update(i));
 host.addEventListener('pointerenter',()=>{hold=true});
 host.addEventListener('pointerleave',()=>{hold=false;start=performance.now();wake()});
 if('IntersectionObserver'in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){start=performance.now();frame(start,true)}}).observe(host);
 else visible=true;
 motion.addEventListener?.('change',()=>frame(performance.now(),true));
 document.querySelector('#motionToggle')?.addEventListener('change',()=>frame(performance.now(),true));
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake()});
 frame(start,true);
}
