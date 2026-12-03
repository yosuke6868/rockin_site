import {eyeHeight,terrain,phaseOf,carPose,personPose,clamp} from './shibuya-walk-world.mjs';
import {buildCityMesh,makeAtlas,pedestrianMesh,carMesh,lampMesh,SIGNALS,VERTEX_FLOATS as N} from './shibuya-walk-mesh.mjs';

// Same geometry and atlas as WebGL. The compatibility path has its own
// small perspective-correct depth buffer, so it can still render and walk
// the entire district when the browser disables GPU contexts.
const NEAR=.14, T=1024, MAX_PIXELS=260000;
const color=(r,g,b)=>(255<<24)|(Math.min(255,b)|0)<<16|(Math.min(255,g)|0)<<8|(Math.min(255,r)|0);
const rgb=hex=>[(parseInt(hex.slice(1,3),16)/255),(parseInt(hex.slice(3,5),16)/255),(parseInt(hex.slice(5,7),16)/255)];
const WHITE=[1,1,1];
function prepare(data){
 const quads=[];
 for(let i=0;i<data.length;i+=N*6){
  const a=i,b=i+N,c=i+N*2,d=i+N*5;
  const x=(data[a]+data[c])*.5,y=(data[a+1]+data[c+1])*.5,z=(data[a+2]+data[c+2])*.5;
  quads.push({a,b,c,d,x,y,z,r:Math.hypot(data[a]-x,data[a+1]-y,data[a+2]-z),kind:data[i+9],em:data[i+8]});
 }
 return {data,quads};
}
export function clipWalkFace(corners){
 if(corners.every(p=>p[2]>=NEAR))return corners;
 const polygon=[];
 for(let i=0;i<corners.length;i++){
  const a=corners[i],b=corners[(i+1)%corners.length],inside=a[2]>=NEAR,next=b[2]>=NEAR;
  if(inside)polygon.push(a);
  if(inside!==next){
   const t=(NEAR-a[2])/(b[2]-a[2]);
   polygon.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,NEAR,a[3]+(b[3]-a[3])*t,a[4]+(b[4]-a[4])*t]);
  }
 }
 return polygon;
}
export function walkSoftwareSize(w,h){
 const scale=Math.min(1,730/w,730/h,Math.sqrt(MAX_PIXELS/(w*h)));
 return [Math.max(1,Math.floor(w*scale)),Math.max(1,Math.floor(h*scale))];
}
export function createSoftwareRenderer(canvas){
 const g=canvas.getContext('2d',{alpha:false});if(!g)return null;
 let w=0,h=0,image,pixels,depth;
 const at=makeAtlas(canvas.ownerDocument);
 const tex=new Uint32Array(at.getContext('2d').getImageData(0,0,T,T).data.buffer);
 const city=prepare(buildCityMesh().data),person=prepare(pedestrianMesh().data);
 const car=prepare(carMesh().data),van=prepare(carMesh(true).data);
 const lamps=Object.fromEntries(Object.entries({red:'#ff757c',green:'#81f8bd',amber:'#ffd68b'}).map(([k,v])=>[k,prepare(lampMesh(v).data)]));
 // Near geometry first saves work in the depth test. Put the huge ground
 // tiles last without penalizing facades, lamps or characters.
 const chunks=new Map();
 for(const q of city.quads){
  const key=Math.floor(q.x/24)+','+Math.floor(q.z/24);
  let chunk=chunks.get(key);
  if(!chunk){chunk={x:Math.floor(q.x/24)*24+12,z:Math.floor(q.z/24)*24+12,r:0,quads:[]};chunks.set(key,chunk)}
  chunk.quads.push(q);chunk.r=Math.max(chunk.r,Math.hypot(q.x-chunk.x,q.z-chunk.z)+q.r);
 }
 const ordered=[...chunks.values()];
 for(const chunk of ordered)chunk.quads.reverse();
 const tints=new Map();const tint=hex=>{if(!tints.has(hex))tints.set(hex,rgb(hex));return tints.get(hex)};
 const glints=new Float32Array(256);
 for(let i=0;i<256;i++)glints[i]=((Math.imul(i+87,1013904223)>>>24)/255)**9;
 let amp,amb,sr,sg,sb,cx,cy,f,fx,fy,ex,ey,ez,sn,cs,sp,cp,light;
 const corners=[[],[],[],[]];
 function project(dx,dy,dz,v){
  const forward=dx*sn+dz*cs;
  v[0]=dx*cs-dz*sn;v[1]=dy*cp-forward*sp;v[2]=forward*cp+dy*sp;
  return v;
 }
 function fillTriangle(a,b,c,mat){
  let [ax,ay,id1,u1,v1]=a,[bx,by,id2,u2,v2]=b,[px,py,id3,u3,v3]=c;
  const minX=Math.max(0,Math.ceil(Math.min(ax,bx,px)-.5)),maxX=Math.min(w-1,Math.floor(Math.max(ax,bx,px)-.5));
  const minY=Math.max(0,Math.ceil(Math.min(ay,by,py)-.5)),maxY=Math.min(h-1,Math.floor(Math.max(ay,by,py)-.5));
  if(minX>maxX||minY>maxY)return;
  const det=(by-py)*(ax-px)+(px-bx)*(ay-py);if(Math.abs(det)<.08)return;
  const ldx=(by-py)/det,ldy=(px-bx)/det,mdx=(py-ay)/det,mdy=(ax-px)/det;
  const la=ldx*(minX+.5-px)+ldy*(minY+.5-py),ma=mdx*(minX+.5-px)+mdy*(minY+.5-py);
  const dzx=ldx*(id1-id3)+mdx*(id2-id3),dzy=ldy*(id1-id3)+mdy*(id2-id3);
  const dux=ldx*(u1-u3)+mdx*(u2-u3),duy=ldy*(u1-u3)+mdy*(u2-u3);
  const dvx=ldx*(v1-v3)+mdx*(v2-v3),dvy=ldy*(v1-v3)+mdy*(v2-v3);
  let iz=la*(id1-id3)+ma*(id2-id3)+id3, iu=la*(u1-u3)+ma*(u2-u3)+u3, iv=la*(v1-v3)+ma*(v2-v3)+v3,l0=la,m0=ma;
  const {tr,tg,tb,fr,fg,fb,flat,paint,wet,seed}=mat;
  for(let y=minY;y<=maxY;y++){
   let l=l0,m=m0,z=iz,uq=iu,vq=iv;
   for(let x=minX,o=y*w+minX;x<=maxX;x++,o++){
    if(z>=depth[o]&&l>=-.0001&&m>=-.0001&&l+m<=1.0001){
     depth[o]=z;
     if(flat&&!wet)pixels[o]=paint;
     else{
      const u=uq/z,v=vq/z,k=tex[((v|0)*T+(u|0))];
      const glow=wet?glints[((u*1.9|0)+seed)&255]*Math.max(0,1-Math.abs(v%110/55-1))*wet:0;
      pixels[o]=color((k&255)*tr+fr+glow*77,((k>>>8)&255)*tg+fg+glow*56,((k>>>16)&255)*tb+fb+glow*85);
     }
    }
    l+=ldx;m+=mdx;z+=dzx;uq+=dux;vq+=dvx;
   }
   l0+=ldy;m0+=mdy;iz+=dzy;iu+=duy;iv+=dvy;
  }
 }
 const tmp=[],screen=[[],[],[],[],[],[]];
 function draw(mesh,faces,x=0,y=0,z=0,yaw=0,scale=1,t=WHITE,stride=0){
  const co=Math.cos(yaw)*scale,si=Math.sin(yaw)*scale,arr=mesh.data;
  for(const q of faces){
   const qx=x+q.x*co+q.z*si,qy=y+q.y*scale,qz=z+q.z*co-q.x*si;
   project(qx-ex,qy-ey,qz-ez,tmp);
   const d=tmp[2],r=q.r*scale+(stride?.24:0);
   if(d+r<NEAR||d-r>310||Math.abs(tmp[0])-r>(d+r)*fx||Math.abs(tmp[1])-r>(d+r)*fy)continue;
   const ids=[q.a,q.b,q.c,q.d];
   for(let j=0;j<4;j++){
    const i=ids[j],ax=arr[i],az=arr[i+2]+(q.kind>.36&&q.kind<.42?stride*Math.sign(ax)*(q.kind>.39?1:-.8)*.22:0);
    const v=project(x+ax*co+az*si-ex,y+arr[i+1]*scale-ey,z+az*co-ax*si-ez,corners[j]);
    v[3]=arr[i+6]*T;v[4]=arr[i+7]*T;
   }
   const polygon=clipWalkFace(corners);if(polygon.length<3)continue;
   for(let j=0;j<polygon.length;j++){
    const [a,b,dep,u,v]=polygon[j],q=1/dep,p=screen[j];
    p[0]=cx+f*a*q;p[1]=cy-f*b*q;p[2]=q;p[3]=u*q;p[4]=v*q;
   }
   const a=q.a,k=.80*(1-Math.exp(-Math.max(0,d-12)*(.0050-.002*light)));
   const l=(amb+amp*q.em)*(1-k),tr=arr[a+3]*t[0]*l,tg=arr[a+4]*t[1]*l,tb=arr[a+5]*t[2]*l;
   const fr=k*sr,fg=k*sg,fb=k*sb;
   const flat=arr[a+6]<.125&&arr[a+7]<.125,wet=q.kind===2?(1-light)*.9:0;
   const mat={tr,tg,tb,fr,fg,fb,flat,wet,seed:(q.x*17+q.z*59)|0,paint:color(255*tr+fr,255*tg+fg,255*tb+fb)};
   for(let j=1;j<polygon.length-1;j++)fillTriangle(screen[0],screen[j],screen[j+1],mat);
  }
 }
 const starPositions=Array.from({length:121},(_,i)=>[Math.sin(1.14+i*1.61)*Math.PI,.13+((i*71)%113)/86]);
 function sky(p){
  const warm=1-Math.abs(light-.43),horizonAngle=p.pitch;
  for(let y=0;y<h;y++){
   const elev=horizonAngle+Math.atan((cy-y)/f),a=clamp((elev+.10)/.84,0,1);
   const band=Math.max(0,1-Math.abs(elev-.025)*4)*warm;
   pixels.fill(color(43+light*148-a*29+band*16,57+light*130-a*30+band*4,88+light*114-a*31+band*3),y*w,(y+1)*w);
  }
  const dot=(yaw,pitch)=>project(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch),tmp)[2]>.1?[cx+tmp[0]*f/tmp[2],cy-tmp[1]*f/tmp[2]]:null;
  if(light<.62){
   for(const [yaw,pitch] of starPositions){
    const a=dot(yaw,pitch);if(!a)continue;
    const x=a[0]|0,y=a[1]|0;if(x>0&&x<w&&y>0&&y<h)pixels[y*w+x]=color(128-light*95,153-light*98,185-light*102);
   }
   const a=dot(-.62,.27);
   if(a){
    const radius=f*.014, spread=radius*5;
    for(let y=Math.max(0,Math.floor(a[1]-spread));y<Math.min(h,a[1]+spread);y++)for(let x=Math.max(0,Math.floor(a[0]-spread));x<Math.min(w,a[0]+spread);x++){
     const d=Math.hypot(x-a[0],y-a[1]),glow=Math.max(0,1-d/spread)**2*(1-light),idx=y*w+x,bg=pixels[idx];
     if(d<radius)pixels[idx]=color(244-light*89,237-light*76,208-light*48);
     else if(glow>0)pixels[idx]=color((bg&255)+glow*55,((bg>>>8)&255)+glow*57,((bg>>>16)&255)+glow*58);
    }
   }
  }
 }
 return (p,s,value,motion=true)=>{
  if(!canvas.width||!canvas.height)return;
  if(w!==canvas.width||h!==canvas.height){
   w=canvas.width;h=canvas.height;image=g.createImageData(w,h);pixels=new Uint32Array(image.data.buffer);depth=new Float32Array(w*h);
  }
  light=value;cx=w*.5;cy=h*.5;fy=w<h?.91:.66;fx=fy*w/h;f=cy/fy;
  sn=Math.sin(p.yaw);cs=Math.cos(p.yaw);sp=Math.sin(p.pitch);cp=Math.cos(p.pitch);
  ex=p.x;ey=terrain(p.x,p.z)+eyeHeight+(motion?Math.sin(p.step)*p.bob*.036:0);ez=p.z;
  amb=.73+light*.51;amp=.78-light*.48;sr=42+113*light;sg=57+118*light;sb=88+109*light;
  depth.fill(0);sky(p);
  const seen=(a,max,wide=8)=>{
   const dx=a.x-ex,dz=a.z-ez,d=sn*dx+cs*dz;
   return d> -wide&&dx*dx+dz*dz<max*max&&Math.abs(cs*dx-sn*dz)<Math.max(d,0)*(fx+.23)+wide;
  };
  for(const o of s.cars){
   const a=carPose(o),m=o.van?van:car;
   if(seen(a,126))draw(m,m.quads,a.x,terrain(a.x,a.z)+.085,a.z,a.yaw,1,tint(o.color));
  }
  for(const [i,o] of s.people.entries()){
   const a=personPose(o),d=Math.hypot(a.x-ex,a.z-ez);
   if(d<.52||!seen(a,i%2?57:91))continue;
   const wait=o.onCross&&(o.p<=0||o.p>=o.path.length),stride=motion&&!wait?Math.sin(o.p*4.7+i*.36):0;
   draw(person,person.quads,a.x,terrain(a.x,a.z)+.071,a.z,a.yaw,o.scale,tint(o.color),stride);
  }
  const phase=phaseOf(s);
  for(const a of SIGNALS)if(seen(a,123)){
   const c=Math.cos(a.face),n=Math.sin(a.face),col=phase[a.axis],m=lamps[col],ped=lamps[phase.walk?'green':'red'];
   draw(m,m.quads,a.x+n*.285,col==='red'?4.83:col==='amber'?4.57:4.28,a.z+c*.285,a.face);
   draw(ped,ped.quads,a.x+n*.218,2.08,a.z+c*.218,a.face,.84);
  }
  ordered.sort((a,b)=>(a.x-ex)**2+(a.z-ez)**2-(b.x-ex)**2-(b.z-ez)**2);
  for(const k of ordered)if(seen(k,k.r+315,k.r+25))draw(city,k.quads);
  g.putImageData(image,0,0);
 };
}
