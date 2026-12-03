import {byId} from './sim-lab-catalog.mjs';
import {bus,pushback,balloon,snow,crane} from './sim-lab-motion.mjs';
import {lock,tram,bags,scope,greenhouse} from './sim-lab-operations.mjs';
const MODELS={bus,pushback,balloon,snow,crane,lock,tram,bags,scope,greenhouse};
export const STUDIO_RECORDS='mentor-desk:studio:v1';
const modelFor=s=>MODELS[s.id];
export function createStudioRun(id,hard=false){
 if(!byId(id))throw new RangeError('Unknown studio experience');
 return {id,hard:Boolean(hard),phase:'ready',time:0,result:null,notice:'',noticeUntil:0,...MODELS[id].make(hard)};
}
export function startStudio(s){if(s.phase==='ready')s.phase='running';}
export function useControl(s,id){
 if(s.phase==='running'&&byId(s.id).groups.some(g=>g.items.some(c=>c.id===id&&!c.hold)))modelFor(s).use(s,id);
}
export function tickStudio(s,elapsed,held=new Set()){
 if(s.phase!=='running'||!(elapsed>0)||!Number.isFinite(elapsed))return;
 const dt=Math.min(elapsed,.25);
 const n=Math.ceil(dt*36);
 for(let i=0;i<n&&s.phase==='running';i++){
  s.time+=dt/n;modelFor(s).tick(s,dt/n,held);
 }
}
export function studioHud(s){return modelFor(s).hud(s);}
export const controlActive=(s,k)=>Boolean(modelFor(s).active?.(s,k));
const key=(id,hard)=>id+'/'+(hard?'expert':'normal');
export function studioBest(records,id,hard){return records[key(id,hard)]??null}
export function readStudioRecords(value){
 const result={};if(!value||typeof value!=='object')return result;
 for(const [k,v] of Object.entries(value)){
  const [id,mode,...rest]=k.split('/');
  if(rest.length||!byId(id)||!['normal','expert'].includes(mode)||!Number.isInteger(v?.score)||v.score<0||v.score>100||!Number.isFinite(v.time)||v.time<0)continue;
  result[k]={score:v.score,time:v.time};
 }
 return result;
}
export function saveStudioRecord(records,s){
 if(s.phase!=='done'||!s.result?.success)return false;
 const k=key(s.id,s.hard),prev=records[k],{score,time}=s.result;
 if(prev&&(prev.score>score||prev.score===score&&prev.time<=time))return false;
 records[k]={score,time};return true;
}
