import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as engine from './phase-lock.mjs';
function verify(engine,client,html){
 let count=0;const assert=(v,msg)=>{if(!v)throw Error(msg);count++};
 class E{constructor(){this.children=[];this.dataset={};this.attrs={};this.handlers={};this.style={setProperty(){}};this.textContent='';this.checked=false;this.hidden=false;this.disabled=false;this.value='0'}addEventListener(k,f){(this.handlers[k]??=[]).push(f)}fire(k){for(const f of this.handlers[k]??[])f({target:this})}append(...c){this.children.push(...c)}replaceChildren(...c){this.children=c}querySelector(){return this.children[1]}querySelectorAll(){return controls}setAttribute(k,v){this.attrs[k]=v}toggleAttribute(k,v){if(v)this.attrs[k]='';else delete this.attrs[k]}focus(){}}
 const ids=[...html.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);assert(ids.length===new Set(ids).size,'unique ids');
 for(const m of client.matchAll(/byId\('([^']+)'\)/g))assert(ids.includes('phase-'+m[1]),'missing id '+m[1]);
 const elems=Object.fromEntries(ids.map(id=>[id,new E()])),by=k=>elems['phase-'+k];
 const controls=[3,0,2,1,4].map(x=>{const e=x===4?by('pulse'):new E();e.dataset.action=String(x);return e});
 const play=new E(),doc={getElementById:k=>elems[k],querySelector:()=>play,createElement:()=>new E()};
 let raw=null,writes=0,confirm=true;const storage={getItem:()=>raw,setItem:(k,v)=>{raw=v;writes++}};
 const win=new E();win.history={replaceState(){}};win.confirm=()=>confirm;
 const loc={href:'https://test.invalid/phase-lock',search:''};
 class U{constructor(){this.searchParams={delete(){},set(){}}}}class P{get(){return null}}
 const runClient=new Function('engine','document','window','localStorage','location','URL','URLSearchParams',client.replace(/^import .*?;\n/,'const {STAGES, STORAGE_KEY, move, outcome, restore, bindBoardSwipe: originalBind}=engine;\nconst bindBoardSwipe=(b,t,fn)=>originalBind(b,t,fn,window);\n')+'\nreturn {state,requestAction,selectStage};');
 const app=runClient(engine,doc,win,storage,loc,U,P),first=engine.STAGES[0],snapshot=()=>JSON.stringify(app.state()),legal=()=>[0,1,2,3,4].find(d=>engine.move(first,app.state(),d)!==app.state());
 assert(by('campaign').textContent.startsWith('0/4'),'initial campaign');
 by('plan').checked=true;by('plan').fire('change');const initial=snapshot(),oldWrites=writes;
 app.requestAction(legal());assert(snapshot()===initial&&writes===oldWrites,'preview read only');assert(!by('commit').disabled,'legal commit');
 by('commit').fire('click');assert(app.state().turns===1&&writes===oldWrites+1,'commit');by('commit').fire('click');assert(app.state().turns===1,'double commit');
 by('plan').checked=false;by('plan').fire('change');app.requestAction(legal());assert(app.state().turns===2,'normal');
 const current=snapshot(),saved=raw;by('history').value='0';by('history').fire('input');assert(by('left').textContent===first.budget,'review display');assert(snapshot()===current&&raw===saved,'review read only');assert(controls.every(c=>c.disabled),'review disabled');
 app.requestAction(0);by('undo').fire('click');assert(snapshot()===current,'review guards');by('live').fire('click');assert(by('left').textContent===first.budget-2,'live');
 by('history').value='1';by('history').fire('input');confirm=false;by('branch').fire('click');assert(snapshot()===current,'cancel branch');confirm=true;by('branch').fire('click');assert(app.state().turns===1&&JSON.parse(raw).stages.mirror.moves.length===1,'branch');by('undo').fire('click');assert(app.state().turns===0,'undo');
 for(const spec of engine.STAGES){const queue=[{s:engine.startRun(spec),p:''}],seen=new Set();let solution=null;const key=s=>[s.a,s.b,s.phase,s.link,s.pulsesLeft].join(',');seen.add(key(queue[0].s));for(let i=0;i<queue.length;i++){const {s,p}=queue[i];if(engine.outcome(spec,s)==='clear'){solution=p;break}for(let d=0;d<5;d++){const n=engine.move(spec,s,d),k=key(n);if(n===s||seen.has(k))continue;seen.add(k);queue.push({s:n,p:p+d})}}assert(solution!==null&&solution.length===spec.par,'shortest '+spec.id);app.selectStage(spec);for(const d of solution)app.requestAction(Number(d));assert(engine.outcome(spec,app.state())==='clear','clear '+spec.id);assert(JSON.parse(raw).stages[spec.id].best===spec.par,'best '+spec.id);by('history').value='0';by('history').fire('input');by('branch').fire('click');assert(app.state().turns===0&&JSON.parse(raw).stages[spec.id].best===spec.par,'best retained '+spec.id)}
 assert(by('campaign').textContent.startsWith('4/4'),'campaign complete');return count;
}
test('planning, history branching and original stage regression',()=>{verify(engine,readFileSync(new URL('./phase-lock-client.js',import.meta.url),'utf8'),readFileSync(new URL('./phase-lock.html',import.meta.url),'utf8'))});
