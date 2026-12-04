import {D,RW,KT,FT,angle,clamp,localizer,approachActive,start,advance} from '/flight-sim.mjs';
import {WORLD,TOURS,LAND,WATERWAYS,DISTRICTS,LANDMARKS,BRIDGES,HARBOURS,TIDES,landAt,generateWorld,tourTarget} from '/flight-world.mjs';
import {createFacadeRenderer,facadeProfile} from '/city-facade.mjs';
import {createDrawClock,createFrameMeter} from '/flight-performance.mjs';

const $=id=>document.getElementById(id),canvas=$('windshield'),g=canvas.getContext('2d',{alpha:false});
const W=1100,H=620,CX=550,CY=251,NEAR=12,FOCAL=806,MAX=39500;
const MIN_LIGHT_RADIUS=.63,MIN_LIGHT_WIDTH=MIN_LIGHT_RADIUS*Math.sqrt(Math.PI),MIN_LIGHT_HEIGHT=MIN_LIGHT_WIDTH*.88;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let plane=start(),paused=false,dirty=true,raf=0,last=0,lastUi=-1,resultSent=null,viewWidth=W,viewLeft=0,viewRight=W;
const drawClock=createDrawClock(),frameMeter=createFrameMeter(),fpsReadout=$('fpsReadout');
let fpsEnabled=false;
let seed=6531261;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const facade=createFacadeRenderer();
const atlas=generateWorld();
const {tiles,edges}=atlas;
const groundShapes=LAND.map(({p,tone})=>({points:p.map(([x,z])=>[x,0,z]),tone}));
const waterways=WATERWAYS.map(p=>p.map(([x,z])=>[x,.1,z]));
function roadShape(a,b,w){
 const k=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
 const x=(b[1]-a[1])/k*w,z=(a[0]-b[0])/k*w;
 return [[a[0]+x,.3,a[1]+z],[b[0]+x,.3,b[1]+z],[b[0]-x,.3,b[1]-z],[a[0]-x,.3,a[1]-z]];
}
const roads=atlas.roads.map(b=>({
 ...b,mid:[(b.a[0]+b.b[0])/2,1,(b.a[1]+b.b[1])/2],
 from:[b.a[0],.4,b.a[1]],to:[b.b[0],.4,b.b[1]],stroke:b.c+(b.shore?'62':'4b'),
 strips:b.shore?null:[roadShape(b.a,b.b,b.w*.60),roadShape(b.a,b.b,b.w*.17)]
}));
for(const t of tiles){
 t.b.sort((a,b)=>b.h-a.h);
 t.points.sort((a,b)=>(a[4]%13)-(b[4]%13));
}
const viewpoints=[...LANDMARKS.map(t=>({x:t.x,y:t.h+43,z:t.z,name:t.name})),...BRIDGES.map(b=>({x:(b.a[0]+b.b[0])/2,y:b.height+25,z:(b.a[1]+b.b[1])/2,name:b.name}))];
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
 grad.addColorStop(0,'#03071a');grad.addColorStop(.40,'#08102a');grad.addColorStop(.53,'#182747');grad.addColorStop(.59,'#403850');grad.addColorStop(.64,'#a1595e');grad.addColorStop(.68,'#243956');grad.addColorStop(1,'#0b253c');
 c.fillStyle=grad;c.fillRect(0,0,2400,1760);
 for(const [x,y,rx,ry,color] of [[900,888,665,185,'#875678'],[218,929,710,139,'#5261a8'],[1635,870,662,133,'#805a82'],[2020,921,510,125,'#76609c']]){
  c.save();c.translate(x,y);c.scale(rx,ry);
  const h=c.createRadialGradient(0,0,0,0,0,1);h.addColorStop(0,color+'70');h.addColorStop(.48,color+'29');h.addColorStop(1,color+'00');
  c.fillStyle=h;c.fillRect(-1,-1,2,2);c.restore();
 }
 for(let i=0;i<10;i++){
  const x=(i*487)%2400,y=719+(i*29)%151,w=170+(i*91)%470;
  c.beginPath();c.moveTo(x-w*.42,y);
  c.bezierCurveTo(x-w*.19,y-7,x+w*.1,y-12,x+w*.52,y-3);
  c.bezierCurveTo(x+w*.21,y+1,x-w*.24,y+9,x-w*.42,y);
  c.fillStyle=i%2?'#140f2b5e':'#0f152e65';c.fill();
 }
 for(const [x,sy,d] of starMap){c.fillStyle=d>.83?'#ddefffaa':'#bdc9f65e';const s=.75+d*1.15;c.fillRect(1200+x,y+sy,s,s)}
 const m=c.createRadialGradient(1630,671,2,1630,671,59);m.addColorStop(0,'#fff4d8');m.addColorStop(.18,'#ffedc18a');m.addColorStop(1,'#fff3c800');c.fillStyle=m;c.fillRect(1550,591,160,160);c.fillStyle='#f4e9d4';c.beginPath();c.arc(1630,671,8.2,0,Math.PI*2);c.fill();
}
let cam,sy,cy,sp,cp,sr,cr,pitch,bank;
function setup(f){
 cam={x:f.x,y:f.y+5.1,z:f.z};
 pitch=f.pitch-(f.mode==='night'?3.4*D:0);bank=f.bank;sy=Math.sin(f.heading);cy=Math.cos(f.heading);sp=Math.sin(pitch);cp=Math.cos(pitch);sr=Math.sin(bank);cr=Math.cos(bank);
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
function at(x,y,z,left=-Infinity,right=Infinity,top=-Infinity,bottom=Infinity){
 const dx=x-cam.x,dz=z-cam.z,h=y-cam.y,a=dx*cy-dz*sy,b=dx*sy+dz*cy,d=b*cp+h*sp;
 if(d<NEAR||d>=MAX)return null;
 const k=FOCAL/d,u=a*k,v=-(h*cp-b*sp)*k,px=CX+u*cr+v*sr,py=CY-u*sr+v*cr;
 return px<left||px>right||py<top||py>bottom?null:[px,py,d];
}
function crossing(a,b){
 const q=(NEAR-a[2])/(b[2]-a[2]);return [a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q,NEAR];
}
// Reuse clipping buffers and issue no Canvas commands for disjoint screen bounds.
const polyX=[],polyY=[],polyZ=[],pathX=[],pathY=[];
function polygon(vertices,color,outline,width=1){
 const len=vertices.length;
 for(let i=0;i<len;i++){
  const [x,y,z]=vertices[i],dx=x-cam.x,dz=z-cam.z,h=y-cam.y,b=dx*sy+dz*cy;
  polyX[i]=dx*cy-dz*sy;polyY[i]=h*cp-b*sp;polyZ[i]=b*cp+h*sp;
 }
 let count=0;
 for(let i=0;i<len;i++){
  const j=(i+1)%len,a=polyZ[i],b=polyZ[j],ia=a>=NEAR,ib=b>=NEAR;
  if(ia){
   const k=FOCAL/a,u=polyX[i]*k,v=-polyY[i]*k;
   pathX[count]=CX+u*cr+v*sr;pathY[count++]=CY-u*sr+v*cr;
  }
  if(ia!==ib){
   const q=(NEAR-a)/(b-a),k=FOCAL/NEAR;
   const u=(polyX[i]+(polyX[j]-polyX[i])*q)*k,v=-(polyY[i]+(polyY[j]-polyY[i])*q)*k;
   pathX[count]=CX+u*cr+v*sr;pathY[count++]=CY-u*sr+v*cr;
  }
 }
 if(count<3)return;
 // Keep a generous guard for antialiasing and outlined shapes' miter joins.
 const pad=outline?width*10+2:2;
 let outside=15;
 for(let i=0;i<count&&outside;i++){
  const x=pathX[i],y=pathY[i];
  outside&=(x<viewLeft-pad?1:0)|(x>viewRight+pad?2:0)|(y< -pad?4:0)|(y>H+pad?8:0);
 }
 if(outside)return;
 g.beginPath();g.moveTo(pathX[0],pathY[0]);
 for(let i=1;i<count;i++)g.lineTo(pathX[i],pathY[i]);
 g.closePath();
 if(color){g.fillStyle=color;g.fill()}if(outline){g.strokeStyle=outline;g.lineWidth=width;g.stroke()}
}
function drawLine(a,b,c,w=1){
 g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineWidth=w;g.strokeStyle=c;g.stroke();
}
function segment(a,b,c,w=1){
 let u=toCam(...a),v=toCam(...b);if(u[2]<NEAR&&v[2]<NEAR)return;
 if(u[2]<NEAR)u=crossing(u,v);if(v[2]<NEAR)v=crossing(v,u);
 u=screen(u);v=screen(v);
 const pad=w+2,left=viewLeft-pad,right=viewRight+pad;
 if((u[0]<left&&v[0]<left)||(u[0]>right&&v[0]>right)||(u[1]<-pad&&v[1]<-pad)||(u[1]>H+pad&&v[1]>H+pad))return;
 drawLine(u,v,c,w);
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
function light(x,y,z,c,r=1,halo=false,streetPoint=false){
 const q=at(x,y,z,viewLeft-20,viewRight+20,-20,H+20);if(!q)return;
 const [u,v,d]=q;
 const s=clamp(r*950/d,MIN_LIGHT_RADIUS,4.6);
 if(halo){g.globalAlpha=.61;const q1=s*3.9;g.drawImage(glowStamp,u-q1,v-q1,q1*2,q1*2);g.globalAlpha=1}
 if(streetPoint&&s===MIN_LIGHT_RADIUS){
  // Equal-area footprint for minimum-size street lights. Keep their count,
  // colour, centre and halo, without tessellating a subpixel ellipse.
  g.fillStyle=c;g.fillRect(u-MIN_LIGHT_WIDTH/2,v-MIN_LIGHT_HEIGHT/2,MIN_LIGHT_WIDTH,MIN_LIGHT_HEIGHT);
 }else dot(u,v,s,s*.88,c);
}
const lightTints={
 gold:'#ffc070',blue:'#629fff',pink:'#f36cb8',cyan:'#54eaf6',violet:'#a590ff',white:'#dbf4ff'
};
const halos={};
for(const [key,color] of Object.entries(lightTints)){
 const c=document.createElement('canvas');c.width=c.height=96;const a=c.getContext('2d');
 const grad=a.createRadialGradient(48,48,0,48,48,48);
 grad.addColorStop(0,color+'ef');grad.addColorStop(.15,color+'a9');grad.addColorStop(.42,color+'38');grad.addColorStop(1,color+'00');
 a.fillStyle=grad;a.fillRect(0,0,96,96);halos[key]=c;
}
function cast(x,y,rx,ry,key,a=.36){
 const previous=g.globalAlpha;g.globalAlpha=previous*a;
 g.drawImage(halos[key],x-rx,y-ry,rx*2,ry*2);g.globalAlpha=previous;
}
function tint(c){return c[1]==='f'?(c[3]==='b'?'pink':'gold'):c[1]==='a'?'cyan':'blue'}
function wavePlane(){
 const p0=at(cam.x+sy*2150,0,cam.z+cy*2150);
 const p1=at(cam.x+sy*5500,0,cam.z+cy*5500);
 if(p0&&p1){
  const shift=clamp((p0[1]-p1[1])*.25,-50,130);
  cast(p1[0]+154,p1[1]+shift,364,100,'blue',.33);
  cast(p1[0]-197,p1[1]+shift+14,300,57,'cyan',.22);
 }
 const time=plane.t;
 const gridZ=Math.floor(cam.z/210)*210,gridX=Math.floor(cam.x/440)*440;
 g.save();g.globalCompositeOperation='screen';
 for(let i=-7;i<30;i++){
  for(let j=-16;j<20;j++){
   const k=(i*79+j*33+43)&255,z=gridZ+i*210+(k%7)*19,x=gridX+j*440+(k%11)*21;
   const p=at(x,-.6,z);if(!p||p[2]<365||p[2]>10000||p[0]<-60||p[0]>W+60||p[1]<170||p[1]>473)continue;
   const phase=time*.46+k,w=34+(k%17)*7;
   const q=at(x+w,-.6,z+8);
   if(!q)continue;
   const a=.07+Math.sin(phase)*.028+(k%7===0?.08:0);
   g.globalAlpha=a;drawLine(p,q,k%7===0?'#92c0ef':'#5785b1',k%7===0?1.1:.82);
  }
 }
 g.restore();
}
function reflection(x,z,c,salt,strong=false){
 const p=at(x,strong?-10:-3,z);
 if(!p||p[0]<-65||p[0]>W+65||p[1]<107||p[1]>522||p[2]<240||p[2]>15600)return;
 const [u,v,z0]=p,key=tint(c),q=clamp(8400/z0,1,12),phase=plane.t*1.4+salt;
 const a=(strong?.57:.27)+.09*Math.sin(phase);
 cast(u,v+q*.74,q*(strong?2.5:1.8),q*(strong?6.5:3.2),key,a);
 for(let h=1;h<(strong?8:5);h++){
  const lens=q*(1.35-h*.16),flick=(Math.sin(phase+h*1.8)*.34+.61);
  g.globalAlpha=a*flick*Math.max(.12,1-h*.14);
  const y=v+q*h*.65,wave=Math.sin(h*3.4+phase)*q*.7;
  drawLine([u+wave-lens,y],[u+wave+lens,y+.22],c,strong?1.25:.85);
 }
 g.globalAlpha=1;
}
function seaReflections(){
 g.save();g.globalCompositeOperation='screen';
 for(let i=0;i<edges.length;i+=3){
  const [x,z,c,salt]=edges[i];reflection(x,z,c,salt);
 }
 for(const b of BRIDGES){for(let t=.06;t<.95;t+=.055)reflection(b.a[0]+(b.b[0]-b.a[0])*t,b.a[1]+(b.b[1]-b.a[1])*t,b.c,t*277,true)}
 g.restore();
}
function backdrop(){
 g.fillStyle='#071324';g.fillRect(0,0,W,H);
 g.save();g.translate(CX,CY);g.rotate(-bank);
 g.drawImage(skyBuffer,-1200,-880+Math.tan(pitch)*FOCAL,2400,1760);
 g.restore();
 rect(-53000,-48000,53000,65000,-1,'#0a2332');
 wavePlane();seaReflections();
 for(const {points,tone} of groundShapes)polygon(points,tone);
 for(const p of waterways)polygon(p,'#0b2334');
}
function cityGlow(list){
 g.save();g.globalCompositeOperation='screen';
 for(const [tile,d] of list){
  const p=at(tile.x,12,tile.z);if(!p||p[0]<-125||p[0]>W+125||d<260||d>32500)continue;
  const q=clamp(300000/d,10,93),key=tint(tile.colour);
  const a=clamp(Math.log1p(tile.b.length+tile.points.length)*.054,.06,.30);
  cast(p[0],p[1],q,q*.35,key,a*(d>13000?.70:1));
 }
 for(const p of DISTRICTS){
  const q=at(p.x,p.height*.88,p.z);if(!q||q[2]<700)continue;
  const [x,y,d]=q,scale=clamp(710000/d,55,215);
  cast(x,y-8,scale*1.36,scale*.49,{teal:'cyan',rose:'pink',ice:'violet'}[p.accent]||'gold',.29);
 }
 g.restore();
}
function streets(list){
 let idx=0;
 for(const b of roads){
  const d=toCam(...b.mid);
  if(d[2]<-3400||d[2]>31000)continue;
  if(d[2]<7300&&Math.abs(d[0])<d[2]*.9+1500&&!b.shore){
   polygon(b.strips[0],'#2c3440');
   polygon(b.strips[1],'#bf99733d');
  }
  segment(b.from,b.to,b.stroke,b.shore?1.12:.86);
  if(!b.shore&&++idx%4===0&&d[2]>150&&d[2]<9200&&Math.abs(d[0])<d[2]*.7+1200&&b.len>300){
   const [x,z]=b.a,[u,v]=b.b;
   for(let j=0;j<Math.min(6,b.len/415);j++){
    const t=(j*.17+plane.t*(j%2?.0031:-.0026)+idx*.13)%1;
    const f=t<0?t+1:t,a=x+(u-x)*f,c=z+(v-z)*f;
    light(a,1.7,c,j%2?'#fff0cd':'#f6a184',.75,d[2]<3000);
   }
  }
 }
 for(const [tile,d] of list){
  const nth=d<5200?1:d<10500?3:d<18000?6:12;
  for(let i=0;i<tile.points.length;i+=nth){
   const [x,z,c,r,key]=tile.points[i];
   light(x,.45,z,c,r,d<2800&&key%18===0,true);
  }
 }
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
function volume(x,z,w,h,depth,frontCol,sideCol,roof,level=0){
 const a=x-w/2,b=x+w/2,n=z-depth/2,f=z+depth/2;
 const edge=cam.x<x?a:b,front=cam.z<z?n:f;
 polygon([[edge,level,n],[edge,level,f],[edge,h,f],[edge,h,n]],sideCol);
 polygon([[a,level,front],[b,level,front],[b,h,front],[a,h,front]],frontCol);
 if(cam.y>h)polygon([[a,h,n],[b,h,n],[b,h,f],[a,h,f]],roof);
 return {a,b,n,f,edge,front};
}
function cube(o,d){
 const {x,z,w,h,d:depth,tone,roof,glaze,style,hash}=o;
 const far=d>10400,glass=style==='glass'||style==='icon',tall=h>80;
 const {a,n,edge,front}=volume(x,z,w,h,depth,tone,glass?'#172939':'#1b2936',roof);
 if(far){
  if(tall)light(x,h*.85,z,glaze,.75,false);
  if(h>175&&hash%3===0)light(x,h+4,z,'#ff7894',.66,false);return;
 }
 let frontPainted=false,sidePainted=false;
 if(d<(style==='icon'?6700:4700)){
  const bounds=[viewLeft-4,viewRight+4,-4,H+4];
  const material={profile:facadeProfile({style,height:h,seed:hash}),palette:o.accent,seed:hash};
  frontPainted=facade(g,[at(a,h,front),at(a+w,h,front),at(a+w,0,front),at(a,0,front)],material,bounds);
  sidePainted=facade(g,[at(edge,h,n),at(edge,h,n+depth),at(edge,0,n+depth),at(edge,0,n)],{...material,side:true},bounds);
 }
 if(tall&&style!=='low'&&d<5700&&hash%3!==0){
  const crown=Math.min(style==='icon'?29:15,h*.10);
  volume(x,z,w*.71,h+crown,depth*.65,glass?'#465878':'#374957','#253953','#576d83',h*.96);
  if(style==='icon'&&hash%2===0){
   volume(x,z,w*.37,h+crown*1.5,depth*.38,'#526482','#303f59','#647c91',h+crown);
   segment([x,h+crown*1.5,z],[x,h+crown+21,z],'#a9bfd5',.9);
   light(x,h+crown+22,z,'#ffa2a3',.87,d<3600);
  }
 }
 const lod=d<2600?1:d<4100?1.25:d<6400?1.85:2.8;
 const dy=9.7*lod,dx=12.4*lod;
 // Past the per-window halo range, batch panes by colour within each building.
 // Keep each building's position in the depth-sorted draw order.
 const batch=d>=2200;
 let warmWindows,regularWindows,sideWindows;
 const brightness=hash%8,edgeWin=glaze+(brightness>4?'ed':'bb'),sideWin=glaze+'ac';
 const windowHash=hash+Math.floor(x/51),left=viewLeft-12,right=viewRight+12;
 if(!frontPainted&&glass&&d<4100){
  for(let k=8;k<w-7;k+=w/6)segment([a+k,6,front],[a+k,h-2,front],'#60769263',.65);
  for(const y of [h*.22,h*.54,h*.80])segment([a+2,y,front],[a+w-2,y,front],'#5e74855b',.65);
 }
 if(!frontPainted||!sidePainted&&d<6500)for(let y=8,nth=0;y<h-3;y+=dy,nth++){
  if(!frontPainted)for(let k=8,j=0;k<w-6;k+=dx,j++){
   const score=(windowHash+j*71+nth*19)%39;
   if(Math.abs(score)>(glass?22:15))continue;
   const point=at(a+k,y,front,left,right,40,490);if(!point)continue;
   const [u,v,l]=point;
   const wi=clamp((glass?6500:4800)/l,.61,5),hi=clamp(3600/l,.62,2.65),warm=Math.abs(score)<4;
   if(batch){
    const path=warm?(warmWindows??=new Path2D()):(regularWindows??=new Path2D());
    path.rect(u,v,wi,hi);
    continue;
   }
   g.fillStyle=warm?'#fff3cf':edgeWin;g.fillRect(u,v,wi,hi);
   if(d<2200&&Math.abs(score)<2)cast(u+wi/2,v+hi/2,7,3,tint(glaze),.29);
  }
  if(!sidePainted&&d<6500)for(let k=10,j=0;k<depth-9;k+=dx*1.39,j++)if((hash+j*11+nth*7)%17<6){
   const q=at(edge,y,n+k,left,right,-4,H+4);if(!q)continue;
   const [u,v,l]=q,wi=clamp(4300/l,.6,3.1),hi=clamp(2650/l,.65,2.1);
   if(batch)(sideWindows??=new Path2D()).rect(u,v,wi,hi);
   else{g.fillStyle=sideWin;g.fillRect(u,v,wi,hi)}
  }
 }
 if(regularWindows){g.fillStyle=edgeWin;g.fill(regularWindows)}
 if(warmWindows){g.fillStyle='#fff3cf';g.fill(warmWindows)}
 if(sideWindows){g.fillStyle=sideWin;g.fill(sideWindows)}
 if((style==='icon'||h>160&&hash%3===0)&&d<10400){
  const top=at(x,h,z);
  if(top&&d<6500)cast(top[0],top[1]+2,16,12,tint(glaze),.35);
  segment([a+3,h,front],[a+w-3,h,front],glaze,style==='icon'?1.65:.91);
  light(x,h+6,z,'#ffa2a3',1.04,d<4900);
 }else if(d<6500&&h>92&&hash%4===0)light(x,h+3,z,'#f98599',.65,false);
}
function structure(t){
 const {x,z,h,w,c,kind}=t;
 const top=at(x,h,z);if(!top||Math.abs(top[0]-CX)>W||top[2]>27000)return;
 if(kind==='orange'){
  for(const s of [-1,1]){
   polygon([[x+s*w/2,0,z],[x+s*w*.32,h*.37,z],[x+s*w*.085,h*.84,z],[x+s*w*.12,h*.56,z],[x+s*w*.23,h*.28,z],[x+s*w*.34,0,z]],'#8e4e41',c,1.8);
   segment([x+s*w*.45,0,z],[x+s*w*.047,h*.93,z+27],'#ffcd89',1.55);
  }
  for(let y=20;y<h*.73;y+=24){
   const a=w*.46*(1-y/h);segment([x-a,y,z],[x+a,y,z],'#ffc57d',1.22);
   if(y<h*.57)segment([x-a,y,z],[x+a*.89,y+25,z],'#ffa96985',.78);
  }
  segment([x,h*.61,z],[x,h,z],'#ffdb9c',2.7);
  segment([x-w*.28,h*.46,z],[x+w*.28,h*.46,z],'#ffeed0',3.2);
 }else if(kind==='blue'){
  polygon([[x-w*.38,0,z],[x+w*.34,0,z],[x+w*.12,h*.70,z],[x-w*.10,h*.70,z]],'#354c72','#a6e5ff',1.4);
  for(const y of [h*.57,h*.68])segment([x-w*.33,y,z],[x+w*.33,y,z],'#c3f4ff',3.95);
  segment([x,h*.67,z],[x,h,z],'#aee8ff',2.6);
  for(let y=70;y<h*.63;y+=44)light(x,y,z,'#a9d8ff',.95,false);
 }else if(kind==='twin'){
  volume(x,z,w*1.30,h*.60,w*.70,'#333b58','#202b48','#404f6f');
  for(const s of [-1,1]){
   const a=x+s*w*.32;
   volume(a,z,w*.39,h,w*.42,'#344b68','#1f2d48','#5f6e91',h*.49);
   for(let y=82;y<h-6;y+=17)segment([a-w*.16,y,z-w*.22],[a+w*.16,y,z-w*.22],y%3?'#9bb8f0':'#f9baeb',1.24);
   light(a,h+2,z,'#d1caff',1.5,true);
  }
 }else if(kind==='spire'){
  volume(x,z,w,h*.93,w*.66,'#526066','#344654','#7d7b7c');
  volume(x,z,w*.61,h,w*.44,'#aba294','#6c6865','#e6bf9c',h*.78);
  for(let y=20;y<h*.88;y+=12)segment([x-w*.45,y,z-w*.33],[x+w*.45,y,z-w*.33],y%4?'#ffce8c':'#ffead0',1.4);
 }else if(kind==='stacks'){
  volume(x,z,w*1.55,h*.22,w*.76,'#443d45','#313748','#525267');
  for(const [off,reach] of [[-.37,1],[.04,.84],[.40,.66]]){
   const px=x+off*w;
   volume(px,z,w*.12,h*reach,w*.11,'#666174','#383d51','#b99081',h*.16);
   for(let y=h*.25;y<h*reach;y+=31)segment([px-w*.066,y,z-14],[px+w*.066,y,z-14],'#ffc38b',1.8);
   light(px,h*reach,z,'#ff9a74',1.7,true);
  }
  for(let i=-4;i<=4;i++)light(x+i*w*.15,h*.22,z-w*.39,'#ffc57e',1.2,true);
 }else if(kind==='beacon'){
  volume(x,z,w*1.9,12,w*1.2,'#536574','#2b4458','#4c6573');
  volume(x,z,w*.45,h*.86,w*.52,'#7c989b','#4b6675','#9cc3b7',12);
  volume(x,z,w*.72,h,w*.68,'#b4e2d4','#5d7b89','#c0ede5',h*.81);
  segment([x-w*.45,h*.88,z-w*.34],[x+w*.45,h*.88,z-w*.34],c,3.3);
  light(x,h*.93,z,c,2.9,true);
 }else if(kind==='wheel'){
  const r=h*.40,hub=h*.56,ph=plane.t*.082;
  segment([x-w*.3,2,z],[x,hub,z],'#e7a3bb',2);
  segment([x+w*.3,2,z],[x,hub,z],'#e7a3bb',2);
  for(let k=0;k<24;k++){
   const a=k/24*2*Math.PI+ph,b=(k+1)/24*2*Math.PI+ph;
   const u=[x+Math.cos(a)*r,hub+Math.sin(a)*r,z],v=[x+Math.cos(b)*r,hub+Math.sin(b)*r,z];
   segment(u,v,k%3?'#ffb1d0':'#c2c7ff',1.5);
   if(k%3===0)segment([x,hub,z],u,'#ffd0ec65',.75);
   light(...u,'#ffd8eb',.92,k%3===0);
  }
 }
 if(kind!=='wheel')light(x,h,z,kind==='orange'?'#ffd09d':'#e0eaff',1.55,true);
 const q0=at(x,h*.54,z);if(q0){
  const q=clamp(h*450/q0[2],11,75);
  cast(q0[0],q0[1],q*.72,q*1.25,kind==='orange'?'gold':kind==='wheel'?'pink':'violet',.30);
 }
}
function bridges(){
 for(const bridge of BRIDGES){
  const [ax,az]=bridge.a,[bx,bz]=bridge.b,m=bridge.height;
  const midpoint=at((ax+bx)/2,m,(az+bz)/2);if(!midpoint||midpoint[2]>21000||midpoint[0]<-650||midpoint[0]>W+650)continue;
  const p=t=>[ax+(bx-ax)*t,az+(bz-az)*t],q=(t,y,off=0)=>{const [x,z]=p(t);return[x,y,z+off]};
  polygon([q(0,32,-22),q(1,32,-22),q(1,32,22),q(0,32,22)],'#394957','#acc2ce',.86);
  for(const t of [.22,.78]){
   for(const x of [-28,28])segment(q(t,0,x),q(t,m,x),bridge.c,2.65);
   segment(q(t,m*.82,-31),q(t,m*.82,31),'#e9edeb',1.66);
   const [x,y,z]=q(t,m);light(x,y,z,'#ff90a9',1.12,true);
   const halo=at(x,y*.59,z);if(halo)cast(halo[0],halo[1],19,33,tint(bridge.c),.40);
  }
  const cable=t=>t<.22?34+t/.22*(m-34):t>.78?m-(t-.78)/.22*(m-34):m*.38+m*.62*((t-.5)/.28)**2;
  for(let a=0;a<1;a+=.031){
   const b=Math.min(1,a+.031);
   segment(q(a,cable(a),-19),q(b,cable(b),-19),bridge.c,1.05);
   segment(q(a,cable(a),19),q(b,cable(b),19),bridge.c+'9c',.85);
   if(a>.23&&a<.78)segment(q(a,33,-19),q(a,cable(a),-19),'#c2d5e3a5',.72);
   const [x,z]=p(a);light(x,35,z,'#ffe5b8',1.35,Math.round(a/.031)%2===0);
   const lamp=at(x,47,z);if(lamp&&lamp[2]<9100&&Math.round(a/.031)%3===0)cast(lamp[0],lamp[1],13,8,tint(bridge.c),.57);
  }
 }
}
function waterTraffic(){
 for(const row of TIDES){
  const t=plane.t,dx=Math.sin(row.bearing),dz=Math.cos(row.bearing),s=row.size;
  const x=row.x+dx*t*6.0,z=row.z+dz*t*6.0,q=at(x,0,z);
  if(!q||q[0]<-55||q[0]>W+55||q[2]>19000||landAt(x,z)>=0)continue;
  const pt=(u,v,y=1)=>[x+dx*u+dz*v,y,z+dz*u-dx*v];
  for(const a of [-1,1]){
   segment(pt(-s*.29,0),pt(-s*2.1,s*.31*a),'#80b7d852',.95);
   segment(pt(-s*.77,s*.15*a),pt(-s*3.3,s*.50*a),'#8ab7d426',.9);
  }
  polygon([pt(s*.51,0),pt(s*.30,s*.12),pt(-s*.52,s*.12),pt(-s*.56,-s*.12),pt(s*.29,-s*.12)],'#697485','#a6bfcc',.8);
  polygon([pt(-s*.24,-s*.092,12),pt(s*.13,-s*.092,12),pt(s*.13,s*.092,12),pt(-s*.24,s*.092,12)],'#a1adae');
  for(let u=-.45;u<=.4;u+=.13)light(...pt(s*u,s*.084,8),'#ffddae',.84,u>0);
 }
 for(const {x,z,heading} of HARBOURS){
  const q=at(x,0,z);if(!q||q[2]>11200||q[0]<-55||q[0]>W+55)continue;
  for(const off of [-28,28]){
   segment([x+off,0,z],[x+off,88,z],'#df8a75',2);
   segment([x+off,70,z],[x+off,115,z+heading*88],'#f9bd9e',1.6);
   segment([x+off,115,z+heading*88],[x+off,102,z+heading*195],'#ebad9a',1.32);
   light(x+off,110,z+heading*177,'#ffbc7d',1.3,true);
  }
 }
}
function scene(){
 backdrop();
 const visible=[];
 for(const tile of tiles){
  const p=toCam(tile.x,30,tile.z),d=p[2];
  if(d<-1250||d>34500||Math.abs(p[0])>Math.max(d,0)*.83+2250)continue;
  visible.push([tile,d]);
 }
 cityGlow(visible);streets(visible);airport();waterTraffic();
 const items=[];
 for(const [tile,d] of visible){
  const n=d<3000?32:d<5300?24:d<8200?14:d<12400?8:d<19800?4:2;
  for(let i=0;i<Math.min(n,tile.b.length);i++){
   const o=tile.b[i],p=toCam(o.x,o.h*.48,o.z);
   if(p[2]<22||p[2]>30000||Math.abs(p[0])>p[2]*.79+290)continue;
   items.push({o,d:p[2]});
  }
 }
 for(const t of LANDMARKS){const p=toCam(t.x,t.h*.7,t.z);if(p[2]>NEAR&&p[2]<28500)items.push({o:t,d:p[2]})}
 items.sort((a,b)=>b.d-a.d);
 for(const {o,d} of items)if(!o.kind)cube(o,d);else structure(o);
 bridges();
 const used=[];
 for(const l of viewpoints){
  const q=at(l.x,l.y,l.z);if(!q)continue;let [x,y,d]=q;
  if(d>18000||x<92||x>W-92||y<97||y>408)continue;
  if(used.some(u=>Math.abs(x-u[0])<91&&Math.abs(y-u[1])<23))y-=25;
  used.push([x,y]);
  const w=22+l.name.length*10;
  g.fillStyle='#08182bcc';g.fillRect(x-w/2,y-10,w,19);
  g.strokeStyle='#7da7c565';g.lineWidth=.8;g.strokeRect(x-w/2+.5,y-9.5,w-1,18);
  text(l.name,x,y,10.5,'#e2f0fb',760);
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
 // Everything below the cockpit sill is opaque, even at the viewport edges.
 g.save();g.beginPath();g.rect(0,0,W,516);g.clip();
 scene();hud();drawRouteGate();g.restore();cockpit();
}

const atlasCanvas=$('atlasMap'),mapCtx=atlasCanvas.getContext('2d');
const baseMap=document.createElement('canvas');baseMap.width=560;baseMap.height=435;
const mapScale=Math.min(665/(WORLD.maxX-WORLD.minX),389/(WORLD.maxZ-WORLD.minZ));
const mX=x=>280+(x-(WORLD.minX+WORLD.maxX)*.5)*mapScale;
const mY=z=>217.5+((WORLD.minZ+WORLD.maxZ)*.5-z)*mapScale;
function mapPath(ctx,p){
 ctx.beginPath();p.forEach(([x,z],i)=>i?ctx.lineTo(mX(x),mY(z)):ctx.moveTo(mX(x),mY(z)));
}
{
 const b=baseMap.getContext('2d');
 const grad=b.createLinearGradient(0,0,0,435);grad.addColorStop(0,'#122b44');grad.addColorStop(1,'#091e31');
 b.fillStyle=grad;b.fillRect(0,0,560,435);
 for(const {p} of LAND){
  mapPath(b,p);b.closePath();b.fillStyle='#2c4859';b.fill();b.strokeStyle='#6a889b';b.stroke();
 }
 for(const p of WATERWAYS){mapPath(b,p);b.closePath();b.fillStyle='#15394d';b.fill()}
 b.strokeStyle='#b4e3f426';b.lineWidth=1;b.setLineDash([3,5]);
 for(let x=WORLD.minX;x<=WORLD.maxX;x+=10000){mapPath(b,[[x,WORLD.minZ],[x,WORLD.maxZ]]);b.stroke()}
 for(let z=-30000;z<=WORLD.maxZ;z+=10000){mapPath(b,[[WORLD.minX,z],[WORLD.maxX,z]]);b.stroke()}
 b.setLineDash([]);
 for(const {a,b:end,c} of BRIDGES){mapPath(b,[a,end]);b.strokeStyle=c;b.lineWidth=2;b.stroke()}
 for(const {x,z,c} of LANDMARKS){b.fillStyle=c;b.fillRect(mX(x)-2,mY(z)-2,4,4)}
 b.font='750 18px system-ui,sans-serif';b.textAlign='center';b.textBaseline='middle';
 const labelOffset={center:[-22,-17],waterfront:[24,-15],south:[-12,-15],strait:[18,-11]};
 for(const t of TOURS){
  const x=mX(t.x),y=mY(t.z);b.beginPath();b.arc(x,y,2.4,0,2*Math.PI);b.fillStyle='#9fdcca';b.fill();
  const [dx,dy]=labelOffset[t.id]??[0,-14];
  if(dx){b.strokeStyle='#89acbc';b.lineWidth=1;b.beginPath();b.moveTo(x,y);b.lineTo(x+dx*.62,y+dy*.58);b.stroke()}
  b.strokeStyle='#102937';b.lineWidth=4;b.strokeText(t.tag,x+dx,y+dy);b.fillStyle='#d7e8ee';b.fillText(t.tag,x+dx,y+dy);
 }
 b.strokeStyle='#ffd29f';b.lineWidth=3;mapPath(b,[[0,RW.near],[0,RW.far]]);b.stroke();
 b.fillStyle='#c4e8e3';b.fillText('湾岸 36',229,mY(-1100));b.fillText('北 ↑',507,38);
 b.strokeStyle='#b0c4d5';b.lineWidth=1.25;b.beginPath();b.moveTo(456,386);b.lineTo(456+10000*mapScale,386);b.stroke();
 b.font='650 13px system-ui,sans-serif';b.fillText('10 km',456+5000*mapScale,401);
}
let lastMap=-1,track=[],lastTrack=-1;

/* TOUR_MISSION_CORE_BEGIN */
const missionKey='mentor.flight.routes.v1';
function routePlan(tour,target){
 const dx=target.x-tour.x,dz=target.z-tour.z,length=Math.hypot(dx,dz);
 const radius=Math.min(340,Math.max(230,length*.074));
 const rise=[0,Math.min(85,length*.022),Math.min(155,length*.04)];
 return [.27,.55,.82].map((part,i)=>({x:tour.x+dx*part,z:tour.z+dz*part,y:tour.y+rise[i],radius,vertical:65}));
}
function routeGuide(f,gate){
 const dx=gate.x-f.x,dz=gate.z-f.z,bearing=Math.atan2(dx,dz);
 return {distance:Math.hypot(dx,dz),bearing,turn:Math.atan2(Math.sin(bearing-f.heading),Math.cos(bearing-f.heading)),height:gate.y-f.y};
}
function routeCrossed(f,gate){
 return !f.ground&&!f.result&&Math.hypot(gate.x-f.x,gate.z-f.z)<=gate.radius&&Math.abs(gate.y-f.y)<=gate.vertical;
}
function routeStep(session,f){
 if(!session||session.done||f.result)return false;
 const gate=session.gates[session.index];
 if(!gate||!routeCrossed(f,gate))return false;
 session.index++;
 if(session.index===session.gates.length){session.done=true;session.seconds=Math.max(.1,f.t)}
 return true;
}
function cleanRouteRecords(raw,ids){
 const out={};
 if(!raw||typeof raw!=='object')return out;
 for(const id of ids){
  const v=raw[id];
  if(v&&Number.isFinite(v.best)&&v.best>0&&v.best<86400&&Number.isInteger(v.count)&&v.count>0)
   out[id]={best:v.best,count:Math.min(v.count,999999)};
 }
 return out;
}
function routeRecord(records,id,seconds){
 if(!Number.isFinite(seconds)||seconds<=0||seconds>=86400)return records;
 const old=records[id];
 return {...records,[id]:{best:old?Math.min(old.best,seconds):seconds,count:Math.min((old?.count||0)+1,999999)}};
}
/* TOUR_MISSION_CORE_END */
let missionOn=false,mission=null,routeRecords={};
try{routeRecords=cleanRouteRecords(JSON.parse(localStorage.getItem(missionKey)),TOURS.map(t=>t.id))}catch{}
function renderRouteLog(){
 const rows=TOURS.map(t=>{
  const el=document.createElement('div');el.className='route-log-item';
  const name=document.createElement('span'),time=document.createElement('strong');name.textContent=t.name;
  const r=routeRecords[t.id];time.textContent=r?r.best.toFixed(1)+' 秒 · '+r.count+' 回':'未達成';
  el.dataset.completed=String(!!r);el.append(name,time);return el;
 });
 $('routeLog').replaceChildren(...rows);n('routeLogCount',Object.keys(routeRecords).length+' / '+TOURS.length+' 航路');
}
function resetRoute(){
 if(plane.mode!=='night')missionOn=false;
 const tour=TOURS.find(t=>t.id===plane.tour)||TOURS[0];
 mission=missionOn?{id:tour.id,gates:routePlan(tour,tourTarget(tour.id)),index:0,done:false,seconds:0}:null;
 $('routeActive').hidden=!mission;
 set('routeToggle',missionOn,missionOn?'チャレンジ終了':'チャレンジ開始');
 n('routeMessage',mission?'ゲートの中心に向けて旋回し、目標高度に合わせよう。':'');
}
function updateRoute(){
 if(!mission)return;
 const changed=routeStep(mission,plane);
 if(changed){
  lastMap=-1;
  if(mission.done){
   routeRecords=routeRecord(routeRecords,mission.id,mission.seconds);
   try{localStorage.setItem(missionKey,JSON.stringify(routeRecords))}catch{}
   renderRouteLog();n('routeMessage','航路達成！ 記録 '+mission.seconds.toFixed(1)+' 秒。自由飛行を続けられます。');
  }else n('routeMessage','ゲート '+mission.index+' 通過！ 次の目標へ。');
 }
 if(plane.result&&!mission.done)n('routeMessage','航路未達成。リセットで再挑戦できます。');
 for(const el of document.querySelectorAll('[data-gate]')){
  const i=Number(el.dataset.gate);el.dataset.state=i<mission.index?'done':i===mission.index?'current':'waiting';
  el.textContent=String(i+1).padStart(2,'0')+(i<mission.index?' ✓':'');
  if(i===mission.index)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
 }
 const gate=mission.gates[mission.index],guide=gate?routeGuide(plane,gate):null;
 n('routeTime',(mission.done?mission.seconds:plane.t).toFixed(1)+' s');
 n('routeDistance',guide?(guide.distance/1000).toFixed(2)+' km':'完了');
 if(guide){
  const degrees=Math.round(Math.abs(guide.turn/D));
  n('routeTurn',degrees<3?'直進':(guide.turn<0?'左 ':'右 ')+degrees+'°');
  const diff=Math.round(guide.height*FT);
  n('routeHeight',Math.round(gate.y*FT)+' ft / '+(Math.abs(diff)<=65*FT?'範囲内':(diff>0?'上昇 ':'下降 ')+Math.abs(diff)+' ft'));
 }else{n('routeTurn','—');n('routeHeight','—')}
}
function drawRouteGate(){
 if(!mission||mission.done||plane.result)return;
 const gate=mission.gates[mission.index],p=at(gate.x,gate.y,gate.z,viewLeft+36,viewRight-36,45,435);
 if(!p)return;
 const [x,y,d]=p,r=clamp(FOCAL*gate.radius/d*.48,14,54),valid=Math.abs(gate.y-plane.y)<=gate.vertical;
 g.save();g.strokeStyle=valid?'#92ffdc':'#ffc789';g.lineWidth=2.5;g.setLineDash([7,5]);
 g.beginPath();g.ellipse(x,y,r,r*.65,0,0,Math.PI*2);g.stroke();g.setLineDash([]);
 text('GATE '+(mission.index+1),x,y-r*.65-12,12,valid?'#b9ffe6':'#ffdfac',850);g.restore();
}
$('routeToggle').addEventListener('click',()=>{
 if(missionOn){missionOn=false;resetRoute();lastMap=-1;update(true);return}
 missionOn=true;startMode('night');
});

function updateMap(force=false){
 const slot=Math.floor(plane.t/1.5);
 if(slot!==lastTrack){lastTrack=slot;track.push([plane.x,plane.z]);if(track.length>76)track.shift()}
 if($('atlasPanel').hidden)return;
 const tick=Math.floor(plane.t*3);
 if(!force&&tick===lastMap)return;
 lastMap=tick;mapCtx.drawImage(baseMap,0,0);
 const t=plane.mode==='night'?tourTarget(plane.tour):{x:0,z:RW.aim,name:'湾岸空港 36'};
 const from=[plane.x,plane.z],dist=Math.hypot(t.x-plane.x,t.z-plane.z);
 if(mission){
  const tour=TOURS.find(t=>t.id===mission.id);
  mapCtx.save();mapCtx.setLineDash([3,4]);mapPath(mapCtx,[[tour.x,tour.z],...mission.gates.map(g=>[g.x,g.z]),[t.x,t.z]]);
  mapCtx.strokeStyle='#ffd29f';mapCtx.lineWidth=1.5;mapCtx.stroke();mapCtx.setLineDash([]);
  mission.gates.forEach((gate,i)=>{const x=mX(gate.x),y=mY(gate.z);
   mapCtx.beginPath();mapCtx.arc(x,y,i===mission.index?6:3.5,0,Math.PI*2);
   mapCtx.fillStyle=i<mission.index?'#8bffcf':i===mission.index?'#ffdb95':'#7891a7';mapCtx.fill();
   mapCtx.font='700 11px system-ui';mapCtx.fillText(String(i+1),x+7,y-6);
  });mapCtx.restore();
 }
 n('atlasStatus',t.name+'まで '+(dist/1000).toFixed(1)+' km');
 mapPath(mapCtx,[...track,from]);mapCtx.strokeStyle='#6fd7f5';mapCtx.lineWidth=1.65;mapCtx.stroke();
 if(!plane.result){
  const v=plane.speed*24;
  mapCtx.setLineDash([4,5]);mapPath(mapCtx,[from,[plane.x+Math.sin(plane.heading)*v,plane.z+Math.cos(plane.heading)*v]]);
  mapCtx.strokeStyle='#bcffe1';mapCtx.stroke();mapCtx.setLineDash([]);
 }
 mapCtx.beginPath();mapCtx.arc(mX(t.x),mY(t.z),6,0,Math.PI*2);mapCtx.strokeStyle='#ffd29f';mapCtx.lineWidth=1.5;mapCtx.stroke();
 mapCtx.save();mapCtx.translate(mX(plane.x),mY(plane.z));mapCtx.rotate(plane.heading);
 mapCtx.beginPath();mapCtx.moveTo(0,-11);mapCtx.lineTo(-7,9);mapCtx.lineTo(0,5);mapCtx.lineTo(7,9);mapCtx.closePath();
 mapCtx.shadowColor='#7efcef';mapCtx.shadowBlur=12;mapCtx.fillStyle='#b8ffe9';mapCtx.fill();mapCtx.restore();
}
$('atlasToggle').addEventListener('click',()=>{
 const open=$('atlasPanel').hidden;$('atlasPanel').hidden=!open;$('atlasToggle').setAttribute('aria-expanded',String(open));
 if(open){updateMap(true);$('atlasPanel').scrollIntoView({block:'nearest'})}
});
$('tour').addEventListener('change',()=>startMode('night'));
const brief={
 night:'夜景遊覧は約380 ktからスタート。矢印を長押しして旋回・上昇・下降。姿勢補助を切ると、機首と傾きへの入力がより直接的になります。',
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
document.addEventListener('visibilitychange',()=>{clearInput();resetRendering();wake()});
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
 plane=start(mode,$('tour').value);track=[];lastTrack=-1;lastMap=-1;paused=reduced;resultSent=null;resetRendering();dirty=true;lastUi=-1;
 $('report').hidden=true;resetRoute();clearInput();wake();
}
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>startMode(b.dataset.mode)));
$('reset').addEventListener('click',()=>startMode(plane.mode));$('retry').addEventListener('click',()=>{
 startMode(plane.mode);$('flightApp').scrollIntoView({block:'start'});document.querySelector('[data-mode="'+plane.mode+'"]').focus({preventScroll:true});
});
$('pause').addEventListener('click',()=>{paused=!paused;resetRendering();clearInput()});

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
   approachActive(plane)?'湾岸空港 36 · 進入支援中':plane.approach?'進入支援待機 · 南側から進入':plane.mode==='takeoff'?(plane.takeoffDone?'離陸成功 · 飛行継続':'離陸直後 · 上昇中'):plane.mode==='night'?'夜景遊覧 · '+(TOURS.find(t=>t.id===plane.tour)?.name||'東京湾'):'手動進入';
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
 updateRoute();updateMap(force);audioFrame();
 if(force){dirty=true;wake()}
}
function fit(){
 const r=canvas.getBoundingClientRect(),q=Math.min(devicePixelRatio||1,1.55);if(!r.width||!r.height)return;
 viewWidth=Math.min(W,H*r.width/r.height);viewLeft=(W-viewWidth)/2;viewRight=W-viewLeft;canvas.width=Math.min(1720,Math.round(r.width*q));canvas.height=Math.min(1000,Math.round(r.height*q));resetRendering();dirty=true;wake();
}
let onscreen=true,idle=0;
function wake(){
 if(raf||idle||document.hidden)return;
 if(onscreen&&(dirty||!paused&&!plane.result))raf=requestAnimationFrame(frame);
 else if(!onscreen&&!paused&&!plane.result)idle=setTimeout(()=>{idle=0;frame(performance.now())},200);
}
function fpsStatus(){
 return paused?'一時停止中':document.hidden||!onscreen?'画面外 · 計測停止':plane.result?'フライト終了':'計測中…';
}
function resetMeter(){
 frameMeter.reset();
 if(fpsEnabled)n('fpsReadout',fpsStatus());
}
function resetRendering(){drawClock.reset();resetMeter()}
$('fpsToggle').addEventListener('click',()=>{
 fpsEnabled=!fpsEnabled;fpsReadout.hidden=!fpsEnabled;
 $('fpsToggle').setAttribute('aria-pressed',String(fpsEnabled));resetMeter();
});
function frame(now){
 raf=0;if(document.hidden)return;
 if(!paused&&!plane.result){
  const before=plane.t,dt=last?Math.min(.8,(now-last)/1000):1/60;advance(plane,dt,input(now));
  if(plane.t!==before)dirty=true;
  if(plane.result)resetRendering();
 }
 last=now;update();
 if(onscreen&&dirty&&drawClock.take(now,paused||!!plane.result)){
  const measure=fpsEnabled&&!paused&&!plane.result,start=measure?performance.now():0;
  render();dirty=false;
  if(measure){
   const end=performance.now(),sample=frameMeter.record(end,end-start);
   if(sample)n('fpsReadout',sample.fps.toFixed(1)+' FPS · 間隔 P95 '+sample.p95Ms.toFixed(1)+' ms · 描画処理 '+sample.drawMs.toFixed(1)+' ms');
  }
 }
 wake();
}
if('ResizeObserver' in window)new ResizeObserver(fit).observe(canvas);else window.addEventListener('resize',fit);
if('IntersectionObserver' in window)new IntersectionObserver(entries=>{
 const visible=entries[0].isIntersecting;
 if(visible===onscreen)return;
 onscreen=visible;clearTimeout(idle);idle=0;
 if(raf)cancelAnimationFrame(raf);raf=0;
 resetRendering();wake();
}).observe(canvas);
renderRouteLog();fit();startMode('night');
