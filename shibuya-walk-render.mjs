import {eyeHeight,verticalTan,terrain,electionSpeaker,phaseOf,carPose,vehicleType,VEHICLE_DIMENSIONS,crashHazards,crashView,carDamageEffects,emergencyVehicles,visibleEmergencyCrews,riotDoorsOpen,beaconActive,roadBarricades,rescueStretchers,FIRE_CREW_RIG,incidentLights,fireNozzlePose,hoseEffects,posedPedestrian,pedestrianRig,pedestrianFootContacts,PED_RIDE_HEIGHT,PEDESTRIAN_LOOKS} from './shibuya-walk-world.mjs';
import {urbanMeshBatches,urbanBatchVisible,nearbyFacadeLamps,billboardMesh,billboardPosition,streetLiveMesh,paintNewsTile,NEWS_TILE_RECT,makeAtlas,addPhotographicSurfaces,addCrossCampaign,makePilotAtlas,addPilotSurfaces,centerPedestrianMesh,centerHatchMesh,pedestrianMesh,carMesh,promoTruckMesh,carHazardMesh,damagedCarMesh,carDamageParticleMesh,emergencyVehicleMesh,emergencyBeaconMesh,emergencyCrewMesh,stretcherMesh,fireNozzleMesh,roadBarricadeMesh,CAR_RIDE_HEIGHT,lampMesh,contactMesh,SIGNALS,VERTEX_FLOATS} from './shibuya-walk-mesh.mjs';
import {streetPropsMesh} from './shibuya-street-props.mjs';
import {streetEventActors,streetEventParticles,streetEventProps} from './shibuya-walk-events.mjs';
import {billboardCue,DEFAULT_NEWS_BODY} from './shibuya-walk-billboard.mjs';
const vs=`
attribute vec3 aPosition;
attribute vec3 aColor;
attribute vec2 aUv;
attribute vec2 aFlags;
attribute vec3 aNormal;
uniform vec3 uEye,uRight,uUp,uForward,uOrigin,uTint;
uniform vec2 uRotation,uTan;
uniform float uScale,uLean,uBodyTilt;
uniform vec4 uLegs,uArms;
uniform vec2 uAnkles;
uniform vec4 uTorso;
varying vec3 vTint,vScene,vNormal;
varying vec2 vUv,vFlags;
varying float vDepth;
void joint(inout vec3 p,inout vec3 n,float pivot,float angle,float weight){
 mat2 r=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
 p.yz=mix(p.yz,r*vec2(p.y-pivot,p.z)+vec2(pivot,0.0),weight);
 n.yz=mix(n.yz,r*n.yz,weight);
}
void main(){
 vec3 p=aPosition,n=aNormal;
 if(aFlags.y>.36&&aFlags.y<.425){
  float base=p.y,side=step(0.0,p.x);
  if(aFlags.y>.395){
   float hip=mix(uLegs.x,uLegs.y,side),knee=mix(uLegs.z,uLegs.w,side);
   float ankle=aFlags.y>.406?1.0:smoothstep(0.0,1.0,(.176-base)/.085);
   if(ankle>.0)joint(p,n,.113,mix(uAnkles.x,uAnkles.y,side)-hip-knee,ankle);
   joint(p,n,.489,knee,smoothstep(0.0,1.0,(.549-base)/.12));joint(p,n,.865,hip,1.0);
  }else{
   float shoulder=mix(uArms.x,uArms.y,side),elbow=mix(uArms.z,uArms.w,side);
   joint(p,n,.984,elbow,smoothstep(0.0,1.0,(1.029-base)/.09));joint(p,n,1.234,shoulder,1.0);
  }
 }
 if(aFlags.y>.30&&aFlags.y<.426&&dot(abs(uTorso),vec4(1.0))>.0001){
  float w=aFlags.y>.369&&aFlags.y<.395?.88:smoothstep(.82,1.29,aPosition.y);
  float head=smoothstep(1.30,1.42,aPosition.y),yaw=uTorso.x*w+uTorso.w*head,c=1.0-.5*yaw*yaw;
  float roll=uTorso.y*w*(1.0-.55*head);
  p.xz=mat2(c,-yaw,yaw,c)*p.xz;n.xz=mat2(c,-yaw,yaw,c)*n.xz;
  p.x+=roll*max(.0,p.y-.82);p.y-=roll*p.x;p.y+=uTorso.z*w*(1.0-.42*head);
  n.xy+=vec2(roll*n.y,-roll*n.x);
 }
 float le=max(0.0,p.y-.29)*uLean;
 p.z-=le*.68;p.x+=le*.32;
 if(abs(uBodyTilt)>.0001)joint(p,n,.08,uBodyTilt,1.0);
 p*=uScale;
 vec3 w=vec3(p.x*uRotation.y+p.z*uRotation.x,p.y,p.z*uRotation.y-p.x*uRotation.x)+uOrigin;
 vec3 v=w-uEye;
 float dist=dot(v,uForward);
 gl_Position=vec4(dot(v,uRight)/uTan.x,dot(v,uUp)/uTan.y,1.0006*dist-.241,dist);
 float cloth=(aColor.g>.57&&aColor.b>.55&&abs(aColor.r-aColor.g)<.105&&aFlags.y<.42)?1.0:0.0;
 float paint=(aFlags.y>4.9&&aFlags.y<5.1)?1.0:0.0;
 vTint=aColor*mix(vec3(1.0),uTint,max(cloth,paint));
 vNormal=vec3(n.x*uRotation.y+n.z*uRotation.x,n.y,n.z*uRotation.y-n.x*uRotation.x);
 vScene=w;vUv=aUv;vFlags=aFlags;vDepth=dist;
}
`;
const fs=`
precision PIXEL float;
uniform sampler2D uAtlas;
uniform sampler2D uReflection;
uniform sampler2D uPilotAtlas;
uniform vec2 uViewPx;
uniform float uLight,uMirror,uHasReflection;
uniform vec3 uEye;
uniform vec4 uCarLight[4];
uniform vec4 uIncidentLight[3];
uniform vec4 uStoreLight[3];
varying vec3 vTint,vScene,vNormal;
varying vec2 vUv,vFlags;
varying float vDepth;
float hash(vec2 p){return fract(sin(mod(dot(p,vec2(21.743,45.113)),6.283))*4071.6);}
vec3 pool(vec3 a,vec3 c,vec3 n){
 vec3 d=a-vScene;float scale=1.0/(1.0+dot(d,d)*.035);
 return c*scale*(.32+.68*max(0.0,dot(normalize(d),n)));
}
float mirrorSign(vec3 ray,vec3 center,vec2 size,float ripple){
 float rz=ray.z;if(abs(rz)<.01)return 0.0;
 float t=(center.z-vScene.z)/rz;
 if(t<0.0||t>110.0)return 0.0;
 vec2 a=abs((vScene+ray*t).xy-center.xy);
 return (1.0-smoothstep(size.x*.42,size.x+2.0,a.x+ripple))*(1.0-smoothstep(size.y*.71,size.y+4.0,a.y))/(1.0+.017*t);
}
vec3 materialPatch(vec2 cell,vec2 world){
 vec2 local=.012+.976*fract(world);
 return texture2D(uAtlas,(cell+local)*.125).rgb;
}
void main(){
 float kind=vFlags.y;
 if(uMirror>.5&&(vScene.y<.17||kind>1.9&&kind<2.1||kind>6.9&&kind<7.1))discard;
 if(kind>6.9&&kind<7.1){
  vec2 q=(vUv*8.0-.5)*2.05;
  gl_FragColor=vec4(vec3(1.0-.61*(1.0-smoothstep(.05,1.0,dot(q,q)))),1.0);return;
 }
 if(kind>9.9&&kind<10.1){
  vec4 fx=texture2D(uAtlas,vUv);
  if(fx.a<.012)discard;
  gl_FragColor=vec4(fx.rgb*vTint,fx.a*(1.0-smoothstep(58.0,96.0,vDepth)));return;
 }
 vec3 base;
 if(kind>14.9&&kind<17.1){
  vec2 uv=vUv*8.0;float tile=floor(uv.x);vec2 slot=vec2(mod(tile,4.0),floor(tile*.25));
  base=texture2D(uPilotAtlas,(slot+fract(uv))/vec2(4.0,2.0)).rgb*vTint;
 }else base=texture2D(uAtlas,vUv).rgb*vTint;
 if(kind>1.9&&kind<2.1)base=mix(base,materialPatch(vec2(3.0,6.0),vScene.xz*.49)*vTint,.78);
 if(kind>8.9&&kind<9.1)base=mix(base,materialPatch(vec2(4.0,6.0),vScene.xz*.52)*vTint,.65);
 vec3 n=normalize(vNormal+vec3(.00001,.00001,0.0)),V=normalize(uEye-vScene);
 float dark=1.0-uLight;vec3 storefront=vec3(0.0);
 if(dark>.035&&uMirror<.5&&vDepth<38.0){
  for(int i=0;i<3;i++){
   vec4 a=uStoreLight[i];if(a.w<.001)continue;
   float hue=floor(a.w)*.82;
   vec3 tint=.59+.32*cos(vec3(hue,hue-2.1,hue+2.1));
   storefront+=pool(vec3(a.x,a.z,a.y),tint,n)*fract(a.w);
  }
  storefront*=1.0-smoothstep(28.0,38.0,vDepth);
 }

 float em=vFlags.x;
 vec3 sun=normalize(vec3(-.46,.78,-.41));
 float sunSide=max(dot(n,sun),0.0);
 vec3 nightFill=mix(vec3(.60,.65,.81),vec3(.79,.83,.93),.5+.5*n.y);
 vec3 col=base*(mix(nightFill,vec3(.80)+vec3(.34,.29,.24)*sunSide,uLight)+em*(.86-uLight*.43));
 vec3 neon=pool(vec3(23.0,3.75,9.0),vec3(1.0,.52,.26),n)+pool(vec3(-23.0,5.0,7.5),vec3(.31,.75,1.0),n)+pool(vec3(21.0,4.5,-22.0),vec3(.73,.66,.51),n);
 col+=base*(neon*.39+storefront*.84)*dark;
 if(kind>11.9&&kind<12.1){
  vec2 leaf=vScene.xz*8.1+vec2(vScene.y*4.8,-vScene.y*10.3);
  float shade=hash(floor(leaf)),vein=1.0-smoothstep(.04,.25,abs(fract(leaf.x)-.5));
  col*=.64+.45*shade+.14*vein;
  col+=base*(.15+.20*uLight)*max(n.y,0.0);
 }
 if(kind>12.9&&kind<13.1){
  float paper=.52+.48*smoothstep(.06,.77,dot(base,vec3(.27,.57,.16)));
  col+=base*paper*(.27+.62*dark)+vec3(.026,.018,.012)*dark;
 }
 if(kind>14.9&&kind<15.1){
  // Interior artwork is behind the mullions, with restrained glare at grazing
  // angles instead of an entirely self-luminous facade.
  float edge=pow(1.0-max(dot(n,V),0.0),2.9);
  float entry=.84+.16*smoothstep(.14,.93,fract(vUv.y*8.0));
  col=col*entry+dark*base*.44+edge*vec3(.029,.042,.049);
 }
 if(kind>13.9&&kind<14.1){
  float warm=smoothstep(.12,.70,max(base.r,max(base.g,base.b)));
  float grazing=1.0-max(dot(n,V),0.0);
  col+=base*.35*warm*dark+grazing*grazing*(neon*.045+storefront*.11+vec3(.023,.036,.042));
 }

 vec3 incident=vec3(0.0);
 for(int i=0;i<3;i++){
  vec4 a=uIncidentLight[i];if(a.z<=.001)continue;
  vec3 tone=mix(vec3(1.0,.30,.045),vec3(1.0,.027,.08),a.w);
  incident+=pool(vec3(a.x,1.3+a.w*.65,a.y),tone,n)*a.z;
 }
 col+=base*incident*1.48;
 if(kind>.30&&kind<.426){
  float rim=pow(1.0-clamp(dot(n,V),0.0,1.0),2.5),skin=step(.330,kind)*(1.0-step(.35,kind));
  float fabric=1.0-skin,fill=.64+.36*max(0.0,n.y);
  col*=mix(.91,1.02,fill);
  col+=rim*(vec3(.066,.100,.135)*(.24+.44*dark)+(neon*.072+storefront*.16)*dark)*(1.0-.4*skin);
  col+=base*skin*vec3(.11,.067,.045)*max(.0,1.0-abs(n.y));
  col+=base*fabric*pow(max(dot(n,normalize(V+sun)),0.0),12.0)*.12;
 }
 if((kind>1.9&&kind<2.1)||(kind>8.9&&kind<9.1)){
  vec2 x=vScene.xz;vec3 ray=reflect(-V,vec3(0.0,1.0,0.0));
  float grit=hash(floor(x*13.0)),ripple=.9*(grit-.5),fres=pow(1.0-max(0.0,V.y),2.2);
  float dry=smoothstep(-.32,.85,sin(x.x*.43+x.y*.28)+.68*sin(x.y*.79-x.x*.21));
  float patch=.10+.90*smoothstep(.27,.71,dry+.13*grit);
  float pavement=kind>8.9?.46:1.0;
  vec3 reflection;
  if(uHasReflection>.5&&uMirror<.5){
   vec2 uv=gl_FragCoord.xy/uViewPx;
   float water=sin(x.x*18.5+x.y*2.7)*sin(x.y*6.3-x.x*3.1);
   float breadth=.0012+.0048*(1.0-patch);
   uv+=vec2(water*.0045+ripple*.004,sin(x.x*9.8+x.y*.97)*.0026)*(.42+.58*fres);
   reflection=texture2D(uReflection,uv).rgb*.52+
      (texture2D(uReflection,uv+vec2(breadth,.0015)).rgb+texture2D(uReflection,uv-vec2(breadth,.0015)).rgb)*.24;
   col=mix(col,col*.52+reflection*(.63+dark*.61),fres*patch*pavement*(.29+dark*.46));
  }else{
   reflection=vec3(.83,.48,.22)*mirrorSign(ray,vec3(25.5,13.0,11.25),vec2(11.0,6.5),ripple);
   reflection+=vec3(.22,.67,.79)*mirrorSign(ray,vec3(-25.0,19.0,10.24),vec2(10.0,9.0),ripple);
   reflection+=vec3(1.0,.57,.31)*mirrorSign(ray,vec3(-6.0,2.6,11.4),vec2(24.0,1.4),ripple)*.38;
   col+=dark*fres*patch*pavement*(reflection*.70+vec3(.038,.065,.12)+neon*.075);
  }
  for(int i=0;i<4;i++){
   vec4 a=uCarLight[i];
   vec2 off=x-a.xy;
   float along=dot(off,a.zw),side=abs(dot(off,vec2(a.w,-a.z)));
   float beam=smoothstep(.1,1.8,along)*(1.0-smoothstep(5.0,15.0,along))*(1.0-smoothstep(.36,1.30+.30*along,side));
   col+=dark*beam*pavement*(.55+.45*patch)*vec3(.24,.20,.143);
  }
  float seam=1.0-smoothstep(.04,.18,abs(sin(x.x*.39+x.y*.022)));
  if(vDepth<36.0&&abs(x.x)<37.0&&abs(x.y)<38.0){
   col*=.92+.05*hash(floor(x*1.7))+.09*dry;
   col-=vec3(.021,.018,.018)*seam*(1.0-smoothstep(19.0,36.0,vDepth));
  }
  col+=.026*(grit-.42)+(incident*(.14+patch*.28)+storefront*dark*(.053+patch*fres*.25))*pavement;
  col*=.94+.10*dry;
 }
 if(kind>2.9&&kind<3.1){
  // LEDs hold their white point rather than washing every campaign white.
  float gaze=smoothstep(.08,.85,dot(n,V));
  col=col*(.87+.13*gaze)+vec3(.022,.016,.025);
 }
 if(kind>17.9&&kind<18.1){
  float grain=smoothstep(.17,.86,hash(floor(vScene.xz*29.0)));
  col*=.83+.14*grain;
  col+=storefront*dark*.088;
 }
 if(kind>3.9&&kind<4.1){
  vec2 v=fract(vUv*8.0)-.5;
  col+=vec3(.46,.32,.18)*(.7-smoothstep(.02,.64,length(v))*.7)*dark;
 }
 if(kind>4.9&&kind<6.1){
  vec3 r=reflect(-V,n);
  float glass=step(5.7,kind),rubber=step(5.35,kind)*(1.0-glass),coat=1.0-.93*rubber;
  float fres=pow(1.0-clamp(dot(V,n),0.0,1.0),mix(3.1,2.25,glass));
  float spec=pow(max(0.0,dot(r,sun)),mix(29.0,16.0,glass))*uLight;
  float skyBand=smoothstep(-.09,.37,r.y);
  float stripe=exp(-abs(r.y-.16)*7.0)*(.72+.28*cos(r.z*5.0+r.x*2.0));
  vec3 horizon=mix(vec3(.30,.37,.48),vec3(.55,.69,.84),skyBand);
  float skyline=smoothstep(.04,.29,r.y),block=sin(r.x*14.0+r.z*13.0)+.47*cos(r.z*27.0-r.x*11.0);
  float clearcoat=1.0-smoothstep(.057,.23,abs(r.y-.09-.021*block));
  vec3 litGlass=mix(vec3(.10,.11,.16),vec3(.26,.37,.46),skyline);
  float gleam=clearcoat*(.39+.61*smoothstep(-.21,.67,block));
  col+=coat*(horizon*(fres*.24+spec*.48+uLight*skyBand*.076)+incident*fres*.24
    +dark*(stripe*(neon*.37+storefront*.25+vec3(.040,.060,.082))+litGlass*gleam*(.23+glass*.30)));
  col=mix(col,col*.82+litGlass*fres*.23,glass*(.29+.42*fres));
  if(kind>5.045&&kind<5.099)col*=.78;
  if(vScene.x>-112.5&&vScene.x<-82.0&&vScene.z>23.0&&vScene.z<37.5){
   // Analytic reflections of the actual luminous shop rectangles. World-space
   // lookup makes it slide across the curved body as the player moves.
   vec3 warm=vec3(1.0,.67,.38)*mirrorSign(r,vec3(-105.1,2.02,36.94),vec2(4.6,1.75),0.0);
   vec3 neutral=vec3(.49,.70,.86)*mirrorSign(r,vec3(-93.4,1.97,37.08),vec2(2.2,1.66),0.0);
   vec3 cross=vec3(.83,.61,.42)*mirrorSign(r,vec3(-105.0,2.22,20.49),vec2(4.8,1.65),0.0);
   col+=dark*coat*(warm+neutral+cross)*(.13+fres*.33+glass*.23);
  }
 }
 if(kind>10.9&&kind<11.1){
  vec2 uv=vUv*8.0;float id=floor(uv.x)+8.0*floor(uv.y)-1.0;
  float columns=4.0-1.0*step(.5,mod(id,3.0))+2.0*step(1.5,mod(id,3.0));
  vec2 pane=fract(fract(uv)*vec2(columns,4.0+mod(id,2.0)));
  float mask=smoothstep(.055,.115,min(pane.x,1.0-pane.x))*smoothstep(.075,.18,min(pane.y,1.0-pane.y));
  vec3 r=reflect(-V,n);
  float skyGloss=smoothstep(-.19,.64,r.y),grazing=pow(1.0-clamp(dot(V,n),0.0,1.0),2.1);
  float skyline=.55+.45*smoothstep(-.35,.48,sin(r.x*19.0+r.z*8.0)*.55+sin(r.z*26.0)*.45);
  vec3 glaze=mix(vec3(.09,.12,.19),vec3(.32,.56,.75),skyGloss)*skyline;
  float room=smoothstep(.22,.67,dot(base,vec3(.26,.58,.16)));
  float top=smoothstep(.61,.93,1.0-pane.y);
  col+=mask*(glaze*(.14+.29*grazing)+neon*.08+incident*.16+storefront*.14
    +dark*room*(base*(.36+.13*top)+vec3(.059,.036,.014)));
 }
 float fog=1.0-exp(-max(vDepth-12.0,0.0)*(.0036-uLight*.00105));
 vec3 haze=mix(vec3(.096,.125,.185),vec3(.62,.71,.79),uLight);
 col=max(vec3(0.0),col);
 col=col/(1.0+max(col-vec3(.69),0.0)*.81);
 col=col*mix(vec3(1.04,.99,.96),vec3(1.0),uLight);

 gl_FragColor=vec4(mix(col,haze,fog*.84),1.0);
}
`;
const skyVS=`
attribute vec2 aPoint;
varying vec2 vNdc;
void main(){vNdc=aPoint;gl_Position=vec4(aPoint,0.0,1.0);}
`;
const skyFS=`
precision PIXEL float;
varying vec2 vNdc;
uniform vec2 uTan;
uniform float uLight,uYaw,uPitch,uMirror;
float random(vec2 p){return fract(sin(dot(p,vec2(123.5,75.3)))*4153.117);}
void main(){
 float yaw=uYaw+atan(vNdc.x*uTan.x);
 float elev=(uPitch+atan(vNdc.y*uTan.y))*(1.0-2.0*uMirror);
 float night=1.0-uLight;
 float gradient=smoothstep(-.16,.80,elev);
 vec3 low=mix(vec3(.172,.218,.339),vec3(.78,.75,.75),uLight);
 vec3 high=mix(vec3(.035,.068,.171),vec3(.317,.509,.682),uLight);
 vec3 c=mix(low,high,gradient);
 float solar=atan(sin(yaw+.83),cos(yaw+.83));
 float sunset=exp(-abs(solar)*2.3-abs(elev-.04)*8.8)*(1.0-abs(uLight-.44));
 c+=vec3(.22,.084,.08)*sunset;
 float wave=sin(elev*25.0+yaw*1.6+sin(yaw*6.0))+.36*sin(yaw*10.3-elev*36.0)+.31*sin(yaw*4.29-elev*13.0);
 float cloud=smoothstep(.30,1.05,wave)*smoothstep(-.06,.27,elev);
 c=mix(c,mix(vec3(.31,.32,.40),vec3(.81,.84,.86),uLight),cloud*.42);
 c+=vec3(.068,.044,.030)*night*exp(-max(0.0,elev)*8.8);
 c+=vec3(.10,.034,.082)*night*exp(-abs(solar+.88)*1.4-abs(elev+.04)*7.2);
 c+=vec3(.015,.063,.084)*night*exp(-abs(solar-1.45)*1.6-abs(elev-.025)*8.0);
 vec2 stars=vec2(yaw*55.0,elev*67.0);
 float s=random(floor(stars));
 float spike=1.0-smoothstep(.02,.15,distance(fract(stars),vec2(.5)));
 c+=step(.981,s)*spike*night*smoothstep(.19,.48,elev)*.19;
 float dx=atan(sin(yaw+.62),cos(yaw+.62)),dy=elev-.27;
 float moon=length(vec2(dx,dy));
 c+=vec3(.40,.42,.43)*exp(-moon*16.0)*night;
 c+=vec3(.76,.74,.62)*(1.0-smoothstep(.013,.019,moon))*night;
 gl_FragColor=vec4(c,1.0);
}
`;
const quad=new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]);
const hex=h=>[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255];
const tintColors=new Map();
const tint=v=>{if(!tintColors.has(v))tintColors.set(v,hex(v));return tintColors.get(v)};
function compile(gl,kind,source){
 const object=gl.createShader(kind);
 gl.shaderSource(object,source);gl.compileShader(object);
 if(!gl.getShaderParameter(object,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(object)||'Shader failed');
 return object;
}
function program(gl,v,f,uniforms,attrs){
 const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision?'highp':'mediump';
 const source=x=>x.replace(/\b(varying|uniform) (float|vec\d) /g,'$1 '+precision+' $2 ');
 const p=gl.createProgram(),a=compile(gl,gl.VERTEX_SHADER,source(v)),b=compile(gl,gl.FRAGMENT_SHADER,source(f.replace('PIXEL',precision)));
 gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);gl.deleteShader(a);gl.deleteShader(b);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p)||'Link failed');
 const u=Object.fromEntries(uniforms.map(s=>[s,gl.getUniformLocation(p,s)]));
 const at=Object.fromEntries(attrs.map(s=>[s,gl.getAttribLocation(p,s)]));
 return {p,u,at};
}
function buffer(gl,values){
 const b=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,values instanceof Float32Array?values:new Float32Array(values),gl.STATIC_DRAW);
 return b;
}
export function createWalkRenderer(canvas){
 const g=canvas.getContext('webgl',{alpha:false,depth:true,antialias:true,stencil:false,powerPreference:'high-performance'});
 if(!g)return null;
 const scene=program(g,vs,fs,['uAtlas','uReflection','uPilotAtlas','uViewPx','uMirror','uHasReflection','uLight','uEye','uRight','uUp','uForward','uOrigin','uTint','uRotation','uTan','uScale','uLegs','uArms','uAnkles','uTorso','uLean','uBodyTilt','uCarLight[0]','uIncidentLight[0]','uStoreLight[0]'],['aPosition','aColor','aUv','aFlags','aNormal']);
 const sky=program(g,skyVS,skyFS,['uLight','uYaw','uPitch','uTan','uMirror'],['aPoint']);
 const skyBuffer=buffer(g,quad);
 const tex=g.createTexture(),atlas=makeAtlas(canvas.ownerDocument);
 g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
 function uploadAtlas(){
  if(g.isContextLost())return;
  g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,atlas);g.generateMipmap(g.TEXTURE_2D);
 }
 uploadAtlas();addPhotographicSurfaces(atlas,uploadAtlas);addCrossCampaign(atlas,uploadAtlas);
 const pilotTex=g.createTexture(),pilotAtlas=makePilotAtlas(canvas.ownerDocument,atlas);
 function uploadPilot(){
  if(g.isContextLost())return;
  g.activeTexture(g.TEXTURE2);g.bindTexture(g.TEXTURE_2D,pilotTex);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,pilotAtlas);g.generateMipmap(g.TEXTURE_2D);
  g.activeTexture(g.TEXTURE0);
 }
 uploadPilot();
 let pilotRequested=false;
 let newsBody=DEFAULT_NEWS_BODY;
 function syncNews(cue){
  if(cue.frame!==5||!cue.boardText||cue.boardText===newsBody)return;
  newsBody=cue.boardText;paintNewsTile(atlas,newsBody);
  const {x,y,size}=NEWS_TILE_RECT,data=atlas.getContext('2d').getImageData(x,y,size,size);
  g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex);
  g.texSubImage2D(g.TEXTURE_2D,0,x,y,g.RGBA,g.UNSIGNED_BYTE,data);
  g.generateMipmap(g.TEXTURE_2D);
 }
 const reflection=g.createTexture(),mirrorDepth=g.createRenderbuffer(),mirrorTarget=g.createFramebuffer();
 let mirrorWidth=0,mirrorHeight=0,mirrorOK=false;
 function updateMirror(width,height){
  const factor=Math.min(width<height?.34:.50,512/width,288/height),w=Math.max(2,Math.round(width*factor)),h=Math.max(2,Math.round(height*factor));
  if(w===mirrorWidth&&h===mirrorHeight)return mirrorOK;
  mirrorWidth=w;mirrorHeight=h;mirrorOK=false;
  if(!reflection||!mirrorDepth||!mirrorTarget)return false;
  g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,reflection);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null);
  g.bindRenderbuffer(g.RENDERBUFFER,mirrorDepth);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT16,w,h);
  g.bindFramebuffer(g.FRAMEBUFFER,mirrorTarget);
  g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,reflection,0);
  g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,mirrorDepth);
  mirrorOK=g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE;
  g.bindFramebuffer(g.FRAMEBUFFER,null);g.bindRenderbuffer(g.RENDERBUFFER,null);
  return mirrorOK;
 }
 const load=mesh=>({b:buffer(g,mesh.data),count:mesh.data.length/VERTEX_FLOATS});
 const ads=[0,1,2,3,4,5].map(frame=>load(billboardMesh(frame)));
 const city=urbanMeshBatches().map(({data,...bounds})=>({...bounds,...load({data})})),people=[false,'mid',true].map(lod=>Array.from({length:PEDESTRIAN_LOOKS},(_,i)=>load(pedestrianMesh(lod,i))));
 const carSources=Array.from({length:3},(_,i)=>[false,true].map(close=>carMesh(i===1,close,i===2)));
 const centerPeople=[[],[],[]],centerSource=[],centerCars=[],centerDamage=[],levels=[false,'mid',true];
 let centerHazard;
 const personModel=(lod,o,i)=>o.centerLook?
  (centerPeople[lod][o.centerLook]??=load(centerPedestrianMesh(levels[lod],o.centerLook))):people[lod][i%PEDESTRIAN_LOOKS];
 const promoSource=[promoTruckMesh(false),promoTruckMesh(true)],promo=promoSource.map(load),promoDamage=[];
 const candidate=load(pedestrianMesh('mid',1)),liveStage=load(streetLiveMesh()),streetProps=new Map();
 const cars=carSources.map(list=>list.map(load)),damage=Array.from({length:3},()=>[]);
 const effects=Object.fromEntries(['spark','shard','smoke','blast','core','fire','water','flare'].map(k=>[k,load(carDamageParticleMesh(k))]));
 const responders=Object.fromEntries(['police','fire','ambulance','riot'].map(k=>{
  const source=[emergencyVehicleMesh(k,false),emergencyVehicleMesh(k,true)];
  return [k,{source,damage:[],body:source.map(load),beacon:load(emergencyBeaconMesh(k)),crew:[false,true].map(close=>load(emergencyCrewMesh(k,close)))}];
 }));
 const openedRiot=new Map();
 const barricade=load(roadBarricadeMesh()),nozzle=load(fireNozzleMesh()),stretcher=load(stretcherMesh());
 const hazard=Array.from({length:3},(_,i)=>load(carHazardMesh(i===1,i===2)));
 const shoeShadow=load(contactMesh()),carShadow=load(contactMesh(true));
 const lights={red:load(lampMesh('#ff757c')),green:load(lampMesh('#81f8bd')),amber:load(lampMesh('#ffd68b'))};
 const attrs=Object.values(scene.at).filter(x=>x>=0),u=scene.u,layout=[['aPosition',3,0],['aColor',3,3],['aUv',2,6],['aFlags',2,8],['aNormal',3,10]];
 g.disable(g.CULL_FACE);g.disable(g.BLEND);g.depthFunc(g.LEQUAL);g.clearDepth(1);
 let bound=null;
 function geometry(m){
  if(bound===m)return;
  g.bindBuffer(g.ARRAY_BUFFER,m.b);
  for(const [a,n,o] of layout)if(scene.at[a]>=0)g.vertexAttribPointer(scene.at[a],n,g.FLOAT,false,VERTEX_FLOATS*4,o*4);
  bound=m;
 }
 const neutral=new Float32Array(4),stores=new Float32Array(12);
 function object(m,x,y,z,yaw=0,scale=1,c=null,rig=null){
  geometry(m);
  g.uniform3f(u.uOrigin,x,y,z);g.uniform2f(u.uRotation,Math.sin(yaw),Math.cos(yaw));
  g.uniform1f(u.uScale,scale);g.uniform4fv(u.uLegs,rig?.legs??neutral);g.uniform4fv(u.uArms,rig?.arms??neutral);
  g.uniform2f(u.uAnkles,rig?.ankles?.[0]??0,rig?.ankles?.[1]??0);g.uniform4fv(u.uTorso,rig?.torso??neutral);
  g.uniform1f(u.uLean,rig?.lean??0);g.uniform1f(u.uBodyTilt,rig?.tilt??0);
  if(c)g.uniform3f(u.uTint,c[0],c[1],c[2]);else g.uniform3f(u.uTint,1,1,1);
  g.drawArrays(g.TRIANGLES,0,m.count);
 }
 return (p,s,light,motion=true,cue=billboardCue(s.time))=>{
  if(g.isContextLost()||!canvas.width||!canvas.height)return;
  p=crashView(p,s.time,motion);
  if(!pilotRequested&&Math.hypot(p.x+98,p.z-30)<84){pilotRequested=true;addPilotSurfaces(pilotAtlas,uploadPilot)}
  const y=terrain(p.x,p.z)+eyeHeight+(p.cameraLift??0)+(motion?Math.sin(p.step)*p.bob*.036:0);
  const yaw=p.yaw,pt=p.pitch,c=Math.cos(yaw),sn=Math.sin(yaw),sp=Math.sin(pt),cp=Math.cos(pt);
  const aspect=canvas.width/canvas.height,ty=verticalTan(aspect),tx=ty*aspect;
  // Reflections follow the player out into the back streets. The mirror
  // stays half-size and the same conservative frustum rejects unseen blocks.
  const reflected=light<.87&&pt<1.0&&pt>-.88&&updateMirror(canvas.width,canvas.height);
  stores.fill(0);
  if(light<.90)nearbyFacadeLamps(p,3).forEach((a,i)=>stores.set([a.x,a.z,a.y,1+(a.tile-20)%8+a.strength],i*4));
  function drawCity(mirror=false){
   const eye=mirror?.14-y:y;
   let first=true;
   for(const batch of city)if(urbanBatchVisible(batch,p.x,eye,p.z,sn,c,sp,cp,tx,ty,mirror)){
    if(first){object(batch,0,0,0);first=false}
    else{geometry(batch);g.drawArrays(g.TRIANGLES,0,batch.count)}
   }
  }
  function setup(target,w,h,mirrored){
   g.bindFramebuffer(g.FRAMEBUFFER,target);g.viewport(0,0,w,h);g.clear(g.DEPTH_BUFFER_BIT);
   g.disable(g.DEPTH_TEST);
   for(const a of attrs)g.disableVertexAttribArray(a);
   g.useProgram(sky.p);
   g.bindBuffer(g.ARRAY_BUFFER,skyBuffer);g.enableVertexAttribArray(sky.at.aPoint);g.vertexAttribPointer(sky.at.aPoint,2,g.FLOAT,false,0,0);
   g.uniform1f(sky.u.uLight,light);g.uniform1f(sky.u.uPitch,pt);g.uniform1f(sky.u.uYaw,yaw);g.uniform2f(sky.u.uTan,tx,ty);
   g.uniform1f(sky.u.uMirror,mirrored?1:0);g.drawArrays(g.TRIANGLES,0,6);
   g.enable(g.DEPTH_TEST);g.useProgram(scene.p);bound=null;
   for(const a of attrs)g.enableVertexAttribArray(a);
   g.uniform2f(u.uTan,tx,ty);g.uniform3f(u.uEye,p.x,mirrored?.14-y:y,p.z);
   const side=mirrored?-1:1;
   g.uniform3f(u.uRight,c,0,-sn);g.uniform3f(u.uUp,-sn*sp,cp*side,-c*sp);g.uniform3f(u.uForward,sn*cp,sp*side,c*cp);
   g.uniform1f(u.uLight,light);g.uniform1i(u.uAtlas,0);
   g.uniform4fv(u['uStoreLight[0]'],stores);
   g.uniform2f(u.uViewPx,w,h);g.uniform1f(u.uMirror,mirrored?1:0);g.uniform1f(u.uHasReflection,reflected&&!mirrored?1:0);
   g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,reflected&&!mirrored?reflection:null);
   g.uniform1i(u.uReflection,reflected&&!mirrored?1:0);
   g.uniform1i(u.uPilotAtlas,2);
   g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex);
  }
  const onScreen=(o,d)=>{
   const x=o.x-p.x,z=o.z-p.z,depth=x*sn+z*c;
   return depth> -6&&x*x+z*z<d*d&&Math.abs(x*c-z*sn)<Math.max(0,depth)*tx+8;
  };
  const vc=[],vp=[];
  for(const o of s.cars){
   const a=carPose(o);
   if(onScreen(a,133))vc.push({o,a,d:Math.hypot(a.x-p.x,a.z-p.z)});
  }
  for(const [i,o] of s.people.entries()){
   if(o.streetHidden)continue;
   const a=posedPedestrian(o,s.time),d=Math.hypot(a.x-p.x,a.z-p.z);
   if(d>=.37&&onScreen(a,d>42&&i%2?58:94))vp.push({o,a,d,i,rig:pedestrianRig(o,i,motion,a.recoil,a)});
  }
  const units=emergencyVehicles(s),emergency=units.filter(a=>onScreen(a,95)),crew=visibleEmergencyCrews(units,s.time,onScreen),closures=[...roadBarricades(s)].filter(a=>onScreen(a,78)),beds=rescueStretchers(s).filter(a=>onScreen(a,56));
  const sceneLights=new Float32Array(12);
  incidentLights(s,p,motion,emergency).forEach((a,i)=>sceneLights.set([a.x,a.z,a.power,a.red?1:0],i*4));
  const sceneEvent=s.streetEvent,activeScene=Boolean(sceneEvent&&onScreen(sceneEvent,74));
  const mist=activeScene?streetEventParticles(s,motion):[],solid=[];
  function drawLiveScene(){
   if(!sceneEvent)return;
   const raised=sceneEvent.type==='live'?.17:0;
   if(raised&&activeScene)object(liveStage,sceneEvent.x,terrain(sceneEvent.x,sceneEvent.z),sceneEvent.z);
   if(activeScene)for(const q of streetEventProps(sceneEvent)){
    if(!onScreen(q,74))continue;
    if(!streetProps.has(q.kind))streetProps.set(q.kind,load(streetPropsMesh(q.kind)));
    object(streetProps.get(q.kind),q.x,terrain(q.x,q.z),q.z);
   }
   for(const a of streetEventActors(s,motion)){
    if(!onScreen(a,95))continue;
    const rig=a.rig??pedestrianRig({speed:3.9},a.look,motion,0,a);
    const mesh=a.role==='police'?responders.police.crew[1]:people[1][a.look];
    object(mesh,a.x,terrain(a.x,a.z)+PED_RIDE_HEIGHT+raised+(rig.offset??0),a.z,a.yaw,1,null,rig);
   }
  }
  const stageDamage=(o,pose,incident)=>{if(o.damage)for(const f of carDamageEffects(o,s.time,motion,pose,incident)){
   if(f.scale>.01)(f.type==='spark'||f.type==='shard'?solid:mist).push(f);
  }};
  for(const {o,a,d} of vc)if(d<65&&o.damage)stageDamage(o,a,s.incidents?.find(i=>i.car===o));
  for(const a of emergency){
   stageDamage(a.actor,a);
   const [f,y,scale]=a.role==='fire'?[.53,2.15,.73]:(a.role==='ambulance'||a.role==='riot')?[.06,2.43,.71]:[-.04,1.60,.62];
   if(beaconActive(a,s.time,motion))mist.push({type:'flare',x:a.x+Math.sin(a.yaw)*f,z:a.z+Math.cos(a.yaw)*f,y,scale});
   mist.push(...hoseEffects(a,s.time,motion));
  }
  mist.sort((l,r)=>(r.x-p.x)*sn+(r.z-p.z)*c-(l.x-p.x)*sn-(l.z-p.z)*c);
  function drawResponder(a){
   const m=responders[a.role],y=terrain(a.x,a.z)+CAR_RIDE_HEIGHT;
   const level=a.actor.damage?.hits??0,lod=Number(Math.hypot(a.x-p.x,a.z-p.z)<32),van=a.actor.van;
   const key=level*2+lod,door=riotDoorsOpen(a)?(a.actor.riotExitSide??0):null,openKey=String(door)+'/'+lod+'/'+level;
   if(door!==null&&!openedRiot.has(openKey)){
    const opened=emergencyVehicleMesh('riot',Boolean(lod),door||true);
    openedRiot.set(openKey,load(level?damagedCarMesh(opened.data,true,level):opened));
   }
   const damaged=door!==null?openedRiot.get(openKey):level?(m.damage[key]??=load(damagedCarMesh(m.source[lod].data,van,level,false,van))):m.body[lod];
   object(damaged,a.x,y,a.z,a.yaw);
   if(beaconActive(a,s.time,motion))object(m.beacon,a.x,y,a.z,a.yaw);
  }
  function drawResponderCrew({unit:a,who}){
    const m=responders[a.role];
    const rig=who.role==='fire'&&!who.reactionTime&&who.gaitBlend<.02?FIRE_CREW_RIG:pedestrianRig(who.actor,0,motion,who.recoil,who);
    object(m.crew[Number(Math.hypot(who.x-p.x,who.z-p.z)<12.5)],who.x,terrain(who.x,who.z)+PED_RIDE_HEIGHT+(who.lift??0)+(rig.offset??0),who.z,who.yaw,1,null,rig);
    const tip=fireNozzlePose(a,s.time,who);
    if(tip)object(nozzle,tip.x,terrain(who.x,who.z)+tip.y+PED_RIDE_HEIGHT,tip.z,tip.yaw);
  }
  function drawMist(reflectionPass=false){
   if(!mist.length)return;
   g.enable(g.BLEND);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA);g.depthMask(false);
   for(const f of mist)if(!reflectionPass||f.type!=='smoke'&&f.type!=='water')object(effects[f.type],f.x,terrain(f.x,f.z)+f.y,f.z,yaw,f.scale);
   g.depthMask(true);g.disable(g.BLEND);
  }
  const beams=new Float32Array(16);
  if(light<.8){
   vc.sort((a,b)=>a.d-b.d);
   for(let i=0;i<Math.min(vc.length,4);i++){
    const {a,o}=vc[i],x=Math.sin(a.yaw),z=Math.cos(a.yaw),r=VEHICLE_DIMENSIONS[vehicleType(o.van,o.taxi)].length*.5;
    beams.set([a.x+r*x,a.z+r*z,x,z],i*4);
   }
  }
  syncNews(cue);
  const ad=ads[cue.frame],speaker=electionSpeaker(s.time,motion);
  const drawSpeaker=()=>{if(onScreen(speaker,31))object(candidate,speaker.x,terrain(speaker.x,speaker.z)+.28,speaker.z,speaker.yaw,1,null,speaker.rig)};
  if(reflected){
   setup(mirrorTarget,mirrorWidth,mirrorHeight,true);g.uniform4fv(u['uIncidentLight[0]'],sceneLights);drawCity(true);if(ad)object(ad,0,0,0);drawSpeaker();drawLiveScene();
   for(const {o,a,d} of vc)if(d<46){
    drawCar(o,a,false);
   }
   const mirroredPeople=vp.filter(v=>v.d<25).sort((a,b)=>a.d-b.d).slice(0,12);
   for(const {o,a,i,rig} of mirroredPeople){
    object(personModel(0,o,i),a.x,terrain(a.x,a.z)+PED_RIDE_HEIGHT+rig.offset*o.scale,a.z,a.yaw,o.scale,null,rig);
   }
   for(const a of emergency)drawResponder(a);
   for(const a of crew)drawResponderCrew(a);
   for(const a of closures)object(barricade,a.x,terrain(a.x,a.z)+.10,a.z,a.yaw);
   for(const a of beds)object(stretcher,a.x,terrain(a.x,a.z)+.10,a.z,a.yaw);
   drawMist(true);
  }
  setup(null,canvas.width,canvas.height,false);
  g.uniform4fv(u['uCarLight[0]'],beams);g.uniform4fv(u['uIncidentLight[0]'],sceneLights);drawCity();if(ad)object(ad,0,0,0);drawSpeaker();drawLiveScene();
  g.enable(g.BLEND);g.blendFunc(g.ZERO,g.SRC_COLOR);g.depthMask(false);
  for(const {a,d} of vc)if(d<58)object(carShadow,a.x,terrain(a.x,a.z)+.130,a.z,a.yaw);
  for(const a of emergency)object(carShadow,a.x,terrain(a.x,a.z)+.130,a.z,a.yaw,a.actor.van?1.12:1);
  for(const {a,d,o,rig} of vp)if(d<37){
   object(shoeShadow,a.x,terrain(a.x,a.z)+.123,a.z,a.yaw,o.scale*(d<12?.69:1));
   if(d<12)for(const f of pedestrianFootContacts(a,rig,o.scale))object(shoeShadow,f.x,terrain(f.x,f.z)+.124,f.z,f.yaw,f.scale);
  }
  g.depthMask(true);g.disable(g.BLEND);
  for(const {o,a,d} of vc)drawCar(o,a,d<25);
  for(const a of emergency)drawResponder(a);
  for(const a of crew)drawResponderCrew(a);
  for(const a of closures)object(barricade,a.x,terrain(a.x,a.z)+.10,a.z,a.yaw);
  for(const a of beds)object(stretcher,a.x,terrain(a.x,a.z)+.10,a.z,a.yaw);
  for(const f of solid)object(effects[f.type],f.x,terrain(f.x,f.z)+f.y,f.z,f.yaw,f.scale);
  vp.sort((a,b)=>a.d-b.d);
  for(const [k,{o,a,d,i,rig}] of vp.entries()){
   const lod=d<9.0&&k<6?2:d<28&&k<26?1:0;
   object(personModel(lod,o,i),a.x,terrain(a.x,a.z)+PED_RIDE_HEIGHT+rig.offset*o.scale,a.z,a.yaw,o.scale,null,rig);
  }
  const phase=phaseOf(s);
  function drawCar(o,a,close){
   const type=vehicleType(o.van,o.taxi),y=terrain(a.x,a.z)+CAR_RIDE_HEIGHT;
   const level=o.damage?.hits??0,lod=Number(close);
   if(o.centerHatch&&!centerSource[lod]){centerSource[lod]=centerHatchMesh(close);centerCars[lod]=load(centerSource[lod])}
   const source=o.centerHatch?centerSource:o.promo?promoSource:carSources[type],base=o.centerHatch?centerCars:o.promo?promo:cars[type],variants=o.centerHatch?centerDamage:o.promo?promoDamage:damage[type];
   const m=level?(variants[level*2+lod]??=load(damagedCarMesh(source[lod].data,o.van,level,o.taxi,false,o.centerHatch))):base[lod];
   object(m,a.x,y,a.z,a.yaw,1,o.promo?null:tint(o.taxi?'#d7b871':o.color));
   if(crashHazards(o,s.time,motion))object(o.centerHatch?(centerHazard??=load(centerHatchMesh(false,true))):hazard[type],a.x,y,a.z,a.yaw);
  }
  for(const a of SIGNALS)if(onScreen(a,122)){
   const az=a.face,c=Math.cos(az),sn=Math.sin(az),col=phase[a.axis];
   object(lights[col],a.x+sn*.285,col==='red'?4.83:col==='amber'?4.57:4.28,a.z+c*.285,az);
   object(lights[phase.walk?'green':'red'],a.x+sn*.218,2.08,a.z+c*.218,az,.84);
  }
  drawMist();
 };
}
