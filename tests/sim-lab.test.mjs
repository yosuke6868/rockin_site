import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SIMS,CATEGORIES} from '../sim-lab-catalog.mjs';
import {clamp,angle} from '../sim-lab-common.mjs';
import {BUS_STOPS,BUS_LIGHTS,busRed,tugPlane,tugGoal,balloonPad,GRID,SNOW_TOTAL,SNOW_BASE,CRANE_PICK,CRANE_DROP,loadX} from '../sim-lab-motion.mjs';
import {tramTrunk,BAG_DEST,BAG_JUNCTION,skyObject,scopeError,greenhouseWeather} from '../sim-lab-operations.mjs';
import {createStudioRun,startStudio,tickStudio,useControl,studioHud,saveStudioRecord,readStudioRecords} from '../sim-lab-model.mjs';

const dt=1/45,none=new Set();
const press=(...keys)=>new Set(keys.filter(Boolean));
const tick=(s,secs,keys=none)=>{for(let i=0;i<Math.ceil(secs/dt)&&s.phase==='running';i++)tickStudio(s,dt,keys)};
function pilot(id,hard,control,secs){
 const s=createStudioRun(id,hard);startStudio(s);
 for(let i=0;i<Math.floor(secs/dt)&&s.phase==='running';i++)tickStudio(s,dt,control(s)??none);
 return s;
}
function verify(s,minimum=58){
 assert.equal(s.result?.success,true,JSON.stringify({id:s.id,hard:s.hard,time:s.time,hud:s.phase==='running'?studioHud(s):undefined,result:s.result,state:s}));
 assert.ok(s.result.score>=minimum,JSON.stringify(s.result));
}
test('ten experiences have four real groups, both modes and worker assets wired',()=>{
 assert.equal(new Set(SIMS.map(x=>x.id)).size,10);
 assert.equal(Object.keys(CATEGORIES).length,4);
 const worker=readFileSync(new URL('../worker.js',import.meta.url),'utf8');
 const legacyRules=JSON.parse(readFileSync(new URL('./fixtures/legacy-worker-module-rules.json',import.meta.url),'utf8'));
 const served=Array.from(worker.matchAll(/const studioRoutes = new Set\(\[(.+)\]\)/g))[0][1];
 assert.deepEqual(served.match(/[a-z]+/g),SIMS.map(x=>x.id));
 for(const kind of ['catalog','common','motion','operations','model','paint','draw-drive','draw-rooms','render','preview']){
  assert.ok(worker.includes("'/sim-lab-"+kind+".mjs'"));
  assert.ok(legacyRules.some(x=>x.globs.includes('**/sim-lab-'+kind+'.mjs')));
 }
 for(const spec of SIMS)for(const hard of [false,true]){
  const run=createStudioRun(spec.id,hard),before=JSON.stringify(run);
  tickStudio(run,.1);useControl(run,'nothing');assert.equal(JSON.stringify(run),before);
  assert.equal(studioHud(run).meters.length,3);startStudio(run);
  assert.ok(Number.isFinite(studioHud(run).progress));
  const keys=spec.groups.flatMap(x=>x.items.map(x=>x.key));assert.equal(new Set(keys).size,keys.length);
 }
});

for(const hard of [false,true]){
 test('bus completes three stops, with door interlock for '+hard,()=>{
  const s=pilot('bus',hard,s=>{
   const z=BUS_STOPS[s.stop],l=hard?4:6;
   if(s.doors){if(!s.dwell)useControl(s,'door');return none}
   if(Math.abs(z.x-s.x)<l*.72&&s.v<=.58){useControl(s,'door');return none}
   const upcoming=BUS_LIGHTS.find((x,i)=>x>s.x&&x-s.x<61&&busRed(s.time,i));
   const point=upcoming?upcoming-1.7:z.x-.70,gap=point-s.x;
   const v=Math.min(11.7,Math.sqrt(2*(hard?2.48:3.3)*Math.max(0,gap))*.77);
   return press(s.v>v+.22?'brake':s.v<v-.16?'gas':null);
  },195);
  verify(s,72);assert.equal(s.boarded,24);assert.equal(s.red,0);
 });
 test('pushback uses an articulated reverse path and secures the aircraft '+hard,()=>{
  const s=pilot('pushback',hard,s=>{
   const p=tugPlane(s),g=tugGoal(s),z=p.z-g.z,d=Math.hypot(p.x-g.x,z);
   if(d<(hard?3.0:4.1)&&Math.abs(s.v)<.30&&Math.abs(angle(p.h-g.h))<(hard?.167:.23)){useControl(s,'secure');return none}
   const wanted=hard?(z<10?g.h:-Math.atan2(g.x-p.x,Math.max(17,z))):0;
   const ref=p.h-clamp(angle(wanted-p.h)*1.72,-.42,.42);
   const error=angle(ref-s.h),back=z>2.1;
   return press(back?'back':z<-.8?'forward':null,Math.abs(error)>.015?(back?(error<0?'right':'left'):(error<0?'left':'right')):null);
  },95);
  verify(s,71);assert.equal(s.fouls,0);
 });
 test('balloon reaches the landing field on a controllable wind path '+hard,()=>{
  const s=pilot('balloon',hard,s=>{
   const pad=balloonPad(s),x=pad.x-s.x;
   const cruise=hard?clamp(88+x*.24,65,94):clamp(73+x*.38,66,86),cutoff=hard?36:48;
   const y=s.z<cutoff?cruise:Math.max(.0,cruise*(1-(s.z-cutoff)/(pad.z-cutoff-2)));
   const forward=hard?3.09:2.60;
   const vertical=clamp(s.z<cutoff?(y-s.y)*(hard?.58:.46):(y-s.y)*(hard?.73:.72)-forward*cruise/(pad.z-cutoff-2),hard?(s.y>12?-3.45:-2.08):-2.82,hard?3.7:3.0);
   const target=.49+vertical/14;
   return press(s.heat<target-.009?'heat':s.heat>target+.009?'vent':null);
  },83);
  verify(s,67);assert.ok(s.fuel>0);
 });
 test('snow network can be covered and returned to the depot '+hard,()=>{
  const path=[],seen=new Set(),vectors=[['up',0,-1,'down'],['right',1,0,'left'],['down',0,1,'up'],['left',-1,0,'right']];
  const visit=(x,y)=>{
   seen.add(x+','+y);
   for(const [d,dx,dy,back] of vectors){
    const a=x+dx,b=y+dy;
    if(GRID[b]?.[a]!=='#'||seen.has(a+','+b))continue;
    path.push(d);visit(a,b);path.push(back);
   }
  };
  visit(...SNOW_BASE);assert.equal(seen.size,SNOW_TOTAL);
  const s=createStudioRun('snow',hard);startStudio(s);
  for(const d of path){
   const from=s.moved;
   for(let i=0;i<35&&s.phase==='running'&&s.moved===from;i++)tickStudio(s,dt,press(d));
  }
  verify(s,68);assert.deepEqual([s.x,s.y],SNOW_BASE);
 });
 test('crane can move and settle each load without crossing below the stack '+hard,()=>{
  const s=pilot('crane',hard,s=>{
   const dest=(s.loaded?CRANE_DROP:CRANE_PICK)[s.index],dx=dest.x-loadX(s),dy=dest.y-s.y;
   if(Math.abs(dx)<1.15&&Math.abs(dy)<1.15&&Math.abs(s.v)<1.85&&Math.abs(s.vy)<2.0&&Math.abs(s.spin)<.12){
    useControl(s,'hook');return none;
   }
   const h=Math.abs(dx)>2?45:dest.y,gap=h-s.y;
   const targetV=Math.abs(gap)>.44?Math.sign(gap)*Math.min(s.loaded?17:21,Math.sqrt(83*Math.abs(gap))*.8):0;
   const targetX=s.y<35&&Math.abs(dx)>4?0:Math.abs(dx)>.4?Math.sign(dx)*Math.min(s.loaded?18:22,Math.sqrt(86*Math.abs(dx))*.78):0;
   return press(targetV>s.vy+1.35?'raise':targetV<s.vy-1.35?'lower':null,targetX>s.v+1.6?'right':targetX<s.v-1.6?'left':null);
  },190);
  verify(s,64);assert.equal(s.faults,0);
 });
 test('lock interlocks hold and every craft can transit '+hard,()=>{
  const s=createStudioRun('lock',hard);startStudio(s);useControl(s,'high');
  assert.equal(s.high,false);assert.equal(s.missteps,1);
  for(const [i,side] of s.from.entries()){
   const target=side==='high'?'low':'high';
   if(s[target])useControl(s,target);
   if(i>0&&Math.abs(s.water-(side==='high'?.86:.16))>.02){useControl(s,side==='high'?'fill':'drain');tick(s,9)}
   if(!s[side])useControl(s,side);useControl(s,'send');tick(s,4);
   assert.equal(s.stage,'inside');
   useControl(s,side);useControl(s,target==='high'?'fill':'drain');
   tick(s,8);useControl(s,target);useControl(s,'send');tick(s,4);
  }
  verify(s,75);
 });
 test('tram can run opposing traffic through separate lanes '+hard,()=>{
  const s=pilot('tram',hard,s=>{
   for(const [i,side] of ['west','east'].entries()){
    if(!tramTrunk(s,side)&&s.trains.some(t=>t.side===side&&t.stage==='queued'&&t.ready<=s.time))useControl(s,side);
    if(s.trains.some(t=>t.side===side&&t.stage==='wait')&&!s.trains.some(t=>t.lane===i&&(t.stage==='enter'||t.stage==='hold'||t.stage==='exit'&&t.u<.26))){
     useControl(s,'branch'+i);useControl(s,i===0?'enterW':'enterE');
    }
    const t=s.trains.find(t=>t.lane===i&&t.stage==='hold');
    if(t&&!tramTrunk(s,t.side==='west'?'east':'west'))useControl(s,'leave'+i);
   }
  },151);
  verify(s,90);assert.equal(s.delivered,s.trains.length);assert.equal(s.blocks,0);
 });
 test('scanner gives time to route all tagged bags correctly '+hard,()=>{
  const s=pilot('bags',hard,s=>{
   const next=s.items.find(b=>b.at<s.time&&!b.done&&b.p>=.34&&b.p<BAG_JUNCTION);
   if(next)useControl(s,BAG_DEST[next.tag].id);
  },71);
  verify(s,93);assert.equal(s.wrong,0);
 });
 test('scope can track and expose each different object '+hard,()=>{
  const s=pilot('scope',hard,s=>{
   if(!s.tracking)useControl(s,'track');
   const o=skyObject(s),e=scopeError(s),dx=o.x-s.x,dy=o.y-s.y,df=o.focus-s.focus;
   if(e.distance<.014&&e.focus<.012&&!s.left)useControl(s,'photo');
   return press(Math.abs(dx)>.009?(dx>0?'right':'left'):null,Math.abs(dy)>.009?(dy>0?'up':'down'):null,Math.abs(df)>.009?(df>0?'far':'near'):null);
  },125);
  verify(s,93);assert.equal(s.images.length,3);
 });
 test('greenhouse can grow all beds through changing weather '+hard,()=>{
  const watering=[false,false,false];
  const s=pilot('greenhouse',hard,s=>{
   const w=greenhouseWeather(s.time,s.hard),hot=w.temp>=27,cold=w.temp<16;
   if(s.shade!==hot)useControl(s,'shade');
   if(s.fan!==hot)useControl(s,'fan');
   if(s.heat!==cold)useControl(s,'heat');
   for(const [i,b] of s.beds.entries())if(b.water<.54)watering[i]=true;else if(b.water>.64||b.growth>=1)watering[i]=false;
   return press(...watering.map((on,i)=>on?'water'+i:null));
  },117);
  verify(s,80);assert.ok(s.tank>0);
 });
}
test('a successful record is separate by game and mode and not replaced by a worse score',()=>{
 const records=readStudioRecords({'bus/normal':{score:81,time:50},'bus/expert':{score:-2,time:2},'x/y':{score:100,time:1}});
 const s={...createStudioRun('bus',true),phase:'done',result:{success:true,score:87,time:60}};
 assert.equal(saveStudioRecord(records,s),true);
 assert.equal(saveStudioRecord(records,{...s,result:{success:true,score:86,time:23}}),false);
 assert.equal(saveStudioRecord(records,{...s,phase:'running'}),false);
 assert.equal(records['bus/normal'].score,81);
 assert.equal(records['bus/expert'].score,87);
});
