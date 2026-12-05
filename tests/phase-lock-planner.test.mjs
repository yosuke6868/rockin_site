import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STAGES, STORAGE_KEY, move, outcome, restore, bindBoardSwipe, PLAN_LIMIT, projectPlan, startRun, transition, compileStage} from '../phase-lock.mjs';

function shortest(stage){
 const first=startRun(stage), key=s=>[s.a,s.b,s.phase,s.link,s.pulsesLeft].join('/');
 const seen=new Set([key(first)]), q=[[first,'']];
 for(let i=0;i<q.length;i++){
  const [s,path]=q[i];if(outcome(stage,s)==='clear')return path;
  for(let a=0;a<5;a++){
   const n=move(stage,s,a), k=key(n);
   if(!seen.has(k)){seen.add(k);q.push([n,path+a])}
  }
 }
 throw Error('No path: '+stage.id);
}
test('all four original shortest paths are unchanged; chunked drafts equal replay',()=>{
 for(const stage of STAGES){
  const path=shortest(stage);assert.equal(path.length,stage.par);
  const expected=restore(stage,path);
  let s=startRun(stage), all=[s];
  for(let i=0;i<path.length;i+=PLAN_LIMIT){
   Object.freeze(s);
   const plan=projectPlan(stage,s,Array.from(path.slice(i,i+PLAN_LIMIT),Number));
   assert.ok(plan);assert.equal(plan.snapshots.length,Math.min(PLAN_LIMIT,path.length-i));
   all.push(...plan.snapshots);s=plan.end;
  }
  assert.deepEqual(all,expected.history);assert.equal(outcome(stage,s),'clear');
  assert.equal(projectPlan(stage,s,[0]),null);
 }
});
test('every legal move and draft prefix from deterministic walks matches direct replay',()=>{
 for(const stage of STAGES){
  for(let seed=1;seed<=40;seed++){
   let random=seed,s=startRun(stage);
   for(let round=0;round<8&&outcome(stage,s)==='playing';round++){
    const actions=[], states=[];let current=s;Object.freeze(s);
    for(let i=0;i<PLAN_LIMIT&&outcome(stage,current)==='playing';i++){
     const legal=[0,1,2,3,4].filter(a=>move(stage,current,a)!==current);
     if(!legal.length)break;
     random=(Math.imul(random,1664525)+1013904223)>>>0;
     const a=legal[random%legal.length];actions.push(a);current=move(stage,current,a);states.push(current);
     const plan=projectPlan(stage,s,actions);
     assert.deepEqual(plan.snapshots,states);assert.equal(plan.end.turns,s.turns+actions.length);
     assert.equal(projectPlan(stage,s,actions.slice(0,-1)).end.turns,s.turns+actions.length-1);
    }
    s=current;
   }
  }
 }
});
test('invalid, over-limit, blocked, depleted, and terminal drafts are atomic',()=>{
 const s=STAGES[3], first=Object.freeze(startRun(s));
 for(const bad of [null,{},'4',Array(13).fill(4),[9],['4'],[4,4]])assert.equal(projectPlan(s,first,bad),null);
 assert.equal(first.pulsesLeft,1);
 assert.equal(projectPlan(s,first,[4]).end.pulsesLeft,0);
 assert.equal(projectPlan(s,first,[]).end,first);
 assert.equal(projectPlan(STAGES[0],startRun(STAGES[0]),[4]),null);
 const tiny=compileStage({maps:[['S.1'],['1.S']],links:1,budget:1});
 const start=startRun(tiny);
 assert.equal(projectPlan(tiny,start,[3]),null);
 assert.equal(outcome(tiny,projectPlan(tiny,start,[1]).end),'out');
 assert.equal(projectPlan(tiny,start,[1,1]),null);
});

function fixture(html,source,selected='mirror'){
 class El{
  constructor(){this.dataset={};this.style={setProperty(){}};this.attrs=new Set();this.children=[];this.listeners={};this.checked=false;this.disabled=false;this.hidden=false;this.value=0;this.textContent=''}
  toggleAttribute(k,on){if(on)this.attrs.add(k);else this.attrs.delete(k)}
  setAttribute(k,v){this[k]=v}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=children}
  querySelector(tag){return this.children.find(x=>x.tag===tag)}
  addEventListener(t,f){(this.listeners[t]??=[]).push(f)}
  emit(t,e={}){for(const f of this.listeners[t]??[])f(e)}
  click(){if(!this.disabled&&!this.hidden)this.emit('click')}
  focus(){}
 }
 const ids=Object.fromEntries(Array.from(html.matchAll(/id="(phase-[^"]+)"/g),m=>[m[1].slice(6),new El()]));
 const actions=Array.from({length:5},(_,i)=>{const e=i===4?ids.pulse:new El();e.dataset.action=String(i);return e});
 const play=new El();play.querySelectorAll=()=>actions;
 const doc={getElementById:id=>ids[id.slice(6)],querySelector:()=>play,createElement:tag=>Object.assign(new El(),{tag})};
 const root=new El();root.confirm=()=>true;root.history={replaceState(){}};
 const storage={writes:0,value:null,getItem(){return this.value},setItem(k,v){this.writes++;this.value=v}};
 const location={href:'https://local.example/phase-lock?stage='+selected,search:'?stage='+selected};
 const stripped=source.replace(/^import[^\n]+\n/,'');
 new Function('STAGES','STORAGE_KEY','move','outcome','restore','bindBoardSwipe','PLAN_LIMIT','projectPlan','document','window','localStorage','location','URL','URLSearchParams',stripped)(STAGES,STORAGE_KEY,move,outcome,restore,(board,toggle,fn)=>bindBoardSwipe(board,toggle,fn,root),PLAN_LIMIT,projectPlan,doc,root,storage,location,URL,URLSearchParams);
 return {ids,actions,storage,root,play};
}
test('real client event handlers: draft, discard, batch commit, undo, history, persistence',()=>{
 const html=readFileSync(new URL('../phase-lock.html',import.meta.url),'utf8');
 const source=readFileSync(new URL('../phase-lock-client.js',import.meta.url),'utf8');
 for(const stage of STAGES){
  const {ids,actions,storage}=fixture(html,source,stage.id);
  const saved=()=>JSON.parse(storage.value).stages[stage.id];
  const toggle=()=>{ids.plan.checked=!ids.plan.checked;ids.plan.emit('change')};
  const path=shortest(stage), chunk=path.slice(0,PLAN_LIMIT), initial=storage.writes;
  assert.equal(ids.planner.hidden,true);toggle();assert.equal(ids.planner.hidden,false);
  for(const dir of chunk)actions[Number(dir)].click();
  assert.equal(ids['plan-steps'].children.length,chunk.length);
  assert.equal(ids.left.textContent,stage.budget);
  assert.equal(ids['plan-left'].textContent,stage.budget-chunk.length);
  assert.equal(storage.writes,initial);assert.equal(saved().moves,'');
  ids['plan-drop'].click();assert.equal(ids['plan-steps'].children.length,chunk.length-1);
  ids['plan-clear'].click();assert.equal(ids['plan-steps'].children.length,0);
  assert.equal(ids.commit.disabled,true);
  for(const dir of chunk)actions[Number(dir)].click();
  ids.commit.click();assert.equal(storage.writes,initial+1);
  assert.equal(saved().moves,chunk);assert.equal(ids.left.textContent,stage.budget-chunk.length);
  assert.equal(ids['plan-steps'].children.length,0);
  ids.undo.click();assert.equal(saved().moves,chunk.slice(0,-1));
  ids.history.value=0;ids.history.emit('input');assert.equal(ids.live.hidden,false);
  ids.live.click();assert.equal(ids.live.hidden,true);
  assert.equal(saved().moves,chunk.slice(0,-1));
  if(!ids.plan.disabled&&ids.plan.checked)toggle();
  actions[Number(chunk.at(-1))].click();assert.equal(saved().moves,chunk);
  if(chunk.length===path.length)assert.equal(saved().best,stage.par);
 }
});
test('real client: only one pulse, rejected action, switch clears draft, and complete every stage in batches',()=>{
 const html=readFileSync(new URL('../phase-lock.html',import.meta.url),'utf8');
 const source=readFileSync(new URL('../phase-lock-client.js',import.meta.url),'utf8');
 const x=fixture(html,source,'singularity');x.ids.plan.checked=true;x.ids.plan.emit('change');
 x.actions[4].click();assert.equal(x.actions[4].disabled,true);
 x.actions[4].emit('click');assert.equal(x.ids['plan-steps'].children.length,1);
 x.ids.stages.children[0].click();assert.equal(x.ids['plan-steps'].children.length,0);
 assert.equal(JSON.parse(x.storage.value).stages.singularity.moves,'');
 for(const stage of STAGES){
  const {ids,actions,storage}=fixture(html,source,stage.id);
  ids.plan.checked=true;ids.plan.emit('change');
  const path=shortest(stage);
  for(let i=0;i<path.length;i+=PLAN_LIMIT){
   for(const dir of path.slice(i,i+PLAN_LIMIT))actions[Number(dir)].click();
   ids.commit.click();
  }
  const record=JSON.parse(storage.value).stages[stage.id];
  assert.equal(record.moves,path);assert.equal(record.best,stage.par);
  assert.equal(ids.status.dataset.kind,'clear');assert.equal(ids.planner.hidden,true);
 }
});
