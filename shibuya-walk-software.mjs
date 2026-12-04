import {eyeHeight,verticalTan,terrain,electionSpeaker,phaseOf,carPose,vehicleType,crashHazards,crashView,carDamageEffects,emergencyVehicles,visibleEmergencyCrews,riotDoorsOpen,beaconActive,roadBarricades,rescueStretchers,FIRE_CREW_RIG,incidentLights,fireNozzlePose,hoseEffects,posedPedestrian,pedestrianRig,preparePedestrianRig,bendPedestrianYZ,pedestrianUpper,pedestrianFootContacts,PED_RIDE_HEIGHT,PEDESTRIAN_LOOKS,clamp} from './shibuya-walk-world.mjs';
import {buildCityMesh,nearbyFacadeLamps,billboardMesh,billboardPosition,streetLiveMesh,paintNewsTile,NEWS_TILE_RECT,makeAtlas,addPhotographicSurfaces,addCrossCampaign,makePilotAtlas,addPilotSurfaces,PILOT_ATLAS_WIDTH,PILOT_ATLAS_HEIGHT,centerPedestrianMesh,centerHatchMesh,pedestrianMesh,carMesh,promoTruckMesh,carHazardMesh,damagedCarMesh,carDamageParticleMesh,emergencyVehicleMesh,emergencyBeaconMesh,emergencyCrewMesh,stretcherMesh,fireNozzleMesh,roadBarricadeMesh,CAR_RIDE_HEIGHT,lampMesh,contactMesh,SIGNALS,WALK_ATLAS_SIZE as T,VERTEX_FLOATS as N} from './shibuya-walk-mesh.mjs';
import {streetPropsMesh} from './shibuya-street-props.mjs';
import {streetEventActors,streetEventParticles,streetEventProps} from './shibuya-walk-events.mjs';
import {billboardCue,DEFAULT_NEWS_BODY} from './shibuya-walk-billboard.mjs';

// Same geometry and atlas as WebGL. The compatibility path has its own
// small perspective-correct depth buffer, so it can still render and walk
// the entire district when the browser disables GPU contexts.
const NEAR=.14, MAX_PIXELS=260000;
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
   const p=a.map((v,j)=>v+(b[j]-v)*t);p[2]=NEAR;polygon.push(p);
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
 const pixelsOfAtlas=()=>new Uint32Array(at.getContext('2d').getImageData(0,0,T,T).data.buffer);
 let tex=pixelsOfAtlas();addPhotographicSurfaces(at,()=>{tex=pixelsOfAtlas()});addCrossCampaign(at,()=>{tex=pixelsOfAtlas()});
 const pa=makePilotAtlas(canvas.ownerDocument,at);
 const pilotPixels=()=>new Uint32Array(pa.getContext('2d').getImageData(0,0,PILOT_ATLAS_WIDTH,PILOT_ATLAS_HEIGHT).data.buffer);
 let pilotTex=pilotPixels(),pilotRequested=false;
 let newsBody=DEFAULT_NEWS_BODY;
 function syncNews(cue){
  if(cue.frame!==5||!cue.boardText||cue.boardText===newsBody)return;
  newsBody=cue.boardText;paintNewsTile(at,newsBody);
  const {x,y,size}=NEWS_TILE_RECT;
  const tile=new Uint32Array(at.getContext('2d').getImageData(x,y,size,size).data.buffer);
  for(let row=0;row<size;row++)tex.set(tile.subarray(row*size,(row+1)*size),(y+row)*T+x);
 }
 const ads=[0,1,2,3,4,5].map(frame=>prepare(billboardMesh(frame).data));
 const city=prepare(buildCityMesh().data),people=[false,'mid',true].map(lod=>Array.from({length:PEDESTRIAN_LOOKS},(_,i)=>prepare(pedestrianMesh(lod,i).data)));
 const cars=Array.from({length:3},(_,i)=>[false,true].map(close=>prepare(carMesh(i===1,close,i===2).data)));
 const centerPeople=[[],[],[]],levels=[false,'mid',true],centerCars=[],centerDamage=[];
 let centerHazard;
 const promo=[false,true].map(close=>prepare(promoTruckMesh(close).data)),promoDamage=[];
 const candidate=prepare(pedestrianMesh('mid',1).data),liveStage=prepare(streetLiveMesh().data),streetProps=new Map();
 const damage=Array.from({length:3},()=>[]),effects=Object.fromEntries(['spark','shard','smoke','blast','core','fire','water','flare'].map(k=>[k,prepare(carDamageParticleMesh(k).data)]));
 const responders=Object.fromEntries(['police','fire','ambulance','riot'].map(k=>[k,{
  body:[false,true].map(close=>prepare(emergencyVehicleMesh(k,close).data)),damage:[],
  beacon:prepare(emergencyBeaconMesh(k).data),crew:[false,true].map(close=>prepare(emergencyCrewMesh(k,close).data)),
 }]));
 const openedRiot=new Map();
 const barricade=prepare(roadBarricadeMesh().data),nozzle=prepare(fireNozzleMesh().data),stretcher=prepare(stretcherMesh().data);
 const hazard=Array.from({length:3},(_,i)=>prepare(carHazardMesh(i===1,i===2).data));
 const shoeShadow=prepare(contactMesh().data),carShadow=prepare(contactMesh(true).data);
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
 let amp,amb,sr,sg,sb,cx,cy,f,fx,fy,ex,ey,ez,sn,cs,sp,cp,light,lampsOnScene=[],storeLights=[];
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
  const {tr,tg,tb,fr,fg,fb,flat,paint,wet,seed,shadow,smooth,sprite,glaze,pilot}=mat;
  for(let y=minY;y<=maxY;y++){
   let l=l0,m=m0,z=iz,uq=iu,vq=iv;
   for(let x=minX,o=y*w+minX;x<=maxX;x++,o++){
    if(z>=depth[o]&&l>=-.0001&&m>=-.0001&&l+m<=1.0001){
     if(sprite){
      const ink=tex[(((vq/z)|0)*T+((uq/z)|0))],a=(ink>>>24)/255;
      if(a>.012){
       const was=pixels[o],keep=1-a;
       pixels[o]=color((was&255)*keep+(ink&255)*a*tr,((was>>>8)&255)*keep+((ink>>>8)&255)*a*tg,((was>>>16)&255)*keep+((ink>>>16)&255)*a*tb);
      }
     }else if(shadow){
      const u=uq/z*16/T-1,v=vq/z*16/T-1,shadow=.56*Math.max(0,1-u*u-v*v),keep=1-shadow,k=pixels[o];
      pixels[o]=color((k&255)*keep,((k>>>8)&255)*keep,((k>>>16)&255)*keep);
     }else if(smooth){
      const n=1-l-m,diff=(l*a[5]+m*b[5]+n*c[5])/z,gloss=(l*a[6]+m*b[6]+n*c[6])/z;
      const k=flat?0xffffff:tex[(((vq/z)|0)*T+((uq/z)|0))];
      depth[o]=z;pixels[o]=color((k&255)*tr*diff+fr+gloss*21,((k>>>8)&255)*tg*diff+fg+gloss*27,((k>>>16)&255)*tb*diff+fb+gloss*33);
     }else if(flat&&!wet){depth[o]=z;pixels[o]=paint;}
     else{
      const u=uq/z,v=vq/z;
      const cell=(u|0)>>>8;
      const k=pilot?pilotTex[((((cell>>>2)*256)+((v|0)&255))*PILOT_ATLAS_WIDTH+(cell&3)*256+((u|0)&255))]:tex[((v|0)*T+(u|0))];
      depth[o]=z;
      const glow=wet?glints[((u*.93|0)+seed)&255]*Math.max(0,1-Math.abs(v%235/117.5-1))*wet:0;
      let panes=0;
      if(glaze){
       const id=((v>>8)*8+(u>>8))-1,cols=id%3===1?3:id%3===2?5:4,rows=4+id%2;
       const U=((u&255)*cols)&255,V=((v&255)*rows)&255;
       if(U>17&&U<238&&V>29&&V<219)panes=glaze;
      }
      pixels[o]=color((k&255)*tr+fr+glow*43+panes*.40,((k>>>8)&255)*tg+fg+glow*54+panes*.69,((k>>>16)&255)*tb+fb+glow*66+panes);
     }
    }
    l+=ldx;m+=mdx;z+=dzx;uq+=dux;vq+=dvx;
   }
   l0+=ldy;m0+=mdy;iz+=dzy;iu+=duy;iv+=dvy;
  }
 }
 const tmp=[],bend=[0,0],normal=[0,0],upper=[0,0,0],screen=[[],[],[],[],[],[]];
 function draw(mesh,faces,x=0,y=0,z=0,yaw=0,scale=1,t=WHITE,rig=null){
  const co=Math.cos(yaw)*scale,si=Math.sin(yaw)*scale,arr=mesh.data,lean=rig?.lean??0;
  const tilt=rig?.tilt??0,up=Math.cos(tilt),back=Math.sin(tilt);
  const chains=rig?preparePedestrianRig(rig):null,torso=rig?.torso;
  for(const q of faces){
   const qzLocal=(q.y-.08)*back+q.z*up,qx=x+q.x*co+qzLocal*si;
   const qy=y+((q.y-.08)*up-q.z*back+.08)*scale,qz=z+qzLocal*co-q.x*si;
   project(qx-ex,qy-ey,qz-ez,tmp);
   const d=tmp[2],r=q.r*scale+(chains?.42:0);
   if(d+r<NEAR||d-r>310||Math.abs(tmp[0])-r>(d+r)*fx||Math.abs(tmp[1])-r>(d+r)*fy)continue;
   const human=Boolean(rig&&q.kind>.30&&q.kind<.426),softHuman=human&&d<23;
   const smooth=q.kind===5||q.kind===5.075||q.kind===6||softHuman,vd=smooth?(Math.hypot(ex-qx,ey-qy,ez-qz)||1):1;
   const ids=[q.a,q.b,q.c,q.d];
   for(let j=0;j<4;j++){
    const i=ids[j];let ax=arr[i],ay=arr[i+1],az=arr[i+2],nx0=arr[i+10];
    normal[0]=arr[i+11];normal[1]=arr[i+12];
    if(chains&&q.kind>.36&&q.kind<.425){
     bendPedestrianYZ(ay,az,q.kind,ax>=0,chains,bend,softHuman?normal:null);ay=bend[0];az=bend[1];
    }
    if(torso&&human){
     const [twist,roll,lift]=pedestrianUpper(arr[i+1],q.kind,torso,upper),c=1-.5*twist*twist,x0=ax,z0=az,nx=nx0,nz=normal[1];
     az=z0*c-x0*twist;ax=x0*c+z0*twist+roll*Math.max(0,ay-.82);ay+=lift-roll*ax;
     nx0=nx*c+nz*twist+roll*normal[0];normal[1]=nz*c-nx*twist;normal[0]-=roll*nx0;
    }
    const tip=Math.max(0,ay-.29)*lean;ax+=tip*.32;az-=tip*.68;
    if(tilt){const v=ay-.08,ny=normal[0];ay=.08+v*up-az*back;az=v*back+az*up;normal[0]=ny*up-normal[1]*back;normal[1]=ny*back+normal[1]*up}
    const v=project(x+ax*co+az*si-ex,y+ay*scale-ey,z+az*co-ax*si-ez,corners[j]);
    v[3]=arr[i+6]*T;v[4]=arr[i+7]*T;
    if(smooth){
     const nx=nx0*co+normal[1]*si,ny=normal[0],nz=normal[1]*co-nx0*si;
     const grazing=1-clamp(((ex-qx)*nx+(ey-qy)*ny+(ez-qz)*nz)/vd,0,1);
     v[5]=.83+(softHuman?.27:.33)*Math.max(0,-.46*nx+.78*ny-.41*nz)*(.42+.58*light);
     v[6]=softHuman?grazing*grazing*.33:grazing*grazing*(.53+.47*light)+.47*Math.max(0,ny)**3;
    }else v.length=5;
   }
   const polygon=clipWalkFace(corners);if(polygon.length<3)continue;
   for(let j=0;j<polygon.length;j++){
    const [a,b,dep,u,v]=polygon[j],q=1/dep,p=screen[j];
    p[0]=cx+f*a*q;p[1]=cy-f*b*q;p[2]=q;p[3]=u*q;p[4]=v*q;
    if(smooth){p[5]=polygon[j][5]*q;p[6]=polygon[j][6]*q}
   }
   const a=q.a,k=.80*(1-Math.exp(-Math.max(0,d-12)*(.0039-.0014*light)));
   const r0=arr[a+3],g0=arr[a+4],b0=arr[a+5];
   if(q.kind===10){
    const mat={sprite:true,tr:r0,tg:g0,tb:b0};
    for(let j=1;j<polygon.length-1;j++)fillTriangle(screen[0],screen[j],screen[j+1],mat);
    continue;
   }
   const nX=(arr[a+10]*co+arr[a+12]*si)/scale,nY=arr[a+11],nZ=(arr[a+12]*co-arr[a+10]*si)/scale;
   const lightAt=(lx,ly,lz)=>{
    const dx=lx-qx,dy=ly-qy,dz=lz-qz,len=Math.hypot(dx,dy,dz)||1;
    return (.38+.62*Math.max(0,(dx*nX+dy*nY+dz*nZ)/len))/(1+.026*len*len);
   };
   const dark=1-light,orange=lightAt(23,4,9)*dark,blue=lightAt(-23,5,7.5)*dark;
   const l=(amb+amp*q.em+(smooth?0:.16*light*Math.max(0,-.46*nX+.78*nY-.41*nZ)))*(1-k);
   const isTint=q.kind===5||q.kind===5.075||q.kind<.42&&g0>.57&&b0>.55&&Math.abs(r0-g0)<.105;
   let tr=r0*(isTint?t[0]:1)*(l+.35*orange+.11*blue);
   let tg=g0*(isTint?t[1]:1)*(l+.21*orange+.25*blue);
   let tb=b0*(isTint?t[2]:1)*(l+.095*orange+.38*blue+.085*dark);
   let fr=k*sr,fg=k*sg,fb=k*sb;
   if(q.kind===2||q.kind===9||q.kind===11||q.kind===13||q.kind===14||q.kind<.43&&rig)for(const lamp of storeLights){
    if(Math.abs(lamp.x-qx)>17||Math.abs(lamp.z-qz)>17)continue;
    const r=lamp.strength*dark*lightAt(lamp.x,lamp.y,lamp.z);
    tr+=r0*r*lamp.tint[0]*.66;tg+=g0*r*lamp.tint[1]*.66;tb+=b0*r*lamp.tint[2]*.66;
    if(q.kind===2||q.kind===9){fr+=r*26*lamp.tint[0];fg+=r*26*lamp.tint[1];fb+=r*26*lamp.tint[2]}
   }
   if(q.kind===13||q.kind===14){
    const spark=(q.kind===13?.18:.10)*dark;
    tr+=r0*spark;tg+=g0*spark;tb+=b0*spark;
   }
   for(const lamp of lampsOnScene){
    if(Math.abs(lamp.x-qx)>25||Math.abs(lamp.z-qz)>25)continue;
    const r=lamp.power*lightAt(lamp.x,lamp.red?1.98:1.3,lamp.z);
    tr+=r0*r*1.28;tg+=g0*r*(lamp.red?.049:.51);tb+=b0*r*(lamp.red?.135:.09);
    if(q.kind===2||q.kind===9){fr+=r*57;fg+=r*(lamp.red?5:27);fb+=r*(lamp.red?11:3)}
   }
   if(q.kind===2||q.kind===9){
    const wetShade=dark*(q.kind===2?1:.44)*(.26+.74*(.5+.5*Math.sin(qx*.91+qz*.44)*Math.sin(qz*.59-qx*.38)));
    const projectSign=(X,Y,Z,span)=>{
     const dz=qz-ez;if(Math.abs(dz)<.05)return 0;
     const ratio=(Z-qz)/dz;
     if(ratio<0||ratio>8)return 0;
     const dx=Math.abs(qx+(qx-ex)*ratio-X),dy=Math.abs(qy+(ey-qy)*ratio-Y);
     return Math.max(0,1-dx/span)*Math.max(0,1-dy/(Y*.87+2.7))*wetShade;
    };
    const a=projectSign(25,12,11,17),b=projectSign(-25,18,10,16);
    fr+=a*153+b*42;fg+=a*85+b*106;fb+=a*49+b*136;
   }
   const pilot=q.kind===15||q.kind===16||q.kind===17,flat=!pilot&&arr[a+6]<.125&&arr[a+7]<.125,wet=q.kind===2?(1-light)*.79:0;
   const glaze=q.kind===11?11+23*(1-clamp(((ex-qx)*nX+(ey-qy)*nY+(ez-qz)*nZ)/(Math.hypot(ex-qx,ey-qy,ez-qz)||1),0,1))**2:0;
   const mat={tr,tg,tb,fr,fg,fb,flat,wet,smooth,glaze,pilot,shadow:q.kind===7,seed:(q.x*17+q.z*59)|0,paint:color(255*tr+fr,255*tg+fg,255*tb+fb)};
   for(let j=1;j<polygon.length-1;j++)fillTriangle(screen[0],screen[j],screen[j+1],mat);
  }
 }
 const starPositions=Array.from({length:121},(_,i)=>[Math.sin(1.14+i*1.61)*Math.PI,.13+((i*71)%113)/86]);
 function sky(p){
  const warm=1-Math.abs(light-.43),horizonAngle=p.pitch;
  for(let y=0;y<h;y++){
   const elev=horizonAngle+Math.atan((cy-y)/f),a=clamp((elev+.10)/.84,0,1);
   const band=Math.max(0,1-Math.abs(elev-.025)*4)*warm;
   const cityGlow=(1-light)*Math.max(0,1-Math.abs(elev+.02)*4.7);
   pixels.fill(color(33+light*153-a*23+band*14+cityGlow*12,49+light*134-a*25+band*5+cityGlow*7,86+light*117-a*30+band*3+cityGlow*16),y*w,(y+1)*w);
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
 return (p,s,value,motion=true,cue=billboardCue(s.time))=>{
  if(!canvas.width||!canvas.height)return;
  if(w!==canvas.width||h!==canvas.height){
   w=canvas.width;h=canvas.height;image=g.createImageData(w,h);pixels=new Uint32Array(image.data.buffer);depth=new Float32Array(w*h);
  }
  p=crashView(p,s.time,motion);
  if(!pilotRequested&&Math.hypot(p.x+98,p.z-30)<84){pilotRequested=true;addPilotSurfaces(pa,()=>{pilotTex=pilotPixels()})}
  light=value;cx=w*.5;cy=h*.5;fy=verticalTan(w/h);fx=fy*w/h;f=cy/fy;
  sn=Math.sin(p.yaw);cs=Math.cos(p.yaw);sp=Math.sin(p.pitch);cp=Math.cos(p.pitch);
  storeLights=light<.88?nearbyFacadeLamps(p,3):[];
  ex=p.x;ey=terrain(p.x,p.z)+eyeHeight+(p.cameraLift??0)+(motion?Math.sin(p.step)*p.bob*.036:0);ez=p.z;
  amb=.65+light*.42;amp=.78-light*.48;sr=30+125*light;sg=43+132*light;sb=60+137*light;
  depth.fill(0);sky(p);
  const seen=(a,max,wide=8)=>{
   const dx=a.x-ex,dz=a.z-ez,d=sn*dx+cs*dz;
   return d> -wide&&dx*dx+dz*dz<max*max&&Math.abs(cs*dx-sn*dz)<Math.max(d,0)*(fx+.23)+wide;
  };
  const units=emergencyVehicles(s),emergency=units.filter(a=>seen(a,95)),translucent=[];
  lampsOnScene=incidentLights(s,p,motion,emergency);
  const drawParticle=(f,yaw)=>{const m=effects[f.type];if(f.scale>.01)draw(m,m.quads,f.x,terrain(f.x,f.z)+f.y,f.z,yaw,f.scale)};
  const stageDamage=(o,pose,incident)=>{if(o.damage)for(const f of carDamageEffects(o,s.time,motion,pose,incident)){
   if(f.type==='spark'||f.type==='shard')drawParticle(f,f.yaw);else translucent.push(f);
  }};
  const sceneEvent=s.streetEvent;
  if(sceneEvent){
   const eventVisible=seen(sceneEvent,74);
   if(eventVisible)translucent.push(...streetEventParticles(s,motion));
   const raised=sceneEvent.type==='live'?.17:0;
   if(raised&&eventVisible)draw(liveStage,liveStage.quads,sceneEvent.x,terrain(sceneEvent.x,sceneEvent.z),sceneEvent.z);
   if(eventVisible)for(const q of streetEventProps(sceneEvent)){
    if(!seen(q,74))continue;
    if(!streetProps.has(q.kind))streetProps.set(q.kind,prepare(streetPropsMesh(q.kind).data));
    const mesh=streetProps.get(q.kind);
    draw(mesh,mesh.quads,q.x,terrain(q.x,q.z),q.z);
   }
   for(const a of streetEventActors(s,motion)){
    if(!seen(a,95))continue;
    const rig=a.rig??pedestrianRig({speed:3.9},a.look,motion,0,a);
    const mesh=a.role==='police'?responders.police.crew[1]:people[1][a.look];
    draw(mesh,mesh.quads,a.x,terrain(a.x,a.z)+PED_RIDE_HEIGHT+raised+(rig.offset??0),a.z,a.yaw,1,WHITE,rig);
   }
  }
  const shadows=[],speaker=electionSpeaker(s.time,motion);
  if(seen(speaker,28))draw(candidate,candidate.quads,speaker.x,terrain(speaker.x,speaker.z)+.28,speaker.z,speaker.yaw,1,WHITE,speaker.rig);
  for(const o of s.cars){
   const a=carPose(o),taxi=o.taxi;
   if(seen(a,126)){
    const type=vehicleType(o.van,taxi),y=terrain(a.x,a.z)+CAR_RIDE_HEIGHT;
    const lod=Number((a.x-ex)**2+(a.z-ez)**2<14**2),level=o.damage?.hits??0,base=o.centerHatch?(centerCars[lod]??=prepare(centerHatchMesh(lod===1).data)):(o.promo?promo:cars[type])[lod],variants=o.centerHatch?centerDamage:o.promo?promoDamage:damage[type];
    const m=level?(variants[level*2+lod]??=prepare(damagedCarMesh(base.data,o.van,level,taxi,false,o.centerHatch).data)):base;
    draw(m,m.quads,a.x,y,a.z,a.yaw,1,o.promo?WHITE:tint(taxi?'#d7b871':o.color));
    if(crashHazards(o,s.time,motion)){const h=o.centerHatch?(centerHazard??=prepare(centerHatchMesh(false,true).data)):hazard[type];draw(h,h.quads,a.x,y,a.z,a.yaw)}
    if(level&&seen(a,65))stageDamage(o,a,s.incidents?.find(i=>i.car===o));
   }
   if(seen(a,49))shadows.push([carShadow,a,1]);
  }
  for(const a of emergency){
   const m=responders[a.role],y=terrain(a.x,a.z)+CAR_RIDE_HEIGHT;
   const level=a.actor.damage?.hits??0,lod=Number((a.x-ex)**2+(a.z-ez)**2<19**2),van=a.actor.van;
   const key=level*2+lod,door=riotDoorsOpen(a)?(a.actor.riotExitSide??0):null,openKey=String(door)+'/'+lod+'/'+level;
   if(door!==null&&!openedRiot.has(openKey)){
    const opened=emergencyVehicleMesh('riot',Boolean(lod),door||true);
    openedRiot.set(openKey,prepare((level?damagedCarMesh(opened.data,true,level):opened).data));
   }
   const damaged=door!==null?openedRiot.get(openKey):level?(m.damage[key]??=prepare(damagedCarMesh(m.body[lod].data,van,level,false,van).data)):m.body[lod];
   draw(damaged,damaged.quads,a.x,y,a.z,a.yaw);
   stageDamage(a.actor,a);
   if(beaconActive(a,s.time,motion)){
    draw(m.beacon,m.beacon.quads,a.x,y,a.z,a.yaw);
    const [f,flareY,scale]=a.role==='fire'?[.53,2.15,.73]:(a.role==='ambulance'||a.role==='riot')?[.06,2.43,.71]:[-.04,1.60,.62];
    translucent.push({type:'flare',x:a.x+Math.sin(a.yaw)*f,z:a.z+Math.cos(a.yaw)*f,y:flareY,scale});
   }
   translucent.push(...hoseEffects(a,s.time,motion));shadows.push([carShadow,a,a.actor.van?1.12:1]);
  }
  for(const {unit:a,who} of visibleEmergencyCrews(units,s.time,seen)){
    const m=responders[a.role];
    const rig=who.role==='fire'&&!who.reactionTime&&who.gaitBlend<.02?FIRE_CREW_RIG:pedestrianRig(who.actor,0,motion,who.recoil,who);
    const crew=m.crew[Number((who.x-ex)**2+(who.z-ez)**2<8.5**2)];
    draw(crew,crew.quads,who.x,terrain(who.x,who.z)+PED_RIDE_HEIGHT+(who.lift??0)+(rig.offset??0),who.z,who.yaw,1,WHITE,rig);
    const tip=fireNozzlePose(a,s.time,who);
    if(tip)draw(nozzle,nozzle.quads,tip.x,terrain(who.x,who.z)+tip.y+PED_RIDE_HEIGHT,tip.z,tip.yaw);
    shadows.push([shoeShadow,who,1]);
  }
  for(const a of roadBarricades(s))if(seen(a,78))draw(barricade,barricade.quads,a.x,terrain(a.x,a.z)+.10,a.z,a.yaw);
  for(const a of rescueStretchers(s))if(seen(a,56))draw(stretcher,stretcher.quads,a.x,terrain(a.x,a.z)+.10,a.z,a.yaw);
  const visiblePeople=[];
  for(const [i,o] of s.people.entries()){
   if(o.streetHidden)continue;
   const a=posedPedestrian(o,s.time),d=Math.hypot(a.x-ex,a.z-ez);
   if(d<.37||!seen(a,i%2?57:91))continue;
   visiblePeople.push({a,d,i,o});
  }
  visiblePeople.sort((a,b)=>a.d-b.d);
  for(const [k,{a,d,i,o}] of visiblePeople.entries()){
   const lod=d<6.2&&k<4?2:d<19&&k<15?1:0;
   const rig=pedestrianRig(o,i,motion,a.recoil,a),m=o.centerLook?(centerPeople[lod][o.centerLook]??=prepare(centerPedestrianMesh(levels[lod],o.centerLook).data)):people[lod][i%PEDESTRIAN_LOOKS];
   draw(m,m.quads,a.x,terrain(a.x,a.z)+PED_RIDE_HEIGHT+rig.offset*o.scale,a.z,a.yaw,o.scale,WHITE,rig);
   if(d<28)shadows.push([shoeShadow,a,o.scale*(d<8?.69:1)]);
   if(d<8)for(const f of pedestrianFootContacts(a,rig,o.scale))shadows.push([shoeShadow,f,f.scale]);
  }
  const phase=phaseOf(s);
  for(const a of SIGNALS)if(seen(a,123)){
   const c=Math.cos(a.face),n=Math.sin(a.face),col=phase[a.axis],m=lamps[col],ped=lamps[phase.walk?'green':'red'];
   draw(m,m.quads,a.x+n*.285,col==='red'?4.83:col==='amber'?4.57:4.28,a.z+c*.285,a.face);
   draw(ped,ped.quads,a.x+n*.218,2.08,a.z+c*.218,a.face,.84);
  }
  ordered.sort((a,b)=>(a.x-ex)**2+(a.z-ez)**2-(b.x-ex)**2-(b.z-ez)**2);
  for(const k of ordered)if(seen(k,k.r+315,k.r+25))draw(city,k.quads);
  const ad=ads[cue.frame];
  if(ad&&seen(billboardPosition,130,22)){syncNews(cue);draw(ad,ad.quads)}
  for(const [m,a,scale] of shadows)draw(m,m.quads,a.x,terrain(a.x,a.z)+.127,a.z,a.yaw,scale);
  translucent.sort((l,r)=>(r.x-l.x)*sn+(r.z-l.z)*cs);
  for(const fx of translucent)drawParticle(fx,p.yaw);
  g.putImageData(image,0,0);
 };
}
