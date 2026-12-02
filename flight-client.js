import {D,RW,KT,FT,angle,clamp,localizer,approachActive,start,advance} from '/flight-sim.mjs';

const $=id=>document.getElementById(id),canvas=$('windshield'),g=canvas.getContext('2d');
const W=1100,H=620,CX=550,CY=282,NEAR=12,FOCAL=760,MAX=26000;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let plane=start(),paused=false,dirty=true,raf=0,last=0,lastDraw=0,lastUi=-1,resultSent=null,viewWidth=W;
let seed=6531261;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const pick=a=>a[Math.floor(random()*a.length)];
const land=[
 {colour:'#172637',outline:'#516c7b',p:[[-15700,1920],[-6800,1660],[-4110,2310],[-2640,3330],[-1230,3760],[510,4250],[2150,4410],[3070,5320],[4700,5160],[6020,6230],[8140,6920],[12300,9060],[15500,17600],[-16000,17700]]},
 {colour:'#1c2a38',outline:'#587582',p:[[-1540,-1080],[730,-1080],[1200,-410],[1060,2390],[420,2890],[-1000,2720],[-1600,1780]]},
 {colour:'#172737',outline:'#577381',p:[[1680,2880],[3330,3090],[3700,3710],[3510,4240],[1990,3950],[1430,3370]]},
 {colour:'#1b2c3d',outline:'#4f7180',p:[[4700,2540],[6310,2770],[6540,3730],[5590,4030],[4320,3590]]},
 {colour:'#182638',outline:'#526d7c',p:[[6840,4450],[8160,4820],[8500,5710],[7150,5840],[6500,5280]]},
];
const roads=[],lights=[],buildings=[],labels=[];
const tall=[
 [-2290,6170,104,350,118],[-1670,6620,112,280,118],[-2310,7060,128,248,113],[1130,5670,124,336,125],[1830,6110,124,272,114],[2640,6200,149,364,125],[3210,6830,115,227,111],[710,8140,127,360,121],[3250,8650,130,283,113],[3730,8670,160,317,126],[1110,8790,102,245,94],[-1180,5300,113,293,117],[5560,8520,141,300,110],
];
function inPoly(x,z,pts){
 let on=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){
  const [a,b]=pts[i],[c,d]=pts[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)on=!on;
 }return on;
}
function road(a,b,step=130,c='#e4b678',width=20){
 roads.push({a,b,c,width});
 const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
 for(let p=0;p<len;p+=step){const u=p/len;lights.push([a[0]+u*(b[0]-a[0]),3,a[1]+u*(b[1]-a[1]),c,random()*.4+.7])}
}
function box(x,z,w,h,d){
 const tone=pick(['#263951','#25364c','#28384a','#344456','#2d3d56','#273248']);
 buildings.push({x,z,w,h,d,tone,roof:pick(['#324563','#40536a','#2d425a']),glaze:pick(['#eecf8e','#b1deeb','#cbc6f3','#e8be98']),seed:Math.floor(random()*63)});
}
for(const [x,z,w,h,d] of tall)box(x,z,w,h,d);
for(let z=3430;z<12600;z+=320)for(let x=-6350;x<8350;x+=340){
 if(!inPoly(x,z,land[0].p)||random()<.11)continue;
 for(let j=0;j<(z<9250?2:1);j++){
  const xx=x+random()*140,zz=z+random()*146;
  if(!inPoly(xx,zz,land[0].p)||tall.some(b=>Math.hypot(b[0]-xx,b[1]-zz)<178))continue;
  const core=xx>-2950&&xx<4700&&zz>5100&&zz<9500;
  const height=12+Math.pow(random(),1.55)*(core?184:92)+(core?18:0);
  box(xx,zz,44+random()*59,height,50+random()*61);
 }
 lights.push([x,3,z,pick(['#efbb83','#f8d7a1','#96cbe5']),random()+.7]);
 if(x%680===-230)lights.push([x+70,3,z+85,'#f6bd83',1]);
}
for(const {p} of land)for(let i=0;i<p.length;i++)road(p[i],p[(i+1)%p.length],180,'#a8cbd6',10);
for(let z=4620;z<12400;z+=440){
 const a=[-6150,z],b=[Math.min(7180,3000+(z-4620)*.65),z];
 if(inPoly(...b,land[0].p))road(a,b,124,z%880?'#f5c68a':'#ffe1a1',23);
}
for(let x=-5800;x<7200;x+=485){
 let z=3560;while(z<9300&&!inPoly(x,z,land[0].p))z+=80;
 if(z<9300)road([x,z+30],[x,12500],118,'#eac39d',17);
}
for(let i=0;i<700;i++){
 const x=-5900+random()*12300,z=3700+random()*8240;
 if(inPoly(x,z,land[0].p))lights.push([x,0,z,pick(['#d5a682','#ffe0a4','#8ad3ea','#f2bad0']),.42+random()*.47]);
}
for(let i=0;i<18;i++){
 const x=-1100+random()*780,z=-850+i*186;
 box(x,z,54+random()*84,16+random()*27,55+random()*110);
}
box(-810,1150,280,45,179);box(-530,1270,250,38,160);
for(const isle of land.slice(2)){
 const [x,z]=isle.p[0];
 for(let i=0;i<11;i++){
  const xx=x+random()*980,zz=z+150+random()*550;
  if(inPoly(xx,zz,isle.p))box(xx,zz,63+random()*77,25+random()*109,63+random()*63);
 }
}
const towers=[
 {x:1080,z:5360,h:365,w:102,c:'#ffc185',name:'東京タワー',kind:'orange'},
 {x:4230,z:9025,h:610,w:80,c:'#a3e9ff',name:'スカイツリー',kind:'blue'}
];
const bridge={a:[1280,4520],b:[3150,3540],name:'湾岸の橋'};
road([-1220,330],[-620,1580],85,'#a7dcef',14);
road([-820,1700],[-260,2010],68,'#d1cfaa',17);
const viewpoints=[...towers.map(t=>({x:t.x,y:t.h+55,z:t.z,name:t.name})),{x:2250,y:170,z:4010,name:bridge.name}];

const glowStamp=document.createElement('canvas');glowStamp.width=48;glowStamp.height=48;
{
 const c=glowStamp.getContext('2d'),q=c.createRadialGradient(24,24,0,24,24,24);
 q.addColorStop(0,'#ffffffcf');q.addColorStop(.24,'#e4edff4c');q.addColorStop(1,'#e0eaff00');
 c.fillStyle=q;c.fillRect(0,0,48,48);
}
const starMap=Array.from({length:145},()=>[(random()-.5)*1970,random()*690-580,random()]);
const skyBuffer=document.createElement('canvas');skyBuffer.width=2400;skyBuffer.height=1760;
{
 const c=skyBuffer.getContext('2d'),y=880,grad=c.createLinearGradient(0,y-780,0,y+580);
 grad.addColorStop(0,'#03081a');grad.addColorStop(.49,'#09122d');grad.addColorStop(.57,'#18264d');grad.addColorStop(.67,'#394075');grad.addColorStop(.723,'#4b3c68');grad.addColorStop(.78,'#152845');grad.addColorStop(1,'#071823');
 c.fillStyle=grad;c.fillRect(0,0,2400,1760);
 for(const [x,sy,d] of starMap){c.fillStyle=d>.83?'#ddefffaa':'#bdc9f65e';const s=.75+d*1.15;c.fillRect(1200+x,y+sy,s,s)}
 const m=c.createRadialGradient(1630,671,2,1630,671,59);m.addColorStop(0,'#fff4d8');m.addColorStop(.18,'#ffedc18a');m.addColorStop(1,'#fff3c800');c.fillStyle=m;c.fillRect(1550,591,160,160);c.fillStyle='#f4e9d4';c.beginPath();c.arc(1630,671,8.2,0,Math.PI*2);c.fill();
}
let cam,sy,cy,sp,cp,sr,cr,pitch,bank;
function setup(f){
 cam={x:f.x,y:f.y+5.1,z:f.z};
 pitch=f.pitch;bank=f.bank;sy=Math.sin(f.heading);cy=Math.cos(f.heading);sp=Math.sin(pitch);cp=Math.cos(pitch);sr=Math.sin(bank);cr=Math.cos(bank);
}
function toCam(x,y,z){
 const dx=x-cam.x, dz=z-cam.z, h=y-cam.y;
 const a=dx*cy-dz*sy,b=dx*sy+dz*cy;
 return [a,h*cp-b*sp,b*cp+h*sp];
}
function screen([x,y,z]){
 const k=FOCAL/z,u=x*k,v=-y*k;
 return [CX+u*cr+v*sr,CY-u*sr+v*cr,z];
}
function at(x,y,z){const p=toCam(x,y,z);return p[2]>=NEAR&&p[2]<MAX?screen(p):null}
function crossing(a,b){
 const q=(NEAR-a[2])/(b[2]-a[2]);return [a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q,NEAR];
}
function polygon(vertices,color,outline,width=1){
 const p=vertices.map(a=>toCam(...a)),out=[];
 for(let i=0;i<p.length;i++){
  const a=p[i],b=p[(i+1)%p.length],ia=a[2]>=NEAR,ib=b[2]>=NEAR;
  if(ia)out.push(screen(a));if(ia!==ib)out.push(screen(crossing(a,b)));
 }
 if(out.length<3)return;
 g.beginPath();out.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
 if(color){g.fillStyle=color;g.fill()}if(outline){g.strokeStyle=outline;g.lineWidth=width;g.stroke()}
}
function drawLine(a,b,c,w=1){
 g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineWidth=w;g.strokeStyle=c;g.stroke();
}
function segment(a,b,c,w=1){
 let u=toCam(...a),v=toCam(...b); if(u[2]<NEAR&&v[2]<NEAR)return;
 if(u[2]<NEAR)u=crossing(u,v);if(v[2]<NEAR)v=crossing(v,u);
 drawLine(screen(u),screen(v),c,w);
}
function rect(x1,z1,x2,z2,y,c){
 polygon([[x1,y,z1],[x2,y,z1],[x2,y,z2],[x1,y,z2]],c);
}
function text(t,x,y,s,c='#e1fdf4',weight=700,align='center'){
 g.font=weight+' '+s+'px system-ui,sans-serif';g.textAlign=align;g.textBaseline='middle';g.fillStyle=c;g.fillText(t,x,y);
}
function dot(x,y,rx,ry,c){
 g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=c;g.fill();
}
function light(x,y,z,c,r=1,halo=false){
 const q=at(x,y,z);if(!q)return;
 const [u,v,d]=q;if(u< -20||u>W+20||v< -20||v>H+20)return;
 const s=clamp(r*950/d,.63,4.6);
 if(halo){g.globalAlpha=.61;const q1=s*3.9;g.drawImage(glowStamp,u-q1,v-q1,q1*2,q1*2);g.globalAlpha=1}
 dot(u,v,s,s*.88,c);
}
function backdrop(){
 g.fillStyle='#101930';g.fillRect(0,0,W,H);
 g.save();g.translate(CX,CY);g.rotate(-bank);
 g.drawImage(skyBuffer,-1200,-880+Math.tan(pitch)*FOCAL,2400,1760);
 g.restore();
 // A large flat water plane gives the coast and the lights a real vanishing point.
 rect(-32000,-32000,32000,32000,-1,'#10283b');
 for(const {p,colour,outline} of land)polygon(p.map(([x,z])=>[x,0,z]),colour,outline,1.1);
}
function airport(){
 rect(-103,-980,106,2290,.12,'#252f3b');
 rect(-RW.half,RW.near,RW.half,RW.far,.24,'#344658');
 rect(-34,RW.near,34,RW.far,.27,'#2a3b4c');
 rect(-296,-810,-254,2230,.17,'#354353');
 for(const z of [-660,240,1050,1940])rect(-296,z-14,-35,z+14,.18,'#324354');
 for(let z=-780;z<2100;z+=110)rect(-1.1,z,1.1,z+42,.31,'#acbbc3');
 for(const x of [-29.5,29.5])rect(x-.42,RW.near+28,x+.42,RW.far-28,.30,'#9aafb8');
 for(const z of [RW.near+31,RW.far-78])for(let x=-28;x<29;x+=7)rect(x,z,x+2.9,z+35,.33,'#cedade');
 for(const x of [-18,18])rect(x-1.7,RW.aim-35,x+1.7,RW.aim+26,.34,'#e2e9e5');
 for(let z=RW.near+5;z<RW.far;z+=52){
  const hi=z>RW.far-360?'#ffb679':'#b9dcff';
  for(const x of [-36,36])light(x,.61,z,hi,1.9,true);
  if(z%104!==0)light(0,.47,z,'#e5e8e3',1.05,false);
 }
 for(let x=-36;x<=36;x+=8){light(x,.87,RW.near+8,'#80ffc3',1.5,true);light(x,.87,RW.far-2,'#ff8da5',1.5,true)}
 for(let z=-1820;z<RW.near;z+=64){
  light(0,3,z,z<-1460?'#a7cfff':'#f6f4d9',1.9,true);
  if(z>-1260){light(-14,3,z,'#f1f5ff',1.05,false);light(14,3,z,'#f1f5ff',1.05,false)}
 }
 for(let z=-730;z<2180;z+=61){light(-265,.52,z,'#7798ff',.9,false);light(-276,.52,z,'#8cffa8',.65,false)}
 // Paired approach lamps change colour as the player moves above/below the reference slope.
 const low=localizer(plane).glide>11;
 for(let i=0;i<4;i++)light(-55-i*5,.9,RW.near+136,i<(low?4:2)?'#ff657f':'#fff5eb',1.55,true);
}
function streets(){
 for(const b of roads){
  const a=[b.a[0],.2,b.a[1]],q=[b.b[0],.2,b.b[1]];
  segment(a,q,b.c+'38',1.05);
 }
 for(const [x,y,z,c,r] of lights)light(x,y,z,c,r,false);
}
function cube(o,d){
 const {x,z,w,h,d:depth,tone,roof,glaze}=o;
 const a=x-w/2,b=x+w/2,n=z-depth/2,f=z+depth/2;
 if(z-cam.z<-17000)return;
 const side=cam.x<x?a:b,front=cam.z<z?n:f,far=front===n?f:n,other=side===a?b:a;
 polygon([[side,0,n],[side,0,f],[side,h,f],[side,h,n]],'#23354a','#45617e',.45);
 polygon([[a,0,front],[b,0,front],[b,h,front],[a,h,front]],tone,'#4b607c',.45);
 if(cam.y>h)polygon([[a,h,n],[b,h,n],[b,h,f],[a,h,f]],roof,'#526981',.48);
 if(d>9300){
  light(x,h*.92,z,glaze,.78);
  return;
 }
 const lod=d<4300?1:d<6400?1.6:2.4;
 const dy=9.75*lod,dx=14*lod;
 for(let y=8,yj=0;y<h-2;y+=dy,yj++){
  for(let k=11,j=0;k<w-4;k+=dx,j++)if((o.seed+j*7+yj*11)%13<6){
   const px=a+k,point=at(px,y,front);
   if(point){const [u,v,l]=point;g.fillStyle=glaze;const width=clamp(5050/l,.65,3.8),hy=clamp(3020/l,.62,2.25);g.fillRect(u,v,width,hy)}
  }
  if(d<7250)for(let k=11,j=0;k<depth-8;k+=dx*1.37,j++)if((o.seed+j*11+yj*5)%11<4){
   const q=at(side,y,n+k);
   if(q){const [u,v,l]=q;g.fillStyle=glaze+'bf';g.fillRect(u,v,clamp(3510/l,.66,3.0),clamp(2100/l,.58,1.9))}
  }
 }
 if(h>112)light(x,h+4,z,'#ff819d',1.1,d<5000);
}
function structure(t){
 const {x,z,h,w,c,kind}=t;
 if(kind==='orange'){
  for(const s of [-1,1]){
   polygon([[x+s*w/2,0,z],[x+s*w*.31,h*.47,z],[x+s*w*.065,h*.84,z],[x+s*w*.13,h*.58,z],[x+s*w*.24,h*.29,z],[x+s*w*.36,0,z]],'#e59466',c,1.15);
   segment([x+s*w*.45,0,z],[x+s*w*.035,h*.93,z+24],c,1.45);
  }
  for(let y=20;y<h*.72;y+=24){
   const width=w*.47*(1-y/h);segment([x-width,y,z],[x+width,y,z],c,1.28);
  }
  segment([x,h*.61,z],[x,h,z],c,2.6);
  segment([x-w*.26,h*.45,z],[x+w*.26,h*.45,z],'#fff1bb',3);
 }else{
  polygon([[x-w*.38,0,z],[x+w*.34,0,z],[x+w*.12,h*.70,z],[x-w*.08,h*.70,z]],'#5294b7','#a6ecff',1.1);
  for(const y of [h*.57,h*.68])segment([x-w*.33,y,z],[x+w*.33,y,z],c,3.75);
  segment([x,h*.67,z],[x,h,z],c,1.9);
  for(let y=40;y<h*.62;y+=45)light(x,y,z,'#a7d8ff',1.0,false);
 }
 light(x,h,z,kind==='orange'?'#ffaca1':'#d9fbff',1.45,true);
}
function bridges(){
 const [ax,az]=bridge.a,[bx,bz]=bridge.b;
 const p=t=>[ax+(bx-ax)*t,az+(bz-az)*t];
 const q=(t,y,off=0)=>{const [x,z]=p(t);return[x,y,z+off]};
 polygon([q(0,32,-17),q(1,32,-17),q(1,32,17),q(0,32,17)],'#52637c','#afd2de',.9);
 for(const t of [.23,.77]){
  for(const x of [-26,26])segment(q(t,1,x),q(t,145,x),'#a7b9d5',1.75);
  segment(q(t,128,-27),q(t,128,27),'#e4e1df',1.7);
 }
 const cable=t=>t<.23?41+t/.23*104:t>.77?145-(t-.77)/.23*104:62+83*Math.pow((t-.5)/.27,2);
 for(let a=0;a<1;a+=.036){
  const b=Math.min(1,a+.036);segment(q(a,cable(a)),q(b,cable(b)),'#a2deed',1);
  if(a>.24&&a<.77)segment(q(a,33),q(a,cable(a)),'#91aacb',.65);
  const [x,z]=p(a);light(x,35,z,'#fee6b0',1,true);
 }
}
function scene(){
 backdrop();streets();airport();
 const items=[];
 for(const o of buildings){
  const p=toCam(o.x,o.h*.48,o.z),d=p[2];if(d<18||d>20500||Math.abs(p[0])>d*.83+310)continue;
  items.push({o,d});
 }
 for(const t of towers)items.push({o:t,d:toCam(t.x,t.h*.7,t.z)[2]});
 items.sort((a,b)=>b.d-a.d);
 for(const {o,d} of items)if(!o.kind)cube(o,d);else structure(o);
 bridges();
 for(const l of viewpoints){
  const q=at(l.x,l.y,l.z);if(!q)continue;const [x,y,d]=q;
  if(d>14000||x<100||x>W-100||y<90||y>410)continue;
  g.fillStyle='#101c34c7';g.fillRect(x-40,y-10,80,19);text(l.name,x,y,11,'#dceaff',790);
 }
}
function uiRect(x,y,w,h,c,edge){
 g.fillStyle=c;g.fillRect(x,y,w,h);if(edge){g.strokeStyle=edge;g.lineWidth=1;g.strokeRect(x+.5,y+.5,w-1,h-1)}
}
function screenPoly(pts,c,edge){
 g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.fillStyle=c;g.fill();
 if(edge){g.strokeStyle=edge;g.lineWidth=1.4;g.stroke()}
}
function headingDegrees(){return (Math.round(plane.heading/D)+360)%360}
function hud(){
 const mint='#a8fbcd',dim='#a5f5d4ad';
 const loc=localizer(plane);
 const cx=CX,hy=CY;
 if(!plane.ground){
  g.save();g.translate(cx,hy);g.rotate(-plane.bank);
  const y=clamp(plane.pitch/D*4.6,-75,75);
  for(const q of [-20,-10,0,10,20]){
   const h=y-q*4.6,w=q===0?91:41;
   drawLine([-w,h],[-19,h],dim,1);drawLine([19,h],[w,h],dim,1);
   if(q){text(String(Math.abs(q)),-w-10,h,10,dim);text(String(Math.abs(q)),w+10,h,10,dim)}
  }
  g.restore();
 }
 drawLine([cx-32,hy],[cx-13,hy],mint,1.25);drawLine([cx+13,hy],[cx+32,hy],mint,1.25);
 drawLine([cx-13,hy],[cx-5,hy+8],mint,1.25);drawLine([cx+13,hy],[cx+5,hy+8],mint,1.25);
 dot(cx,hy+7,1.4,1.4,mint);
 if(approachActive(plane)&&loc.fromSouth){
  const u=cx+clamp(loc.offset*1.32,-82,82),v=hy-clamp(loc.glide*.82,-58,58);
  g.strokeStyle='#ffd991';g.lineWidth=1.4;g.strokeRect(u-8,v-6,16,12);
 }
 uiRect(cx-100,60,200,33,'#0c2436ba','#8ed8b67a');
 const h=headingDegrees();
 for(let i=-3;i<=3;i++){
  const n0=Math.round(h/10)*10+i*10,x=cx+(n0-h)*2.8,v=(n0+360)%360;
  if(x<cx-93||x>cx+93)continue;
  drawLine([x,65],[x,70],mint,1);
  text(v%90===0?({0:'N',90:'E',180:'S',270:'W'})[v]:String(Math.floor(v/10)).padStart(2,'0'),x,80,10,mint);
 }
 screenPoly([[cx-4,60],[cx+4,60],[cx,66]],mint);
}
function primary(x,y,w,h){
 uiRect(x,y,w,h,'#0d1c29','#60788d');
 text('IAS',x+24,y+12,10,'#92c4d3',850);text('ALT',x+w-24,y+12,10,'#92c4d3',850);
 text(String(Math.round(plane.speed*KT)),x+25,y+34,20,'#effcf7',820);
 text(String(Math.round(plane.y*FT)),x+w-27,y+34,18,'#effcf7',820);
 g.save();g.beginPath();g.rect(x+60,y+7,w-120,h-16);g.clip();const cx=x+w*.5,cy=y+h*.5;
 g.translate(cx,cy);g.rotate(-bank);
 const q=clamp(pitch/D*1.25,-22,22);
 uiRect(-96,-90,192,90+q,'#285777');uiRect(-96,q,192,90,'#664746');drawLine([-96,q],[96,q],'#f8e1d2',1.5);
 for(const n of [-10,10])drawLine([-13,q+n],[13,q+n],'#e8e8ed',1);
 g.restore();
 drawLine([x+w*.5-15,y+h*.5],[x+w*.5-4,y+h*.5],'#f4dd88',2);
 drawLine([x+w*.5+4,y+h*.5],[x+w*.5+15,y+h*.5],'#f4dd88',2);
}
function map(x,y,w,h){
 uiRect(x,y,w,h,'#0b1f2d','#637d92');
 const loc=localizer(plane),rx=x+w*.50, ry=y+h*.54;
 g.save();g.beginPath();g.rect(x+2,y+2,w-4,h-4);g.clip();
 for(const r of [15,30,52]){g.beginPath();g.arc(rx,ry,r,0,2*Math.PI);g.strokeStyle='#5e76844f';g.lineWidth=1;g.stroke()}
 const bearing=angle(loc.bearing-plane.heading),dist=clamp(loc.distance/130,6,47);
 const u=rx+Math.sin(bearing)*dist,v=ry-Math.cos(bearing)*dist;
 g.setLineDash([3,3]);drawLine([rx,ry],[u,v],'#91ceb9',1);g.setLineDash([]);
 screenPoly([[rx-5,ry+6],[rx,ry-6],[rx+5,ry+6]],'#c5f3eb');
 g.strokeStyle='#f4bd8a';g.strokeRect(u-4,v-3,8,6);
 text('湾岸 36',x+7,y+h-9,10,'#a6d8dc',760,'left');g.restore();
}
function cockpit(){
 const border='#30425a';
 screenPoly([[0,0],[W,0],[W,36],[1040,44],[936,23],[159,23],[64,44],[0,36]],'#151f33',border);
 screenPoly([[0,5],[78,25],[39,317],[56,432],[106,478],[0,539]],'#162339',border);
 screenPoly([[W,5],[W-78,25],[W-39,317],[W-57,432],[W-110,480],[W,539]],'#162339',border);
 const bezel=g.createLinearGradient(0,458,0,H);bezel.addColorStop(0,'#35435a');bezel.addColorStop(.53,'#202d45');bezel.addColorStop(1,'#141d31');
 screenPoly([[0,512],[120,472],[267,455],[832,455],[978,472],[W,512],[W,H],[0,H]],bezel,'#607288');
 drawLine([156,479],[944,479],'#7a8baabd',1);
 uiRect(190,490,218,29,'#142d3a','#6a7f90');text('B-72  ·  BAY AREA',299,504,13,'#b4f5e4',830);
 uiRect(690,490,218,29,'#142d3a','#6a7f90');text(plane.approach?'APP  ·  RUNWAY 36':plane.assist?'STAB ASSIST':'MANUAL CONTROL',799,504,12,'#b4f5e4',830);
 primary(211,528,239,85);map(649,528,239,85);
 uiRect(463,502,174,98,'#112535','#526f84');
 text('PROPULSION',550,516,10,'#b4dce2',820);
 for(let i=0;i<2;i++){
  uiRect(487+i*69,530,55,11,'#243f4c');uiRect(487+i*69,530,55*plane.thrust,11,plane.thrust>.85?'#f9c796':'#86e2c6');
 }
 text(Math.round(plane.thrust*100)+'%',550,555,16,'#e7f9f5',850);
 text(plane.gear?'GEAR DOWN':'GEAR UP',514,581,10,plane.gear?'#a7f5cb':'#b1cadb',750);
 text('FLAP '+plane.flap,591,581,10,'#bfdbe6',750);
}
function render(){
 if(!canvas.width||!canvas.height)return;
 const sx=canvas.width/viewWidth,sc=canvas.height/H;
 g.setTransform(sx,0,0,sc,-(W-viewWidth)*sx/2,0);setup(plane);
 scene();hud();cockpit();
}

const brief={
 night:'矢印を長押しして旋回・上昇・下降。姿勢補助を切ると、機首と傾きへの入力がより直接的になります。',
 takeoff:'推力を上げて滑走を始めます。速度が十分になったら機首上げ（▲）。浮いたらギアを上げて上昇できます。',
 landing:'進入支援ONで速度と降下を補助します。自分で降ろすならOFFにして、滑走路に正対し、ギアとフラップを確認。接地後は推力を下げてブレーキ。'
};
const keyHeld=new Set(),pointers=new Map(),pulse={};
const dirCodes={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyB:'brake'};
let muted=true,audio=null;
function n(id,v){const e=$(id);if(e.textContent!==String(v))e.textContent=v}
function set(id,on,label){const e=$(id);e.setAttribute('aria-pressed',String(on));n(id,label)}
function active(k,now){return keyHeld.has(k)||[...pointers.values()].includes(k)||(pulse[k]||0)>now}
function input(now){return {pitch:Number(active('up',now))-Number(active('down',now)),roll:Number(active('right',now))-Number(active('left',now)),brake:active('brake',now)}}
function clearInput(){keyHeld.clear();pointers.clear();for(const k in pulse)delete pulse[k];last=0;update(true)}
for(const b of [...document.querySelectorAll('[data-stick]'),$('brake')]){
 const dir=b.dataset.stick||'brake';
 b.addEventListener('pointerdown',e=>{if(e.button!==0||paused||plane.result)return;e.preventDefault();pointers.set(e.pointerId,dir);try{b.setPointerCapture(e.pointerId)}catch{}update(true)});
 b.addEventListener('lostpointercapture',e=>{pointers.delete(e.pointerId);update(true)});
 b.addEventListener('contextmenu',e=>e.preventDefault());
 b.addEventListener('click',e=>{if(e.detail===0){pulse[dir]=performance.now()+290;update(true)}});
}
function release(e){if(pointers.delete(e.pointerId))update(true)}
window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);
window.addEventListener('blur',clearInput);
document.addEventListener('visibilitychange',()=>{clearInput();wake()});
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable]'))return;
 const dir=dirCodes[e.code];
 if(dir){e.preventDefault();if(!paused&&!plane.result){keyHeld.add(dir);update(true)}return}
 if(e.repeat&&e.key!=='+'&&e.key!=='-')return;
 if(e.code==='KeyG')gear();else if(e.code==='KeyF')flaps();
 else if(e.key==='+'||e.key==='=')thrust(plane.thrust+.06);else if(e.key==='-')thrust(plane.thrust-.06);
});
window.addEventListener('keyup',e=>{if(keyHeld.delete(dirCodes[e.code]))update(true)});
function thrust(v){if(plane.result)return;plane.thrust=clamp(v,0,1);if(!plane.ground)plane.approach=false;update(true)}
function gear(){if(plane.result||plane.ground)return;plane.gear=!plane.gear;update(true)}
function flaps(){if(plane.result)return;plane.flap=(plane.flap+1)%3;update(true)}
$('gear').addEventListener('click',gear);$('flaps').addEventListener('click',flaps);
$('throttle').addEventListener('input',e=>thrust(Number(e.target.value)/100));
$('assist').addEventListener('click',()=>{plane.assist=!plane.assist;update(true)});
$('approach').addEventListener('click',()=>{plane.approach=!plane.approach;update(true)});
function startMode(mode){
 plane=start(mode);paused=reduced;resultSent=null;lastDraw=0;dirty=true;lastUi=-1;
 $('report').hidden=true;clearInput();wake();
}
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>startMode(b.dataset.mode)));
$('reset').addEventListener('click',()=>startMode(plane.mode));$('retry').addEventListener('click',()=>{
 startMode(plane.mode);$('flightApp').scrollIntoView({block:'start'});document.querySelector('[data-mode="'+plane.mode+'"]').focus({preventScroll:true});
});
$('pause').addEventListener('click',()=>{paused=!paused;clearInput();dirty=true;wake()});

function sound(){
 if(muted){
  try{
   if(!audio){
    const C=window.AudioContext||window.webkitAudioContext,c=new C(),a=c.createOscillator(),b=c.createOscillator(),ga=c.createGain(),gb=c.createGain();
    a.type='triangle';b.type='sine';ga.gain.value=0;gb.gain.value=0;
    a.connect(ga).connect(c.destination);b.connect(gb).connect(c.destination);a.start();b.start();
    audio={c,a,b,ga,gb};
   }
   audio.c.resume().catch(()=>{muted=true;update(true)});
   muted=false;
  }catch{return}
 }else muted=true;
 update(true);
}
$('sound').addEventListener('click',sound);
function audioFrame(){
 if(!audio)return;
 const {c,a,b,ga,gb}=audio,t=c.currentTime;
 const off=muted||paused||document.hidden||plane.result;
 a.frequency.setTargetAtTime(42+plane.thrust*49+plane.speed*.15,t,.12);
 b.frequency.setTargetAtTime(75+plane.speed*.22,t,.14);
 ga.gain.setTargetAtTime(off?0:.008+plane.thrust*.052,t,.14);
 gb.gain.setTargetAtTime(off?0:Math.min(.045,plane.speed*.00028),t,.14);
}

function update(force=false){
 const tick=Math.floor(plane.t*10);if(!force&&tick===lastUi&&(!plane.result||resultSent===plane.result))return;lastUi=tick;
 const now=performance.now();
 for(const b of document.querySelectorAll('[data-stick]'))b.dataset.held=String(active(b.dataset.stick,now));
 $('brake').dataset.held=String(active('brake',now));
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===plane.mode)));
 n('ias',Math.round(plane.speed*KT));n('alt',Math.round(plane.y*FT));n('heading',String(headingDegrees()).padStart(3,'0'));n('vs',Math.round(plane.vy*FT*60));
 n('distance',(localizer(plane).distance/1000).toFixed(1));
 set('sound',!muted,muted?'音 OFF':'音 ON');set('pause',paused,paused?'再開':'一時停止');set('gear',plane.gear,plane.gear?'ギア DOWN':'ギア UP');
 set('assist',plane.assist,plane.assist?'姿勢補助 ON':'姿勢補助 OFF');set('approach',plane.approach,plane.approach?'進入支援 ON':'進入支援 OFF');
 n('flaps','フラップ '+plane.flap);n('throttleValue',Math.round(plane.thrust*100)+'%');n('brief',brief[plane.mode]);
 $('gear').disabled=plane.ground||!!plane.result;$('approach').disabled=plane.ground||!!plane.result;
 const t=$('throttle');if(!t.matches(':active'))t.value=Math.round(plane.thrust*100);
 const phase=paused?'一時停止中':plane.result?'フライト終了':plane.wheels?'接地 · 減速中':plane.ground?(plane.speed>63?'機首を上げて離陸':plane.speed>1?'離陸滑走中':'湾岸空港 36 · 離陸待機'):
   approachActive(plane)?'湾岸空港 36 · 進入支援中':plane.approach?'進入支援待機 · 南側から進入':plane.mode==='takeoff'?(plane.takeoffDone?'離陸成功 · 飛行継続':'離陸直後 · 上昇中'):plane.mode==='night'?'東京湾を遊覧中':'手動進入';
 n('phase',phase);
 const note=!paused&&!plane.result?(plane.stall?'失速警報':plane.wheels&&!plane.approach?'推力を下げてブレーキ':!plane.gear&&plane.y<130&&!plane.ground?'ギアを確認':approachActive(plane)&&plane.y<7?'接地直前 · フレア':''):'';
 $('alert').hidden=!note;n('alert',note);
 if(plane.result&&resultSent!==plane.result){
  resultSent=plane.result;$('report').hidden=false;
  if(plane.result.kind==='landed'){
   const f=plane.result;n('reportTitle','着陸成功');n('rank',f.rank);
   n('reportInfo',f.score+' / 100 点 · 中心線から '+Math.abs(f.x).toFixed(1)+' m · 接地の昇降率 −'+Math.round(f.sink*FT*60)+' ft/min');
  }else{n('reportTitle','フライト終了');n('rank','');n('reportInfo',plane.result.reason+'。リセットして再挑戦できます。')}
  $('report').focus({preventScroll:true});$('report').scrollIntoView({block:'nearest'});
 }
 audioFrame();
}
function fit(){
 const r=canvas.getBoundingClientRect(),q=Math.min(devicePixelRatio||1,1.65);if(!r.width||!r.height)return;
 viewWidth=Math.min(W,H*r.width/r.height);canvas.width=Math.min(1720,Math.round(r.width*q));canvas.height=Math.min(1000,Math.round(r.height*q));dirty=true;wake();
}
let onscreen=true,idle=0;
function wake(){
 if(raf||idle||document.hidden)return;
 if(onscreen&&(dirty||!paused&&!plane.result))raf=requestAnimationFrame(frame);
 else if(!onscreen&&!paused&&!plane.result)idle=setTimeout(()=>{idle=0;frame(performance.now())},200);
}
function frame(now){
 raf=0;if(document.hidden)return;
 if(!paused&&!plane.result){
  const before=plane.t,dt=last?Math.min(.8,(now-last)/1000):1/60;advance(plane,dt,input(now));
  if(plane.t!==before)dirty=true;
 }
 last=now;update();
 if(onscreen&&dirty&&(now-lastDraw>35||paused||plane.result)){render();dirty=false;lastDraw=now}
 wake();
}
if('ResizeObserver' in window)new ResizeObserver(fit).observe(canvas);else window.addEventListener('resize',fit);
if('IntersectionObserver' in window)new IntersectionObserver(entries=>{onscreen=entries[0].isIntersecting;clearTimeout(idle);idle=0;wake()}).observe(canvas);
fit();startMode('night');
