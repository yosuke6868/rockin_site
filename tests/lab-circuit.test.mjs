import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

function verifyLab(script,assert){
 let checks=0;function check(v,msg){checks++;assert(v,msg)}
 class El{
  constructor(){this.children=[];this.dataset={};this.style={};this.hidden=false;this.disabled=false;this.textContent='';this.attrs={};this.classes=new Set();this.classList={add:x=>this.classes.add(x),remove:x=>this.classes.delete(x)}}
  append(...els){this.children.push(...els)} replaceChildren(...els){this.children=els} setAttribute(k,v){this.attrs[k]=v} addEventListener(k,fn){this['on'+k]=fn} focus(){this.focused=true}
 }
 const ids=Object.fromEntries([...script.matchAll(/\$\('([^']+)'\)/g)].map(x=>[x[1],new El()]));
 for(const m of ['reaction','color','memory','aim'])ids[m+'Area']=new El();
 const tabs=['reaction','color','memory','aim'].map(mode=>Object.assign(new El(),{dataset:{mode}}));
 const store=new Map(),listeners={};let confirm=true,clock=Date.UTC(2026,11,5,2),elapsed=1000,nextId=0;
 const doc={getElementById:id=>ids[id],createElement:()=>new El(),querySelectorAll:s=>s==='[data-mode]'?tabs:[],addEventListener:(k,fn)=>listeners[k]=fn,hidden:false};
 const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 const win={confirm:()=>confirm,addEventListener:(k,fn)=>listeners[k]=fn};
 const FakeDate=class extends Date{static now(){return clock}};
 const api=new Function('document','window','localStorage','performance','setTimeout','clearTimeout','requestAnimationFrame','Date',script+`
 return {circuitDay,cleanCircuits,circuitRecord,circuitAdvance,circuitCompare,circuitWeek,newCircuit,record,select,read:()=>({mode,phase,circuitRun,circuits,circuitJustFinished}),setPhase:v=>phase=v,react,prepReaction:()=>{phase='ready';times=[200,210,220,230];started=performance.now()-240},getTarget:()=>target,prepMemory:()=>{phase='recall';length=7;entered=6;sequence=[0,0,0,0,0,0,0]},getAim:()=>aimCurrent};
 `)(doc,win,storage,{now:()=>elapsed+=10},()=>++nextId,()=>{},()=>{},FakeDate);
 check(ids.circuitProgress.value===0,'idle');check(!tabs[0].disabled,'free modes');
 api.record(240);check(api.read().circuits.length===0,'individual result not circuit');
 api.setPhase('wait');confirm=false;ids.circuitBegin.onclick();check(!api.read().circuitRun,'begin confirm cancel');
 confirm=true;ids.circuitBegin.onclick();check(api.read().mode==='reaction'&&tabs.every(b=>b.disabled),'begin');
 tabs[2].onclick();check(api.read().mode==='reaction','mode lock');ids.circuitNext.onclick();check(api.read().mode==='reaction','cannot skip');
 api.prepReaction();api.react();check(ids.circuitProgress.value===1&&ids.start.disabled,'real reaction finish');
 api.record(200);check(ids.circuitProgress.value===1,'duplicate rejected');ids.start.onclick();check(api.read().phase==='idle','restart disabled');
 ids.circuitNext.onclick();check(api.read().mode==='color'&&!ids.start.disabled,'next color');
 ids.start.onclick();for(let i=0;i<10;i++)ids.colors.children[api.getTarget()].onclick();
 check(ids.circuitProgress.value===2,'real color finish');ids.circuitNext.onclick();
 ids.start.onclick();api.prepMemory();ids.memoryGrid.children[0].onclick();check(ids.circuitProgress.value===3,'real memory finish');
 ids.circuitNext.onclick();ids.start.onclick();for(let i=0;i<12;i++)ids.aimGrid.children[api.getAim()].onclick();
 check(ids.circuitProgress.value===4&&!api.read().circuitRun&&tabs.every(b=>!b.disabled),'real aim finish');
 check(api.read().circuits.length===1&&api.read().circuits[0].values.color===10&&api.read().circuits[0].values.memory===7,'saved actual results');
 check(JSON.parse(store.get('mentor-lab-circuit-v1')).length===1,'persist');
 check(ids.circuitResults.children.length===4&&ids.circuitDays.children.length===7,'summary and calendar');
 ids.circuitBegin.onclick();api.record(220);ids.circuitNext.onclick();confirm=false;ids.circuitCancel.onclick();check(!!api.read().circuitRun,'cancel rejected');
 doc.hidden=true;api.setPhase('answer');listeners.visibilitychange();check(api.read().phase==='idle'&&api.read().circuitRun.index===1,'visibility preserves circuit');
 confirm=true;ids.circuitCancel.onclick();check(!api.read().circuitRun&&api.read().circuits.length===1,'cancel keeps completed');
 ids.circuitBegin.onclick();for(const v of [210,8,5,2000]){api.record(v);ids.circuitNext.onclick()}check(api.read().circuits.length===2,'second run');
 check(api.circuitCompare('reaction',200,240)==='40 ms短縮','reaction comparison');
 check(api.circuitCompare('aim',2200,2000)==='0.20秒増加','aim comparison');check(api.circuitCompare('memory',4,5)==='1個減少','memory comparison');check(api.circuitCompare('color',8,8)==='前回と同じ','tie');
 check(api.circuitDay(Date.UTC(2026,11,4,14,59))==='2026-12-04'&&api.circuitDay(Date.UTC(2026,11,4,15))==='2026-12-05','JST boundary');
 const valid={at:clock,values:{reaction:220,color:8,memory:5,aim:2500}};
 check(api.cleanCircuits([null,{...valid,values:{...valid.values,color:11}},valid]).length===1,'malformed storage');
 check(api.cleanCircuits(Array(45).fill(valid)).length===30,'storage bound');
 check(api.circuitWeek([valid,valid],clock).filter(d=>d.done).length===1,'unique days');
 const run=api.newCircuit();check(api.circuitRecord(run,'aim',2000)===null,'wrong order');check(api.circuitRecord(run,'reaction',NaN)===null,'invalid');
 check(api.circuitRecord(run,'reaction',220)==='next'&&api.circuitAdvance(run),'advance model');check(!api.circuitAdvance(run),'double advance');
 return checks;
}

test('four-discipline circuit through actual lab script',()=>{const html=readFileSync(new URL('../lab.html',import.meta.url),'utf8');const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];verifyLab(script,(v,msg)=>assert.ok(v,msg));});
