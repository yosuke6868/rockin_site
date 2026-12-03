import {CAST,TOPICS,ACTIONS} from './shibuya-walk-npc-cast.mjs';
import {nearbyNpc,phaseOf,setNpcPlan} from './shibuya-walk-world.mjs';

const modes={walk:'散歩を続ける',wait:'少し立ち止まる',watch:'交差点を眺める'};
const actions=new Set(ACTIONS);

export function createNpcUI({read,stopMovement}){
 const get=id=>document.getElementById(id);
 const dialog=get('npcDialog'),button=get('npcTalk'),closeButton=get('npcClose'),name=get('npcName'),role=get('npcRole'),
       line=get('npcLine'),mode=get('npcMode'),topics=get('npcTopics'),form=get('npcForm'),text=get('npcText');
 const met=new Set();
 let talking=null,target=null,pending=null,lastDecision=null;
 for(const [topic,label] of Object.entries(TOPICS)){
  const control=document.createElement('button');
  control.type='button';control.textContent=label;control.dataset.topic=topic;
  control.addEventListener('click',()=>reply({topic}));topics.append(control);
 }
 const controls=[...topics.querySelectorAll('button'),...form.querySelectorAll('input,button')];
 const busy=value=>{controls.forEach(control=>{control.disabled=value});form.setAttribute('aria-busy',String(value))};
 function update(){
  const {player,traffic,ready}=read();
  if(talking&&(!dialog.open||!ready||!nearbyNpc(player,traffic,talking)))close();
  target=ready?nearbyNpc(player,traffic):null;
  button.hidden=!target;button.disabled=!ready;
  if(target){
   const label=CAST[target.npcId].name+'と話す';
   if(button.textContent!==label)button.textContent=label;
  }
 }
 function close(){
  if(pending){pending.abort();pending=null}
  if(talking){
   talking.npcTalk=false;
   if(lastDecision)setNpcPlan(talking,lastDecision,read().traffic.time);
   talking=null;
  }
  lastDecision=null;
  if(dialog.open)dialog.close();
  busy(false);
 }
 button.addEventListener('click',()=>{
  const {player,traffic}=read();
  const actor=nearbyNpc(player,traffic,target);
  if(!actor||dialog.open)return;
  const npc=CAST[actor.npcId];
  dialog.showModal();stopMovement();talking=actor;actor.npcTalk=true;
  name.textContent=npc.name;role.textContent=npc.role;
  line.textContent=met.has(actor.npcId)?'あ、また会ったね。':npc.lines.hello;
  mode.textContent='';text.value='';
 });
 closeButton.addEventListener('click',close);
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
 dialog.addEventListener('close',()=>{if(!dialog.open)close()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close()});
 window.addEventListener('pagehide',close);
 form.addEventListener('submit',e=>{
  e.preventDefault();
  const value=text.value.replace(/[\u0000-\u001f<>]/g,'').trim();
  if(value){text.value='';reply({text:value})}
 });
 async function reply(words){
  if(!talking||pending)return;
  const actor=talking,npc=CAST[actor.npcId],npcId=actor.npcId;
  const {light,traffic}=read(), controller=new AbortController();
  pending=controller;busy(true);mode.textContent='考え中…';
  const fallback={line:npc.lines[words.topic??'other'],action:npc.action,source:'local'};
  let answer=fallback;
  const timer=setTimeout(()=>controller.abort(),5500);
  try{
   const response=await fetch('/api/shibuya/npc',{
    method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,
    body:JSON.stringify({npc:npcId,light,walk:phaseOf(traffic).walk,closed:traffic.roadblocks.length>0,met:met.has(npcId),...words}),
   });
   if(response.ok){
    const result=await response.json();
    if(typeof result.line==='string'&&result.line.length<=80&&actions.has(result.action))answer=result;
   }
  }catch{}finally{clearTimeout(timer)}
  if(pending!==controller||talking!==actor||!dialog.open)return;
  pending=null;busy(false);met.add(npcId);lastDecision=answer.action;
  line.textContent=answer.line;
  mode.textContent=(answer.source==='ai'?'AI会話':'街の会話')+' · 会話のあと、'+modes[answer.action];
 }
 return {update,close,isOpen:()=>dialog.open};
}
