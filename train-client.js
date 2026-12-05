import {createFacadeRenderer,facadeProfile} from '/city-facade.mjs';
import {ROUTE,GOAL,PLATFORM,RIVER,curveAt,heightAt,speedLimit,brakeDistance,approachRestriction,createRun,step,finish,SPEED_ZONES,NOTCHES,routeTelemetry,SERVICES,serviceFor,serviceRows,cleanRunLog,appendRunLog} from '/train-sim.mjs';

const $=id=>document.getElementById(id),canvas=$('cab'),g=canvas.getContext('2d');
const W=1060,H=560,F=555,EYE=3.45,FRONT=6.4,HORIZON=232;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const n=(id,s)=>{const e=$(id);if(e.textContent!==String(s))e.textContent=s};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let run=createRun(),paused=false,heldPointer=null,heldKey=false,raf=0,prev=0,lastUI=-1,dirty=true,painted=0,lastResult=null,viewWidth=W;
let drivingMode='simple',manualNotch=-3,serviceId='regular';
const notchButtons=[...document.querySelectorAll('[data-notch]')];
const notchNames={'-3':'強ブレーキ','-2':'中ブレーキ','-1':'弱ブレーキ','0':'惰行','1':'弱加速','2':'強加速'};
const notchLabel=value=>value>0?'P'+value:value<0?'B'+(-value):'N';
const bestKey=(mode,id)=>'mentor-train-best-v1:'+mode+(id==='regular'?'':':'+id);
function readBest(mode,id){try{const value=localStorage.getItem(bestKey(mode,id));if(value===null||value.trim()==='')return null;const n=Number(value);return Number.isInteger(n)&&n>=0&&n<=100?n:null}catch{return null}}
const bests=Object.fromEntries(SERVICES.map(s=>[s.id,{simple:readBest('simple',s.id),manual:readBest('manual',s.id)}]));
const serviceButtons=[...document.querySelectorAll('[data-service]')],logKey='mentor-train-run-log-v1';
let runLog=[];try{runLog=cleanRunLog(JSON.parse(localStorage.getItem(logKey)||'[]'))}catch{}
let scheduleRows=[];
for(const stop of serviceRows(run)){
 const li=document.createElement('li'),name=document.createElement('b'),plan=document.createElement('span'),actual=document.createElement('strong'),delta=document.createElement('small');
 name.textContent=stop.name;li.append(name,plan,actual,delta);$('serviceSchedule').append(li);scheduleRows.push({li,plan,actual,delta});
}
function showSchedule(){
 const rows=serviceRows(run),next=rows.findIndex(r=>r.actual===null);
 rows.forEach((row,i)=>{
  const {li,plan,actual,delta}=scheduleRows[i],done=row.actual!==null,diff=done?row.actual-row.planned:0;
  li.dataset.state=done?'done':i===next?'next':'waiting';
  plan.textContent=clock(row.planned);
  actual.textContent=done?clock(Math.round(row.actual)):'—';
  delta.textContent=done?diffLabel(diff,'秒','早着','遅れ',0,'定刻'):i===next?'次の地点':'未通過';
  delta.dataset.delay=done&&Math.abs(diff)>=5?'true':'false';
 });
 const r=rows[next];n('serviceNext',r?r.name+' · '+clock(r.planned):'運行終了');
}
function showLog(){
 const list=$('serviceHistory');
 list.replaceChildren(...runLog.map(row=>{
  const li=document.createElement('li'),label=document.createElement('b'),detail=document.createElement('small'),score=document.createElement('strong');
  label.textContent=serviceFor(row.serviceId).name+' · '+(row.mode==='manual'?'本格':'かんたん');
  detail.textContent=diffLabel(row.offset,' m','手前','超過',1)+' / '+diffLabel(row.late,'秒','早着','遅れ',0,'定刻');
  score.textContent=row.grade+' · '+row.points+'点';li.append(label,detail,score);return li;
 }));
 $('serviceEmpty').hidden=runLog.length>0;$('serviceHistory').hidden=!runLog.length;
}
for(const button of serviceButtons)button.addEventListener('click',()=>{
 const id=button.dataset.service;
 if(run.mode==='running'||id===serviceId||!SERVICES.some(s=>s.id===id))return;
 serviceId=id;reset();
});

for(let i=0;i<SPEED_ZONES.length;i++){
 const zone=SPEED_ZONES[i],start=Math.max(0,zone.from),end=SPEED_ZONES[i+1]?.from??GOAL;
 const bar=document.createElement('span');bar.style.flex=String(end-start);bar.dataset.limit=String(zone.limit);bar.textContent=zone.limit;bar.title=start+'–'+end+' m · '+zone.limit+' km/h';$('speedZones').append(bar);
}
let S=10;function rnd(){S=(Math.imul(S,1664525)+1013904223)>>>0;return S/4294967296}
const facade=createFacadeRenderer();
const pick=arr=>arr[Math.floor(rnd()*arr.length)];
const objects=[];
for(let d=100;d<2220;d+=20+rnd()*17){
 if(d>RIVER.from-25&&d<RIVER.to+32)continue;
 for(const side of [-1,1]){
  let x=side*(11+rnd()*17);
  const city=d>1230&&d<1990, tree=(!city&&rnd()<.32)||rnd()<.12;
  if(tree)objects.push({d,x,h:4+rnd()*5,kind:'tree',colour:pick(['#394955','#455962','#525d62'])});
  else objects.push({d,x,w:4+rnd()*7,h:city?8+rnd()*17:3.8+rnd()*3.2,l:5+rnd()*7,kind:city?'town':'house',colour:pick(['#a18a93','#b98685','#9c91b1','#b3a4a7','#ce9a89','#7e809f'])});
  x=side*(35+rnd()*29);objects.push({d:d+10,x,w:8+rnd()*9,h:city?9+rnd()*21:5+rnd()*11,l:8+rnd()*9,kind:'town',colour:pick(['#767b9d','#9c839c','#b195a6','#78728e'])});
 }
}
// Towers set back from the commuter line. Leave the river sightline open.
for(let i=0;i<15;i++){
 const d=1240+i*46+(i*19%24),x=(i%2?1:-1)*(43+i*37%33);
 objects.push({d,x,w:12+i*13%10,h:22+i*17%24,l:12+i*13%7,kind:'town',colour:i%2?'#8f839b':'#826f87'});
}
for(let d=-40;d<2580;d+=48)objects.push({d,kind:'pole',x:0});
for(const d of [-25,8,38,68,2252,2282,2312,2342,2372,2402,2432,2462]){
 objects.push({d,kind:'lamp',x:3.25});
 if(d%2===0)objects.push({d:d+8,kind:'bench',x:5.0});
}
for(const d of [49,2290,2381,2444])objects.push({d,kind:'stationSign',x:5.3});
for(const d of [274,1034,1840,2182])objects.push({d,kind:'signal',x:2.7});
for(const d of [535,1458,1890])objects.push({d,kind:'cross',x:3.5});
objects.push({d:GOAL+3,kind:'stop',x:4.25});objects.sort((a,b)=>b.d-a.d);
const clouds=Array.from({length:22},()=>[rnd()*W,45+rnd()*145,22+rnd()*112,1.5+rnd()*9]);
const towers=Array.from({length:38},()=>[rnd()*W,10+rnd()*58,6+rnd()*21,1+rnd()*3]);
const skyline=document.createElement('canvas');skyline.width=W;skyline.height=103;
function makeSkyline(){
 const g=skyline.getContext('2d');
 for(const [x,h,w,j] of towers){
  const y=103-h;
  g.fillStyle=j>3?'#555572':'#5e5974';g.fillRect(x,y,w,h);
  g.fillStyle='#4b506e';g.fillRect(x+w*.71,y,Math.max(1,w*.29),h);
  g.fillStyle='#81778c';g.fillRect(x+w*.1,y-1.8,w*.65,2.2);
  if(h>45&&j>2)g.fillRect(x+w*.47,y-6,1,5);
  for(let i=5;i<h-4;i+=5){
   g.fillStyle=(Math.floor(i)+Math.floor(x))%6<3?'#e9bfa777':'#8b82957a';
   for(let k=3;k<w-1;k+=5)if((i+k*Math.floor(j))%7<4)g.fillRect(x+k,y+i,1.8,1);
  }
 }
}
makeSkyline();
let cam=0,cx=0,slope=0,alt=0,lateral=0,hy=HORIZON;
const projection=new Map();
function P(d,x,y=0) {
 let p=projection.get(d);
 if(!p){const z=Math.max(FRONT,d-cam),s=F/z;p=[W*.5+(curveAt(d)-cx-slope*z-lateral)*s,hy+(EYE+alt-heightAt(d))*s,s];projection.set(d,p)}
 return [p[0]+x*p[2],p[1]-y*p[2]];
}
function poly(arr,fill,stroke,width=1) {
 g.beginPath();arr.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
 if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
}
function line(a,b,c,w=1){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()}
function txt(s,x,y,n,c,weight=700,align='center'){g.font=weight+' '+n+'px system-ui,sans-serif';g.textAlign=align;g.textBaseline='middle';g.fillStyle=c;g.fillText(s,x,y)}
function oval(x,y,rx,ry,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill()}
function strip(a,b,x1,x2,y,c){poly([P(a,x1,y),P(b,x1,y),P(b,x2,y),P(a,x2,y)],c)}
function face(a,b,x,y1,y2,c){poly([P(a,x,y1),P(b,x,y1),P(b,x,y2),P(a,x,y2)],c)}
function rectAt(d,x1,x2,y1,y2,c,stroke){poly([P(d,x1,y1),P(d,x2,y1),P(d,x2,y2),P(d,x1,y2)],c,stroke)}

const sky=document.createElement('canvas');sky.width=W;sky.height=H;
function paintSky(){
 const s=sky.getContext('2d'),q=s.createLinearGradient(0,0,0,HORIZON+30);
 q.addColorStop(0,'#262741');q.addColorStop(.38,'#62506a');q.addColorStop(.72,'#b56e79');q.addColorStop(.93,'#eda17e');q.addColorStop(1,'#f6bd91');
 s.fillStyle=q;s.fillRect(0,0,W,H);
 const u=s.createRadialGradient(723,176,8,723,176,151);
 u.addColorStop(0,'#fff4c6e5');u.addColorStop(.24,'#ffd49b83');u.addColorStop(1,'#f3a37b00');
 s.fillStyle=u;s.fillRect(450,4,530,244);
 s.fillStyle='#ffd6a6';s.beginPath();s.arc(723,173,29,0,Math.PI*2);s.fill();
 for(const [x,y,w,h] of clouds){
  s.fillStyle=y<106?'#c4a0ba26':'#ffd4b93a';s.beginPath();s.ellipse(x,y,w,h,0,0,Math.PI*2);s.fill();
 }
 for(let j=0;j<3;j++){
  s.fillStyle=['#716781','#67617c','#545775'][j];s.beginPath();s.moveTo(0,284);
  for(let x=0;x<=W;x+=10)s.lineTo(x,224+j*5+Math.sin(x*.012+j*.7)*(19-j*4)+Math.cos(x*.023+j*2)*6);
  s.lineTo(W,H);s.lineTo(0,H);s.fill();
 }

}
paintSky();

function tracks(a,b,d){
 const bridge=d>=RIVER.from&&d<=RIVER.to;
 const platform=(d<92||d>=PLATFORM&&d<2490);
 const lane=d>=1100&&d<2210, near=~~(d/5)%2===0;
 const ground=bridge?'#626c86':d<805?'#596467':'#5c5c72';
 strip(a,b,-240,240,-.21,ground);
 if(bridge){
  strip(a,b,-180,-6.75,-2.8,near?'#6c728e':'#68718b');strip(a,b,3.9,180,-2.8,near?'#7d788f':'#73758d');
  if(~~(d/12)%2===0){strip(a,b,7,110,-2.77,'#b08898');strip(a,b,-91,-12,-2.77,'#8c829b')}
 }else{
  strip(a,b,-200,-21,-.06,near?'#60696a':'#676a70');strip(a,b,14,200,-.06,near?'#656a6c':'#696c73');
  strip(a,b,-10.3,-7.1,0,'#4d6663');strip(a,b,4.3,8.8,0,'#586f68');
  if(lane){strip(a,b,9,14,-.025,'#626475');strip(a,b,11.47,11.54,0,'#e8c6a5')}
 }
 strip(a,b,-7.1,3.6,.05,near?'#77717b':'#716d78');
 strip(a,b,-5.83,-2.62,.06,'#686473');strip(a,b,-1.58,1.58,.06,'#736a77');
 for(const lane of [-4.18,0]){
  for(const sx of [-.56,.56]){
   strip(a,b,lane+sx-.092,lane+sx+.092,.098,'#302e46');
   strip(a,b,lane+sx-.044,lane+sx+.044,.17,'#e1c9cc');
   strip(a,b,lane+sx+.047,lane+sx+.077,.118,'#a99ba9');
  }
 }
 if(platform){
  face(a,b,2.45,0,1,'#807083');strip(a,b,2.45,10,1,near?'#a4939a':'#9c8f9e');
  strip(a,b,2.46,2.61,1.014,'#eee1db');strip(a,b,2.83,3.14,1.015,near?'#f1c589':'#daba82');
  strip(a,b,6.8,6.84,1.017,'#c0afb3');
  face(a,b,8.4,1,4.0,'#6d5c7d');strip(a,b,3.9,8.9,4.35,'#614f6e');face(a,b,3.9,4.16,4.52,'#cab2ab');
 }
 if(bridge){
  for(const x of [-6.95,3.75]){
   face(a,b,x,-.2,.2,'#818da7');
   face(a,b,x,1.03,1.15,'#9ba1b4');
  }
 }
 for(const m of [535,1458,1890]){
  if(d>=m-4&&d<=m+4){
   strip(a,b,-52,79,.20,near?'#897e88':'#777180');strip(a,b,-52,-5.9,.213,'#d8ced1');strip(a,b,3.3,79,.213,'#ab9aa8');
   for(const l of [-4.18,0])for(const x of [-.56,.56])strip(a,b,l+x-.035,l+x+.035,.232,'#dfcbd2');
  }
 }
}
function sleepers(d,far){
 if(d>far)return;
 if([535,1458,1890].some(m=>Math.abs(d-m)<=4.2))return;
 for(const l of [-4.18,0]){
  strip(d,d+.25,l-1.03,l+1.03,.11,'#453f53');
  for(const x of [-.56,.56])strip(d,d+.25,l+x-.043,l+x+.043,.174,'#d9bfbd');
 }
}
function building(o){
 const {d,x,w,h,l,kind,colour}=o;
 const a=x-w/2,b=x+w/2,end=d+l;
 if(d-cam<FRONT||d-cam>735)return;
 const inward=x>0?a:b;
 const shade=kind==='house'?'#6c617e':'#68637c';
 const seed=Math.floor(d),palette=kind==='house'||seed%3===0?'brick':'dusk';
 const profile=facadeProfile({style:kind==='house'?'house':h>20&&seed%3===1?'glass':'block',height:h,seed});
 const bounds=[(W-viewWidth)/2-4,(W+viewWidth)/2+4,-4,H+4];
 const front=[P(d,a,h),P(d,b,h),P(d,b),P(d,a)],near=P(d,inward,h),far=P(end,inward,h);
 const n=P(d,inward),f=P(end,inward),side=near[0]<far[0]?[near,far,f,n]:[far,near,n,f];
 const material={palette,profile,seed};
 if(!facade(g,front,material,bounds))poly(front,colour);
 if(!facade(g,side,{...material,side:true},bounds))poly(side,shade);
 if(kind==='house'){
  poly([P(d,a,h),P(d,b,h),P(d,x,h+1.9)],'#8b647a');
  poly([P(d,inward,h),P(end,inward,h),P(end,x,h+1.9),P(d,x,h+1.9)],'#6e5b78');
 }else{
  poly([P(d,a,h),P(end,a,h),P(end,b,h),P(d,b,h)],'#a195a6');
  rectAt(d,a,b,h-.29,h,'#cfaaa9');
  if(h>26){
   rectAt(d+.8,x-w*.29,x+w*.21,h,h+1.65,'#938493');
   line(P(d+1.1,x,h+1.64),P(d+1.1,x,h+3.75),'#bda2ae',.83);
  }
 }
}
function sprite(o){
 const {d,x,kind}=o, z=d-cam;if(z<FRONT||z>840)return;
 const size=F/z,[u,v]=P(d,x);
 if(kind==='house'||kind==='town'){if(u>-400&&u<W+400)building(o);return}
 if(kind==='tree'){
  if(u< -60||u>W+60)return;
  const [a,b]=P(d,x,o.h*.59),r=o.h*size;
  line([u,v],[a,b],'#6d5a65',Math.max(1,.3*size));
  oval(a,b,r*.40,r*.49,o.colour);oval(a-r*.14,b-r*.12,r*.26,r*.37,'#667770');return;
 }
 if(kind==='pole'){
  const [a,top]=P(d,3.8,7.25),[b,vv]=P(d,-7.4,7.25);
  line(P(d,3.8),[a,top],'#8c8496',clamp(size*.16,.6,7));
  line(P(d,-7.4),[b,vv],'#6e667f',clamp(size*.13,.6,6));
  line([a,top],[b,vv],'#a99bac',clamp(size*.12,.6,5));
  line(P(d,3.8,6.6),P(d,-7.4,6.6),'#777183',clamp(size*.06,.5,3));
  for(const l of [-4.18,0])line(P(d,l,7.25),P(d,l,5.65),'#c5a6a9',clamp(size*.06,.5,3));
  return;
 }
 if(u<-160||u>W+160)return;
 if(kind==='lamp'){
  line(P(d,x,1),P(d,x,4.08),'#b39ea6',Math.max(.7,size*.1));
  const [p,q]=P(d,x,4.08);
  oval(p,q,Math.max(1,size*.19),Math.max(1,size*.11),'#ffebbe');return;
 }
 if(kind==='bench'){
  rectAt(d,x-.5,x+.59,1.32,1.49,'#856884');return;
 }
 if(kind==='stationSign'){
  line(P(d,x,1.03),P(d,x,2.9),'#5c526d',Math.max(1,size*.1));
  const [a,b]=P(d,x,2.7),w=2.25*size,h=.56*size;
  g.fillStyle='#f0d9c4';g.fillRect(a-w/2,b-h/2,w,h);
  if(h>6)txt(d<100?'潮見台':'夕凪',a,b,h*.68,'#4c426b',850);return;
 }
 if(kind==='signal'||kind==='cross'){
  const k=kind==='signal'?4:3.1,[a,b]=P(d,x,k);
  line([u,v],P(d,x,k+.2),'#52536c',Math.max(1,size*.12));
  g.fillStyle='#20273e';g.fillRect(a-size*.24,b-size*.34,size*.48,size*.72);
  oval(a,b,Math.max(1,size*.12),Math.max(1,size*.12),kind==='signal'?'#8effbc':'#ffc989');return;
 }
 if(kind==='stop'){
  line(P(d,x,1),P(d,x,2.8),'#4e4565',clamp(size*.09,1,6));
  const [a,b]=P(d,x,2.6),w=clamp(size*.63,3,66);
  poly([[a,b+w*.5],[a+w*.5,b],[a,b-w*.5],[a-w*.5,b]],'#f9e8df','#8a5475',Math.max(1,w*.09));
  if(w>8)txt('止',a,b,w*.48,'#6e2c60',950);
 }
}
function routeView(){
 const far=cam+895,near=cam+FRONT;
 const chunks=[near,far];
 for(let d=Math.ceil(near/4)*4;d<far;d+=d-cam>390?13:d-cam>150?7:3)chunks.push(d);
 for(const p of [805,1060,PLATFORM,2490,92,531,539,1454,1462,1886,1894])if(p>near&&p<far)chunks.push(p);
 chunks.sort((a,b)=>b-a);
 let i=0;while(i<objects.length&&objects[i].d>far)i++;
 for(let k=0;k<chunks.length-1;k++){
  const b=chunks[k],a=chunks[k+1];
  if(a>=b)continue;
  tracks(a,b,(a+b)/2);
  if(a-cam<135)for(let d=Math.floor(b/.91)*.91;d>=a;d-=.91)if(d<b)sleepers(d,far);
  if(a-cam<520){
   for(const l of [-4.18,0])line(P(a,l,5.65),P(b,l,5.65),'#55516c',Math.max(.45,4/(a-cam)));
   if(a>RIVER.from&&b<RIVER.to&&~~(a/4)!==~~(b/4))for(const x of [-6.95,3.75])line(P(a,x,.1),P(a,x,1.12),'#989aaf',Math.max(1,13/(a-cam)));
  }
  while(i<objects.length&&objects[i].d>=a){sprite(objects[i]);i++}
 }
}
function cockpit(){
 const edge='#2c364e';
 poly([[0,0],[W,0],[W,30],[W*.93,33],[W*.81,19],[W*.19,19],[W*.07,33],[0,30]],'#202438',edge,2.4);
 poly([[0,10],[62,20],[29,327],[42,411],[102,492],[0,524]],'#222a41','#4d4b63');
 poly([[W,10],[W-58,20],[W-26,311],[W-42,439],[W-95,495],[W,524]],'#292d44','#58556c');
 const panel=g.createLinearGradient(0,449,0,H);panel.addColorStop(0,'#3b415b');panel.addColorStop(.48,'#222b44');panel.addColorStop(1,'#141f35');
 poly([[0,492],[102,468],[204,460],[855,460],[960,468],[W,492],[W,H],[0,H]],panel,'#6c6074',3);
 line([164,472],[898,472],'#9290a879',1.5);
 poly([[287,494],[773,494],[816,H],[244,H]],'#162037','#51566e',2.1);
 poly([[352,509],[712,509],[733,552],[327,552]],'#13283c','#587080');
 txt('潮見台線    SHIOMIDAI LINE',W*.50,525,15,'#a4ccd2',820);
 txt(drivingMode==='manual'?notchLabel(manualNotch)+' / '+notchNames[manualNotch]:run.held?'力行  /  POWER':run.speed>0?'制動  /  BRAKE':'停止  /  STAND BY',W*.50,543,11,run.held?'#a2f5dc':'#e4b6a1',760);
 for(const x of [112,133,154,904,926,948]){
  oval(x,520,5.0,3.3,x===133&&run.held?'#94ffcd':x===926&&run.speed>0&&!run.held?'#ffbd92':'#626f88');
 }
 line([790,462],[851,335],'#37374b',5);line([837,367],[875,293],'#303345',5);
 const reflection=g.createLinearGradient(0,20,W,255);reflection.addColorStop(0,'#faeaff14');reflection.addColorStop(.5,'#faf0ff00');reflection.addColorStop(1,'#ffe9dd1a');
 g.fillStyle=reflection;g.fillRect(0,30,W,432);
}
function render(){
 if(!canvas.width||!canvas.height)return;
 const sx=canvas.width/viewWidth,sy=canvas.height/H;
 g.setTransform(sx,0,0,sy,-(W-viewWidth)*sx/2,0);
 const noise=reduced?0:Math.sin(run.position*.6)*Math.min(.8,run.speed*.042);
 cam=run.position-2.8;cx=curveAt(cam);slope=(curveAt(cam+1)-curveAt(cam-1))/2;alt=heightAt(cam);lateral=noise*.022;hy=HORIZON+noise;
 projection.clear();g.drawImage(sky,0,0);
 const shift=((Math.round(-slope*83-run.position*.031)%W)+W)%W;
 g.drawImage(skyline,shift,158);g.drawImage(skyline,shift-W,158);
 routeView();
 cockpit();
}
let audio=null,enabled=false,virtualUntil=0;
function setSound(on){
 if(on){
  try{
   if(!audio){
    const A=window.AudioContext||window.webkitAudioContext;
    const ctx=new A(),master=ctx.createGain(),motor=ctx.createOscillator(),rail=ctx.createOscillator(),motorVolume=ctx.createGain(),railVolume=ctx.createGain();
    motor.type='triangle';rail.type='sine';motorVolume.gain.value=0;railVolume.gain.value=0;master.gain.value=.38;
    motor.connect(motorVolume).connect(master);rail.connect(railVolume).connect(master);master.connect(ctx.destination);motor.start();rail.start();
    audio={ctx,motor,rail,motorVolume,railVolume};
   }
   audio.ctx.resume().catch(()=>setSound(false));
  }catch{on=false}
 }
 enabled=on;
 $('sound').setAttribute('aria-pressed',String(on));n('sound',on?'音 ON':'音 OFF');updateAudio();
}
function updateAudio(){
 if(!audio)return;
 const v=run.speed,go=enabled&&!paused&&!document.hidden&&v>.1&&run.mode==='running',t=audio.ctx.currentTime;
 audio.motor.frequency.setTargetAtTime(48+v*5.2,t,.07);
 audio.rail.frequency.setTargetAtTime(34+v*1.8,t,.08);
 audio.motorVolume.gain.setTargetAtTime(go?(run.held?.105:.045)*Math.min(1,v/5):0,t,.05);
 audio.railVolume.gain.setTargetAtTime(go?Math.min(.083,v*.0033):0,t,.08);
}

const pedal=$('pedal');
const power=now=>!paused&&run.mode!=='finished'&&(drivingMode==='manual'?manualNotch>0:heldPointer!==null||heldKey||now<virtualUntil);
function release(){heldPointer=null;heldKey=false;virtualUntil=0;manualNotch=-3;run.held=false;still()}
function still(){dirty=true;updateUI(true);launch()}
function stopPointer(e){if(e.pointerId===heldPointer){heldPointer=null;run.held=power(performance.now());still()}}
pedal.addEventListener('pointerdown',e=>{
 if(drivingMode!=='simple'||e.button!==0||heldPointer!==null||paused||run.mode==='finished')return;
 e.preventDefault();heldPointer=e.pointerId;
 try{pedal.setPointerCapture(e.pointerId)}catch{}
 run.held=true;still();
});
window.addEventListener('pointerup',stopPointer);
window.addEventListener('pointercancel',stopPointer);
pedal.addEventListener('lostpointercapture',stopPointer);
pedal.addEventListener('contextmenu',e=>e.preventDefault());
pedal.addEventListener('click',e=>{
 if(drivingMode==='simple'&&e.detail===0&&!heldKey&&!paused&&run.mode!=='finished'){virtualUntil=performance.now()+240;run.held=true;still()}
});
window.addEventListener('keydown',e=>{
 if(drivingMode==='manual'){
  if(!paused&&run.mode!=='finished'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&['ArrowLeft','ArrowRight'].includes(e.code)&&!(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,a,[contenteditable]'))){
   e.preventDefault();setNotch(manualNotch+(e.code==='ArrowRight'?1:-1));
  }return;
 }
 if(e.code!=='Space'||e.altKey||e.ctrlKey||e.metaKey||paused||run.mode==='finished')return;
 if(e.target instanceof HTMLElement&&e.target!==pedal&&e.target.closest('input,textarea,select,button,a,[contenteditable]'))return;
 e.preventDefault();heldKey=true;run.held=true;still();
});
window.addEventListener('keyup',e=>{
 if(e.code==='Space'&&heldKey){e.preventDefault();heldKey=false;run.held=power(performance.now());still()}
});
window.addEventListener('blur',release);
document.addEventListener('visibilitychange',()=>{prev=0;release();updateAudio()});
$('sound').addEventListener('click',()=>setSound(!enabled));
$('pause').addEventListener('click',()=>{
 paused=!paused;prev=0;
 $('pause').setAttribute('aria-pressed',String(paused));n('pause',paused?'再開':'一時停止');
 release();updateAudio();
});
function setNotch(value){
 if(drivingMode!=='manual'||paused||run.mode==='finished'||!NOTCHES.includes(value))return;
 manualNotch=value;run.held=value>0;still();
}
function changeMode(mode){
 if(run.mode==='running'||mode===drivingMode)return;
 drivingMode=mode;reset();
}
$('simpleMode').addEventListener('click',()=>changeMode('simple'));
$('manualMode').addEventListener('click',()=>changeMode('manual'));
for(const button of notchButtons)button.addEventListener('click',()=>setNotch(Number(button.dataset.notch)));
function reset(focus=false){
 run=createRun(serviceId);paused=false;prev=0;lastResult=null;
 $('result').hidden=true;$('pause').setAttribute('aria-pressed','false');n('pause','一時停止');
 release();
 if(focus)(drivingMode==='manual'?notchButtons[0]:pedal).focus({preventScroll:true});
}
$('restart').addEventListener('click',()=>reset());
$('again').addEventListener('click',()=>{reset(true);(drivingMode==='manual'?$('masterController'):pedal).scrollIntoView({block:'nearest'})});
$('finish').addEventListener('click',()=>{if(finish(run))release()});

function clock(s){const x=Math.floor(s);return Math.floor(x/60)+':'+String(x%60).padStart(2,'0')}
function diffLabel(value,unit,a,b,digits=0,base='ちょうど'){
 return Math.abs(value)<(.5*10**-digits)?base:Math.abs(value).toFixed(digits)+unit+(value<0?a:b);
}
function updateUI(force=false){
 const i=Math.floor(run.elapsed*12);
 if(!force&&i===lastUI)return;
 lastUI=i;
 const v=run.speed*3.6,limit=speedLimit(run.position),d=GOAL-run.position,late=run.elapsed-serviceFor(serviceId).target;
 const high=v>limit+1,restriction=approachRestriction(run.position,run.speed),telemetry=routeTelemetry(run.position,run.speed),manual=drivingMode==='manual';
 $('simpleMode').disabled=$('manualMode').disabled=run.mode==='running';
 $('simpleMode').setAttribute('aria-pressed',String(!manual));$('manualMode').setAttribute('aria-pressed',String(manual));
 $('masterController').hidden=!manual;pedal.hidden=manual;$('driveHint').hidden=manual;
 n('modeNote',manual?'6段の操作位置を保持':'押すと加速・離すと最大制動');
 n('bestScore',bests[serviceId][drivingMode]===null?'—':bests[serviceId][drivingMode]+' 点');
 for(const button of serviceButtons){button.disabled=run.mode==='running';button.setAttribute('aria-pressed',String(button.dataset.service===serviceId))}
 n('serviceTarget',clock(serviceFor(serviceId).target));
 showSchedule();
 n('notchState',notchLabel(manualNotch)+' · '+notchNames[manualNotch]);
 for(const button of notchButtons){button.disabled=paused||run.mode==='finished';button.setAttribute('aria-pressed',String(Number(button.dataset.notch)===manualNotch))}
 n('nextLimit',telemetry.nextLimit===null?'次の制限なし':'次の制限 '+telemetry.nextLimit+' km/h · '+Math.ceil(telemetry.nextDistance)+' m');
 n('braking',Math.ceil(telemetry.braking)+' m');$('routeMarker').style.left=(telemetry.progress*100)+'%';
 pedal.dataset.held=String(run.held&&!paused);
 pedal.disabled=paused||run.mode==='finished';
 $('pause').disabled=run.mode==='finished';
 $('speed').closest('.dial').dataset.warn=String(high);
 $('speedBar').value=v;
 n('speed',Math.round(v));n('limit',limit);
 n('distance',Math.abs(d)>=1000?(Math.abs(d)/1000).toFixed(2):Math.abs(d)<100?Math.abs(d).toFixed(1):Math.round(Math.abs(d)));
 n('distanceUnit',Math.abs(d)>=1000?'km':d<0?'m 超過':'m');
 n('time',clock(Math.abs(Math.ceil(-late))));n('timeNote',late>0?'遅れ':'定刻まで');
 const brakeAdvice=manual?'B3に入れてブレーキ':'指を離してブレーキ';
 const advice=paused?'一時停止中':run.mode==='ready'?'発車できます':run.mode==='finished'?'運転終了':
  d<0&&v>1?'停止位置を通過 · ブレーキ':d<32&&v<.2?'停止位置を確認':d<Math.max(19,brakeDistance(run.speed)+13)&&v>2?brakeAdvice:high?'速度超過 · 減速してください':restriction?`${restriction.limit}制限まで ${Math.ceil(restriction.distance)}m · 減速`:d<245?'夕凪駅に接近':v>0?(manual?notchLabel(manualNotch)+' · '+notchNames[manualNotch]:run.held?'力行 · 加速中':'制動 · 減速中'):(manual?'P1 / P2で発車':'押して発車');
 n('advice',advice);$('advice').dataset.warn=String(!paused&&run.mode==='running'&&(high||!!restriction||((d<0||d<brakeDistance(run.speed)+13)&&v>2)));
 const progress=clamp(run.position,0,GOAL);
 $('track-meter').setAttribute('aria-valuenow',String(Math.round(progress)));
 $('track-meter').firstElementChild.style.width=(progress/GOAL*100)+'%';
 $('finish').hidden=!(run.mode==='running'&&!paused&&run.speed<.05&&run.position>=GOAL-32&&Math.abs(d)>2);
 updateAudio();
 if(run.result&&lastResult!==run.result){
  const {offset,late,points,grade}=run.result;lastResult=run.result;
  $('result').hidden=false;n('resultTitle',Math.abs(offset)>32?'停止位置を大きく通過':'夕凪駅 到着');
  n('grade',grade);
  n('offset',diffLabel(offset,' m','手前','超過',1));
  n('punctuality',diffLabel(late,'秒','早着','遅れ',0,'定刻'));
  n('points',points+' / 100');n('overTime',run.result.overspeed.toFixed(1)+' 秒');
  if(bests[serviceId][drivingMode]===null||points>bests[serviceId][drivingMode]){
   bests[serviceId][drivingMode]=points;try{localStorage.setItem(bestKey(drivingMode,serviceId),String(points))}catch{}
   n('bestScore',points+' 点');
  }
  n('resultService',serviceFor(serviceId).name+' · '+(manual?'本格マスコン':'かんたん'));
  runLog=appendRunLog(runLog,run,drivingMode);try{localStorage.setItem(logKey,JSON.stringify(runLog))}catch{}showLog();
  manualNotch=-3;n('notchState','B3 · 強ブレーキ');for(const button of notchButtons)button.setAttribute('aria-pressed',String(Number(button.dataset.notch)===-3));
  $('result').focus({preventScroll:true});$('result').scrollIntoView({block:'nearest'});
 }
}
function fit(){
 const b=canvas.getBoundingClientRect();if(!b.width||!b.height)return;
 const scale=Math.min(devicePixelRatio||1,1.65);
 viewWidth=Math.min(W,H*b.width/b.height);
 canvas.width=Math.min(1700,Math.round(b.width*scale));canvas.height=Math.min(980,Math.round(b.height*scale));
 dirty=true;launch();
}
function launch(){
 if(!raf&&!document.hidden&&(dirty||!paused&&(run.mode==='running'||power(performance.now()))))raf=requestAnimationFrame(frame);
}
function frame(now){
 raf=0;if(document.hidden)return;
 const press=power(now);
 if(!paused&&(run.mode==='running'||press)){
  const oldPos=run.position;
  step(run,prev?Math.min(1,(now-prev)/1000):1/60,drivingMode==='manual'?manualNotch:press);
  if(run.position!==oldPos||press||run.held||run.mode==='finished')dirty=true;
  updateUI();
 }
 prev=paused||!(run.mode==='running'||press)?0:now;
 if(dirty&&(now-painted>=29||paused)){
  render();dirty=false;painted=now;
 }
 launch();
}
if('ResizeObserver' in window)new ResizeObserver(fit).observe(canvas);
else window.addEventListener('resize',fit);
fit();updateUI(true);showLog();launch();
