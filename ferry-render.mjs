import {createFacadeRenderer} from './city-facade.mjs';
import {buildHarbour,seeded} from './ferry-world.mjs';
import {KNOTS,DEG,TELEGRAPH,guidance} from './ferry-sim.mjs';

const TAU=Math.PI*2,NEAR=4.5,HEIGHT=600;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const corners=(x,z,w,d,y)=>[[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]];
const makeCanvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});

export function createFerryRenderer(canvas){
 const g=canvas.getContext('2d',{alpha:false}),facade=createFacadeRenderer();
 if(!g)return null;
 let routeId='',route,world,theme,sky,frame=[],harbourLights=[],camera,W=1060,H=HEIGHT,F=730,mid=530,base=235,s=0,c=1,bob=0;
 let water,glass;
 const halos=new Map();
 function stamp(color){
  if(halos.has(color))return halos.get(color);
  const b=makeCanvas(64,64),a=b.getContext('2d'),q=a.createRadialGradient(32,32,0,32,32,32);
  q.addColorStop(0,color+'ed');q.addColorStop(.16,color+'9e');q.addColorStop(.43,color+'2d');q.addColorStop(1,color+'00');
  a.fillStyle=q;a.fillRect(0,0,64,64);halos.set(color,b);return b;
 }
 function halo(x,y,rx,ry,color,alpha=1){
  if(x+rx<0||x-rx>W||y+ry<0||y-ry>H)return;
  g.globalAlpha=alpha;g.drawImage(stamp(color),x-rx,y-ry,rx*2,ry*2);g.globalAlpha=1;
 }
 function cam([x,y,z]){
  const dx=x-camera.x,dz=z-camera.z;
  return [dx*c-dz*s,y-camera.y,dx*s+dz*c];
 }
 function place([x,y,z]){const m=F/z;return [mid+x*m,base-y*m,z]}
 function screen(point){
  const p=cam(point);
  return p[2]<NEAR?null:place(p);
 }
 function cross(a,b){
  const t=(NEAR-a[2])/(b[2]-a[2]);
  return [a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),NEAR];
 }
 function visible(pad,points){
  return !points.every(q=>q[0]<-pad)&&!points.every(q=>q[0]>W+pad)&&!points.every(q=>q[1]<-pad)&&!points.every(q=>q[1]>H+pad);
 }
 function polyScreen(pts,fill,stroke,width=1){
  if(pts.length<3||!visible(width+2,pts))return;
  g.beginPath();for(let i=0;i<pts.length;i++)i?g.lineTo(...pts[i].slice(0,2)):g.moveTo(...pts[i].slice(0,2));g.closePath();
  if(fill){g.fillStyle=fill;g.fill()}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
 }
 function polygon(vertices,fill,stroke,width=1){
  const p=vertices.map(cam),out=[];
  for(let i=0;i<p.length;i++){
   const a=p[i],b=p[(i+1)%p.length],ia=a[2]>=NEAR,ib=b[2]>=NEAR;
   if(ia)out.push(place(a));
   if(ia!==ib)out.push(place(cross(a,b)));
  }
  polyScreen(out,fill,stroke,width);
 }
 function line2(a,b,color,width){
  if(!visible(width+2,[a,b]))return;
  g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineWidth=width;g.strokeStyle=color;g.stroke();
 }
 function segment(a,b,color,width=1){
  let p=cam(a),q=cam(b);
  if(p[2]<NEAR&&q[2]<NEAR)return;
  if(p[2]<NEAR)p=cross(p,q);if(q[2]<NEAR)q=cross(q,p);
  line2(place(p),place(q),color,width);
 }
 function ell(x,y,rx,ry,color){
  if(!(rx>0&&ry>0)||x+rx<0||x-rx>W||y+ry<0||y-ry>H)return;
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,TAU);g.fillStyle=color;g.fill();
 }
 function dot(p,color,size=1,glow=true){
  const q=screen(p);if(!q||!visible(20,[q]))return false;
  const r=clamp(size*F/q[2],.65,5.4);
  if(glow)halo(q[0],q[1],r*5.2,r*3.6,color,.77);
  ell(q[0],q[1],r,r*.74,color);
  return true;
 }
 function makeSky(){
  const b=makeCanvas(1780,380),a=b.getContext('2d');
  const q=a.createLinearGradient(0,0,0,360);
  q.addColorStop(0,theme.top);q.addColorStop(.60,theme.mid);q.addColorStop(1,theme.rim);
  a.fillStyle=q;a.fillRect(0,0,b.width,b.height);
  const moonX=route.theme==='rose'?880:route.theme==='amber'?1230:1208,moonY=route.theme==='rose'?219:132;
  const q2=a.createRadialGradient(moonX,moonY,5,moonX,moonY,143);
  q2.addColorStop(0,theme.sun+'ee');q2.addColorStop(.11,theme.sun+'95');q2.addColorStop(.32,theme.sun+'29');q2.addColorStop(1,theme.sun+'00');
  a.fillStyle=q2;a.fillRect(moonX-143,moonY-143,286,286);
  a.fillStyle=theme.sun;a.beginPath();a.arc(moonX,moonY,route.theme==='rose'?19:10,0,TAU);a.fill();
  const rand=seeded(routeId==='odaiba'?514:routeId==='yokohama'?754:4592);
  for(let i=0;i<145;i++){
   const x=rand()*b.width,y=10+rand()*224,r=.45+rand()*1.22;
   a.fillStyle=i%9===0?'#eff7ffa0':'#e3eeff47';a.fillRect(x,y,r,r);
  }
  for(let i=0;i<24;i++){
   const x=rand()*b.width,y=104+rand()*239,l=55+rand()*367;
   a.beginPath();a.moveTo(x-l*.5,y);a.bezierCurveTo(x-l*.19,y-10,x+l*.33,y-15,x+l*.5,y-2);
   a.quadraticCurveTo(x+l*.19,y+6,x-l*.5,y);a.fillStyle=i%4===0?theme.light+'11':'#17294d34';a.fill();
  }
  return b;
 }
 const waterMarks=(()=>{
  const rnd=seeded(5276);
  return Array.from({length:156},()=>[rnd(),rnd(),rnd(),rnd()]);
 })();
 function skySea(run,motion){
  const shift=Math.round(Math.sin(run.h+.33)*120);
  g.drawImage(sky,292+shift,0,1196,355,0,0,W,base+3);
  if(!water){
   water=g.createLinearGradient(0,base,0,H);
   water.addColorStop(0,theme.water);water.addColorStop(.13,theme.water);water.addColorStop(.68,theme.deep);water.addColorStop(1,'#06121f');
  }
  g.fillStyle=water;g.fillRect(0,base,W,H-base);
  // Very shallow reflection of the sky at the far waterline.
  g.save();g.globalAlpha=.085;g.translate(0,base);g.scale(1,-1);
  g.drawImage(sky,292+shift,198,1196,157,0,-72,W,72);g.restore();
  const t=motion?run.elapsed:0,dir=run.h/TAU,swim=(run.z+run.x*.4)*.0015;
  for(const [a,b,k,j] of waterMarks){
   const x=((a-dir*.51+swim*.085+b*3)%1+1)%1*W,y=base+Math.pow(b,2.24)*(H-base);
   const wiggle=motion?Math.sin(t*1.55+b*38+a*19)*10*b:0;
   g.fillStyle=j>.68?'#afe7f040':j>.35?'#8bbbd52b':'#040e233b';
   g.fillRect(x+wiggle,y,3+(19+k*67)*b,Math.max(.55,b*1.42));
   if(j>.82&&b>.3){
    g.fillStyle='#68a7c629';g.fillRect(x+wiggle+10*b,y+2*b,8+k*30*b,b*.91);
   }
  }
  for(const o of harbourLights){
   const p=screen([o.x,.03,o.z]);
   if(!p||p[0]<-40||p[0]>W+40||p[1]>H+20||p[2]>2200)continue;
   const [x,y,d]=p,w=clamp(F/d*(o.type==='accent'?29:o.type==='city'?13:8),2,39);
   const len=clamp((F*o.h*.79+4500)/d,7,o.type==='city'?89:116);
   if(y<base+.4)continue;
   halo(x,y+len*.36,w*2.1,len*.82,o.color,o.type==='city'?.20:.28);
   const count=d>1400?4:8;
   for(let i=0;i<count;i++){
    const wave=Math.sin(d*.11+i*3.8+t*1.9)*w*.76,k=i/count;
    g.fillStyle=o.color+(k<.25?'6a':k<.6?'4a':'28');
    g.fillRect(x+wave-w*(1-k)*.5,y+len*k*.94,w*(1-k*.72)*(.62+.27*Math.cos(i*1.7+d)),Math.max(.67,1.76-k));
   }
  }
 }
 function box(x,z,w,l,lo,hi,front,side,roof,mat){
  const a=x-w/2,b=x+w/2,n=z-l/2,f=z+l/2,edge=camera.x<x?a:b,face=camera.z<z?n:f;
  const q1=[[edge,hi,n],[edge,hi,f],[edge,lo,f],[edge,lo,n]],q2=[[a,hi,face],[b,hi,face],[b,lo,face],[a,lo,face]];
  function wall(quad,shade,isSide){
   if(mat){
    const pts=quad.map(screen);
    if(pts.every(Boolean)&&pts[0][0]>pts[1][0]){[pts[0],pts[1]]=[pts[1],pts[0]];[pts[2],pts[3]]=[pts[3],pts[2]]}
    if(facade(g,pts,isSide?{...mat,side:true}:mat,[0,W,0,H]))return;
   }
   polygon(quad,shade);
  }
  wall(q1,side,true);wall(q2,front,false);
  if(camera.y>hi)polygon(corners(x,z,w,l,hi),roof);
 }
 function pier(q){
  const x=q.x+q.w*.5,z=q.z+q.l*.5,y=q.kind==='terminal'?2.0:2.7;
  box(x,z,q.w,q.l,-.22,y,'#283c4c','#233644',theme.land);
  for(const a of [q.x,q.x+q.w]){
   if((a<x)!==(camera.x<x))continue;
   segment([a,y,q.z],[a,y,q.z+q.l],theme.edge,1.7);
   segment([a,1.1,q.z],[a,1.1,q.z+q.l],'#738c9958',1);
   for(let f=q.z+24;f<q.z+q.l-13;f+=43){
    const p=screen([a,1.7,f]);if(!p||p[2]>690)continue;
    segment([a,.32,f],[a,1.78,f],q.kind==='terminal'?'#ffd998':'#374d59',clamp(250/p[2],.8,3.1));
   }
  }
  if(q.kind==='terminal'){
   const color='#9bf8df',d=route.dock;
   const west=d.h< -1;
   const edge=(v,h)=>west?[v,h,q.z]:[q.x,h,v];
   const at=west?d.x:d.z;
   segment(edge(west?q.x+4:q.z+4,y+.05),edge(west?q.x+q.w-4:q.z+q.l-4,y+.05),color,1.5);
   for(const shift of [-35,-18,0,19,36]){
    const p=at+shift;
    segment(edge(p,y),edge(p,y+.9),'#adc5c6',1.1);
    segment(edge(p-1.2,y+.81),edge(p+1.2,y+.81),color,1.05);
    segment(edge(p,.30),edge(p,1.17),'#516b79',2.3);
   }
  }
 }
 function architecture(o,d){
  const {x,z,h,w}=o,l=o.d??w*.7,y=2.7,close=o.detail!==false&&d<1560;
  const splashes=['#344256','#324658','#3e405c','#3c4b61'];
  if(o.kind==='station'){
   box(x,z,w,l,y,y+h,'#365569','#264253','#536d7d',{profile:'warehouse',palette:'teal',seed:o.seed});
   box(x,z,w+5,l+6,y+h,y+h+1.1,'#668f9c','#406579','#b2bcc6');
   for(const a of [-1,1])segment([x+a*w*.49,y+h-1.3,z-l*.49],[x+a*w*.49,y+h-1.3,z+l*.49],'#c9f5dc',1.6);
   return;
  }
  if(o.kind==='tower'){
   box(x,z,w,l,y,y+h*.66,'#384961','#263749','#5c7990',{profile:'office',palette:o.palette,seed:o.seed});
   box(x,z,w*.69,l*.69,y+h*.66,y+h+3,'#455e71','#30445a','#7595a8',{profile:'glass',palette:o.palette,seed:o.seed+1});
   box(x,z,w*.33,l*.33,y+h+3,y+h+9,'#748696','#4c657b','#b5b4be');
   segment([x,y+h+8,z],[x,y+h+23,z],'#a7bbcd',1.1);dot([x,y+h+24,z],'#ff8c99',1.15);return;
  }
  if(o.kind==='sail'){
   const width=w*.5,Z=z-w*.30;
   polygon([[x-width,y,Z],[x-width*.94,y+h*.34,Z],[x-width*.57,y+h*.63,Z],[x-width*.05,y+h*.89,Z],[x+width*.40,y+h,Z],[x+width*.61,y+h*.72,Z],[x+width,y,Z]],'#4f697d','#aacfd9',1.3);
   polygon([[x+width,y,Z],[x+width*.4,y+h,Z],[x+w*.62,y+h*.57,z+w*.60],[x+w*.60,y,z+w*.60]],'#374d65','#7293aa',.8);
   if(d<1400)for(let i=1;i<21;i++){
    const t=i/21,j=y+h*t,edge=x-width*Math.cos(t*1.85)+w*.02;
    segment([edge,j,Z-.14],[x+width*(1-.6*t),j,Z-.14],i%4===0?'#adf4ee':'#8db7ca8d',i%4===0?1.55:.73);
   }
   dot([x+width*.4,y+h+1,Z],'#ff979b',.84);return;
  }
  const tint=splashes[o.seed%4],mat=close?{profile:o.style,palette:o.palette,seed:o.seed}:null;
  box(x,z,w,l,y,y+h,tint,'#2a3b50','#527088',mat);
  if(h>62&&o.seed%3!==2&&d<1700){
   const cap=Math.min(13,h*.095);
   box(x,z,w*.63,l*.67,y+h,y+h+cap,'#4a6079','#344c62','#577891');
   if(h>108&&o.seed%3===0){
    segment([x,y+h+cap,z],[x,y+h+cap+8,z],'#547082',1.1);dot([x,y+h+cap+8,z],'#ff969a',.85);
   }
  }
  if(!close&&h>31){
   const face=camera.z<z?z-l/2:z+l/2;
   for(let floor=1;floor<8;floor++){
    const u=y+h*floor/8;
    segment([x-w*.36,u,face],[x+w*.36,u,face],floor%3?'#d8c3a657':'#bde9f58a',.8);
   }
  }
 }
 function bridge(b){
  const {west:a,east:e,z:bz,y,pylons,style}=b;
  const industrial=style==='truss',coat=industrial?'#718792':'#829db3';
  polygon([[a,.018,bz-13],[e,.018,bz-13],[e,.018,bz+13],[a,.018,bz+13]],'#06101c34');
  polygon([[a,y,bz-10],[e,y,bz-10],[e,y,bz+10],[a,y,bz+10]],'#3e576a');
  for(const dz of [-10.2,10.2]){
   polygon([[a,y-3,bz+dz],[e,y-3,bz+dz],[e,y+.65,bz+dz],[a,y+.65,bz+dz]],'#4c627a');
   segment([a,y+.68,bz+dz],[e,y+.68,bz+dz],industrial?'#ffd49ba5':'#c0f2ffe0',1.5);
   segment([a,y-2.6,bz+dz],[e,y-2.6,bz+dz],'#283a51',1.4);
  }
  for(const x of pylons){
   for(const z of [bz-11,bz+11]){
    box(x,z,4.6,4.5,.05,y+40,coat,'#476078','#8194a1');
    segment([x-.8,y+39.5,z],[x-.8,y-4,z],industrial?'#ffd6a0':'#caedff',1.05);
    dot([x,y+40.6,z],'#ff9aa1',1.1);
   }
   polygon([[x-2,y+33,bz-13],[x-2,y+33,bz+13],[x-2,y+37,bz+13],[x-2,y+37,bz-13]],'#7292a8');
  }
  const amber='#f0c69cac',blue='#b6deffc0';
  for(const dz of [-11,11]){
   const z=bz+dz,tint=industrial?amber:blue;
   if(style==='suspension'){
    const [p,q]=pylons;
    const at=x=>x<p?y+4+36*((x-a)/(p-a))**1.17:x>q?y+4+36*((e-x)/(e-q))**1.17:y+9+31*(2*(x-p)/(q-p)-1)**2;
    const xs=[];for(let x=a;x<e;x+=12)xs.push(x);
    xs.push(...pylons,e);xs.sort((a,b)=>a-b);
    for(let i=0;i<xs.length-1;i++){
     const x=xs[i],nx=xs[i+1];
     segment([x,at(x),z],[nx,at(nx),z],tint,1.35);
     if(i%2===0)segment([x,y+1,z],[x,at(x),z],'#8bc4e797',.76);
    }
   }else if(style==='cable'){
    for(const [i,x] of pylons.entries())for(const dir of [-1,1])for(let j=1;j<=7;j++){
     const end=clamp(x+dir*j*15,a,e),near=i===0&&dir===1||i===1&&dir===-1;
     segment([x,y+24+j*2,z],[end,y+.5,z],tint,near?1.3:.9);
    }
   }else{
    segment([a,y+5,z],[e,y+5,z],tint,1.5);
    for(let x=a;x<e-12;x+=16)segment([x,y+.7,z],[x+16,y+5,z],tint,1);
   }
  }
 }
 function wheel(o,time){
  const {x,z,h,w}=o,r=w*.5,y=h-r*.92,az=-.36;
  const ring=(t,k=1)=>[x+Math.cos(t)*r*Math.cos(az)*k,y+Math.sin(t)*r*k,z+Math.cos(t)*r*Math.sin(az)*k];
  const q=screen([x,y,z]);
  if(!q)return;
  const rpx=clamp(r*F/q[2],6,200);
  halo(q[0],q[1],rpx*1.58,rpx*1.36,'#d88afb',.31);
  for(const d of [-1,1]){
   segment([x+23*d,2.7,z+5],[x,y,z],'#7693a6',Math.max(1,rpx*.027));
   segment([x+28*d,2.7,z+2],[x,y,z],'#a8b4d1',.8);
  }
  for(let i=0;i<32;i++){
   const a=TAU*i/32,b=TAU*(i+1)/32;
   segment(ring(a),ring(b),i%4===0?'#f8bbf4':'#93eae9',1.35);
   segment(ring(a,.91),ring(b,.91),'#ad92fda0',.7);
  }
  for(let i=0;i<16;i++){
   const a=i*TAU/16+time*.046,p=ring(a);
   segment([x,y,z],p,'#caade369',.77);
   dot(p,i%2?'#e0a2fa':'#a2f4fd',.92,i%2===0);
  }
  dot([x,y,z],'#dcfefe',1.4,true);
 }
 function crane(o,time){
  const {x,z,h,w,side}=o,y=2.7,px=x+w*side,pz=z+6;
  for(const d of [-1,1]){
   const bx=x+d*9,bZ=z+d*8;
   segment([bx,y,bZ],[x+d*5,y+h*.96,z+d*5],'#a87367',2.3);
   segment([bx-2,y+8,bZ],[x+d*5,y+h*.82,z+d*5],'#d8a485',1.2);
  }
  segment([x-w*.36*side,y+h*.89,z-4],[px,y+h*.83,pz],'#e2a484',2.3);
  segment([x-w*.32*side,y+h*.99,z-4],[px,y+h*.93,pz],'#bc756b',1.53);
  for(let i=0;i<7;i++){
   const f=i/7,a=x+(-.34+f*1.34)*w*side,b=x+(-.34+(i+1)/7*1.34)*w*side;
   segment([a,y+h*(.985-f*.055),z-4+f*10],[b,y+h*(.886-f*.055),z-4+(i+1)/7*10],'#b88d82b8',1);
  }
  const p=x+w*side*(.48+.13*Math.sin(time*.22+(o.seed??0)));
  segment([p,h*.89,pz-2],[p,h*.39,pz-2],'#ecc4939c',.75);
  dot([px,y+h*.87,pz],'#ffbd85',1.1);
  dot([x,y+h,z],'#f69197',.86);
 }
 function stacks(o){
  const {x,z,h,w}=o;
  box(x,z,w,45,2.7,19,'#536278','#30485a','#596779',{profile:'warehouse',palette:'amber',seed:o.seed});
  for(let j=0;j<3;j++){
   const X=x+(j-1)*w*.28,H=h-(j%2)*14;
   box(X,z+4,6,6,16,H,'#756b65','#434a50','#8d8580');
   for(let k=0;k<4;k++){
    const y=H-6-k*8;
    segment([X-3.05,y,z+1],[X+3.05,y,z+1],k%2?'#7a6f66':'#e9ab8b',1.15);
   }
   dot([X,H+1,z+4],'#ff988a',1.1);
  }
 }
 function buoy(p,color,active){
  const [x,z]=p,Y=active?2.5:1.95;
  polygon([[x-1.65,.07,z],[x-.80,Y,z],[x+.80,Y,z],[x+1.65,.07,z]],color+'a0');
  segment([x-1.3,Y*.33,z],[x+1.3,Y*.33,z],'#ebf5de98',1.35);
  dot([x,Y+.18,z],color,active?1.21:.81);
 }
 function pin(p,label,rgb){
  if(!p||p[2]<25||p[0]<43||p[0]>W-43||p[1]<43||p[1]>H*.71)return;
  const size=W<550?13.5:12.7;
  g.font='750 '+size+'px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';
  const w=g.measureText(label).width+15;
  g.fillStyle='#081f2fec';g.fillRect(p[0]-w*.5,p[1]-26,w,20);
  g.strokeStyle=rgb+'b0';g.lineWidth=.7;g.strokeRect(p[0]-w*.5,p[1]-26,w,20);
  g.fillStyle=rgb;g.fillText(label,p[0],p[1]-16);
  line2([p[0],p[1]-6],[p[0],p[1]],rgb,.82);
 }
 function gate(o,run,motion){
  const {x,z,w,rx,rz}=o;
  if(run.mode==='practice'||o.gate<run.gate)return;
  const active=o.gate===run.gate,blink=active&&(!motion||Math.floor(run.elapsed*1.5)%2===0);
  const a=[x-rx*w,z-rz*w],b=[x+rx*w,z+rz*w];
  buoy(a,blink?'#ff998c':'#d97078',active);buoy(b,blink?'#88ffd8':'#52b99f',active);
  if(active){
   for(let i=-3;i<=3;i++){
    const xc=x+rx*i*w*.235,zc=z+rz*i*w*.235;
    segment([xc-rx*w*.07,.10,zc-rz*w*.07],[xc+rx*w*.07,.10,zc+rz*w*.07],'#b3f6e791',1.55);
   }
   const p=screen([x,3.35,z]);if(p&&p[2]<610)pin(p,(o.gate+1)+' / '+route.gate.length+'  航路ゲート','#baffec');
  }
 }
 function dock(run){
  const d=route.dock,go=run.gate>=route.gate.length;
  const a=Math.sin(d.h),b=Math.cos(d.h);
  const v=(r,f,y=.035)=>[d.x+b*r+a*f,y,d.z-a*r+b*f];
  const front=v(0,12),target='#a3ffe1';
  const p=screen(v(0,3,3));
  if(!p||p[2]>690)return;
  const tint=go?target:'#8eb8c6';
  if(go&&p[2]<176){
   for(let m=18;m<60;m+=9){
    segment(v(-5.7,-m,.064),v(-5.7,-m-4,.064),'#8ae9d57b',1.45);
    segment(v(5.7,-m,.064),v(5.7,-m-4,.064),'#8ae9d57b',1.45);
   }
  }
  polygon([v(-5.7,10.5),v(0,14.4),v(5.7,10.5),v(5.7,-11),v(-5.7,-11)],go?'#68f5c526':'#7ab7ca19',tint+'b0',1.4);
  for(const side of [-1,1]){
   dot(v(side*5.8,10.5,.40),tint,.67,go);
   dot(v(side*5.8,-11,.40),tint,.67,go);
  }
  segment(v(0,4),front,tint,1.32);
  segment(v(-2.1,8.3),front,tint,1.2);segment(front,v(2.1,8.3),tint,1.2);
  if(go&&p[2]<345)pin(p,'接岸枠',target);
 }
 function ship(o,run,motion){
  const time=motion?run.elapsed:0,z=-445+((o.from+445+time*o.course*o.speed)%1310+1310)%1310,x=o.lane;
  const q=screen([x,2.1,z]);
  if(!q||q[2]>1780||!visible(70,[q]))return;
  const k=o.scale,y=z+o.course*13*k,b=z-o.course*11*k;
  for(const d of [-1,1]){
   const w0=x+1.8*d,w1=x+12.5*d;
   segment([w0,.05,b],[w1,.05,b-o.course*(25+3*Math.sin(time))],'#9dd8ec65',1.25);
   segment([w0,.06,b-3*o.course],[w1+6*d,.06,b-31*o.course],'#72abbd30',.9);
  }
  const h=3.25*k,w=4.4*k;
  const hull=[[x-w,.2,b],[x+w,.2,b],[x+w,h,z],[x,h,y],[x-w,h,z]];
  polygon(hull,o.seed%2?'#b6c1c5':'#758397','#2b3c4f');
  box(x,z-2*o.course,7*k,11*k,h,7.1*k,'#ccd4d6','#8097a3','#c8d9dc');
  box(x,z-3*o.course,5*k,6*k,7.1*k,9.2*k,'#577485','#425968','#9ca6af');
  const face=camera.z<z?z-7*k:z+3*k;
  for(let i=-2;i<=2;i++)dot([x+i*1.2*k,5.7*k,face],i%2?'#ffdeaf':'#b8f5f5',.56,false);
  dot([x-w,h+.4,z],o.course>0?'#fa8791':'#81ffc5',.85);
  dot([x+w,h+.4,z],o.course>0?'#81ffc5':'#fa8791',.85);
 }
 function lamp(o){
  const q=screen([o.x,o.h,o.z]);
  if(!q||q[2]>2300||!visible(21,[q]))return;
  if(o.type==='lamp'&&q[2]<650){
   segment([o.x,2.15,o.z],[o.x,o.h,o.z],'#637e8e',clamp(260/q[2],.76,3));
   segment([o.x-.8,o.h,o.z],[o.x+.8,o.h,o.z],'#9cb1b9',1);
  }
  if(o.type==='lamp'||o.type==='bridge')dot([o.x,o.h,o.z],o.color,o.r,q[2]<1400);
 }
 function makeFrame(run){
  frame.length=0;
  for(const o of world.objects){
   const p=cam([o.x,0,o.z]);
   if(p[2]<-14||p[2]>2800||Math.abs(p[0])>Math.max(p[2],0)*(W/F*.63)+Math.max(42,o.w))continue;
   frame.push({o,d:p[2]});
  }
  for(const q of route.quays){
   const x=clamp(run.x,q.x,q.x+q.w),z=clamp(run.z+130,q.z,q.z+q.l);
   frame.push({o:{kind:'quay',q},d:cam([x,0,z])[2]+.1});
  }
  const bridgeDist=cam([(route.bridge.west+route.bridge.east)/2,0,route.bridge.z])[2];
  if(bridgeDist>-170)frame.push({o:{kind:'bridge',b:route.bridge},d:bridgeDist});
  frame.sort((a,b)=>b.d-a.d);
 }
 function scenery(run,motion,clean){
  const time=motion?run.elapsed:0;
  const [left,right,from,end]=route.bounds,back=(from+end)*.5;
  box((left+right)*.5,end+680,3700,1050,0,1.1,'#35495c','#263948','#2a3d51');
  for(const x of [left-660,right+660])box(x,back,1100,end-from+1460,0,1.3,'#304759','#293c50','#2c4053');
  makeFrame(run);
  for(const {o,d} of frame)switch(o.kind){
   case 'quay':pier(o.q);break;
   case 'bridge':bridge(o.b);break;
   case 'wheel':wheel(o,time);break;
   case 'gate':if(!clean)gate(o,run,motion);break;
   case 'crane':crane(o,time);break;
   case 'stacks':stacks(o);break;
   default:architecture(o,d);
  }
  for(const o of harbourLights)lamp(o);
  for(const o of world.ships)ship(o,run,motion);
  if(!clean)dock(run);
 }
 function cabin(run,off){
  if(off)return;
  const c1='#102235',c2='#294256',c3='#63869a';
  polyScreen([[0,0],[W,0],[W,23],[W*.9,28],[W*.73,22],[W*.27,22],[W*.10,28],[0,23]],c1,c2,1.75);
  polyScreen([[0,14],[W*.045,24],[W*.023,H*.74],[W*.09,H*.87],[0,H*.92]],c1,c2,2);
  polyScreen([[W,14],[W*.959,24],[W*.978,H*.74],[W*.922,H*.87],[W,H*.92]],c1,c2,2);
  const y=H*.817;
  const gx=g.createLinearGradient(0,y,0,H);gx.addColorStop(0,'#334959');gx.addColorStop(.27,'#1b303f');gx.addColorStop(1,'#0a1a2a');
  polyScreen([[0,H*.92],[W*.11,H*.861],[W*.32,y],[W*.67,y],[W*.89,H*.861],[W,H*.92],[W,H],[0,H]],gx,'#4e6b7e',2.3);
  line2([W*.161,H*.855],[W*.837,H*.855],'#96afbb80',1.5);
  const compassX=W*.5,compassY=H*.882;
  g.fillStyle='#0c2534';g.fillRect(W*.34,y+17,W*.32,63);
  g.strokeStyle='#6b9197';g.lineWidth=1;g.strokeRect(W*.34,y+17,W*.32,63);
  g.textAlign='center';g.textBaseline='middle';g.fillStyle='#84e5d9';g.font='800 11px system-ui,sans-serif';
  const b=((Math.round(run.h/DEG)%360)+360)%360;
  g.fillText(String(b).padStart(3,'0')+'°   ·   '+TELEGRAPH[run.throttle].label,compassX,compassY+4);
  g.fillStyle='#aac2d1';g.font='700 10px system-ui,sans-serif';g.fillText('TOKYO BAY  /  FERRY',compassX,compassY+24);
  for(const side of [-1,1]){
   const x=compassX+W*.244*side;
   ell(x,H*.925,5,3.1,side===1&&Math.abs(run.turn)>.046?'#ffdcaa':'#5bbdb5');
   ell(x+side*15,H*.925,3.5,2.5,'#647b94');
  }
  if(!glass){
   glass=g.createLinearGradient(0,23,W,base);
   glass.addColorStop(0,'#a0dfff17');glass.addColorStop(.48,'#daebff00');glass.addColorStop(1,'#c3ccf719');
  }
  g.fillStyle=glass;g.fillRect(W*.028,26,W*.944,y-27);
 }
 function marker(run){
  const info=guidance(run);
  const side=info.rad<0?-1:1;
  if(run.status!=='sailing'||Math.abs(info.rad)<.61)return;
  const x=side<0?W*.125:W*.875,y=H*.47;
  polyScreen([[x-9*side,y-8],[x+7*side,y],[x-9*side,y+8]],'#a7ffded8');
 }
 function render(run,prefs={}){
  const {exterior=false,motion=true,clean=false}=prefs;
  if(!canvas.width||!canvas.height)return;
  const ratio=canvas.width/canvas.height;
  let nextW=H*ratio;
  if(W!==nextW){W=nextW;mid=W*.5;F=Math.min(805,W*.82);water=null;glass=null}
  if(routeId!==run.route){
   route=prefs.route;routeId=run.route;world=buildHarbour(route);theme=world.theme;
   sky=makeSky();harbourLights=world.lights;water=null;glass=null;
  }
  const period=motion?run.elapsed:0;
  bob=motion?Math.sin(period*1.10)*.42+Math.sin(period*.46)*.24:0;
  const nbase=exterior?H*.447:H*.400;
  if(Math.abs(nbase-base)>1){base=nbase;water=null;glass=null}
  s=Math.sin(run.h);c=Math.cos(run.h);
  const off=exterior?5.5:1.2;
  camera={x:run.x+s*off,z:run.z+c*off,y:(exterior?7.3:10.6)+bob};
  g.setTransform(canvas.width/W,0,0,canvas.height/H,0,bob*.65);
  g.fillStyle=theme.deep;g.fillRect(-4,-4,W+8,H+8);
  skySea(run,motion);scenery(run,motion,clean);cabin(run,exterior);if(!clean)marker(run);
 }
 return render;
}
