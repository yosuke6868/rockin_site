import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as world from './flight-world.mjs';
import * as sim from './flight-sim.mjs';
import * as perf from './flight-performance.mjs';
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');

function verify(client,html,world,sim,perf,facadeSource){
 let count=0;const check=(v,label)=>{if(!v)throw Error(label);count++};
 const ctx=new Proxy({}, {get(o,k){if(k in o)return o[k];if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop(){}});if(k==='measureText')return ()=>({width:20});return ()=>{}},set(o,k,v){o[k]=v;return true}});
 function node(dataset={}){const attrs={},events={};return {dataset,attrs,events,hidden:false,value:'',textContent:'',children:[],addEventListener(k,fn){(events[k]??=[]).push(fn)},click(){for(const fn of events.click||[])fn({detail:1,target:this})},setAttribute(k,v){attrs[k]=v},removeAttribute(k){delete attrs[k]},append(...a){this.children.push(...a)},replaceChildren(...a){this.children=a},getContext(){return ctx},getBoundingClientRect(){return {width:390,height:260}},matches(){return false},focus(){},scrollIntoView(){}}}
 const ids=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],node()]));
 ids.tour.value='center';ids.atlasPanel.hidden=true;
 const modes=['night','takeoff','landing'].map(mode=>node({mode})),sticks=['up','down','left','right'].map(stick=>node({stick})),gates=[0,1,2].map(gate=>node({gate:String(gate)}));
 const document={hidden:false,getElementById:id=>ids[id],createElement:()=>node(),addEventListener(){},querySelectorAll(s){return s==='[data-mode]'?modes:s==='[data-stick]'?sticks:s==='[data-gate]'?gates:[]},querySelector(s){return modes.find(m=>s.includes('"'+m.dataset.mode+'"'))}};
 const window={addEventListener(){}},data=new Map();let writes=0;
 const localStorage={getItem:k=>data.get(k)??null,setItem(k,v){data.set(k,v);writes++}};
 const facade=new Function('document',facadeSource.replace(/export /g,'')+'\nreturn {createFacadeRenderer,facadeProfile};')(document);
 const deps={...world,...sim,...perf,...facade,document,window,localStorage,matchMedia:()=>({matches:false}),devicePixelRatio:1,performance:{now:()=>0},requestAnimationFrame:()=>1,cancelAnimationFrame(){},setTimeout:()=>1,clearTimeout(){},Path2D:class{moveTo(){}lineTo(){}closePath(){}rect(){}}};
 const run=new Function(...Object.keys(deps),client.replace(/^import[^\n]*\n/gm,'')+'\nreturn {startMode,render,update,updateMap,routePlan,routeGuide,routeCrossed,routeStep,cleanRouteRecords,routeRecord,get plane(){return plane},get mission(){return mission},get records(){return routeRecords}};');
 const api=run(...Object.values(deps));
 check(ids.routeActive.hidden,'free flight default');check(!api.mission,'no default mission');check(ids.routeLog.children.length===10,'log ten routes');
 const results=[];
 for(const tour of world.TOURS){
  ids.tour.value=tour.id;if(!api.mission)ids.routeToggle.click();else api.startMode('night');
  check(api.mission?.id===tour.id,'route selection');check(!ids.routeActive.hidden,'active panel');check(api.mission.gates.length===3,'three gates');
  const gate=api.mission.gates[0];
  check(!api.routeCrossed({...api.plane,x:gate.x,z:gate.z,y:gate.y+66},gate),'altitude bounds');
  check(!api.routeCrossed({...api.plane,x:gate.x,z:gate.z,y:gate.y,ground:true},gate),'ground excluded');
  check(!api.routeCrossed({...api.plane,x:gate.x+gate.radius+1,z:gate.z,y:gate.y},gate),'distance bounds');
  let lastIndex=0;
  for(let i=0;i<60*90&&!api.mission.done&&!api.plane.result;i++){
   const f=api.plane,m=api.mission,g=api.routeGuide(f,m.gates[m.index]);sim.advance(f,1/60,{roll:sim.clamp(g.turn*5,-1,1),pitch:sim.clamp(g.height/35,-1,1)});api.update();
   if(m.index!==lastIndex){check(m.index===lastIndex+1,'sequential gates');lastIndex=m.index}
  }
  check(api.mission.done,'completion '+tour.id);check(ids.routeDistance.textContent==='完了','completion UI');check(gates.every(g=>g.dataset.state==='done'),'indicators');
  check(api.records[tour.id].count===1,'record once');const before=writes;api.update(true);check(writes===before,'no duplicate write');
  results.push({id:tour.id,seconds:Math.round(api.mission.seconds*10)/10});
 }
 check(writes===10,'one write each');check(Object.keys(api.records).length===10,'all routes recorded');check(ids.routeLogCount.textContent==='10 / 10 航路','log progress');
 check(api.cleanRouteRecords({center:{best:2,count:1}},['center']).center.best===2,'clean valid');check(Object.keys(api.cleanRouteRecords({west:{best:-1,count:2},unknown:{best:5,count:1}},['west'])).length===0,'invalid ignored');
 check(api.routeRecord({center:{best:12,count:2}},'center',20).center.best===12,'best preserved');check(api.routeRecord({center:{best:12,count:2}},'center',9).center.best===9,'faster best');
 api.startMode('night');check(api.mission.index===0,'reset progress');ids.atlasPanel.hidden=false;api.updateMap(true);api.render();check(true,'mock canvas map and scene');
 ids.routeToggle.click();check(!api.mission&&ids.routeActive.hidden,'exit');check(writes===10,'exit no save');
 ids.routeToggle.click();api.startMode('takeoff');check(!api.mission&&api.plane.mode==='takeoff','takeoff cancels');api.startMode('landing');check(!api.mission&&api.plane.mode==='landing','landing unaffected');check(writes===10,'other modes no save');
 return {count,results};
}

test('all ten flight routes and client interactions',()=>{const r=verify(read('flight-client.js'),read('flight.html'),world,sim,perf,read('city-facade.mjs'));console.log(r);});
