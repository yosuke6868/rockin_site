import * as api from './crab-maze.mjs';

let checks=0;
function check(v,m){checks++;if(!v)throw Error(m)}
function solve(stage,noPush=false){
 const first=api.startRun(stage),key=r=>[r.at,r.rock,r.mask].join(',');
 let q=[{r:first,path:[],ways:1}],seen=new Set([key(first)]),min=null,best=0,ways=0,sample=null,n=0;
 for(let d=0;q.length&&d<=stage.budget;d++){
 const next=new Map();
 for(const e of q){n++;if(e.r.status==='clear'){best=Math.max(best,e.r.score);if(min===null){min=d;sample=e.path}if(min===d)ways+=e.ways;continue}
 for(const dir of Object.keys(api.DIRECTIONS)){
 const r=api.step(stage,e.r,dir);if(r===e.r||r.status==='tide'||(noPush&&r.pushed))continue;
 const k=key(r);if(seen.has(k))continue;
 if(next.has(k)){next.get(k).ways+=e.ways;continue}
 next.set(k,{r,path:[...e.path,dir],ways:e.ways});
 }}for(const k of next.keys())seen.add(k);q=[...next.values()];
 }return {min,best,ways,sample,n};
}
const solutions=api.STAGES.map(s=>solve(s));
check(api.STAGES.length===6,'stage count');
api.STAGES.forEach((s,i)=>{
 check(s.rows.every(row=>row.length===s.width),'rectangle');
 check(s.tiles.filter(x=>x==='S').length===1,'start');
 check(s.tiles.filter(x=>x==='G').length===1,'goal');
 check(solutions[i].best===s.maximum,'maximum '+s.id);
 check(solutions[i].min!==null&&solutions[i].min<=s.budget,'solvable '+s.id);
 for(const c of ['a','b','c'])check([0,2].includes(s.tiles.filter(x=>x===c).length),'warp pair');
});
check(api.STAGES.slice(0,4).map(s=>s.maximum).join(',')==='18,21,24,49','legacy maximum');
for(const i of [4,5]){check(api.STAGES[i].expert,'expert');check(solutions[i].min===36,'tight budget');check(solutions[i].best===api.STAGES[i].target,'max required')}
check(solve(api.STAGES[5],true).min===null,'rock mandatory');
const storage={data:{},getItem(k){return this.data[k]??null},setItem(k,v){this.data[k]=v}};
storage.setItem(api.BEST_KEY,JSON.stringify({'sunny-inlet':18,abyss:45}));
let bests=api.readBests(storage),records=api.readRouteRecords(storage);
check(bests['sunny-inlet']===18&&bests.abyss===45,'legacy data');
check(api.campaignProgress(bests).cleared===1,'obsolete excluded');
check(Object.keys(records).length===0,'no invented steps');
const s=api.STAGES[4];let run=api.startRun(s);
for(const dir of solutions[4].sample)run=api.step(s,run,dir);
check(run.status==='clear'&&run.left===0,'last step win');
bests=api.saveBest(storage,bests,s,run);
records=api.saveRouteRecord(storage,records,s,run,bests[s.id]);
check(records[s.id].steps===36,'route record');
check(api.readRouteRecords(storage)[s.id].score===39,'reload');
check(api.saveRouteRecord(storage,records,s,{...run,status:'tide'},39)===records,'reject failed');
check(api.saveRouteRecord(storage,records,s,run,39)===records,'tie');
check(api.campaignProgress(bests).cleared===2,'progress');
check(api.campaignProgress(bests).perfect===2,'perfect');
check(api.campaignProgress(bests).maximum===193,'total maximum');
storage.setItem(api.ROUTE_KEY,JSON.stringify({[s.id]:{score:39,steps:999}}));
check(!api.readRouteRecords(storage)[s.id],'invalid data');
const broken={getItem(){throw Error('denied')},setItem(){throw Error('denied')}};
check(Object.keys(api.readRouteRecords(broken)).length===0,'storage denied read');
check(api.saveRouteRecord(broken,{},s,run,39)[s.id].steps===36,'storage denied write');
const reg=api.STAGES[0];
const old={[reg.id]:{score:18,steps:28}};
check(api.saveRouteRecord(storage,old,reg,{status:'clear',score:18,left:1},18)[reg.id].steps===27,'same score shorter');
check(api.saveRouteRecord(storage,old,reg,{status:'clear',score:17,left:5},18)===old,'lower score ignored');

console.log('PASS '+checks+' checks',solutions.map(({sample,...s})=>s));
