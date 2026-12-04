import {readFileSync} from 'node:fs';
import {test} from 'node:test';
function verify(html){
 let checks=0;const check=(v,msg)=>{if(!v)throw Error(msg);checks++};
 const source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 function mount(seed={}){
  let now=0,id=0,queue=[],writes=0,confirm=true;
  const data=new Map(Object.entries(seed)),events={};
  function el(dataset={}){const classes=new Set,attrs={},listeners={};return {dataset,attrs,style:{},children:[],hidden:false,disabled:false,textContent:'',classList:{add:n=>classes.add(n),remove:n=>classes.delete(n),contains:n=>classes.has(n)},setAttribute(k,v){attrs[k]=v},append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},addEventListener(k,f){listeners[k]=f},fire(k,e){listeners[k]?.(e)},click(){if(!this.disabled)this.onclick?.()}}}
  const ids=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],el()])),tabs=[...html.matchAll(/data-mode="([^"]+)"/g)].map(m=>el({mode:m[1]}));
  const doc={hidden:false,getElementById:k=>ids[k],createElement:()=>el(),querySelectorAll:s=>s==='[data-mode]'?tabs:s==='.lit'?ids.memoryGrid.children.filter(b=>b.classList.contains('lit')):[],addEventListener(k,f){events[k]=f}};
  const timeout=(fn,ms=0)=>{const k=++id;queue.push({k,fn,at:now+ms});return k};
  function advance(ms){const end=now+ms;for(;;){queue.sort((a,b)=>a.at-b.at);if(!queue.length||queue[0].at>end)break;const q=queue.shift();now=q.at;q.fn()}now=end}
  const store={getItem:k=>data.get(k)??null,setItem(k,v){writes++;data.set(k,v)},removeItem:k=>data.delete(k)};
  const api=new Function('document','window','localStorage','performance','setTimeout','clearTimeout','requestAnimationFrame','Math',source+'\nreturn {select,react,cleanHistory,aimTarget,aimScore,memoryResult,get history(){return history},get phase(){return phase},get target(){return target},get sequence(){return sequence},get aimCurrent(){return aimCurrent},get bests(){return bests}};')(doc,{confirm:()=>confirm},store,{now:()=>now},timeout,k=>{queue=queue.filter(q=>q.k!==k)},fn=>timeout(fn,16),Object.assign(Object.create(Math),{random:()=>.23}));
  return {api,ids,tabs,doc,events,data,advance,get writes(){return writes},setConfirm(v){confirm=v}};
 }
 const p=mount({'mentor-lab-best-v1':'{"reaction":180,"color":9,"colorMs":1500,"memory":5}'});
 const {api,ids,tabs,advance}=p;
 check(tabs.length===4,'four tabs');check(ids.best.textContent.includes('180'),'legacy best');check(ids.sessionTotal.textContent===0,'empty history');
 ids.start.click();api.react();check(api.phase==='retry','false start');api.react();check(api.phase==='wait','retry');for(let j=0;j<5;j++){advance(2107);check(api.phase==='ready','reaction armed '+j);advance(193);api.react();if(j<4)advance(900)}
 check(api.history.length===1&&api.history[0].mode==='reaction','reaction completion');check(api.bests.reaction===180,'slower does not replace best');
 tabs[1].click();ids.start.click();for(let j=0;j<10;j++){advance(200);ids.colors.children[api.target].click()}check(api.history.length===2&&api.history[1].value===10,'color perfect');check(api.bests.color===10,'color best');check(ids.historyChart.children.length===1,'mode filtering');
 tabs[2].click();ids.start.click();advance(3000);check(api.phase==='recall','memory recall');for(const n of api.sequence)ids.memoryGrid.children[n].click();advance(900+3800);check(api.phase==='recall','memory second round');ids.memoryGrid.children[(api.sequence[0]+1)%9].click();check(api.history.length===3&&api.history[2].value===3,'memory partial result');check(api.bests.memory===5,'memory best retained');
 tabs[3].click();ids.start.click();check(api.phase==='aim','aim running');const first=api.aimCurrent;ids.aimGrid.children[(first+1)%12].click();check(ids.aimMisses.textContent==='ミス 1','miss count');
 for(let j=0;j<12;j++){const n=api.aimCurrent;check(ids.aimGrid.children.filter(x=>x.dataset.target==='true').length===1,'one target');advance(200);ids.aimGrid.children[n].click();if(j<11)check(api.aimCurrent!==n,'target changes')}
 check(api.history.length===4&&api.history[3].value===2900,'aim time + penalty');check(api.bests.aim===2900,'aim best');check(ids.trainedModes.textContent==='4 / 4','four disciplines');check(ids.aimGrid.children.every(x=>x.disabled),'aim stopped');
 ids.start.click();for(let j=0;j<12;j++){advance(100);ids.aimGrid.children[api.aimCurrent].click()}check(api.bests.aim===1200,'faster replaces best');check(ids.historyChart.children.length===2,'two scores');check(ids.historyRows.children.length===2,'history list');const before=api.history.length;
 ids.start.click();advance(50);p.doc.hidden=true;p.events.visibilitychange();check(api.phase==='idle','background cancels');check(api.history.length===before,'cancel no result');check(ids.aimGrid.children.every(x=>x.disabled),'cancel disables targets');
 const restored=mount(Object.fromEntries(p.data));check(restored.api.history.length===5,'restore history');check(restored.api.bests.aim===1200,'restore best');
 p.setConfirm(false);ids.clearHistory.click();check(api.history.length===5,'clear canceled');p.setConfirm(true);ids.clearHistory.click();check(api.history.length===0&&!p.data.has('mentor-lab-history-v1'),'clear history');check(api.bests.aim===1200,'clear retains best');
 const bad=mount({'mentor-lab-history-v1':'[null,{"mode":"color","value":999,"at":1}]'});check(bad.api.history.length===0,'corrupt history');
 for(let prev=-1;prev<12;prev++){const n=prev<0?12:11;const targets=new Set;for(let i=0;i<n;i++){const t=api.aimTarget(prev,()=> (i+.5)/n);check(t>=0&&t<12&&t!==prev,'target bounds');targets.add(t)}check(targets.size===n,'all target positions')}
 check(api.cleanHistory(Array.from({length:105},(_,i)=>({mode:'aim',at:i+1,value:i}))).length===100,'storage cap');
 return checks;
}
test('all four lab modes, history and persistence',()=>{console.log(verify(readFileSync(new URL('./lab.html',import.meta.url),'utf8'))+' assertions passed')});
