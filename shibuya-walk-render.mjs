import {eyeHeight,terrain,phaseOf,carPose,personPose} from './shibuya-walk-world.mjs';
import {buildCityMesh,makeAtlas,pedestrianMesh,carMesh,lampMesh,SIGNALS,VERTEX_FLOATS} from './shibuya-walk-mesh.mjs';
const vs=`
attribute vec3 aPosition;
attribute vec3 aColor;
attribute vec2 aUv;
attribute vec2 aFlags;
uniform vec3 uEye,uRight,uUp,uForward,uOrigin,uTint;
uniform vec2 uRotation,uTan;
uniform float uScale,uStride;
varying vec3 vTint,vScene;
varying vec2 vUv,vFlags;
varying float vDepth;
void main(){
 vec3 p=aPosition*uScale;
 if(aFlags.y>.36&&aFlags.y<.42){
  p.z+=uStride*sign(p.x)*(aFlags.y>.39?1.0:-.80)*.22;
  p.y+=abs(uStride)*.065;
 }
 vec3 w=vec3(p.x*uRotation.y+p.z*uRotation.x,p.y,p.z*uRotation.y-p.x*uRotation.x)+uOrigin;
 vec3 v=w-uEye;
 float dist=dot(v,uForward);
 gl_Position=vec4(dot(v,uRight)/uTan.x,dot(v,uUp)/uTan.y,1.0006*dist-.241,dist);
 vTint=aColor*uTint;
 vScene=w;vUv=aUv;vFlags=aFlags;vDepth=dist;
}
`;
const fs=`
precision PIXEL float;
uniform sampler2D uAtlas;
uniform float uLight,uTime;
varying vec3 vTint,vScene;
varying vec2 vUv,vFlags;
varying float vDepth;
float hash(vec2 p){return fract(sin(dot(p,vec2(21.743,45.113)))*4273.621);}
void main(){
 vec3 p=texture2D(uAtlas,vUv).rgb*vTint;
 float dark=1.0-uLight;
 float em=vFlags.x;
 vec3 color=p*(.54+(.70*uLight)+em*(.80-uLight*.52));
 if(vFlags.y>1.9&&vFlags.y<2.1){
  // Stretched highlights approximate the reflections on wet asphalt.
  vec2 x=vScene.xz;
  vec2 band=floor(x*vec2(1.7,.29));
  float glint=hash(band);
  float stay=(1.0-abs(fract(x.x*1.7)-.5)*2.0)*sin(3.14159*fract(x.y*.29));
  float plaza=1.0-smoothstep(17.0,61.0,length(x));
  float glow=stay*smoothstep(.62,.99,glint)*(.13+plaza*.58);
  float shift=.5+.5*sin(band.x*.6+band.y*.07);
  color+=mix(vec3(.22,.57,.68),vec3(.82,.37,.58),shift)*glow*dark;
  color+=hash(floor(x*7.0))*.025;
 }
 if(vFlags.y>2.9&&vFlags.y<3.1){
  float f=fract(vUv.y*80.0+uTime*.28);
  color*=.94+f*.15;
  color+=vec3(.06,.07,.12)*(.27+.21*sin(uTime*1.13));
 }
 if(vFlags.y>3.9&&vFlags.y<4.1){
  vec2 v=fract(vUv*8.0)-.5;
  color+=vec3(.46,.32,.18)*(.7-smoothstep(.02,.64,length(v))*.7)*dark;
 }
 float fog=1.0-exp(-max(vDepth-11.0,0.0)*(.0046-uLight*.0015));
 vec3 haze=mix(vec3(.155,.213,.325),vec3(.60,.70,.77),uLight);
 gl_FragColor=vec4(mix(color,haze,fog*.84),1.0);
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
uniform float uLight,uYaw,uPitch;
float random(vec2 p){return fract(sin(dot(p,vec2(123.5,75.3)))*4153.117);}
void main(){
 float yaw=uYaw+atan(vNdc.x*uTan.x);
 float elev=uPitch+atan(vNdc.y*uTan.y);
 float night=1.0-uLight;
 float gradient=smoothstep(-.16,.80,elev);
 vec3 low=mix(vec3(.172,.218,.339),vec3(.78,.75,.75),uLight);
 vec3 high=mix(vec3(.035,.068,.171),vec3(.317,.509,.682),uLight);
 vec3 c=mix(low,high,gradient);
 float solar=atan(sin(yaw+.83),cos(yaw+.83));
 float sunset=exp(-abs(solar)*2.3-abs(elev-.04)*8.8)*(1.0-abs(uLight-.44));
 c+=vec3(.22,.084,.08)*sunset;
 float cloud=pow(max(0.0,sin(elev*47.0+sin(yaw*3.0))*sin(yaw*3.8+elev*3.3)),3.0);
 c=mix(c,vec3(.66,.63,.73),cloud*.13*smoothstep(-.05,.29,elev));
 vec2 stars=vec2(yaw*55.0,elev*67.0);
 float s=random(floor(stars));
 float spike=1.0-smoothstep(.02,.15,distance(fract(stars),vec2(.5)));
 c+=step(.968,s)*spike*night*smoothstep(.05,.23,elev)*.56;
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
 const p=gl.createProgram(),a=compile(gl,gl.VERTEX_SHADER,v),b=compile(gl,gl.FRAGMENT_SHADER,f.replace('PIXEL',precision));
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
 const scene=program(g,vs,fs,['uAtlas','uLight','uTime','uEye','uRight','uUp','uForward','uOrigin','uTint','uRotation','uTan','uScale','uStride'],['aPosition','aColor','aUv','aFlags']);
 const sky=program(g,skyVS,skyFS,['uLight','uYaw','uPitch','uTan'],['aPoint']);
 const skyBuffer=buffer(g,quad);
 const tex=g.createTexture();g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex);
 g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,makeAtlas(canvas.ownerDocument));
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
 g.generateMipmap(g.TEXTURE_2D);
 const load=mesh=>({b:buffer(g,mesh.data),count:mesh.data.length/VERTEX_FLOATS});
 const city=load(buildCityMesh()),person=load(pedestrianMesh()),car=load(carMesh()),van=load(carMesh(true));
 const lights={red:load(lampMesh('#ff757c')),green:load(lampMesh('#81f8bd')),amber:load(lampMesh('#ffd68b'))};
 const attrs=Object.values(scene.at).filter(x=>x>=0),u=scene.u,layout=[['aPosition',3,0],['aColor',3,3],['aUv',2,6],['aFlags',2,8]];
 g.disable(g.CULL_FACE);g.disable(g.BLEND);g.depthFunc(g.LEQUAL);g.clearDepth(1);
 let bound=null;
 function geometry(m){
  if(bound===m)return;
  g.bindBuffer(g.ARRAY_BUFFER,m.b);
  for(const [a,n,o] of layout)if(scene.at[a]>=0)g.vertexAttribPointer(scene.at[a],n,g.FLOAT,false,VERTEX_FLOATS*4,o*4);
  bound=m;
 }
 function object(m,x,y,z,yaw=0,scale=1,c=null,stride=0){
  geometry(m);
  g.uniform3f(u.uOrigin,x,y,z);g.uniform2f(u.uRotation,Math.sin(yaw),Math.cos(yaw));
  g.uniform1f(u.uScale,scale);g.uniform1f(u.uStride,stride);
  if(c)g.uniform3f(u.uTint,c[0],c[1],c[2]);else g.uniform3f(u.uTint,1,1,1);
  g.drawArrays(g.TRIANGLES,0,m.count);
 }
 return (p,s,light,motion=true)=>{
  if(g.isContextLost()||!canvas.width||!canvas.height)return;
  const y=terrain(p.x,p.z)+eyeHeight+(motion?Math.sin(p.step)*p.bob*.036:0);
  const yaw=p.yaw,pt=p.pitch,c=Math.cos(yaw),sn=Math.sin(yaw),sp=Math.sin(pt),cp=Math.cos(pt);
  const aspect=canvas.width/canvas.height,ty=aspect<1?.91:.66,tx=ty*aspect;
  g.viewport(0,0,canvas.width,canvas.height);
  g.clear(g.DEPTH_BUFFER_BIT);
  g.disable(g.DEPTH_TEST);
  for(const a of attrs)g.disableVertexAttribArray(a);
  g.useProgram(sky.p);
  g.bindBuffer(g.ARRAY_BUFFER,skyBuffer);g.enableVertexAttribArray(sky.at.aPoint);g.vertexAttribPointer(sky.at.aPoint,2,g.FLOAT,false,0,0);
  g.uniform1f(sky.u.uLight,light);g.uniform1f(sky.u.uPitch,pt);g.uniform1f(sky.u.uYaw,yaw);g.uniform2f(sky.u.uTan,tx,ty);g.drawArrays(g.TRIANGLES,0,6);
  g.enable(g.DEPTH_TEST);g.useProgram(scene.p);bound=null;
  for(const a of attrs)g.enableVertexAttribArray(a);
  g.uniform2f(u.uTan,tx,ty);g.uniform3f(u.uEye,p.x,y,p.z);
  g.uniform3f(u.uRight,c,0,-sn);g.uniform3f(u.uUp,-sn*sp,cp,-c*sp);g.uniform3f(u.uForward,sn*cp,sp,c*cp);
  g.uniform1f(u.uLight,light);g.uniform1f(u.uTime,s.time);g.uniform1i(u.uAtlas,0);
  object(city,0,0,0);
  const onScreen=(o,d)=>{
   const x=o.x-p.x,z=o.z-p.z,depth=x*sn+z*c;
   return depth> -6&&x*x+z*z<d*d&&Math.abs(x*c-z*sn)<Math.max(0,depth)*tx+8;
  };
  for(const o of s.cars){
   const a=carPose(o);
   if(onScreen(a,133))object(o.van?van:car,a.x,terrain(a.x,a.z)+.085,a.z,a.yaw,1,tint(o.color));
  }
  for(const [i,o] of s.people.entries()){
   const a=personPose(o),d=Math.hypot(a.x-p.x,a.z-p.z);
   if(d<.52||!onScreen(a,d>42&&i%2?58:94))continue;
   const wait=o.onCross&&(o.p<=0||o.p>=o.path.length);
   const stride=motion&&!wait?Math.sin(o.p*4.7+i*.36):0;
   object(person,a.x,terrain(a.x,a.z)+.071+(motion?Math.abs(stride)*.032:0),a.z,a.yaw,o.scale,tint(o.color),stride);
  }
  const phase=phaseOf(s);
  for(const a of SIGNALS)if(onScreen(a,122)){
   const az=a.face,c=Math.cos(az),sn=Math.sin(az),col=phase[a.axis];
   object(lights[col],a.x+sn*.285,col==='red'?4.83:col==='amber'?4.57:4.28,a.z+c*.285,az);
   object(lights[phase.walk?'green':'red'],a.x+sn*.218,2.08,a.z+c*.218,az,.84);
  }
 };
}
