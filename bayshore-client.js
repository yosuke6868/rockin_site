import {FORK,ROUTES,route,startsFor,section,station,terrainAt,chooseRoute,distanceKm,mapMetres,track,trackPoint,roadPose,roadHeight,networkPath,seeded,makeDrive,laneChange,lead,advance,daikokuOption,chooseDaikoku,leaveDaikoku,inRestArea} from '/bayshore-sim.mjs';
import {NETWORK_ENTRIES,NETWORK_MAINLINES,directionLabels,mainlineCoords} from '/shuto-network.mjs';

import {daikokuAvailable,YOKOHAMA_SIGHTS} from '/yokohama-scene.mjs';
import {makeYokohamaRenderer} from '/yokohama-render.mjs';
import {createFacadeRenderer,facadeProfile} from '/city-facade.mjs';
import {createDrawClock,createFrameMeter} from '/flight-performance.mjs';

const enclosed=kind=>kind==='tunnel'||kind==='spiral';

const $=id=>document.getElementById(id),cv=$('dash'),g=cv.getContext('2d');
const W=1100,H=610,CX=550,CY=251,F=735,EYE=1.69,NEAR=2.5;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let run=makeDrive(),paused=reduce,dirty=true,raf=0,idle=0,onscreen=true,last=0,lastTick=-1,viewWidth=W,resultSent=false,effectT=0;
const EFFECT_LENGTH=4.7;
let portView=false,fpsEnabled=false;
const drawClock=createDrawClock(),frameMeter=createFrameMeter();
let clipL=0,clipR=W,clipT=0,clipB=H;
const outside=(l,t,r,b,pad=0)=>r<clipL-pad||l>clipR+pad||b<clipT-pad||t>clipB+pad;
const facade=createFacadeRenderer();
const random=seeded(70512),pick=a=>a[Math.floor(random()*a.length)];
const sky=document.createElement('canvas');sky.width=W;sky.height=H;
const colors={warm:'#ffca85',tail:'#ff6466',ice:'#84c9ff',teal:'#64f3e4',white:'#eff8ff',violet:'#b28dff',fire:'#ff8e39',soot:'#41384b'};
const glows=Object.fromEntries(Object.entries(colors).map(([k,c])=>{
 const a=document.createElement('canvas');a.width=90;a.height=90;const b=a.getContext('2d'),q=b.createRadialGradient(45,45,0,45,45,45);
 q.addColorStop(0,c+'ef');q.addColorStop(.16,c+'a1');q.addColorStop(.48,c+'32');q.addColorStop(1,c+'00');
 b.fillStyle=q;b.fillRect(0,0,90,90);return[k,a];
}));
function glow(x,y,w,h,c,a=1){if(outside(x-w,y-h,x+w,y+h))return;const alpha=g.globalAlpha;g.globalAlpha*=a;g.drawImage(glows[c],x-w,y-h,w*2,h*2);g.globalAlpha=alpha}
const port=makeYokohamaRenderer(g,mapMetres,{F,X:CX,W,H,glow});
const waterfront=()=>activeRoute().network&&!enclosed(laneSection(run.pos).kind)&&port.visible(trackPoint(run.pos,run.path));
{
 const a=sky.getContext('2d'),r=a.createLinearGradient(0,0,0,333);
 r.addColorStop(0,'#070e25');r.addColorStop(.54,'#152645');r.addColorStop(.80,'#3d4161');r.addColorStop(.96,'#714b64');r.addColorStop(1,'#3c435f');
 a.fillStyle=r;a.fillRect(0,0,W,H);
 for(const [x,y,s,h,c] of [[133,291,290,80,'#7763b0'],[595,316,265,55,'#e7887f'],[925,301,280,73,'#5e75b2']]){
  a.save();a.translate(x,y);a.scale(s,h);const b=a.createRadialGradient(0,0,0,0,0,1);
  b.addColorStop(0,c+'8a');b.addColorStop(1,c+'00');a.fillStyle=b;a.fillRect(-1,-1,2,2);a.restore();
 }
 for(let i=0;i<62;i++){a.fillStyle=i%5===0?'#d8e6ffaa':'#b6c5e957';a.fillRect(random()*W,22+random()*212,i%5===0?1.3:.8,.9)}
 for(let i=0;i<76;i++){
  const x=i*15+random()*12,h=7+random()*55,w=7+random()*22;
  a.fillStyle=pick(['#141d36','#1a233a','#1d273d','#222a43']);a.fillRect(x,321-h,w,h+24);
  for(let j=4;j<h-3;j+=5)if(random()>.42){a.fillStyle=pick(['#a3bfdb85','#f3c08f92','#d0b5dd82']);a.fillRect(x+2+random()*(w-4),320-h+j,1.4,1.2)}
 }
}
function makeScenery(course){
 const objects=[],rnd=seeded(147065),put=(pos,x,type,extra={})=>objects.push({pos,x,type,...extra});
 for(let p=26;p<course.end+440;p+=35){
  const z=terrainAt(p,course.id);
  if(enclosed(z)){
   put(p,-3.55,'ceiling');put(p,2.7,'ceiling');
   if(z==='spiral'){put(p,-7.04,'chevron');put(p,7.04,'chevron')}
   else if(Math.floor(p/35)%3===0){put(p,-6.6,'tunnelMark');put(p,6.6,'tunnelMark')}
  }else if(z==='parkramp'){
   put(p,-4.9,'lamp',{tint:'warm'});
  }else if(z!=='parking'){
   put(p,-7.55,'lamp',{tint:z==='bridge'?'teal':z==='canyon'?'violet':'warm'});
   put(p+14,16.7,'lamp',{tint:z==='loop'||z==='city'?'ice':'warm'});
  }
 }
 let nextSign=-1;
 for(const [i,z] of course.sections.entries()){
  const prev=course.sections[i-1],next=course.sections[i+1];
  if(enclosed(z.kind)&&!enclosed(prev?.kind)&&z.from>30)put(z.from,0,'portal');
  if(enclosed(z.kind)&&!enclosed(next?.kind)&&z.to<course.end-30)put(z.to,0,'portal',{exit:true});
  if(next&&z.to>155&&z.to-148>nextSign&&(z.kind!=='spiral'||next.kind!=='spiral')){
   put(z.to-148,0,'sign',{num:z.code,title:next.name.split(' → ')[0],sub:z.id==='city'?'11 台場線 / B 葛西方面':next.code+' この先 '+next.name.split(' → ').at(-1)});
   nextSign=z.to+85;
  }
  if(['city','canyon','loop','ramp'].includes(z.kind))for(let q=z.from+350;q<z.to-100;q+=401)put(q,0,'overpass',{level:Math.floor(q/401)%4===0?5:0});
  if(z.kind==='bridge'&&z.landmark&&prev?.landmark!==z.landmark){
   let last=i;
   while(course.sections[last+1]?.landmark===z.landmark)last++;
   const span=course.sections[last].to-z.from;
   const rainbow=z.landmark==='レインボーブリッジ';
   if(rainbow){
    for(const t of [.18,.86])put(z.from+t*span,0,'tower');
    for(let t=z.from+19;t<z.from+span;t+=24)put(t,0,'bridgeCable',{start:z.from,span});
   }else{
    const single=z.landmark==='鶴見つばさ橋';
    for(const f of single?[.28,.72]:[.22,.78]){
     const pylon=z.from+span*f;
     put(pylon,single?0:6.9,'stayTower',{single});
     for(const side of [-1,1])for(let k=24;k<Math.min(span*.26,310);k+=27)
      put(pylon+side*k,single?0:6.9,'stayCable',{single,pylon,reach:k});
    }
   }
  }
 }
 if(course.parking){
  put(course.parking.entry-86,0,'sign',{num:'PA',title:'大黒PA',sub:'駐車場・休憩'});
  put(course.parking.merge-142,0,'sign',{num:'PA',title:'本線へ合流',sub:'大黒JCT'});
  for(const [d,x,coat] of [[19,-7.5,'#92a5b5'],[34,-7.5,'#564b72'],[22,7.5,'#35536d'],[41,7.5,'#94767b']])
   put(course.parking.stop+d,x,'parkedCar',{coat});
 }
 if(course.network){
  put(185,0,'sign',{num:course.sections[0].code,title:course.stops[0].name,sub:course.name});
  if(course.ohashi)put(course.ohashi.start-72,0,'sign',{num:'JCT',title:'大橋JCT',sub:'連続カーブ · ループへ'});
 }else put(170,0,'sign',{num:'B',title:'大井南',sub:'東京港トンネル方面'});
 put(course.end-65,0,'sign',{num:course.sections.at(-1).code,title:course.stops?.at(-1).name??(course.id==='bay'?'葛西JCT':'浜崎橋JCT'),sub:'ドライブ終点'});
 for(let d=90;d<course.end+360;d+=31+rnd()*28){
  const z=terrainAt(d,course.id),city=z==='city'||z==='canyon'||z==='loop'||z==='ramp';
  const palette=z==='city'||z==='east'?'teal':z==='canyon'?'ice':z==='loop'?'amber':'rose';
  if(enclosed(z)||z==='bridge'||(course.network&&port.lotNear(trackPoint(d,course.id))))continue;
  for(const sign of [-1,1]){
   const near=sign*(24+rnd()*29)+(sign>0?9:0),mid=sign*(62+rnd()*105),chance=rnd();
   const blocks=['#294766','#323758','#344363','#504160','#4a566f','#374775'];
   put(d,near,city||chance>.52?'box':'cargo',{width:11+rnd()*16,height:city?13+rnd()*58:4+rnd()*13,palette,depth:10+rnd()*23,coat:blocks[(rnd()*blocks.length)|0],salt:(rnd()*100)|0});
   if(city||rnd()<.45)put(d+8,mid,'box',{width:16+rnd()*33,height:city?27+rnd()*82:7+rnd()*18,palette,depth:14+rnd()*36,coat:blocks[(rnd()*blocks.length)|0],salt:(rnd()*97)|0});
   // A second tier set back from the road breaks up the near row of boxes.
   if(city&&Math.floor(d/46)%4===0){
    const salt=Math.floor(d)+sign*31;
    put(d+22,sign*(154+salt%44),'box',{width:23+salt%19,height:80+salt%73,depth:30+salt%13,palette,coat:'#273956',salt});
   }
   if(!city&&chance<.075)put(d+13,sign*(47+rnd()*32),'crane',{face:-sign});
  }
 }
 if(course.id==='inner'){
  const start=station('rainbow','inner'),end=station('rainbowWest','inner'),span=end-start;
  for(const t of [.18,.86])put(start+t*span,0,'tower');
  for(let t=start+19;t<end;t+=24)put(t,0,'bridgeCable',{start,span});
  put(station('hamazaki','inner')+155,82,'cityTower');put(station('ichinohashi','inner')-245,64,'cityTower');
 }
 return objects.sort((a,b)=>b.pos-a.pos);
}
let sceneryPath='',scenery;
function activeScenery(){
 if(sceneryPath!==run.path){sceneryPath=run.path;scenery=makeScenery(activeRoute())}
 return scenery;
}
const activeRoute=()=>route(run.path);
const laneSection=d=>section(d,run.path);
const height=d=>roadHeight(d,run.path);

let at=0,base=0,bank=0,cam;
// Grid samples repeat between frames. Only cache world geometry, never a
// camera-relative projection, traffic position, or PA variant across routes.
const mainProjection=new Map(),forkProjection=new Map(),worldSamples=new Map();
let worldPath;
function sampleRoad(d,id){
 if(!Number.isInteger(d))return {...roadPose(d,id),h:roadHeight(d,id)};
 let samples=worldSamples.get(id);
 if(!samples){samples=new Map();worldSamples.set(id,samples)}
 let point=samples.get(d);
 if(!point){
  if(samples.size>=4096)samples.delete(samples.keys().next().value);
  point={...roadPose(d,id),h:roadHeight(d,id)};samples.set(d,point);
 }
 return point;
}
function projectBase(d,id){
 // The only second route in a frame is the other Ariake branch.
 const cache=id===run.path?mainProjection:forkProjection,known=cache.get(d);
 if(known)return known;
 const p=sampleRoad(d,id),dx=p.x-cam.x,dn=p.n-cam.n;
 const q={
  x:dx*cam.fn-dn*cam.fx,z:dx*cam.fx+dn*cam.fn,
  right:p.fn*cam.fn+p.fx*cam.fx,forward:p.fn*cam.fx-p.fx*cam.fn,
  y:EYE+cam.h-p.h,
 };
 cache.set(d,q);
 return q;
}
function P(d,x,y=0,id=run.path){
 const p=projectBase(d,id),k=F/Math.max(NEAR,p.z+x*p.forward);
 return [CX+(p.x+x*p.right)*k,base+(p.y-y+x*bank)*k];
}
// A whole primitive must miss the visible canvas before it can be skipped.
function quadVisible(a,b,c,d){
 return !(a[0]<clipL&&b[0]<clipL&&c[0]<clipL&&d[0]<clipL||
          a[0]>clipR&&b[0]>clipR&&c[0]>clipR&&d[0]>clipR||
          a[1]<clipT&&b[1]<clipT&&c[1]<clipT&&d[1]<clipT||
          a[1]>clipB&&b[1]>clipB&&c[1]>clipB&&d[1]>clipB);
}
function quadPath(a,b,c,d){
 g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(c[0],c[1]);g.lineTo(d[0],d[1]);g.closePath();
}
function quad(a,b,c,d,fill){
 if(!quadVisible(a,b,c,d))return;
 g.beginPath();quadPath(a,b,c,d);g.fillStyle=fill;g.fill();
}
function poly(pts,c,edge,w=1){
 if(!edge&&pts.length===4){quad(pts[0],pts[1],pts[2],pts[3],c);return}
 g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=c;g.fill();
 if(edge){g.strokeStyle=edge;g.lineWidth=w;g.stroke()}
}
function line(a,b,c,w=1){
 if(outside(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1]),w))return;
 g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.strokeStyle=c;g.lineWidth=w;g.stroke();
}
function oval(x,y,rx,ry,c){
 if(outside(x-rx,y-ry,x+rx,y+ry))return;
 g.beginPath();g.ellipse(x,y,rx,ry,0,0,2*Math.PI);g.fillStyle=c;g.fill();
}
function txt(s,x,y,size,c='#effaf9',weight=780,align='center'){g.fillStyle=c;g.font=weight+' '+size+'px system-ui,sans-serif';g.textAlign=align;g.textBaseline='middle';g.fillText(s,x,y)}
function strip(a,b,x1,x2,y,c){quad(P(a,x1,y),P(a,x2,y),P(b,x2,y),P(b,x1,y),c)}
function face(a,b,x,y1,y2,c){quad(P(a,x,y1),P(b,x,y1),P(b,x,y2),P(a,x,y2),c)}
function panel(d,x1,x2,y1,y2,c,edge){
 const a=P(d,x1,y1),b=P(d,x2,y1),e=P(d,x2,y2),f=P(d,x1,y2);
 if(edge)poly([a,b,e,f],c,edge,.85);else quad(a,b,e,f,c);
}
function lit(d,x,y,col,factor=1){
 const [u,v]=P(d,x,y),z=d-at,scale=clamp(150/z,.52,6.8)*factor;
 if(u<-50||u>W+50||v<-50||v>H+50)return;
 glow(u,v,scale*4.6,scale*3.75,col,.78);
 oval(u,v,scale,Math.max(.65,scale*.47),colors[col]);
}
const midcols={dock:['#242a36','#1e2938'],city:['#272e40','#222e43'],east:['#252c3a','#202c3b'],ramp:['#252b42','#323f56'],canyon:['#211f37','#32344d'],loop:['#252b3e','#343e5c'],open:['#202b37','#263846']};
function alternateRamp(a,b,d){
 if(activeRoute().network||d<FORK+45||d>FORK+840)return;
 const other=run.path==='bay'?'inner':'bay';
 if(projectBase(a,other).z<NEAR||projectBase(b,other).z<NEAR)return;
 const project=(l,x,y)=>P(l,x,y,other);
 poly([project(a,-4.2,0),project(a,4.2,0),project(b,4.2,0),project(b,-4.2,0)],'#2b3650');
 for(const x of [-3.95,3.95])poly([project(a,x-.09,.05),project(a,x+.09,.05),project(b,x+.09,.05),project(b,x-.09,.05)],'#87a6b5');
 if(Math.floor(d/12)%2===0)line(project(a,0,.05),project(b,0,.05),'#b6cbd5');
}
function road(a,b,d){
 const id=terrainAt(d,run.path),tunnel=enclosed(id),spiral=id==='spiral',bridge=id==='bridge';
 if(id==='parking'||id==='parkramp'){
  const lot=id==='parking',w=lot?4.3:4.0;
  if(!lot)strip(a,b,-6,6,-.18,'#354450');
  strip(a,b,-w,w,.025,lot?'#333640':'#303741');
  for(const x of [-w+.28,w-.28])strip(a,b,x-.055,x+.055,.039,lot?'#d7c28e':'#e2eaf0');
  if(lot){
   for(const x of [-1,1]){
    strip(a,b,x<0?-10:4.36,x<0?-4.36:10,.019,'#2e3039');
    if(Math.floor(d/5)%2===0)strip(a,b,x<0?-10:4.5,x<0?-4.5:10,.048,'#d9d4c657');
   }
   const stop=activeRoute().parking.stop+4.6,lo=Math.max(a,stop-.33),hi=Math.min(b,stop+.33);
   if(hi>lo)strip(lo,hi,-3.4,3.4,.06,'#f9e5af');
  }
  if(!lot)for(const x of [-w-.24,w+.24]){
   face(a,b,x,-.1,.62,'#46586a');face(a,b,x,.63,.77,'#86adbf');
  }
  return;
 }
 const asphalt=spiral?'#4b3740':tunnel?'#333340':bridge?'#2a3445':'#2a303f';
 if(tunnel){
  strip(a,b,-7.15,7.15,6.7,'#292c3a');
  face(a,b,-7.15,0,6.7,'#3c3c50');face(a,b,7.15,0,6.7,'#434355');
  face(a,b,-7.14,.75,1.82,spiral?'#866456':'#535467');face(a,b,7.14,.75,1.82,spiral?'#96725b':'#626078');
  face(a,b,-7.13,3.45,3.54,'#77768b');face(a,b,7.13,3.45,3.54,'#727085');
  if(Math.floor(d/11)%3===0){face(a,b,-7.1,5.8,6.3,'#575165');face(a,b,7.1,5.8,6.3,'#5a5366')}
 }else if(bridge){
  const bayBridge=section(d,run.path).landmark==='横浜ベイブリッジ';
  const sa=-height(a)-.5,sb=-height(b)-.5;
  poly([P(a,-510,sa),P(a,510,sa),P(b,510,sb),P(b,-510,sb)],'#102d42');
  if(Math.floor(d/11)%3===0){
   for(const x of [-77,-39,48,92]){const u=Math.sin(d*.051+run.t*2.1+x)*9;poly([P(a,x+u,sa),P(a,x+u+13,sa),P(b,x+u+13,sb),P(b,x+u,sb)],'#26516675')}
  }
  if(bayBridge){
   strip(a,b,-7.2,16.4,-4.2,'#2b4052');
   for(const x of [-6.9,16.1]){
    face(a,b,x,-4.4,-1.2,'#526b7d');
    if(Math.floor(d/12)%2===0)line(P(a,x,-4.15),P(b,x,-1.35),'#8ab5c086',1.4);
   }
  }
 }else{
  const [c1,c2]=midcols[id];
  strip(a,b,-670,520,-1.15,c1);
  strip(a,b,-100,-7,-.1,c2);strip(a,b,17,135,-.1,c2);
  if(Math.floor(d/16)%3===0){strip(a,b,-58,-15,-.08,'#293344');strip(a,b,21,76,-.08,'#303746')}
 }
 alternateRamp(a,b,d);
 strip(a,b,-6.7,6.68,0,asphalt);
 strip(a,b,-6.65,-5.50,.018,tunnel?'#45444f':'#323c4e');strip(a,b,5.5,6.65,.018,'#384253');
 for(let lane of [-3.55,0,3.55]){
  for(const dx of [-.91,.91])strip(a,b,lane+dx-.18,lane+dx+.18,.012,tunnel?'#252a3c5d':'#1822353d');
 }
 if(!tunnel){
  strip(a,b,7.4,16.6,-.14,'#313843');strip(a,b,8.85,15.85,-.066,'#2a3041');
  strip(a,b,6.77,8.42,.47,'#566273');
  face(a,b,6.70,0,.46,'#4a5465');face(a,b,8.42,-.14,.46,'#363f56');
  strip(a,b,6.85,8.35,.52,'#687789');
 }
 for(const x of [-5.45,5.45])strip(a,b,x-.063,x+.063,.031,'#d2e3e3');
 if(Math.floor(d/12)%2===0){
  for(const x of [-1.775,1.775])strip(a,b,x-.075,x+.075,.032,tunnel?'#f6e6d2':'#d8e8ee');
  if(!tunnel)strip(a,b,12.45,12.56,-.06,'#abaec3');
 }
 if(!tunnel){
  for(const x of [-6.87,16.79]){
   face(a,b,x,-.17,.49,bridge?'#466576':'#526379');face(a,b,x,.78,.85,bridge?'#9ebfc6':'#8597a9');
   if(Math.floor(d/6)%2===0)face(a,b,x,.30,.83,'#65818d');
  }
 }
 if(tunnel&&Math.floor(d/10)%3===0){strip(a,b,-5.90,-5.74,.047,'#edb982');strip(a,b,5.74,5.90,.047,'#e0b280')}
}
function vehicle(c){
 const d=c.pos,z=d-at,x=c.x;if(z<NEAR+2||z>850)return;
 const [u,v]=P(d,x);if(u<-180||u>W+180||v<0||v>H+190)return;
 const type=c.kind,truck=type==='truck',van=type==='van';
 const w=truck?1.37:van?1.10:1.00,h=truck?3.1:van?2.05:1.45,l=truck?7.7:van?4.9:4.35,son=c.oncoming?-1:1;
 const along=(a,b,y=0)=>P(d+a*son,x+b,y);
 poly([along(-l*.62,-w-.12,.03),along(-l*.62,w+.15,.03),along(l*.52,w+.15,.03),along(l*.52,-w-.12,.03)],'#1018288e');
 const metal=truck?'#5f647b':c.coat,shade='#343947';
 const shell=(a,b,Y)=>along(a,b*w,Y);
 poly([shell(-l*.50,-1,0),shell(-l*.50,-1,h*.76),shell(l*.50,-1,h*.76),shell(l*.50,-1,0)],'#4a5062');
 poly([shell(-l*.50,1,0),shell(-l*.50,1,h*.76),shell(l*.50,1,h*.76),shell(l*.50,1,0)],shade);
 if(!truck&&!van){
  poly([shell(-l*.50,-1,.82),shell(-l*.50,1,.82),shell(-l*.23,.89,h*.92),shell(l*.28,.82,h*.91),shell(l*.48,1,.83),shell(l*.48,-1,.83),shell(l*.28,-.82,h*.91),shell(-l*.23,-.89,h*.92)],metal);
  poly([shell(-l*.45,-.83,.88),shell(-l*.45,.83,.88),shell(-l*.23,.76,h*.89),shell(-l*.23,-.76,h*.89)],'#202d40');
  poly([shell(-l*.24,-.77,h*.89),shell(-l*.24,.77,h*.89),shell(l*.25,.72,h*.98),shell(l*.25,-.72,h*.98)],metal);
 }else{
  poly([shell(-l*.53,-1,h),shell(-l*.53,1,h),shell(l*.36,1,h),shell(l*.36,-1,h)],truck?'#8b97a4':metal);
 }
 const end=c.oncoming?l*.44:-l*.52;
 const drawEnd=(a,y)=>shell(end,a,y);
 poly([drawEnd(-1,.25),drawEnd(1,.25),drawEnd(1,truck?h*.93:van?h*.90:.86),drawEnd(-1,truck?h*.93:van?h*.90:.86)],truck?'#657082':metal,'#c6cbd745',.8);
 if(truck){
  line(drawEnd(0,.36),drawEnd(0,2.67),'#d1d8d3a5',1);
  for(const q of [-.66,.66])line(drawEnd(q,.45),drawEnd(q,2.62),c.oncoming?'#bbc6ca':'#e4b584',1.1);
 }else if(van)poly([drawEnd(-.76,h*.56),drawEnd(.76,h*.56),drawEnd(.74,h*.81),drawEnd(-.74,h*.81)],'#2d3d53');
 const lampHeight=truck?.58:.56,k=c.oncoming?'white':'tail';
 for(const side of [-1,1]){
  const [a,b]=drawEnd(side*.79,lampHeight),sz=clamp(322/z,.70,9);
  glow(a,b,sz*(c.brake?5.9:4.3),sz*(c.brake?4.5:3.25),k,c.oncoming?.76:c.brake?.95:.74);
  line(drawEnd(side*.97,lampHeight),drawEnd(side*.61,lampHeight),c.oncoming?'#e5faff':c.brake?'#ffe3a8':'#ff8f87',Math.max(1,sz*.71));
  const [fx,fy]=P(d+5*son,x+side*.76,.013);
  if(fy>162&&fy<H+6)glow(fx,fy,sz*2.7,sz*5.5,k,c.oncoming?.29:c.brake?.37:.20);
 }
 line(drawEnd(-.19,.43),drawEnd(.19,.43),'#e5e2bc',Math.max(.64,95/z));
 if(type==='taxi')lit(d,x,h*.96,'warm',.67);
}
function sceneryShape(o){
 const {pos:d,x,type}=o,z=d-at;if(z<NEAR||z>1120)return;
 const [u,v]=P(d,x,0);
 if((u<-430||u>W+430)&&!['sign','overpass','portal','tower','bridgeCable','stayTower','stayCable'].includes(type))return;
 if(type==='parkedCar'){
  vehicle({pos:d,x,kind:'sedan',coat:o.coat,brake:false,oncoming:false});
  return;
 }
 if(type==='lamp'){
  const h=7.4,b=x<0?1.5:-1.6;
  line(P(d,x,0),P(d,x,h),'#596b80',clamp(123/z,.68,5));
  line(P(d,x,h),P(d,x+b,h+.26),'#8997a3',clamp(103/z,.65,4));
  lit(d,x+b,h+.26,o.tint,1.23);
  const p=P(d+3,x+b,.03),r=clamp(920/z,2,32);
  glow(p[0],p[1],r*.88,r*1.5,o.tint,.23);return;
 }
 if(type==='ceiling'){
  const p=P(d,x,6.61);
  if(p[1]<-80)return;
  line(P(d,x-.56,6.6),P(d,x+.49,6.6),'#ffe7be',clamp(205/z,.86,8));
  lit(d,x,6.60,'warm',1.12);
  const q=P(d+1,x,.031),r=clamp(1020/z,2,48);
  glow(q[0],q[1],r*.70,r*1.75,'warm',.31);return;
 }
 if(type==='chevron'){
  const side=x<0?-1:1;
  const faceX=x-side*.03;
  g.strokeStyle='#ffc784';g.lineWidth=clamp(88/z,1,6);
  for(let j=0;j<2;j++){
   g.beginPath();g.moveTo(...P(d+j*3-1,faceX,1.02));g.lineTo(...P(d+j*3,faceX,1.65));g.lineTo(...P(d+j*3+1,faceX,1.02));g.stroke();
  }
  lit(d,x,1.4,'warm',.76);return;
 }
 if(type==='stayTower'){
  const towerH=o.single?128:118,joinH=o.single?66:towerH;
  for(const dir of [-1,1]){
   const x0=dir*(o.single?13.4:9.0),x1=o.single?0:dir*8.2;
   poly([P(d,x0-1.8,-4),P(d,x0+1.8,-4),P(d,x1+1.35,joinH),P(d,x1-1.35,joinH)],'#708ba3','#a4c9d5',1.1);
   line(P(d,x0,3),P(d,x1,joinH),'#c0efe4',clamp(145/z,.65,4.4));
   if(!o.single)lit(d,x1,towerH,'tail',1.1);
  }
  if(o.single){panel(d,-1.8,1.8,joinH-2,towerH,'#7994a8','#b7dfe6');lit(d,0,towerH,'tail',1.1)}
  else for(const h of [12,99])panel(d,-8.1,8.1,h-2.4,h+1.2,'#6c849f','#a0c9d3');
  return;
 }
 if(type==='stayCable'){
  if(projectBase(o.pylon,run.path).z<NEAR+1)return;
  const y=(o.single?124:110)-o.reach*.16;
  for(const wx of o.single?[.2]:[-6.75,6.75])line(P(d,wx,.8),P(o.pylon,o.single?wx:Math.sign(wx)*8.1,y),'#b7d6e5b5',clamp(88/z,.7,2.4));
  return;
 }
 if(type==='tunnelMark'){
  const side=x<0?-1:1;
  panel(d,x-.14,x+.14,1.17,1.55,'#6bfcc1','#cee5d7');lit(d,x,1.38,'teal',.66);
  if(z<84)line(P(d,x+side*.36,1.02),P(d,x+side*.14,1.02),'#d8e3b8',.85);
  return;
 }
 if(type==='sign'){
  const overhead=enclosed(terrainAt(d,run.path)),high=overhead?5.85:7.55,w=9.75;
  if(!overhead)for(const sx of [-6.95,6.56])line(P(d,sx),P(d,sx,high+.55),'#617991',clamp(172/z,.65,5.7));
  line(P(d,-7.1,high+.63),P(d,7.1,high+.63),'#7b91a5',clamp(170/z,.65,5));
  panel(d,-w*.5,w*.5,high-2.15,high,'#164941','#9ee1c0');
  const [a,b]=P(d,-w*.44,high-.62),size=clamp(430/z,1.5,26),[cx,cy]=P(d,.16,high-.62);
  if(size>=3.4){
   const t=P(d,-w*.44+.92,high-1.2);
   g.fillStyle='#deefe1';g.fillRect(a,b-size*.43,Math.max(3,t[0]-a),size*1.03);
   txt(o.num,a+Math.max(3,t[0]-a)*.52,b+size*.04,size*(o.num==='C1'?.64:.89),'#214e43',900);
   txt(o.title,cx,cy,size,'#e7fff1',875);
   const [p,q]=P(d,.23,high-1.51);txt(o.sub,p,q,size*.68,'#c1e6d7',700);
  }
  for(const k of [-3.65,0,3.65])lit(d,k,high+.16,'white',.62);
  return;
 }
 if(type==='overpass'){
  const l=o.level||0;
  panel(d,-40,42,5.8+l,7.86+l,'#3f4a63','#69788e');
  panel(d,-41,42,7.86+l,8.71+l,'#283e58','#5b7389');
  for(const k of [-8.8,7.35,21])panel(d,k-.48,k+.48,0,6.25+l,'#42506a');
  for(let k=-29;k<34;k+=5.8)lit(d,k,7.78+l,l?'violet':'ice',.72);
  return;
 }
 if(type==='cityTower'){
  for(const k of [-1,1])line(P(d,x+k*7),P(d,x+k*.45,116),'#d99679',clamp(420/z,.8,4.3));
  for(let h=9;h<110;h+=9){
   const w=7*(1-h/118);
   line(P(d,x-w,h),P(d,x+w,h),h%27?'#f8a663':'#ffe1b4',clamp(275/z,.7,2.6));
   if(h%27===0)lit(d,x,h,'warm',1.5);
  }
  lit(d,x,116,'tail',1.8);
  return;
 }
 if(type==='portal'){
  const c='#5a5c72';
  panel(d,-28,-7.08,-2,8.2,c);panel(d,7.08,29,-2,8.2,c);panel(d,-28,29,6.73,8.21,'#41475d');
  for(const s of [-1,1])panel(d,s*7.35-.13,s*7.35+.13,.0,6.78,'#a3bac3');
  for(let j=-6;j<=6;j+=3)lit(d,j,6.77,o.exit?'ice':'warm',1);
  return;
 }
 if(type==='tower'){
  for(const k of [-9.65,18.8]){
   panel(d,k-.79,k+.79,-5,19.6,'#496b83','#a3dde1');
   line(P(d,k,1),P(d,k,20),'#94ffe0',clamp(220/z,.9,5.0));
   lit(d,k,20.0,'teal',1.45);
  }
  panel(d,-10.2,19.43,16.9,19.0,'#335c72','#92cbd4');
  for(let k=-9.6;k<=19;k+=3)lit(d,k,17.45,'ice',.83);
  return;
 }
 if(type==='bridgeCable'){
  const heights=a=>{
   const t=clamp((a-o.start)/o.span,0,1);
   if(t<.18)return 5+14*t/.18;
   if(t>.86)return 5+14*(1-t)/.14;
   return 7+12*Math.pow((t-.52)/.34,2);
  };
  for(const k of [-9.62,18.77]){
   const h=heights(d);line(P(d,k,.6),P(d,k,h),'#69a4b9ac',clamp(104/z,.66,2.5));
   line(P(d,k,h),P(d+24,k,heights(d+24)),'#a1e8e5',clamp(164/z,.74,3.0));
   if(z<210)lit(d,k,h,'teal',.79);
  }
  return;
 }
 if(type==='crane'){
  const h=type==='crane'?24:17,tip=x+o.face*19,depth=d+7;
  for(const k of [x-1.45,x+1.45]){
   line(P(d,k,-.25),P(d,k,h*.81),'#a66269',clamp(154/z,.85,4.8));
   line(P(d,k,h*.81),P(depth,k,h),'#dc8f80',clamp(121/z,.65,3.5));
   line(P(depth,k,h),P(depth,tip,h*.78),'#e6a37f',clamp(116/z,.65,3.75));
   line(P(depth,k,h-2),P(depth,tip,h*.69),'#874c5c',clamp(100/z,.55,3.1));
  }
  const cable=P(depth,tip,h*.72);line(cable,P(depth,tip,5),'#e7ad96a6',1);
  lit(depth,tip,h*.76,'tail',1.18);lit(depth,x,h,'warm',1.35);
  return;
 }
 if(type==='box'||type==='cargo'||type==='quay'){
  const h=o.height,w=o.width,dep=o.depth??w;
  const y=type==='quay'?-height(d)-1.2:-.87,z2=d+dep,edge=x+(x<0?w*.5:-w*.5),colour=o.coat||'#3d526b',salt=o.salt||Math.trunc(d);
  const a=x-w*.5,b=x+w*.5,top=y+h,bounds=[clipL,clipR,clipT,clipB];
  const profile=facadeProfile({height:h,seed:salt,style:h>40&&salt%3===0?'glass':type==='cargo'?'warehouse':'block'});
  const material={profile,palette:o.palette??(type==='cargo'?'amber':'ice'),seed:salt};
  const f=[P(d,a,top),P(d,b,top),P(d,b,y),P(d,a,y)];
  const near=P(d,edge,top),deep=P(z2,edge,top),nearBase=P(d,edge,y),deepBase=P(z2,edge,y);
  const side=near[0]<deep[0]?[near,deep,deepBase,nearBase]:[deep,near,nearBase,deepBase];
  if(!facade(g,f,material,bounds))quad(...f,colour);
  if(!facade(g,side,{...material,side:true},bounds))quad(...side,'#233a52');
  strip(d,z2,x-w*.5,x+w*.5,y+h,'#43546a');
  if(type==='cargo'){
   if(z<380)for(let i=-1;i<=1;i++)lit(d,x+i*w*.31,top,'warm',.73);
  }else if(h>24&&z<740){
   if(salt%3!==2){
    const c=d+dep*.18,end=d+dep*.80,left=x-w*.32,right=x+w*.32,cap=top+Math.min(11,h*.14);
    panel(c,left,right,top,cap,'#344960');
    face(c,end,x<0?right:left,top,cap,'#263c55');
    strip(c,end,left,right,cap,'#4f6380');
    if(h>58&&salt%2===0){
     line(P(c,x,cap),P(c,x,cap+6),'#7290a3',.8);
     lit(c,x,cap+6,'tail',.9);
    }
   }
   if(profile==='glass')line(P(d,a,top),P(d,b,top),'#b4dbf9b0',clamp(100/z,.65,1.8));
  }
  if(type==='quay'){
   const q=P(d,x,y+.2),r=clamp(540/z,2,23);
   glow(q[0],q[1]+r*.8,r*1.4,r*2.7,x<0?'warm':'ice',.55);
   for(let i=0;i<5;i++)lit(d,x-w*.43+i*w*.22,y+1.3,x<0?'warm':'teal',.83);
  }
 }
}
function firstSceneryAtOrBelow(scenery,far){
 let low=0,high=scenery.length;
 while(low<high){
  const i=(low+high)>>1;
  if(scenery[i].pos>far)low=i+1;else high=i;
 }
 return low;
}
function roadView(){
 const near=at+NEAR,scenery=activeScenery();
 let far=at+960;
 // Don't draw sections that have curled back behind the camera.
 for(let d=at+65;d<far;d+=35)if(projectBase(d,run.path).z<NEAR+7){far=d-35;break}
 const points=[near,far];
 for(let p=Math.ceil(near/3)*3;p<far;p+=p-at<112?3:p-at<440?6:11)points.push(p);
 for(const s of activeRoute().sections){if(s.from>=far)break;if(s.from>near)points.push(s.from)}
 points.sort((a,b)=>b-a);
 const mobile=run.cars.filter(c=>c.pos>near&&c.pos<far&&(!c.oncoming||!enclosed(terrainAt(c.pos,run.path)))).sort((a,b)=>b.pos-a.pos);
 let i=firstSceneryAtOrBelow(scenery,far),j=0;
 for(let k=0;k<points.length-1;k++){
  const b=points[k],a=points[k+1];if(a>=b)continue;road(a,b,(a+b)*.5);
  while((i<scenery.length&&scenery[i].pos>=a)||(j<mobile.length&&mobile[j].pos>=a)){
   const o=scenery[i],c=mobile[j];
   if(o&&o.pos>=a&&(!c||c.pos<a||o.pos>=c.pos)){sceneryShape(o);i++}
   else if(c&&c.pos>=a){vehicle(c);j++}
  }
 }
}
function panel2(x,y,w,h,c,edge=''){
 g.fillStyle=c;g.fillRect(x,y,w,h);
 if(edge){g.strokeStyle=edge;g.lineWidth=1;g.strokeRect(x+.5,y+.5,w-1,h-1)}
}
// Canvas gradients use the current transform at draw time.
function gradient(y1,y2,stops){
 const grad=g.createLinearGradient(0,y1,0,y2);
 for(const [where,colour] of stops)grad.addColorStop(where,colour);
 return grad;
}
const bodyGrad=gradient(457,H,[[0,'#485265'],[.32,'#1d2a42'],[1,'#101825']]);
const glassGrad=gradient(25,475,[[0,'#77a5d606'],[.7,'#93d1ea00'],[1,'#c5c3ed14']]);
const tunnelGrad=gradient(0,H,[[0,'#343342'],[.6,'#424256'],[1,'#253749']]);
function cockpit(){
 poly([[0,0],[W,0],[W,29],[W-53,45],[W-160,23],[167,23],[46,43],[0,25]],'#182639','#42516a',1.3);
 poly([[0,13],[51,34],[26,291],[52,416],[138,469],[0,520]],'#19263b','#4a5669');
 poly([[W,13],[W-55,34],[W-29,302],[W-60,427],[W-107,466],[W,520]],'#172639','#42536c');
 g.fillStyle=glassGrad;g.fillRect(55,35,W-107,423);
 poly([[0,482],[122,461],[388,454],[782,443],[965,465],[W,485],[W,H],[0,H]],bodyGrad,'#697790',2.2);
 line([140,476],[689,476],'#87d7cb61',1.25);line([831,466],[963,481],'#7aa9ba75',1.35);
 const t=run.speed*3.6;
 panel2(238,500,290,81,'#0a2230','#4c7385');
 txt(activeRoute().network?'SHUTO  /  NIGHT DRIVE':run.path==='bay'?'BAYSHORE  /  NIGHT DRIVE':'INNER LOOP  /  NIGHT DRIVE',383,521,14,'#a6e5dd',835);
 line([262,543],[505,543],'#33596a',2.3);
 line([262,543],[262+243*Math.min(1,run.pos/activeRoute().end),543],'#9df6d5',2.3);
 txt(laneSection(run.pos).name,384,562,14,'#dfedfc',770);
 panel2(567,485,229,106,'#101e31','#65928f');
 txt('SPEED',615,504,10,'#97bbcc',860);
 txt(String(Math.round(t)),656,545,43,t>laneSection(run.pos).limit+1?'#ffb58f':'#e9fff7',940);
 txt('km/h',727,548,13,'#b7e1dd',740);
 for(let j=0;j<18;j++){
  const x=589+j*10;line([x,572],[x,577],j/17*115<t?'#9ff7df':'#304b62',1.65);
 }
 g.save();g.translate(675,686);g.rotate(clamp((run.lane*3.55-3.55-run.x)*.07,-.24,.24));
 g.beginPath();g.ellipse(0,0,160,103,0,Math.PI,0);g.strokeStyle='#101623';g.lineWidth=26;g.stroke();
 g.beginPath();g.ellipse(0,0,160,104,0,Math.PI*1.22,Math.PI*1.77);g.strokeStyle='#616c80';g.lineWidth=1.75;g.stroke();
 g.restore();
 for(const x of [106,127,148,974,995,1015])oval(x,529,3.6,3,x===127?'#9bd5d0':'#4b6177');
}
const shrapnel=(()=>{
 const rnd=seeded(131332);
 return Array.from({length:54},()=>({a:rnd()*Math.PI*2,v:58+rnd()*245,l:.35+rnd()*.95,k:rnd()}));
})();
function impact(){
 const c=run.crash;if(!c)return;
 const t=reduce?1.25:effectT,[x,y]=P(at+Math.max(8,Math.abs(c.offset)+6),c.x,1.55);
 const pop=clamp(c.impact/18,.86,1.48),base=1.08*pop;
 g.save();
 glow(x,y+29,84*base,40*base,'tail',.43);
 // A single flare grows and fades. The rest is steady flame and drifting smoke.
 if(t<.86){
  const p=Math.min(1,t/.23),q=(1-p*.26)*(1-t/.90);
  g.globalCompositeOperation='screen';
  glow(x,y-13,(34+p*139)*base,(28+p*97)*base,'fire',q);
  glow(x,y-9,(17+p*78)*base,(13+p*49)*base,'warm',q*.91);
  glow(x,y-5,(9+p*27)*base,(6+p*23)*base,'white',Math.max(0,q*.74));
  g.globalCompositeOperation='source-over';
 }
 for(let j=0;j<15;j++){
  const z=(t+j*.24)%3.65,a=clamp(z/.4,0,1)*(1-z/4.1),l=(j%4-1.45)*13;
  const u=x+l+Math.sin(z*1.74+j*.64)*(11+z*6),v=y-15-z*(31+j%3*2.8);
  glow(u,v,(25+z*13)*base,(17+z*12)*base,'soot',a*.89);
 }
 if(!reduce&&t<1.5){
  for(const p of shrapnel){
   if(t>p.l)continue;
   const u=x+Math.cos(p.a)*p.v*t*base,v=y-16-Math.sin(p.a)*p.v*t*.76+113*t*t;
   const a=1-t/p.l;g.globalAlpha=a;
   line([u,v],[u-Math.cos(p.a)*p.v*.047,v+Math.sin(p.a)*p.v*.039],p.k>.56?'#fff1c3':'#ff9f58',p.k>.86?2.9:1.45);
  }
  g.globalAlpha=1;
 }
 for(let j=0;j<9;j++){
  const u=x+(j-4)*12*base+Math.sin(j*2+t*6)*5;
  const h=(24+((j*19)%36)+Math.sin(j*4+t*7)*7)*base;
  const rise=clamp(t/.26,.25,1),fade=1-Math.max(0,t-2.1)*.14;
  glow(u,y-5-h*.34,h*.42,h*.94*rise,'fire',.79*fade);
  glow(u,y+4-h*.10,h*.20,h*.51*rise,'warm',.81*fade);
 }
 g.restore();
}
function render(){
 if(!cv.width)return;
 const sx=cv.width/viewWidth,sy=cv.height/H;
 g.setTransform(sx,0,0,sy,-(W-viewWidth)*sx/2,0);
 const shake=run.crash&&!reduce?Math.max(0,1-effectT/.66):0;
 const dx=Math.sin(effectT*64)*13*shake,dy=Math.cos(effectT*47)*7*shake;
 g.translate(dx,dy);
 // Two backing pixels of slack for antialiasing and sprite sampling.
 clipL=(W-viewWidth)/2-dx-2/sx;clipR=clipL+viewWidth+4/sx;
 clipT=-dy-2/sy;clipB=H-dy+2/sy;
 if(worldPath!==run.path){worldPath=run.path;worldSamples.clear()}
 at=run.pos;
 const pose=roadPose(at,run.path);
 cam={...pose,x:pose.x+pose.fn*run.x,n:pose.n-pose.fx*run.x,h:height(at)};
 if(portView){
  const east=port.look.x-cam.x,dn=port.look.n-cam.n,t=Math.hypot(east,dn);
  cam.fx=east/t;cam.fn=dn/t;
 }
 const grade=portView?0:(height(at+2)-height(at-2))/4;
 const sway=reduce?0:Math.sin(at*.225)*Math.min(1.5,run.speed*.055);
 base=portView?328:CY+F*grade+sway;bank=reduce?0:clamp((run.lane*3.55-3.55-run.x)*.010,-.032,.032);
 mainProjection.clear();forkProjection.clear();
 if(enclosed(terrainAt(at,run.path))){
  g.fillStyle=tunnelGrad;g.fillRect(0,0,W,H);
 }else{
  g.fillStyle='#070e25';g.fillRect(-20,-20,W+40,H+40);
  g.drawImage(sky,0,base-CY*.95-17);
 }
 if(waterfront())port.skyline(cam,base,{side:portView,time:run.t});
 if(!portView){
  if(activeRoute().network&&!enclosed(laneSection(run.pos).kind)&&port.lotNear(cam))port.yard(cam,base);
  roadView();impact();cockpit();
 }
}

const map=new Map(),keys=new Set(),pulses={};
let muted=true,audio;
const pNow=()=>performance.now();
const input=k=>keys.has(k)||[...map.values()].includes(k)||(pulses[k]||0)>pNow();
function n(id,s){const e=$(id);if(e.textContent!==String(s))e.textContent=s}
function flag(id,on,label){$(id).setAttribute('aria-pressed',String(on));n(id,label)}
function clear(){map.clear();keys.clear();for(const k in pulses)delete pulses[k];last=0;resetRendering();update(true)}
const wheelControls={gas:0,brake:0,laneLeft:-1,laneRight:1};
const driveDeck=$('gas').closest('.deck');
const nativeTouch='ontouchstart' in window||navigator.maxTouchPoints>0;
const controlAt=target=>target?.closest?.('#gas, #brake, #laneLeft, #laneRight');
function startPress(button,id){
 if(!button||button.disabled||paused||portView||run.done)return;
 const key=button.id,direction=wheelControls[key];
 if(direction)move(direction);
 else {map.set(id,key);update(true)}
}
function move(d){if(!paused&&!portView&&!run.done){laneChange(run,d);update(true)}}
// Touch presses are handled per changed finger. A second finger does not rely
// on the synthetic click that Safari/Chromium can suppress during multitouch.
driveDeck.addEventListener('touchstart',event=>{
 let driving=false;
 for(const touch of event.changedTouches){
  const button=controlAt(touch.target)??controlAt(document.elementFromPoint(touch.clientX,touch.clientY));
  if(!button)continue;
  driving=true;startPress(button,'touch:'+touch.identifier);
 }
 if(driving&&event.cancelable)event.preventDefault();
},{passive:false});
driveDeck.addEventListener('touchmove',event=>{
 if([...event.changedTouches].some(touch=>controlAt(touch.target)||map.has('touch:'+touch.identifier))&&event.cancelable)event.preventDefault();
},{passive:false});
const endTouches=event=>{
 let changed=false;
 for(const touch of event.changedTouches)changed=map.delete('touch:'+touch.identifier)||changed;
 if(changed)update(true);
};
for(const type of ['touchend','touchcancel'])window.addEventListener(type,endTouches);
for(const [id,direction] of Object.entries(wheelControls)){
 const button=$(id);
 for(const type of ['selectstart','contextmenu','dragstart'])button.addEventListener(type,event=>event.preventDefault());
 button.addEventListener('pointerdown',event=>{
  if(event.button!==0||(nativeTouch&&event.pointerType==='touch')||button.disabled||paused||portView||run.done)return;
  event.preventDefault();startPress(button,event.pointerId);
  if(!direction)try{button.setPointerCapture(event.pointerId)}catch{}
 });
 button.addEventListener('lostpointercapture',event=>{if(map.delete(event.pointerId))update(true)});
 button.addEventListener('click',event=>{
  if(event.detail!==0||button.disabled||paused||portView||run.done)return;
  if(direction)move(direction);
  else {pulses[id]=pNow()+240;update(true)}
 });
}
function remove(e){if(map.delete(e.pointerId))update(true)}
window.addEventListener('pointerup',remove);window.addEventListener('pointercancel',remove);
window.addEventListener('blur',clear);
document.addEventListener('visibilitychange',()=>{clear();wake()});
function cruise(){run.cruise=!run.cruise;update(true)}
$('cruise').addEventListener('click',cruise);
window.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
 if(e.code==='KeyC'&&!e.repeat){cruise();return}
 if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)||paused||portView||run.done)return;
 e.preventDefault();
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){if(!e.repeat)move(e.code==='ArrowLeft'?-1:1)}
 else{keys.add(e.code==='ArrowUp'?'gas':'brake');update(true)}
});
window.addEventListener('keyup',e=>{if(keys.delete(e.code==='ArrowUp'?'gas':e.code==='ArrowDown'?'brake':''))update(true)});
$('pause').addEventListener('click',()=>{if(run.done||run.parked||portView)return;paused=!paused;clear();dirty=true;wake()});
function syncStarts(){
 const current=$('spawn').value;
 const sites=startsFor(activeRoute().network?run.path:$('course').value);
 $('spawn').replaceChildren(...sites.map(x=>new Option(x.name,x.id)));
 $('spawn').value=sites.some(x=>x.id===current)?current:activeRoute().network?sites[0].id:'junction';
}
$('course').addEventListener('change',()=>{
 if(!chooseRoute(run,$('course').value)){$('course').value=run.path;return}
 syncStarts();dirty=true;update(true);wake();
});
function reset(path=activeRoute().network?run.path:$('course').value,spawn=$('spawn').value){
 run=makeDrive(spawn,undefined,path);paused=reduce;portView=false;lastTick=-1;resultSent=false;effectT=0;
 $('legacyPicker').hidden=activeRoute().network===true;
 $('legacyMap').hidden=activeRoute().network===true;
 syncStarts();$('spawn').value=run.origin;
 $('result').hidden=true;clear();dirty=true;wake();
}
$('spawn').addEventListener('change',()=>reset());$('reset').addEventListener('click',()=>reset());
$('again').addEventListener('click',()=>{reset();$('gas').focus({preventScroll:true});$('bayshoreApp').scrollIntoView({block:'start'})});
function sound(){
 if(muted){
  try{
   if(!audio){
    const AC=window.AudioContext||window.webkitAudioContext,c=new AC(),a=c.createOscillator(),b=c.createOscillator(),ga=c.createGain(),gb=c.createGain();
    a.type='triangle';b.type='sine';ga.gain.value=0;gb.gain.value=0;a.connect(ga).connect(c.destination);b.connect(gb).connect(c.destination);a.start();b.start();
    audio={c,a,b,ga,gb};
   }
   audio.c.resume().catch(()=>{muted=true;update(true)});muted=false;
  }catch{return}
 }else muted=true;
 update(true);
}
$('sound').addEventListener('click',sound);
function soundFrame(){
 if(!audio)return;
 const {c,a,b,ga,gb}=audio,t=c.currentTime;
 const off=muted||paused||portView||run.parked||document.hidden||run.done;
 a.frequency.setTargetAtTime(37+run.speed*(input('gas')?3.8:2.2),t,.13);
 b.frequency.setTargetAtTime(48+run.speed*1.1,t,.13);
 ga.gain.setTargetAtTime(off?0:.01+run.speed*.0014,t,.13);gb.gain.setTargetAtTime(off?0:.008+run.speed*.001,t,.13);
}
const allRoadPoints=ROUTES.flatMap(r=>track(r.id));
const mapMinX=Math.min(...allRoadPoints.map(p=>p.x)),mapMaxX=Math.max(...allRoadPoints.map(p=>p.x));
const mapMaxN=Math.max(...allRoadPoints.map(p=>p.n)),mapMinN=Math.min(...allRoadPoints.map(p=>p.n));
const mapScale=Math.min((480-100)/(mapMaxX-mapMinX),(425-68)/(mapMaxN-mapMinN));
function mapPoint(p){return [240+(p.x-(mapMaxX+mapMinX)/2)*mapScale,212.5+((mapMaxN+mapMinN)/2-p.n)*mapScale]}
function routePath(points){return points.map((p,i)=>(i?'L':'M')+mapPoint(p).map(v=>v.toFixed(2)).join(' ')).join(' ')}
function initRouteMap(){
 $('routeCommon').setAttribute('d',routePath(track('bay').filter(p=>p.d<=FORK)));
 for(const r of ROUTES)$('route-'+r.id).setAttribute('d',routePath(track(r.id).filter(p=>p.d>=FORK)));
 const ns='http://www.w3.org/2000/svg';
 const flags=[
  ['bay',0,'大井南',13,-3],['bay',FORK,'有明JCT',7,21],
  ['bay',station('tatsumi'),'辰巳',-8,-13],['bay',route('bay').end,'葛西',12,3],
  ['inner',station('rainbow','inner')+410,'レインボーブリッジ',33,16,'end'],
  ['inner',station('hamazaki','inner'),'浜崎橋',13,13],
  ['inner',station('tanimachi','inner'),'谷町',-11,3],
  ['inner',station('takebashi','inner'),'竹橋',10,15],
  ['inner',station('edobashi','inner'),'江戸橋',13,-5],
 ];
 for(const [id,d,label,dx,dy,align] of flags){
  const [x,y]=mapPoint(trackPoint(d,id)),group=document.createElementNS(ns,'g');
  const pin=document.createElementNS(ns,'circle'),name=document.createElementNS(ns,'text');
  pin.setAttribute('cx',x);pin.setAttribute('cy',y);pin.setAttribute('r',label==='有明JCT'?'5':'3.4');
  name.setAttribute('x',x+dx);name.setAttribute('y',y+dy);
  name.setAttribute('text-anchor',align??(dx<0?'end':'start'));
  name.textContent=label;group.append(pin,name);$('routeStops').append(group);
 }
}
initRouteMap();
syncStarts();
const svgNS='http://www.w3.org/2000/svg';
const atlasLines=NETWORK_MAINLINES.map(e=>({...e,points:mainlineCoords(e.id).map(mapMetres)}));
const entryChoice=$('networkCourse'),dirChoice=$('networkDirection'),startChoice=$('networkStart');
const atlas=$('networkMap');
let mapMode='overview',projectAtlas,previewPath='',previewName='',startAt=0;

function fitAtlas(points){
 let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
 for(const p of points){left=Math.min(left,p.x);right=Math.max(right,p.x);top=Math.max(top,p.n);bottom=Math.min(bottom,p.n)}
 const zoom=Math.min(417/Math.max(85,right-left),465/Math.max(85,top-bottom)),x=(left+right)/2,y=(top+bottom)/2;
 return p=>[260+(p.x-x)*zoom,275+(y-p.n)*zoom];
}
const atlasOverview=fitAtlas(atlasLines.flatMap(e=>e.points));
const shapeAtlas=(points,project)=>points.map((p,i)=>(i?'L':'M')+project(p).map(v=>v.toFixed(1)).join(' ')).join(' ');
const newSvg=(name,attrs={})=>{
 const element=document.createElementNS(svgNS,name);
 for(const [k,v] of Object.entries(attrs))element.setAttribute(k,v);
 return element;
};
for(const entry of atlasLines){
 const line=newSvg('path',{'data-region':entry.area,'data-line':entry.id});
 $('networkLines').append(line);
 entry.svg=line;
}
const allFlags=[
 ['k7-northwest',-1,'横浜青葉',-9,-11,'end'],['yokohane',-1,'横浜',-10,-7,'end'],
 ['bay-west',0,'並木',10,-6],['c2',-1,'葛西',12,-4],
 ['bay-east',-1,'高谷',-12,-12,'end'],['omiya',-1,'さいたま',-9,-9,'end'],
 ['misato',-1,'三郷',10,-6],['c1',0,'都心',10,4],
];
function drawAtlas(){
 const course=route(previewPath),o=course.ohashi;
 const loop=o?course.line.filter(p=>p.d>=o.turnFrom&&p.d<=o.turnTo):[];
 const pa=course.parking;
 const parking=pa?course.line.filter(p=>p.d>=pa.entry&&p.d<=pa.merge):[];
 atlas.dataset.mode=mapMode;
 projectAtlas=mapMode==='overview'?atlasOverview:fitAtlas(mapMode==='ohashi'?loop:mapMode==='daikoku'?parking:course.line);
 for(const entry of atlasLines)entry.svg.setAttribute('d',shapeAtlas(entry.points,projectAtlas));
 // The selected trip includes its exact mainlines. Draw the modeled spiral in amber.
 $('networkCourseLine').setAttribute('d',shapeAtlas(course.line,projectAtlas));
 $('networkSpiralLine').setAttribute('d',o?shapeAtlas(loop,projectAtlas):'');
 $('networkPaLine').setAttribute('d',pa?shapeAtlas(parking,projectAtlas):'');
 const group=$('networkLabels');group.replaceChildren();
 const shown=[];
 function label(p,text,dx=9,dy=-9,align='start'){
  const [x,y]=projectAtlas(p);
  if(x<12||x>508||y<14||y>530||shown.some(([a,b])=>Math.hypot(x-a,y-b)<45))return;
  shown.push([x,y]);
  const name=newSvg('text',{x:x+dx,y:y+dy,'text-anchor':align});
  name.textContent=text;
  group.append(newSvg('circle',{cx:x,cy:y,r:3.2}),name);
 }
 if(mapMode==='overview'){
  for(const [id,i,item,dx,dy,align] of allFlags){
   label(atlasLines.find(e=>e.id===id).points.at(i),item,dx,dy,align);
  }
 }else if(mapMode==='ohashi'){
  const text=newSvg('text',{x:260,y:278,'text-anchor':'middle'});text.textContent='大橋JCT · 2周';group.append(text);
 }else{
  const marks=course.stops;
  const put=(stop,dy=-9)=>{const pt=trackPoint(stop.d,course.id);const [x]=projectAtlas(pt);label(pt,stop.name,x>375?-9:9,dy,x>375?'end':'start')};
  if(mapMode==='daikoku'){
   for(const [d,name] of [[pa.stop,'大黒PA・停車'],[pa.entry,'入口'],[pa.merge,'本線合流']])put({d,name});
  }else{
   put(marks[0]);put(marks.at(-1));
   if(o)put({d:o.turnFrom,name:'大橋JCT'});
   if(pa)put({d:pa.stop,name:'大黒PA'});
   for(const s of marks.slice(1,-1).filter(s=>s.name.endsWith('JCT')))put(s);
   if(['yokohane','haneda-yokohama','yokohama-port','bay-west'].includes(course.entryId)){
    const landmark=YOKOHAMA_SIGHTS[0];
    const pt=mapMetres(landmark.ll),[x]=projectAtlas(pt);
    label(pt,'みなとみらい',x>370?-8:8,20,x>370?'end':'start');
   }
  }
 }
 const north=newSvg('text',{x:482,y:39,class:'map-north','text-anchor':'middle'});north.textContent='▲ N';group.append(north);
 const marker=(el,p)=>{const [x,y]=projectAtlas(p);$(el).setAttribute('transform','translate('+x.toFixed(1)+' '+y.toFixed(1)+')')};
 marker('networkOrigin',trackPoint(startAt,course.id));
 marker('networkFinish',trackPoint(course.end,course.id));
 for(const el of ['networkOrigin','networkFinish'])$(el).toggleAttribute('hidden',['ohashi','daikoku'].includes(mapMode));
 for(const button of document.querySelectorAll('.network-map-modes button')){
  button.setAttribute('aria-pressed',String(button.value===mapMode));
  if(button.value==='ohashi')button.hidden=!o;
  if(button.value==='daikoku')button.hidden=!pa;
 }
 updateNetworkPin();
}
function updateNetworkPin(){
 if(!previewPath||!projectAtlas)return;
 const active=run.path===previewPath;
 const pin=$('networkPin');pin.toggleAttribute('hidden',!active);
 if(active){
  const [x,y]=projectAtlas(trackPoint(run.pos,run.path));
  pin.setAttribute('transform','translate('+x.toFixed(1)+' '+y.toFixed(1)+')');
  n('networkReadout','現在地 '+distanceKm(run.pos)+' / '+distanceKm(activeRoute().end)+' km');
 }else n('networkReadout',previewName);
}
function updateNetworkChoice(resetStarts=false){
 const id=entryChoice.value;
 if(resetStarts){
  const dir=dirChoice.value==='r'?'r':'f';
  dirChoice.replaceChildren(...directionLabels(id).map((name,i)=>new Option(name,i?'r':'f')));
  dirChoice.value=dir;
 }
 const reversed=dirChoice.value==='r';
 const supportsPA=daikokuAvailable(id);
 $('paChoiceLabel').hidden=!supportsPA;
 if(!supportsPA)$('paChoice').checked=false;
 previewPath=networkPath(id,reversed,supportsPA&&$('paChoice').checked);
 const course=route(previewPath),starts=course.starts;
 if(resetStarts)startChoice.replaceChildren(...starts.map(s=>new Option(s.name,s.id)));
 startAt=starts.find(s=>s.id===startChoice.value)?.from??0;
 if((mapMode==='ohashi'&&!course.ohashi)||(mapMode==='daikoku'&&!course.parking))mapMode='course';
 previewName=course.name;
 n('networkSummary',id==='yaesu'?'八重洲線は実際には長期通行止め。ゲーム内の記録走行です。':
  (course.ohashi?(reversed?'C2から3号へ上る':'3号からC2へ下る')+' · 2周 / 高低差 約70 m · ':'')+
  (course.parking?'大黒PA経由 · ':'')+(startAt>0?'残り ':'全長 ')+distanceKm(course.end-startAt)+' km');
 drawAtlas();
}
for(const [area,groupName] of Object.entries({tour:'つながるおすすめコース',tokyo:'東京・千葉',yokohama:'神奈川・横浜',saitama:'埼玉',archive:'記録走行'})){
 const group=document.createElement('optgroup');group.label=groupName;
 for(const e of NETWORK_ENTRIES.filter(r=>r.area===area))group.append(new Option(e.code+' '+e.title,e.id));
 entryChoice.append(group);
}
entryChoice.value='ohashi-n';
entryChoice.addEventListener('change',()=>{dirChoice.value='f';$('paChoice').checked=false;mapMode='course';updateNetworkChoice(true)});
dirChoice.addEventListener('change',()=>updateNetworkChoice(true));
startChoice.addEventListener('change',()=>updateNetworkChoice());
$('paChoice').addEventListener('change',()=>updateNetworkChoice(true));
for(const button of document.querySelectorAll('.network-map-modes button'))button.addEventListener('click',()=>{mapMode=button.value;drawAtlas()});
function selectTrip(id,preset){
 entryChoice.value=id;dirChoice.value='f';
 $('paChoice').checked=preset==='daikoku';
 mapMode=preset==='daikoku'?'daikoku':id==='ohashi-n'?'ohashi':'course';
 updateNetworkChoice(true);
 if(preset==='minato'){
  const start=route(previewPath).starts.find(x=>x.name==='みなとみらい');
  if(start){startChoice.value=start.id;updateNetworkChoice()}
 }
}
for(const button of document.querySelectorAll('button[data-network]'))button.addEventListener('click',()=>{
 selectTrip(button.dataset.network,button.dataset.starthere);
});
function goToWind(){
 $('bayshoreApp').scrollIntoView({block:'start'});
 const control=paused?$('pause'):$('gas');control.focus({preventScroll:true});
}
$('driveNetwork').addEventListener('click',()=>{reset(previewPath,startChoice.value);goToWind()});
$('driveLegacy').addEventListener('click',event=>{event.preventDefault();reset($('course').value,'dock');goToWind()});
const shortcut=new URL(location.href).searchParams.get('trip');
if(shortcut==='daikoku')selectTrip('bay-west','daikoku');
else if(shortcut==='minato')selectTrip('yokohane','minato');
else updateNetworkChoice(true);
$('portLook').addEventListener('click',()=>{
 if(!portView&&!waterfront())return;
 portView=!portView;clear();dirty=true;wake();
});
$('paTurn').addEventListener('click',()=>{
 if(!chooseDaikoku(run))return;
 const c=activeRoute();
 entryChoice.value=c.entryId;dirChoice.value=c.reversed?'r':'f';$('paChoice').checked=!!c.parking;
 updateNetworkChoice(true);syncStarts();
 // Keep reset anchored to the road the driver started on, where possible.
 if(startsFor(c.id).some(s=>s.id===run.origin))$('spawn').value=run.origin;
 lastTick=-1;dirty=true;update(true);wake();
});
$('paLeave').addEventListener('click',()=>{
 if(!leaveDaikoku(run))return;
 portView=false;paused=false;clear();dirty=true;wake();
 if(!$('gas').disabled)$('gas').focus({preventScroll:true});
});
function clock(s){const r=Math.round(s);return Math.floor(r/60)+'分'+String(r%60).padStart(2,'0')+'秒'}
function update(force=false){
 const tick=Math.floor(run.t*10);if(!force&&tick===lastTick&&(!run.done||resultSent))return;lastTick=tick;
 const course=activeRoute(),zone=laneSection(run.pos),ahead=lead(run),gap=ahead?ahead.pos-run.pos:Infinity,v=Math.round(run.speed*3.6);
 n('speed',v);$('speed').dataset.warn=String(v>zone.limit);
 n('limit',zone.limit);n('gap',gap>999?'—':Math.round(gap));n('left',((course.end-run.pos)/1000).toFixed(2));
 n('roadStatus',zone.code+'　'+zone.name);n('brief',zone.brief);
 const ramp=course.ohashi;
 const onRamp=ramp&&run.pos>=ramp.start&&run.pos<=ramp.end;
 $('rampStatus').hidden=!onRamp;
 if(onRamp){
  const phase=run.pos<ramp.turnFrom?'進入':run.pos<ramp.lap2?'1周目':run.pos<ramp.turnTo?'2周目':'合流へ';
  n('rampStatus',phase+' · '+(ramp.atStart>ramp.atEnd?'下り':'上り')+' '+Math.round(Math.abs(height(run.pos)-ramp.atStart))+' m');
 }
 updateNetworkPin();
 const beforeFork=!course.network&&run.pos<FORK&&!run.done;
 $('course').disabled=!beforeFork;
 n('routeHint',beforeFork?'有明JCTまで '+((FORK-run.pos)/1000).toFixed(1)+' km · 分岐先を選べます':course.course+' · 出発区間で再選択');
 if(!course.network){
  const map=$('routeMap');map.dataset.route=run.path;
  const [x,y]=mapPoint(trackPoint(run.pos,run.path));
  $('routePin').setAttribute('transform','translate('+x.toFixed(2)+' '+y.toFixed(2)+')');
  n('routeReadout',course.course+' · '+distanceKm(run.pos)+' / '+distanceKm(course.end)+' km');
 }
 const paOffer=daikokuOption(run),inPA=inRestArea(course,run.pos),hasPort=waterfront()&&!run.done;
 $('paTurn').hidden=!paOffer||portView;
 $('paLeave').hidden=!run.parked;
 $('portLook').hidden=!hasPort;
 $('localActions').hidden=!(hasPort||paOffer||inPA||run.parked);
 n('localHint',run.parked?'大黒PAで休憩中':portView?'みなとみらいの夜景 · 走行は停止中':inPA?(run.paServed?'大黒PA出口 → 本線':'大黒PA · 駐車場へ'):paOffer?('大黒PA入口まで '+Math.round(paOffer.left)+' m'):'横浜港 · みなとみらい');
 flag('paTurn',!!paOffer?.planned,paOffer?.planned?'大黒PA経由 ✓':'大黒PAへ');
 flag('portLook',portView,portView?'運転席に戻る':'横浜の夜景を見る');
 flag('cruise',run.cruise,run.cruise?'巡航 ON':'巡航 OFF');flag('pause',paused||portView,paused?'再開':'一時停止');flag('sound',!muted,muted?'音 OFF':'音 ON');
 $('pause').disabled=run.parked||portView||run.done;
 const blocked=paused||portView||run.parked||run.done;
 $('laneLeft').disabled=run.lane===0||inPA||blocked;$('laneRight').disabled=run.lane===2||inPA||blocked;
 $('gas').disabled=blocked;$('brake').disabled=blocked;
 $('gas').dataset.active=String(input('gas')&&!blocked);$('brake').dataset.active=String(input('brake')&&!blocked);
 [...$('laneDots').children].forEach((e,i)=>e.classList.toggle('lit',i===run.lane));
 const warning=run.parked||portView?'':paused?'一時停止中':run.crash?'衝突 · 走行終了':run.done?'ドライブ終了':run.feedback&&run.t-run.lastFeedback<2.7?run.feedback:gap<13?'車間が詰まっています':'';
 $('notice').hidden=!warning;$('notice').dataset.crash=String(!!run.crash);n('notice',warning);
 const progress=$('progress');progress.setAttribute('aria-valuemax',String(Math.round(course.end)));progress.setAttribute('aria-valuenow',String(Math.round(run.pos)));progress.firstElementChild.style.width=run.pos/activeRoute().end*100+'%';
 if(run.done&&!resultSent&&(!run.crash||effectT>=3.35||reduce)){
  resultSent=true;$('result').hidden=false;
  n('resultTitle',run.crash?'衝突で走行終了':course.course+' 完走');
  n('summary',((run.pos-run.start)/1000).toFixed(1)+' km · '+clock(run.t)+' · 車線変更 '+run.moves+'回 · 接触判定 '+run.touches+'回');
  $('result').focus({preventScroll:true});$('result').scrollIntoView({block:'nearest'});
 }
 soundFrame();
}
function fit(){
 const b=cv.getBoundingClientRect(),q=Math.min(devicePixelRatio||1,1.58);if(!b.width||!b.height)return;
 viewWidth=Math.min(W,H*b.width/b.height);cv.width=Math.min(1690,Math.round(b.width*q));cv.height=Math.min(980,Math.round(b.height*q));resetRendering();dirty=true;wake();
}
function moving(){return !paused&&!portView&&!run.parked&&(!run.done||run.crash&&!reduce&&effectT<EFFECT_LENGTH)}
function wake(){
 if(raf||idle||document.hidden)return;
 if(onscreen&&(dirty||moving()))raf=requestAnimationFrame(frame);
 else if(!onscreen&&moving())idle=setTimeout(()=>{idle=0;frame(pNow())},200);
}
function driving(){return !paused&&!portView&&!run.parked&&!run.done}
function fpsStatus(){
 return document.hidden||!onscreen?'画面外 · 計測停止':run.parked?'大黒PAで休憩中':portView?'夜景ビュー · 計測停止':paused?'一時停止中':run.done?'走行終了':'計測中…';
}
function resetMeter(){
 frameMeter.reset();
 if(fpsEnabled)n('fpsReadout',fpsStatus());
}
function resetRendering(){drawClock.reset();resetMeter()}
$('fpsToggle').addEventListener('click',()=>{
 fpsEnabled=!fpsEnabled;$('fpsReadout').hidden=!fpsEnabled;
 $('fpsToggle').setAttribute('aria-pressed',String(fpsEnabled));resetMeter();
});
function frame(now){
 raf=0;if(document.hidden)return;
 const dt=last?Math.min(.8,(now-last)/1000):1/60;
 // Physics still steps on every callback, independent of the draw deadline.
 const active=driving();
 if(active){advance(run,dt,{gas:input('gas'),brake:input('brake')});dirty=true}
 if(active&&!driving())resetRendering();
 if(run.crash&&!reduce&&effectT<EFFECT_LENGTH){effectT=Math.min(EFFECT_LENGTH,effectT+dt);dirty=true}
 last=now;update();
 if(onscreen&&dirty&&drawClock.take(now,!moving())){
  const measure=fpsEnabled&&driving(),start=measure?pNow():0;
  render();dirty=false;
  if(measure){
   const end=pNow(),sample=frameMeter.record(end,end-start);
   if(sample)n('fpsReadout',sample.fps.toFixed(1)+' FPS · 間隔 P95 '+sample.p95Ms.toFixed(1)+' ms · 描画処理 '+sample.drawMs.toFixed(1)+' ms');
  }
 }
 wake();
}
if('ResizeObserver' in window)new ResizeObserver(fit).observe(cv);else window.addEventListener('resize',fit);
if('IntersectionObserver' in window)new IntersectionObserver(entries=>{const visible=entries[0].isIntersecting;if(visible===onscreen)return;onscreen=visible;clearTimeout(idle);idle=0;resetRendering();wake()}).observe(cv);
fit();reset();
