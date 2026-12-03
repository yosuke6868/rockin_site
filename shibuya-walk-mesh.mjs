import {DISTRICT,MAP,ROADS,PLAZAS,PEDESTRIAN_LOOKS,seeded,terrain} from './shibuya-walk-world.mjs';

const AT=8,PIX=128,STRIDE=13,SAMPLING=2;
export const WALK_ATLAS_SIZE=AT*PIX*SAMPLING;
export const VERTEX_FLOATS=STRIDE;
export const SIGNS=['渋谷','CROSS VIEW','CENTRAL','渋谷駅','珈琲店','レコード','TOKYO','ゲーム','花と緑','ラーメン','BOOKS','日暮れ横丁','渋谷センター街','井の頭通り','スペイン坂','駅前広場','NEON / 24H','高架下','INOKASHIRA','CUTS'];
export const COLORS=['#82d4ec','#ff9ca8','#b399ea','#f6c087','#71ddca','#9cd7ac','#f18bbf','#87aeea'];
const rgb=hex=>[parseInt(hex.slice(1,3),16)/255,parseInt(hex.slice(3,5),16)/255,parseInt(hex.slice(5,7),16)/255];
const ton=(c,f)=>rgb(c).map(k=>k*f);
const cache=new Map();
const color=(c,k=1)=>{
 const key=c+'/'+k;if(!cache.has(key))cache.set(key,ton(c,k));return cache.get(key);
};

export function makeAtlas(doc){
 const c=doc.createElement('canvas');c.width=c.height=WALK_ATLAS_SIZE;
 const g=c.getContext('2d');
 if(!g)throw Error('Canvas 2D unavailable');
 const rng=seeded(66319);
 function cell(i,d){
  g.save();g.scale(SAMPLING,SAMPLING);g.translate((i%AT)*PIX,Math.floor(i/AT)*PIX);
  g.beginPath();g.rect(0,0,PIX,PIX);g.clip();d();g.restore();
 }
 const fill=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
 const gradient=(x,y,q,colors)=>{
  const z=g.createLinearGradient(x,y,x+q,y+128);
  colors.forEach((k,i)=>z.addColorStop(i/(colors.length-1),k));return z;
 };
 const text=(t,x,y,n,col)=>{
  g.textAlign='center';g.textBaseline='middle';g.font='900 '+n+'px system-ui, sans-serif';g.fillStyle=col;g.fillText(t,x,y,116);
 };
 cell(0,()=>fill(0,0,128,128,'#ffffff'));
 for(let i=0;i<8;i++)cell(i+1,()=>{
  const cols=i%3===1?3:i%3===2?5:4,rows=i%2===0?4:5;
  const bg=['#486475','#6f7f8c','#41394f','#574758','#6d6d65','#314f62','#5d5a71','#45576e'][i];
  fill(0,0,128,128,gradient(0,0,70,[bg,'#26364e',bg]));
  const cw=128/cols,ch=128/rows;
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   const x=col*cw,y=row*ch,z=rng(),f=z>.60;
   fill(x+.7,y+1.7,cw-1.4,ch-3.4,'#141d25');
   fill(x+2.2,y+3.3,cw-4.4,ch-6.5,gradient(x,y,50,[f?(z>.81?'#ffd89f':'#a9c8d0'):'#40516a',f?(z>.81?'#8c5e42':'#3f6273'):'#1e303d']));
   fill(x+2.2,y+3.3,cw-4.4,.47,'#d8e9ee90');
   fill(x+cw*.54,y+3.3,.65,ch-6.5,'#17232cb0');
   if(f){
    fill(x+4,y+ch*.46,cw*.36,.82,'#fff4d396');
    fill(x+cw*.56,y+ch*.53,cw*.31,ch*.26,z>.8?'#422e2788':'#15233472');
    fill(x+cw*.73,y+ch*.58,cw*.125,ch*.18,'#ecdab766');
   }else if(z>.35){
    for(let k=0;k<7;k++)fill(x+3,y+4+k*(ch-8)/8,cw*.43,.6,'#bad0dd3d');
   }
   if(i%2===0)fill(x,y+ch-3,cw,1,'#abb2b457');
  }
  for(let k=0;k<=cols;k++)fill(k*cw,0,1.6,128,'#a6bec064');
 });
 for(let i=9;i<=12;i++)cell(i,()=>{
  const shades=['#506175','#838486','#60777f','#494e64'];
  fill(0,0,128,128,shades[i-9]);
  for(let y=0;y<128;y+=32)for(let x=-32;x<128;x+=32){
   const a=x+(Math.floor(y/32)%2)*16,v=rng();
   fill(a+1,y+1,30,30,v>.67?'#dce4ed25':v>.36?'#22314633':'#e3d5bc16');
   fill(a,y,32,1,'#9fa9b08a');fill(a,y,1,32,'#29344589');
  }
 });
 for(let i=0;i<3;i++)cell(13+i,()=>{
  const accent=['#92d7d4','#ffe5be','#fc8b80'][i];
  const paper=['#143b55','#c45d36','#8c334d'][i],base=['#101b34','#613128','#3e263c'][i];
  fill(0,0,128,128,gradient(0,0,120,[base,paper,base]));
  g.beginPath();g.ellipse(84,42,38,39,.18,0,Math.PI*2);g.fillStyle=accent+'b9';g.fill();
  for(let j=0;j<26;j++)fill(3+j*4.75,15,(j%3?1:.38),94,base+'3e');
  fill(11,12,24,13,base+'bf');text('LIVE',23,19,7,'#fff5dc');
  text(['東京夜景','渋谷','夜の街'][i],64,61,i===1?47:31,'#fff4db');
  fill(0,91,128,37,base);
  text(['TOKYO AFTER DARK','SHIBUYA CROSSING','WALK THE CITY'][i],64,104,11,accent);
  text(['2026 — NIGHT EDITION','渋谷駅前ライブ','TOKYO 24H'][i],64,119,6,'#f6efde');
  fill(0,0,128,1.3,accent);fill(0,126,128,1.7,accent);
 });
 for(const [i,name] of SIGNS.entries())cell(i+20,()=>{
  const accent=COLORS[i%COLORS.length],bg=['#1e2854','#4b2f59','#31466a','#244761'][i%4];
  fill(0,0,128,128,gradient(0,0,37,[bg,'#172b45',bg]));
  fill(4,5,120,119,'#badce226');fill(7,9,114,111,bg);
  fill(7,9,114,4,accent);fill(7,114,114,2,accent);
  if(i%4===1)for(let k=0;k<12;k++)fill(13+k*9,22+(k%4)*4,3,51-(k%3)*11,accent+'35');
  else for(let k=0;k<5;k++){g.beginPath();g.arc(64,51,11+k*7,Math.PI,Math.PI*2);g.strokeStyle=accent+'53';g.lineWidth=1.1;g.stroke()}
  text(name,64,68,name.length<6?23:17,'#f2eef2');
  text(['TOKYO / SHIBUYA','NIGHT WALK','CITY BLOCK','OPEN LATE'][i%4],64,99,9,accent);
 });
 for(let i=0;i<4;i++)cell(42+i,()=>{
  const walls=['#564438','#314658','#634039','#2d4643'],trim=['#5b5354','#325368','#75392f','#376451'];
  const rooms=['#efb784','#b6d6d4','#ffc096','#d1e5c1'],deep=['#4c2b25','#263c48','#553627','#38483a'];
  fill(0,0,128,128,walls[i]);
  fill(5,20,118,97,gradient(0,0,24,[rooms[i],deep[i],deep[i]]));
  fill(12,31,104,6,rooms[i]);fill(7,97,113,22,deep[i]);
  for(let k=0;k<7;k++){
   const x=9+k*16;
   fill(x,46,11,40,k%2?deep[i]:rooms[i]+'7f');
   for(let n=0;n<4;n++){
    const y=52+n*9;
    fill(x,y,11,1.2,'#fff0c88c');
    for(let h=0;h<3;h++)fill(x+h*3.4,y-2-rng()*3,1.8,2+rng()*3,['#ddb17d','#98a6a7','#a87563','#d1d0b3'][(k+h+n+i)%4]);
   }
  }
  fill(0,0,128,20,trim[i]);fill(0,17,128,1.2,rooms[i]);fill(0,20,128,3,'#18262c');
  for(const x of [4,36,72,100,122]){
   fill(x,23,1.8,96,'#1e282f');fill(x+1.8,23,.7,96,'#e1dfcd8c');
  }
  fill(71,23,33,97,'#cadfdd23');fill(73,76,10,1.5,'#bec7c4');
  fill(0,112,128,14,trim[i]);fill(0,113,128,1.1,rooms[i]+'7c');
 });
 cell(46,()=>{
  fill(0,0,128,128,'#515459');
  for(let i=0;i<3600;i++){
   const x=rng()*128,y=rng()*128,t=rng(),s=.33+rng()*.9;
   fill(x,y,s,s,t>.93?'#a7a6a7a8':t>.56?'#20272e70':'#90959731');
  }
 });
 cell(47,()=>{
  fill(0,0,128,128,gradient(0,0,88,['#95adb8','#3e515d','#2b3742']));
  fill(0,54,128,1.4,'#95a9ba73');fill(0,58,128,.9,'#a1b8be41');fill(0,15,128,.65,'#eef8f789');
 });
 cell(48,()=>{
  fill(0,0,128,128,'#d9dccf');
  for(let i=0;i<1040;i++)fill(rng()*128,rng()*128,.6+rng()*1.35,.6+rng()*.77,i%9?'#535a605f':'#2c343e98');
  fill(0,0,128,1.4,'#5658549a');fill(0,126.4,128,1.6,'#5658549a');
 });
 cell(49,()=>{
  fill(0,0,128,128,'#e3c867');fill(8,16,112,96,'#3a3b31');text('渋谷 TAXI',64,65,19,'#fff0a8');
 });
 cell(50,()=>{
  fill(0,0,128,128,'#353b3e');
  for(let i=0;i<11;i++)for(let j=0;j<11;j++)fill(7+i*11,7+j*11,6,6,(i+j)%3?'#61605b':'#4a4b45');
 });
 cell(51,()=>fill(0,0,128,128,'#555960'));
 cell(52,()=>fill(0,0,128,128,'#777371'));
 for(let i=53;i<=58;i++)cell(i,()=>{
  const base=['#b8b9c2','#c2c1bc','#d6dbd9','#d5cbbd','#f1ded1','#c6bcb0'][i-53];
  fill(0,0,128,128,base);
  for(let j=0;j<128;j++){
   if(i===58){
    fill(j,0,.42,128,j%4===0?'#fdf1d64a':'#564d4569');
   }else if(i<57){
    fill(j,0,.28,128,j%2===0?'#fffaf223':'#272f3e24');
    fill(0,j,128,.30,j%3===0?'#3539352a':'#fffdf018');
   }
  }
  for(let j=0;j<1000;j++)fill(rng()*128,rng()*128,.37+rng()*1.2,.43+rng()*.8,j%2?'#2a273626':'#fffbf63b');
  if(i===53){
   for(let j=0;j<128;j+=5)fill(0,j,128,.52,'#171e3265');
   for(let j=0;j<9;j++)fill(21+rng()*86,27+rng()*68,8+rng()*18,1.2,'#f7f6ff15');
  }
  if(i===55)for(let j=0;j<128;j+=25){
   fill(0,j+2,128,5,'#fffaf645');fill(0,j,128,1.6,'#292f3960');
  }
  if(i===56)for(let j=0;j<128;j+=24){
   fill(j,0,6,128,'#58413755');fill(0,j,128,6,'#58413755');
   fill(j+13,0,1.3,128,'#884d4674');fill(0,j+13,128,1.3,'#884d4674');
  }
 });
 return c;
}
export function addPhotographicSurfaces(atlas,onReady){
 const ImageCtor=atlas.ownerDocument?.defaultView?.Image;
 if(!ImageCtor)return;
 const im=new ImageCtor();im.decoding='async';
 im.onload=()=>{
  if(im.naturalWidth!==512||im.naturalHeight!==256)return;
  const g=atlas.getContext('2d'),s=PIX*SAMPLING;
  const copy=(cell,col,alpha)=>{
   g.globalAlpha=alpha;
   g.drawImage(im,col*s,0,s,s,(cell%AT)*s,Math.floor(cell/AT)*s,s,s);
  };
  g.save();copy(51,0,1);copy(52,1,1);copy(46,0,.86);
  for(let i=9;i<=12;i++)copy(i,1,.61);
  g.restore();onReady();
 };
 im.src='/shibuya/street-surfaces.webp';
}
export class Mesh{
 constructor(){this.data=[]}
 quad(a,b,c,d,hex,{shade=1,tile=0,em=0,kind=0,normals,uv:coords}={}){
  const col=color(hex,shade),u=(tile%AT)/AT,v=Math.floor(tile/AT)/AT,lo=1.7/(AT*PIX),hi=1/AT-lo;
  const pts=[a,b,c,d],uv=coords?.map(([x,y])=>[u+lo+x*(hi-lo),v+lo+y*(hi-lo)])??[[u+lo,v+lo],[u+hi,v+lo],[u+hi,v+hi],[u+lo,v+hi]];
  const n=normals??[faceNormal(a,b,c,d)];
  for(const i of [0,1,2,0,2,3])this.data.push(...pts[i],...col,...uv[i],em,kind,...(n[i]??n[0]));
 }
 box(x,y,z,w,h,d,hex,opts={}){
  const X=x+w,Y=y+h,Z=z+d;
  this.quad([x,Y,z],[X,Y,z],[X,y,z],[x,y,z],hex,{...opts,shade:.93});
  this.quad([X,Y,Z],[x,Y,Z],[x,y,Z],[X,y,Z],hex,{...opts,shade:.66});
  this.quad([x,Y,Z],[x,Y,z],[x,y,z],[x,y,Z],hex,{...opts,shade:.80});
  this.quad([X,Y,z],[X,Y,Z],[X,y,Z],[X,y,z],hex,{...opts,shade:.74});
  this.quad([x,Y,Z],[X,Y,Z],[X,Y,z],[x,Y,z],hex,{...opts,shade:1.09});
 }
 ground(x,z,w,d,hex,opts={},raise=.015){
  const a=(x,z)=>[x,terrain(x,z)+raise,z];
  this.quad(a(x,z+d),a(x+w,z+d),a(x+w,z),a(x,z),hex,opts);
 }
 land(x,z,w,d,hex,opts={},raise=.015,cell=9){
  const nx=Math.ceil(w/cell),nz=Math.ceil(d/cell);
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)this.ground(x+w*i/nx,z+d*j/nz,w/nx,d/nz,hex,opts,raise);
 }
 wallZ(x,z,y,w,h,tile,em=0,kind=0,back=false,c='#ffffff'){
  const X=x+w,Y=y+h;
  this.quad(back?[X,Y,z]:[x,Y,z],back?[x,Y,z]:[X,Y,z],back?[x,y,z]:[X,y,z],back?[X,y,z]:[x,y,z],c,{tile,em,kind});
 }
 wallX(x,z,y,w,h,tile,em=0,kind=0,back=false,c='#ffffff'){
  const Z=z+w,Y=y+h;
  this.quad(back?[x,Y,z]:[x,Y,Z],back?[x,Y,Z]:[x,Y,z],back?[x,y,Z]:[x,y,z],back?[x,y,z]:[x,y,Z],c,{tile,em,kind});
 }
}
function unit(x,y,z){
 const d=Math.hypot(x,y,z)||1;
 return [x/d,y/d,z/d];
}
function faceNormal(a,b,c,d){
 const u=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],v=[d[0]-b[0],d[1]-b[1],d[2]-b[2]];
 return unit(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);
}
function oval(m,x,y,z,rx,ry,rz,c,{sides=10,rows=5,top=Math.PI/2,low=-Math.PI/2,kind=0,em=.08,paint=1}={}){
 const points=[],normals=[];
 for(let j=0;j<=rows;j++)for(let i=0;i<sides;i++){
  const v=low+(top-low)*j/rows,q=i*2*Math.PI/sides,a=Math.cos(v)*Math.sin(q),b=Math.sin(v),d=Math.cos(v)*Math.cos(q);
  points.push([x+rx*a,y+ry*b,z+rz*d]);normals.push(unit(a/rx,b/ry,d/rz));
 }
 for(let j=0;j<rows;j++)for(let i=0;i<sides;i++){
  const a=j*sides+i,b=j*sides+(i+1)%sides,c0=b+sides,d=a+sides,dir=normals[a];
  m.quad(points[a],points[b],points[c0],points[d],c,{shade:paint*(.81+.12*dir[1]+.07*dir[2]-.035*dir[0]),kind,em,normals:[normals[a],normals[b],normals[c0],normals[d]]});
 }
}
function stripes(m,x,z,axis,range=22){
 for(let k=-range*.5;k<range*.5;k+=1.37){
  if(axis==='x')m.ground(x+k,z,.73,3.2,'#dbdce2',{tile:48,em:.24},.11);
  else m.ground(x,z+k,3.2,.73,'#dbdce2',{tile:48,em:.24},.11);
 }
}
function diagonal(m,x,z,tx,tz){
 const vx=tx-x,vz=tz-z,d=Math.hypot(vx,vz),dx=vx/d,dz=vz/d;
 for(let i=2;i<d-2;i+=1.7){
  const at=(a,b)=>{
   const X=x+dx*a-dz*b,Z=z+dz*a+dx*b;
   return [X,terrain(X,Z)+.115,Z];
  };
  m.quad(at(i+1.03,1.21),at(i+1.03,-1.21),at(i,-1.21),at(i,1.21),'#cbced2',{tile:48,em:.22});
 }
}
function geometry(m,b,distant=false){
 const {x,z,w,d,h,base}=b,seed=b.seed??0,glass=1+b.facade,tint=['#c2c6ca','#d6ccd0','#b8c9d3','#c8c1ce'][b.texture??0];
 // The mass extends below the inclined pavement so no gap appears on uphill streets.
 m.box(x,base-5.0,z,w,h+5.0,d,distant?'#526a83':'#394f69',{em:.11});
 if(distant){
  m.wallZ(x,z-.012,base,w,h,glass,.58,0,false,'#aeb6c9');
  m.wallZ(x,z+d+.012,base,w,h,glass,.41,0,true,'#939fb4');
  m.wallX(x+w+.012,z,base,d,h,glass,.49,0,true,'#a5b2c2');
  m.wallX(x-.012,z,base,d,h,glass,.44,0,false,'#a7b4bf');
  return;
 }
 let hc=Math.max(1,Math.round((h-4)/12)),wc=Math.max(1,Math.round(w/9.8)),dc=Math.max(1,Math.round(d/10));
 const step=(h-4)/hc;
 for(let row=0;row<hc;row++){
  const y=base+4+row*step;
  for(let i=0;i<wc;i++){
   m.wallZ(x+i*w/wc,z-.023,y,w/wc,step,glass,.64,0,false,tint);
   m.wallZ(x+i*w/wc,z+d+.024,y,w/wc,step,glass,.50,0,true,'#adbbcd');
  }
  for(let i=0;i<dc;i++){
   m.wallX(x-.025,z+i*d/dc,y,d/dc,step,glass,.48,0,false,'#a4bdca');
   m.wallX(x+w+.023,z+i*d/dc,y,d/dc,step,glass,.53,0,true,tint);
  }
  if(seed%3!==1)m.box(x-.07,y-.31,z-.075,w+.14,.28,d+.15,'#a0acb9',{em:.24});
 }
 const streetMat=42+b.texture;
 for(let i=0;i<wc;i++){
  m.wallZ(x+i*w/wc,z-.04,base+.24,w/wc,3.25,streetMat,.76);
  m.wallZ(x+i*w/wc,z+d+.041,base+.22,w/wc,3.3,streetMat,.60,0,true);
 }
 m.wallX(x-.042,z,base+.23,d,3.38,streetMat,.55);
 m.wallX(x+w+.043,z,base+.23,d,3.38,streetMat,.65,0,true);
 if(h>10){
  m.box(x-.14,base+h-.03,z-.14,w+.28,.38,d+.28,'#75899b',{em:.26});
  if(seed%3===0)m.box(x+w*.16,base+h+.30,z+d*.21,w*.66,1.7+seed%4*.52,d*.55,'#617b98',{em:.24});
 }
 const lit=COLORS[seed%COLORS.length],board=20+(b.led??0)%SIGNS.length;
 if(Math.hypot(x+w/2,z+d/2)<58){
  // The blocks visible from the scramble get actual entrance depth,
  // ventilation grilles, awnings, base courses, and metal framing.
  const frame=['#7f8188','#5d6973','#8c7b74','#59686b'][b.texture??0];
  m.box(x-.06,base+.07,z-.16,w+.12,.22,.28,'#434955');
  m.box(x-.08,base+3.44,z-.44,w+.16,.23,.56,frame,{kind:5});
  for(let j=0;j<=wc;j++){
   const X=x+w*j/wc;
   m.box(X-.085,base+.28,z-.14,.17,3.21,.18,frame,{kind:5});
   m.box(X-.12,base+.32,z-.141,.24,.13,.053,'#a2988c');
  }
  for(let j=0;j<Math.min(4,Math.floor(h/3.8));j++){
   const y=base+4.1+j*3.65;
   m.box(x-.09,y,z-.08,w+.18,.087,.16,'#91a0a5',{kind:5});
   if(seed%2)m.box(x+w*.90,y+.21,z-.16,w*.070,.40,.19,'#525f68',{tile:50});
  }
  if(seed%3!==0){
   m.box(x+w*.15,base+2.23,z-1.03,w*.28,.13,1.11,frame);
   m.box(x+w*.19,base+2.20,z-.83,w*.19,.021,.13,'#fff0d6',{em:1.4,kind:8});
  }
  m.box(x+w*.064,base+.20,z-.25,.32,.061,.28,'#75909a');
 }
 if(b.screen){
  const xx=x+w*.076,ww=w*.85,yy=base+h*.25,hh=h*.47;
  m.box(xx-.24,yy-.27,z-.71,ww+.48,hh+.54,.81,'#53517e',{em:.32});
  m.wallZ(xx,z-.734,yy,ww,hh,12+b.screen,1.72,3);
  m.box(xx,yy-.16,z-.79,ww,.12,.10,lit,{em:2.1});
 }
 const sw=Math.min(w*.87,b.id==='station'?19:10.2),sx=x+(w-sw)*.50;
 m.box(sx-.13,base+3.15,z-.64,sw+.26,1.87,.68,'#3e4567',{em:.22});
 m.wallZ(sx,z-.665,base+3.20,sw,1.76,board,1.43);
 m.wallZ(sx,z+d+.10,base+3.19,sw,1.63,board,.95,0,true);
 m.box(sx,base+3.22,z-.71,sw,.085,.11,lit,{em:1.65});
 if(h>13&&seed%3!==0){
  const ex=x+w*.16,sz=z-.77;
  m.box(ex-.06,base+6,sz-.18,1.35,Math.min(6.3,h*.45),.66,'#3a4662',{em:.26});
  m.wallZ(ex,sz-.199,base+6,1.25,Math.min(6.3,h*.45),board,1.26);
  m.box(ex-.14,base+6,sz-.17,.12,Math.min(6.3,h*.45),.13,lit,{em:1.45});
 }
 if(seed%4===2&&w>7){
  m.box(x+w*.55,base+2.8,z-1.06,w*.42,.23,1.14,lit,{em:.72});
  m.box(x+w*.55,base+2.85,z-1.10,w*.42,.055,.10,'#fff2d5',{em:1.65});
 }
}
function trunk(m,x,z,size=1){
 const y=terrain(x,z)+.025,c=['#2f4940','#465f40','#4d6246','#344c46','#5a6b43','#4f6952'];
 const rnd=seeded(Math.round(Math.abs(x*9631+z*4107)));
 oval(m,x,y+1.40*size,z,.15*size,1.41*size,.142*size,'#64594c',{rows:5,sides:8});
 for(let i=0;i<6;i++){
  const a=i*1.045,dx=Math.cos(a)*.71*size,dz=Math.sin(a)*.67*size,j=rnd();
  oval(m,x+dx,y+(2.42+j*.65)*size,z+dz,(.62+j*.18)*size,(.51+j*.31)*size,(.69+j*.12)*size,c[i],{rows:3,sides:8,em:.11});
 }
 oval(m,x,y+3.18*size,z,.69*size,.54*size,.76*size,c[4],{rows:4,sides:8,em:.13});
}
function lamp(m,x,z,right=1){
 const y=terrain(x,z)+.026;
 m.box(x-.08,y,z-.08,.16,5.8,.16,'#74869a',{em:.27});
 m.box(right<0?x-1.55:x,y+5.49,z-.085,1.55,.13,.17,'#849aae',{em:.40});
 m.box(x+right*1.4-.17,y+5.45,z-.17,.37,.15,.34,'#fff1c2',{em:1.9});
 m.ground(x-1.6,z-1.5,3.2,2.9,'#99a3a2',{kind:4,em:.17},.104);
}
export const SIGNALS=[
 {x:-11.55,z:-10.4,axis:'ns',face:0},{x:11.56,z:10.5,axis:'ns',face:Math.PI},
 {x:11.35,z:-10.25,axis:'ew',face:Math.PI/2},{x:-11.36,z:10.36,axis:'ew',face:-Math.PI/2},
];
export function buildCityMesh(){
 const m=new Mesh();
 m.land(-264,-226,480,481,'#5b6881',{tile:12},-.08,10);
 for(const [i,r] of ROADS.entries()){
  const p=r.kind==='walk',ax=r.axis==='z',side=p?1:3.2;
  m.land(r.x-(ax?side:0),r.z-(ax?0:side),r.w+(ax?2*side:0),r.d+(ax?0:2*side),'#95a9ad',{tile:9+i%4,em:.18},.013,7);
  m.land(r.x,r.z,r.w,r.d,p?'#a3b2bf':'#929ba8',{tile:p?10:46,kind:p?0:2,em:p?.21:.06},.031+i*.001,7);
  if(p)continue;
  const a=ax?r.z:r.x,end=a+(ax?r.d:r.w),center=ax?r.x+r.w*.5:r.z+r.d*.5;
  for(let by=a;by<end-2;by+=7){
   if(r.kind==='main'&&by>-18&&by<18)continue;
   if(ax)m.ground(center-.053,by,.106,2.8,'#cad6d3',{em:.37},.083);
   else m.ground(by,center-.053,2.8,.106,'#cad6d3',{em:.37},.083);
  }
 }
 for(const p of PLAZAS)m.land(p.x,p.z,p.w,p.d,p.id==='park'?'#a3a8a5':'#b1b9bf',{tile:p.id==='park'?11:10,kind:9,em:.23},.065,5);
 for(const [x,z] of [[19,-14],[27,-18],[-20,11],[-18,-10],[18,12],[3,15],[45,10]]){
  m.ground(x,z,.84,.51,'#a7a69f',{tile:50},.122);
  m.box(x-.02,terrain(x,z)+.094,z-.02,.88,.026,.55,'#414b50',{kind:5});
 }
 for(const [x,z,axis] of [[12,-34,'z'],[12,12,'z'],[-10,-34,'z'],[-10,12,'z'],[15,-9,'x'],[-38,-9,'x'],[15,9,'x'],[-38,9,'x']]){
  // Short curb runs leave open crossing approaches.
  if(axis==='z'){
   m.box(x,.030,z,.15,.105,10,'#a6a7a5');
   m.ground(x+.24,z,.35,10,'#cd9c45',{tile:50},.137);
  }else{
   m.box(x,.030,z,10,.105,.15,'#a6a7a5');
   m.ground(x,z+.23,10,.35,'#cd9c45',{tile:50},.137);
  }
 }
 for(const [x,z] of [[24,-16],[26,-16],[28,-16],[-15,12],[-17,12],[16,11],[18,11],[-19,-12]]){
  oval(m,x,.39,z,.081,.35,.081,'#788590',{rows:6,sides:8,kind:5});
  oval(m,x,.611,z,.086,.044,.086,'#d3c29e',{rows:3,sides:7,em:.64});
 }
 for(const z of [-13.7,10.4])stripes(m,0,z,'x');for(const x of [-14,10.7])stripes(m,x,0,'z',18.5);
 diagonal(m,-13,-10,13,10);diagonal(m,13,-10,-13,10);
 for(const [x,z,wide,axis] of [[0,-17,18,'x'],[0,17,18,'x'],[-17,0,17,'z'],[17,0,17,'z']]){
  if(axis==='x')m.ground(x-wide/2,z,wide,.14,'#e5ded8',{em:.27},.117);
  else m.ground(x,z-wide/2,.14,wide,'#e5ded8',{em:.27},.117);
 }
 for(const b of DISTRICT.buildings)geometry(m,b);
 for(const b of DISTRICT.distant)geometry(m,b,true);
 for(const [x,z] of [[17,-27],[30,-29],[37,-24],[27,-15],[-111,87],[-107,101],[-96,88],[-91,100],[-36,83],[-24,85],[-26,97],[65,19],[93,19]])trunk(m,x,z,1.3);
 for(let k=-139;k<=112;k+=19){
  if(Math.abs(k)>16){lamp(m,k,-10.5,-1);lamp(m,k,10.6,1)}
  if(k>-105){lamp(m,-11.7,k,1);lamp(m,11.9,k,-1)}
  if(k< -16){lamp(m,k,25.12,1);lamp(m,k,76.8,1)}
 }
 for(const l of SIGNALS){
  m.box(l.x-.097,0,l.z-.097,.194,5.0,.194,'#7489a3',{em:.17});
  m.box(l.x-.26,4.13,l.z-.24,.56,.98,.52,'#293c54',{em:.28});
  m.box(l.x-.22,1.87,l.z-.18,.47,.44,.39,'#30405b',{em:.24});
 }
 // The Center Street portal and station are scenic landmarks, not blockers.
 const arch=(x,z,wide,board,hex)=>{
  const y=terrain(x,z);
  for(const side of [-1,1]){
   m.box(x+side*wide/2-.16,y,z-.17,.32,4.7,.34,'#6d8398',{em:.48});
   m.box(x+side*wide/2-.085,y+.8,z-.23,.17,3.9,.09,hex,{em:1.6});
  }
  m.box(x-wide*.51,y+4.3,z-.26,wide*1.02,1.19,.52,'#7590a9',{em:.43});
  m.wallZ(x-wide*.49,z-.28,y+4.38,wide*.98,1.0,board,1.55);
  m.wallZ(x-wide*.49,z+.284,y+4.38,wide*.98,1.0,board,1.39,0,true);
 };
 arch(-29,28.95,11.6,32,'#ec99c8');arch(-80,74,11.1,34,'#9be4df');
 const h=terrain(26,-23);
 m.box(25.4,h,-23.75,1.2,.6,1.3,'#718da1',{em:.30});
 m.box(25.68,h+.6,-23.51,.49,.79,.66,'#a3897f',{em:.38});
 m.box(25.73,h+1.23,-23.97,.40,.40,.46,'#b89b86',{em:.46});
 m.box(25.73,h+.68,-22.89,.12,.43,.15,'#ac9283',{em:.43});
 // Elevated rail line creates a low-lit corridor on the east side.
 for(let z=-105;z<141;z+=18){
  m.box(70.7,0,z,.59,6.0,.71,'#7c8998',{em:.20});
  m.box(80.7,0,z,.59,6.0,.71,'#8391a0',{em:.20});
  m.box(70.25,5.6,z-.37,11.35,1.29,.86,'#7f8b93',{em:.22});
  m.box(75.28,5.26,z+5,1.2,.093,.32,'#ffd8a3',{em:1.6});
 }
 m.box(69,5.83,-117,14.1,1.3,270,'#5190a2',{em:.29});
 m.box(68.92,7.01,-117,.22,.69,270,'#b1c2cc',{em:.54});
 m.box(82.8,7.01,-117,.22,.69,270,'#a6bdcd',{em:.48});
 for(const [x,z] of [[25,-27],[-20,25],[-57,32],[-118,68],[75,19]]){
  const y=terrain(x,z);
  m.box(x,y,z,1.17,2.12,.57,'#a288a8',{em:.44});
  m.wallZ(x+.08,z-.006,y+.35,1.0,1.58,27,1.05);
  m.box(x+.12,y+.3,z-.015,.86,.06,.078,'#fff1d6',{em:1.35});
 }
 return m;
}

const LOOKS=[
 // Individually designed silhouettes and garments. No real person is represented.
 {cut:'coat',top:'#617786',inner:'#bcb6a8',pants:'#53535b',shoe:'#504740',trim:'#858381',skin:'#d7aa8d',hair:'#302a2a',hairline:'side',build:1.03,bottom:.66},
 {cut:'suit',top:'#455367',inner:'#e7ded2',pants:'#424d60',shoe:'#46464a',trim:'#8796a9',skin:'#c6967e',hair:'#362c30',hairline:'crop',build:.97,bottom:.82},
 {cut:'hoodie',top:'#ae6766',inner:'#ce8b82',pants:'#566278',shoe:'#d9d5c0',trim:'#dda092',skin:'#e1b5a0',hair:'#4d3430',hairline:'fringe',build:1.04,bottom:.87},
 {cut:'trench',top:'#b09d83',inner:'#77695d',pants:'#625e56',shoe:'#51463c',trim:'#d4bfa7',skin:'#ce9c82',hair:'#3b2929',hairline:'bob',build:.86,bottom:.65},
 {cut:'denim',top:'#7590a5',inner:'#dcc4a2',pants:'#454f61',shoe:'#c3b9a9',trim:'#97a5a9',skin:'#b98773',hair:'#3a332f',hairline:'tail',build:.95,bottom:.86},
 {cut:'puffer',top:'#c1ac9e',inner:'#9d756d',pants:'#625360',shoe:'#685255',trim:'#a59790',skin:'#dfad8c',hair:'#453836',hairline:'tie',build:1.10,bottom:.84},
 {cut:'knit',top:'#9a8875',inner:'#d2c6af',pants:'#797868',shoe:'#574f45',trim:'#b5a598',skin:'#bd917a',hair:'#696361',hairline:'wave',build:1.01,bottom:.89},
 {cut:'cardigan',top:'#809485',inner:'#d4b0a2',pants:'#56565b',shoe:'#bcb6ae',trim:'#aebdaa',skin:'#e2b3a1',hair:'#5a423b',hairline:'bob',build:.89,bottom:.91},
];
const FIBER={coat:56,suit:54,hoodie:54,trench:54,denim:53,puffer:55,knit:54,cardigan:54};

// Rings with a continuous cloth surface. All vertices on a limb carry the
// same part ID, so the renderer bends the sleeve or trouser at the joint.
function tailored(m,guide,sides,c,{tile=0,kind=0,em=.12,grain=0,style=0}={}){
 const pts=[],ns=[],height=guide.at(-1)[0]-guide[0][0];
 for(let j=0;j<guide.length;j++){
  const [y,rx,rz,x=0,z=0,front=0]=guide[j],t=(y-guide[0][0])/height;
  const lower=guide[Math.max(0,j-1)],upper=guide[Math.min(guide.length-1,j+1)],dy=upper[0]-lower[0]||1;
  const slopeX=(upper[1]-lower[1])/dy,slopeZ=(upper[2]-lower[2])/dy;
  for(let i=0;i<sides;i++){
   const a=Math.PI*2*i/sides,s=Math.sin(a),k=Math.cos(a),wrinkle=1+grain*Math.sin(a*5+t*21+style*.8)*Math.sin(Math.PI*t);
   pts.push([x+s*rx*wrinkle,y,z+k*rz*wrinkle+front*Math.max(0,k)**4]);
   ns.push(unit(s,-s*s*slopeX-k*k*slopeZ,k));
  }
 }
 for(let j=0;j<guide.length-1;j++){
  const v=(guide[j][0]-guide[0][0])/height,w=(guide[j+1][0]-guide[0][0])/height;
  for(let i=0;i<sides;i++){
   const a=j*sides+i,b=j*sides+(i+1)%sides,c0=b+sides,d=a+sides,n=ns[a];
   const u=i/sides,ux=(i+1)/sides,shade=.89+.083*n[1]+.055*n[2]-.034*n[0];
   m.quad(pts[a],pts[b],pts[c0],pts[d],c,{em,kind,shade,tile,normals:[n,ns[b],ns[c0],ns[d]],uv:[[u,1-v],[ux,1-v],[ux,1-w],[u,1-w]]});
  }
 }
}
function ribbon(m,a,b,thickness,c,{em=.14,kind=0}={}){
 const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,x=-dy*thickness/len/2,y=dx*thickness/len/2;
 m.quad([a[0]+x,a[1]+y,a[2]],[a[0]-x,a[1]-y,a[2]],[b[0]-x,b[1]-y,b[2]],[b[0]+x,b[1]+y,b[2]],c,{em,kind});
}
function head(m,l,detail,j){
 const n=detail?16:7,f=j===2||j===3||j===7?.94:1;
 const skull=[
  [1.404,.041,.057,0,.011,.013],[1.422,.065*f,.064,0,.016,.019],[1.454,.082*f,.077,0,.012,.021],
  [1.482,.091*f,.085,0,.011,.020],[1.512,.092*f,.087,0,.010,.010],[1.541,.090*f,.088,0,.003,.020],
  [1.574,.090*f,.084,0,.002,.016],[1.608,.078*f,.073,0,-.009,.013],[1.638,.046,.048,0,-.014,.003],[1.650,.006,.010,0,-.020,0],
 ];
 tailored(m,detail?skull:skull.filter((_,i)=>i%2===0||i===9),n,l.skin,{tile:detail?57:0,em:.23,style:j});
 const hairline=(angle)=>{
  const s=Math.sin(angle),f=Math.cos(angle);
  const rear=Math.max(0,-f),front=Math.max(0,f);
  switch(l.hairline){
   case 'crop':return 1.474+.109*front+.007*rear;
   case 'fringe':return 1.46+.074*front-.014*Math.sin(s*4.4)*front;
   case 'bob':return 1.418+.162*front**3.25;
   case 'tail':return 1.433+.149*front**2;
   case 'tie':return 1.446+.148*front;
   case 'wave':return 1.444+.115*front+.014*Math.sin(s*4)*front;
   default:return 1.462+.111*front+.024*s*front;
  }
 };
 const points=[],hr=detail?7:4;
 for(let row=0;row<=hr;row++){
  const t=row/hr,shape=Math.cos(t*Math.PI*.5);
  for(let i=0;i<n;i++){
   const angle=i*2*Math.PI/n,s=Math.sin(angle),c=Math.cos(angle),line=hairline(angle);
   const sweep=l.hairline==='side'?(t*.017):l.hairline==='wave'?Math.sin(i*2.4)*.0045*(1-t):0;
   const peak=1.672+(l.hairline==='wave'?.021:l.hairline==='fringe'?.016:.007);
   const side=l.hairline==='bob'?(1.08+.08*(1-t)):1.04;
   const fullness=shape*(1+.29*t);
   points.push([s*.108*f*fullness*side+sweep,line+(peak-line)*Math.sin(t*Math.PI*.5),c*(c>0?.128:.103)*fullness-.010]);
  }
 }
 for(let row=0;row<hr;row++)for(let i=0;i<n;i++){
  const a=row*n+i,b=row*n+(i+1)%n,u=i/n,v=1-row/hr,k=1-(row+1)/hr;
  m.quad(points[a],points[b],points[b+n],points[a+n],l.hair,{tile:detail?58:0,em:.13,shade:.88+.14*row/hr+.06*Math.sin(.4+i*.71),uv:[[u,v],[(i+1)/n,v],[(i+1)/n,k],[u,k]]});
 }
 const ovalDetail=(x,y,z,rx,ry,rz,c,opts={})=>oval(m,x,y,z,rx,ry,rz,c,{sides:detail?8:6,rows:detail?4:3,em:.19,...opts});
 if(l.hairline==='tail'||l.hairline==='tie'){
  const tie=l.hairline==='tie';
  ovalDetail(0,tie?1.58:1.52,-.108,.047,.046,.036,l.hair);
  ovalDetail(-.029,tie?1.51:1.441,-.131,.042,tie?.096:.119,.043,l.hair);
  if(detail)ovalDetail(0,tie?1.58:1.52,-.134,.036,.016,.025,'#875a60');
 }
 if(l.hairline!=='bob')for(const s of [-1,1]){
  ovalDetail(s*.086*f,1.484,.006,.019,.034,.026,l.skin);
  if(detail)ovalDetail(s*.098*f,1.483,.023,.008,.019,.009,'#8b6057',{rows:3,sides:6});
 }
 if(!detail)return;
 for(const s of [-1,1]){
  const x=s*.036*f;
  ovalDetail(x,1.523,.094,.026,.007,.012,'#80645d');
  ovalDetail(x,1.524,.104,.020,.0047,.0075,'#e2d1c5',{rows:3,sides:8,em:.20});
  ovalDetail(x+s*.003,1.524,.111,.007,.0051,.0031,'#554747',{rows:3,sides:8,em:.17});
  ovalDetail(x+s*.004,1.525,.113,.0032,.0033,.0017,'#2d262a',{rows:2,sides:6,em:.16});
  ribbon(m,[s*.018,1.542,.110],[s*.058*f,1.544,.092],.0045,l.hair,{em:.16});
 }
 ovalDetail(0,1.505,.104,.016,.026,.013,l.skin);
 ovalDetail(0,1.483,.119,.023,.012,.015,l.skin,{em:.23});
 ovalDetail(0,1.456,.111,.024,.0053,.007,'#a16e62',{sides:9,rows:3});
 ovalDetail(0,1.450,.108,.019,.0032,.006,'#c38b79',{rows:3});
 if(j===6)for(const s of [-1,1]){
  const x=s*.035;
  const G=(y,z)=>[x,y,z];
  ribbon(m,[x-.02,1.534,.116],[x+.02,1.534,.116],.003,'#5a5e64');
  ribbon(m,[x-.018,1.516,.114],[x+.018,1.516,.114],.0025,'#58646c');
  ribbon(m,G(1.533,.116),G(1.533,.118),.002,'#4e5057');
 }
}
export function pedestrianMesh(close=true,style=0){
 const m=new Mesh(),j=style%PEDESTRIAN_LOOKS,l=LOOKS[j],b=l.build,n=close?12:5,legKind=.403,shoeKind=.415,armKind=.38;
 const wr=FIBER[l.cut],opts={tile:close?wr:0,em:.22,grain:close?.046:0,style:j};
 const strip=(rings,sides,c,o={})=>tailored(m,rings,sides,c,{...opts,...o});
 const shape=(x,y,z,rx,ry,rz,c,o={})=>oval(m,x,y,z,rx,ry,rz,c,{sides:close?8:5,rows:close?4:2,em:.18,...o});
 const torso=[
  [l.bottom,.193*b,.121,0,-.004],[l.bottom+.034,.208*b,.137],[.870,.192*b,.142],[.981,.175*b,.135],
  [1.075,.198*b,.147],[1.151,.233*b,.141],[1.231,.214*b,.123],[1.279,.154*b,.105],[1.342,.076,.072,0,.004],
 ].filter((v,i,a)=>!i||v[0]>a[i-1][0]+.008);
 strip(close?torso:torso.filter((_,i,a)=>i%2===0||i===a.length-1),n,l.top);
 strip([[1.284,.068,.055],[1.382,.061,.058,0,-.001],[1.434,.046,.051,0,.011]],close?10:5,l.skin,{tile:close?57:0,em:.20,grain:0});
 head(m,l,close,j);

 for(const s of [-1,1]){
  const L=v=>s*v;
  const arm=[
   [.817,.036,.043,L(.230*b),.018],[.857,.055,.050,L(.243*b),.018],[.961,.063,.061,L(.245*b),.012],
   [1.017,.068,.070,L(.236*b),.002],[1.12,.080,.081,L(.225*b),-.003],[1.200,.084,.079,L(.204*b),-.001],[1.250,.048,.047,L(.184*b),-.008],
  ];
  strip(close?arm:arm.filter((_,i)=>i%2===0),n,l.top,{kind:armKind});
  shape(L(.230*b),.795,.025,.035,.050,.039,l.skin,{kind:armKind,em:.22});
  if(close){
   shape(L(.208*b),.792,.049,.015,.026,.019,l.skin,{kind:armKind,sides:6,rows:3});
   strip([[.821,.037,.041,L(.232*b),.017],[.846,.050,.051,L(.238*b),.017]],8,l.trim,{kind:armKind});
  }
  const wide=j===2||j===3||j===6?.011:0;
  const leg=[
   [.116,.053+wide,.070,L(.107*b),-.014],[.186,.056+wide,.066,L(.108*b),-.020],
   [.303,.070+wide,.074,L(.111*b),-.019],[.416,.067+wide,.080,L(.111*b),.001],
   [.492,.073+wide,.079,L(.108*b),.011],[.578,.078+wide,.087,L(.107*b),.002],
   [.699,.087+wide,.103,L(.108*b),-.010],[.850,Math.min(.101,.102*b),.118,L(.110*b),-.008],
  ];
  strip(close?leg:leg.filter((_,i,a)=>i%2===0||i===a.length-1),close?11:5,l.pants,{kind:legKind,tile:close?53:0,grain:close?.075:0});
  const shoe=[
   [.020,.077,.122,L(.106*b),.047],[.047,.077,.125,L(.106*b),.049],[.075,.071,.119,L(.106*b),.046],
   [.119,.059,.086,L(.106*b),.018],[.151,.053,.059,L(.106*b),-.012],[.161,.043,.051,L(.106*b),-.012],
  ];
  strip(close?shoe:shoe.filter((_,i,a)=>i%2===0||i===a.length-1),close?10:5,l.shoe,{kind:shoeKind,tile:0,grain:0});
  if(close){
   strip(shoe.slice(0,2),10,j%2?'#726d65':'#a0998d',{kind:shoeKind,tile:0,grain:0});
   for(let k=0;k<3;k++)ribbon(m,[L(.106*b)-.025,.119-k*.011,.066+k*.022],[L(.106*b)+.025,.119-k*.011,.066+k*.022],.003,l.trim,{kind:shoeKind});
  }
 }
 if(!close)return m;
 if(l.cut==='hoodie'){
  shape(0,1.253,-.126,.141,.125,.081,l.top,{rows:7,sides:11});
  for(const s of [-1,1])ribbon(m,[s*.041,1.292,.080],[s*.031,1.091,.153],.006,'#e3cbbc');
 }else if(l.cut==='suit'||l.cut==='trench'||l.cut==='coat'){
  const D=l.cut==='suit'?.20:.23;
  m.quad([-.066,1.318,.064],[.066,1.318,.064],[.044,1.005,.159],[-.041,1.005,.159],l.inner,{em:.22});
  for(const s of [-1,1]){
   const a=[s*.083,1.308,.073],m0=[s*.127*b,1.174,.140],end=[s*.024,1.049,.160],in0=[s*.045,1.209,.144];
   m.quad(a,m0,end,in0,l.trim,{tile:wr,em:.11});
   ribbon(m,[s*.100,.982,.125],[s*D*b,.963,.085],.010,l.trim);
  }
  if(l.cut==='suit')m.quad([-.018,1.272,.103],[.018,1.272,.103],[.020,1.108,.166],[-.019,1.106,.166],'#8b514a',{em:.18});
 }else{
  strip([[1.275,.105,.077],[1.317,.075,.068]],10,l.trim,{tile:wr});
 }
 if(l.cut==='puffer'||l.cut==='hoodie'||l.cut==='denim'||l.cut==='cardigan'){
  ribbon(m,[0,1.322,.071],[0,1.180,.148],.007,l.trim);
  ribbon(m,[0,1.181,.148],[0,.979,.142],.007,l.trim);
  ribbon(m,[0,.979,.142],[0,l.bottom+.05,.136],.007,l.trim);
  if(j===4||j===7)for(const s of [-1,1])ribbon(m,[s*.045,1.156,.143],[s*.124,1.128,.118],.011,l.trim);
 }
 if(j===0||j===3||j===7){
  for(let k=0;k<4;k++)shape(j===3?.036:.012,1.135-k*.098,.150,.012,.012,.006,'#a29685',{sides:6,rows:2,em:.20});
 }
 if(j===3||j===5){
  shape(0,1.300,.013,.096,.044,.087,l.inner,{sides:12,rows:4});
  shape(-.027,1.230,.108,.048,.101,.021,l.inner,{sides:9,rows:6,em:.22});
  ribbon(m,[-.049,1.286,.077],[-.014,1.155,.152],.019,l.trim,{em:.21});
 }
 if([2,4,6].includes(j)){
  shape(0,1.04,-.181,.147,.209,.093,j===6?'#6e6558':'#414850',{sides:10,rows:6});
  for(const s of [-1,1])ribbon(m,[s*.115,1.279,.076],[s*.136,1.071,.121],.025,'#4e5559');
 }else if(j===1||j===3||j===7){
  ribbon(m,[.141,1.255,.084],[-.165,.920,.119],.030,'#6d564c');
  shape(-.206,.895,.091,.065,.118,.085,'#745d50',{sides:10,rows:5});
  ribbon(m,[-.246,.930,.155],[-.161,.930,.163],.009,'#b6a18a');
 }
 return m;
}
// Independently sculpted silhouettes. Longitudinal control sections contain
// position, half-width, sill height, shoulder height and bonnet crown.
const CAR_SECTIONS=[
 {length:4.66,wheel:[-1.36,1.31],body:[
  [-1,.68,.385,.644,.065],[-.979,.793,.321,.693,.091],[-.907,.894,.275,.762,.112],
  [-.74,.937,.257,.817,.113],[-.53,.941,.259,.842,.094],[-.10,.926,.269,.830,.094],
  [.42,.933,.266,.829,.106],[.68,.933,.272,.792,.118],[.88,.875,.288,.733,.101],[.966,.791,.321,.681,.085],[1,.639,.380,.622,.060]],
  roof:[[-.709,.744,.022],[-.650,.758,.158],[-.42,.759,.491],[-.285,.752,.575],[.025,.746,.590],[.231,.734,.529],[.434,.740,.340],[.578,.750,.025]],
  rearGlass:-.398,frontGlass:.25,doorMid:-.135,roofEnd:.578,roofStart:-.709},
 {length:5.53,wheel:[-1.66,1.51],body:[
  [-1,.735,.378,.772,.105],[-.97,.878,.333,.859,.100],[-.878,.957,.295,.885,.104],
  [-.64,.968,.273,.906,.093],[-.21,.964,.274,.908,.090],[.38,.961,.286,.930,.093],
  [.63,.951,.294,.898,.114],[.86,.912,.309,.817,.098],[.966,.836,.348,.743,.075],[1,.708,.401,.678,.064]],
  roof:[[-.905,.792,.066],[-.867,.805,.596],[-.78,.808,.891],[-.48,.806,.949],[.047,.796,.957],[.295,.785,.908],[.453,.758,.723],[.650,.766,.041]],
  rearGlass:-.80,frontGlass:.34,doorMid:.14,roofEnd:.650,roofStart:-.905},
 {length:4.72,wheel:[-1.38,1.29],body:[
  [-1,.685,.374,.688,.071],[-.964,.813,.329,.736,.094],[-.88,.909,.283,.791,.102],
  [-.68,.938,.265,.827,.108],[-.18,.938,.257,.849,.102],[.43,.932,.266,.835,.107],
  [.70,.928,.275,.814,.109],[.877,.887,.288,.778,.097],[.964,.794,.324,.701,.082],[1,.658,.376,.643,.066]],
  roof:[[-.763,.743,.024],[-.672,.758,.221],[-.505,.759,.499],[-.342,.754,.595],[-.023,.754,.619],[.277,.742,.577],[.459,.749,.310],[.585,.756,.027]],
  rearGlass:-.460,frontGlass:.28,doorMid:-.085,roofEnd:.585,roofStart:-.763},
];
const COAT_PAINT={kind:5,em:.08}, WINDOW={kind:6,tile:47,em:.09}, ALLOY={kind:5.23,em:.10};
const WHEEL_CENTER=.319;
export const CAR_RIDE_HEIGHT=.055;
const autoClamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mixAuto=(a,b,t)=>a+(b-a)*t;

// A bounded monotone Hermite spline avoids straight bands and does not
// overshoot the width and roof control points.
function autoCurve(keys){
 return z=>{
  const hi=keys.findIndex(a=>a[0]>=z);
  if(hi<=0)return (hi===0?keys[0]:keys.at(-1)).slice(1);
  const a=keys[hi-1],b=keys[hi],p=keys[Math.max(0,hi-2)],q=keys[Math.min(keys.length-1,hi+1)];
  const d=b[0]-a[0],t=(z-a[0])/d,t2=t*t,t3=t*t2;
  return a.slice(1).map((v,j)=>{
   const k=j+1,delta=b[k]-v,old=v-p[k],next=q[k]-b[k];
   const m0=old*delta<=0?0:(b[k]-p[k])*d/(b[0]-p[0]);
   const m1=next*delta<=0?0:(q[k]-v)*d/(q[0]-a[0]);
   return autoClamp((2*t3-3*t2+1)*v+(t3-2*t2+t)*m0+(-2*t3+3*t2)*b[k]+(t3-t2)*m1,Math.min(v,b[k]),Math.max(v,b[k]));
  });
 };
}
function sampleGrid(from,to,count,points=[]){
 const z=Array.from({length:count+1},(_,i)=>mixAuto(from,to,i/count)).concat(points);
 return [...new Set(z.filter(v=>v>=from&&v<=to).map(v=>Math.round(v*100000)/100000))].sort((a,b)=>a-b);
}
function crossOf(a,b,sign){
 return unit((a[1]*b[2]-a[2]*b[1])*sign,(a[2]*b[0]-a[0]*b[2])*sign,(a[0]*b[1]-a[1]*b[0])*sign);
}
function autoPatch(m,rows,columns,surface,material,sign=1,edgeNormal){
 const nodes=[],normals=[],last=columns.length;
 for(const z of rows)for(const t of columns){
  const p=surface(z,t);nodes.push(p);
  const t0=Math.max(columns[0],t-.0006),t1=Math.min(columns.at(-1),t+.0006);
  const z0=Math.max(rows[0],z-.0007),z1=Math.min(rows.at(-1),z+.0007);
  const a=surface(z,t0),b=surface(z,t1),c=surface(z0,t),d=surface(z1,t);
  const n=crossOf(b.map((v,i)=>v-a[i]),d.map((v,i)=>v-c[i]),sign);
  normals.push(edgeNormal?.(z,t)??n);
 }
 for(let j=0;j<rows.length-1;j++)for(let i=0;i<last-1;i++){
  const a=j*last+i,b=a+1,c=b+last,d=a+last,ns=[normals[a],normals[b],normals[c],normals[d]];
  const v=material((rows[j]+rows[j+1])*.5,(columns[i]+columns[i+1])*.5);
  const c0=v.c??'#edeaec';
  const u0=(columns[i]-columns[0])/(columns.at(-1)-columns[0]),u1=(columns[i+1]-columns[0])/(columns.at(-1)-columns[0]);
  const z0=(rows[j]-rows[0])/(rows.at(-1)-rows[0]),z1=(rows[j+1]-rows[0])/(rows.at(-1)-rows[0]);
  m.quad(nodes[a],nodes[b],nodes[c],nodes[d],c0,{...v,normals:ns,shade:v.shade??.93,uv:[[u0,z0],[u1,z0],[u1,z1],[u0,z1]]});
 }
}
function roundedWheel(m,x,z,s,close){
 const n=close?22:12;
 // Cross-section from inboard bead to outboard bead, the rubber shoulder and sidewall stay round.
 const section=[[-.126,.229],[-.133,.287],[-.125,.314],[-.092,.333],[-.047,.342],[.052,.342],[.089,.334],[.119,.316],[.135,.279],[.138,.228]];
 const rings=close?section:section.filter((_,i)=>[0,2,4,5,7,9].includes(i));
 const point=(a,ring)=>{
  const [w,r]=rings[ring];
  return [x+w*s,WHEEL_CENTER+Math.cos(a)*r,z+Math.sin(a)*r];
 };
 for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
  const a=j*2*Math.PI/n,b=(j+1)*2*Math.PI/n;
  const pts=[point(a,k),point(b,k),point(b,k+1),point(a,k+1)];
  const dir=Math.sin(((k+.5)/(rings.length-1)-.5)*Math.PI);
  const make=v=>unit(s*dir,.75*Math.cos(v),.75*Math.sin(v));
  m.quad(...pts,rings[k][1]===.342&&rings[k+1][1]===.342?'#24282d':'#262a2f',{em:.095,kind:5.42,normals:[make(a),make(b),make(b),make(a)]});
 }
 const rim=(r,a,d)=>[x+s*d,WHEEL_CENTER+Math.cos(a)*r,z+Math.sin(a)*r];
 for(let j=0;j<n;j++){
  const a=j*2*Math.PI/n,b=(j+1)*2*Math.PI/n;
  const out=(r,d)=>[rim(r,a,d),rim(r,b,d)];
  const [A,B]=out(.230,.139),[C,D]=out(.199,.128),[E,F]=out(.177,.121),[G,H]=out(.059,.116);
  const orient={...ALLOY,normals:[[s,0,0]]};
  m.quad(A,B,D,C,'#565c64',orient);
  m.quad(C,D,F,E,'#b5bdc1',orient);
  m.quad(E,F,H,G,'#373d43',{kind:5.42});
  m.quad(G,H,rim(0,0,.122),rim(0,0,.122),'#8a929b',orient);
 }
 const spoke=(r,angle,offset,x0)=>[x+s*x0,WHEEL_CENTER+Math.cos(angle)*r-Math.sin(angle)*offset,z+Math.sin(angle)*r+Math.cos(angle)*offset];
 for(let i=0;i<(close?8:5);i++){
  const a=i*2*Math.PI/(close?8:5);
  const path=[spoke(.046,a,-.016,.135),spoke(.177,a+.075,-.010,.144),spoke(.179,a+.075,.011,.144),spoke(.046,a,.016,.135)];
  m.quad(...path,'#919ca8',{...ALLOY,normals:[[s,0,0]]});
 }
}
function carBody(van,close,taxi,hazards){
 const m=new Mesh(),v=CAR_SECTIONS[van?1:taxi?2:0],Z=v.length/2,paint='#edeae5';
 const curve=autoCurve(v.body),canopy=autoCurve(v.roof),archRadius=.426;
 const wheelT=v.wheel.map(z=>z/Z);
 const special=v.body.map(k=>k[0]);
 for(const z of wheelT)for(const a of (close?[-1,-.97,-.88,-.7,-.46,0,.46,.7,.88,.97,1]:[-1,-.86,-.55,0,.55,.86,1]))special.push(z+a*archRadius/Z);
 const shellZ=sampleGrid(-1,1,close?41:15,special),ss=sampleGrid(0,1,close?5:3);
 const bodyCoat={...COAT_PAINT,c:paint};
 const wrap=(z,u)=>z*Z-Math.sign(z)*.238*Math.abs(z)**8*Math.abs(u)**2.25;
 const shoulderNormal=(z,s)=>unit(s*.78,.65,(z<0?-1:1)*Math.abs(z)**5*.61);
 const apron=(z,s,ev)=>{
  const [width,bottom,shoulder]=curve(z);
  let floor=bottom;
  for(const a of wheelT){
   const r=(z-a)*Z/archRadius;
   if(Math.abs(r)<1)floor=Math.max(floor,bottom+(WHEEL_CENTER+.408-bottom)*Math.sqrt(Math.max(0,1-r*r)));
  }
  const y=mixAuto(floor,shoulder,ev),t=(y-bottom)/(shoulder-bottom);
  const sideWidth=width*(.895+.111*Math.sin(t*Math.PI*.92)-.037*t*t);
  return [s*sideWidth,y,wrap(z,s*.95)];
 };
 const top=(z,u)=>{
  const [width,,shoulder,crown]=curve(z);
  const sideWidth=width*(.895+.111*Math.sin(Math.PI*.92)-.037);
  const y=shoulder+crown*Math.max(0,1-u*u)**.57;
  return [sideWidth*u,y,wrap(z,Math.sign(u)*.95*Math.abs(u))];
 };
 // The cap follows the exact side and bonnet edges, including the tucked corners.
 const cap=(direction,h,t)=>{
  const side=apron(direction,1,h),edge=top(direction,1),a=top(direction,t);
  return [side[0]*t,side[1]+(a[1]-edge[1])*h,a[2]+direction*.046*Math.sin(h*Math.PI)*(1-t*t)];
 };
 if(hazards){
  for(const d of [-1,1])for(const s of [-1,1]){
   const lamp=(u,h)=>{
    const p=u<=1?cap(d,h,u*s):apron(d*(2-u),s,h);
    p[0]+=s*.023;p[2]+=d*.025;return p;
   };
   const nodes=[.81,.89,.96,1,1.052,1.08];
   for(let i=1;i<nodes.length;i++){
    const a=nodes[i-1],b=nodes[i],n=unit(s*.64,0,d);
    m.quad(lamp(a,.60),lamp(b,.60),lamp(b,.705),lamp(a,.705),'#ffb041',{kind:8,em:2.2,normals:[n]});
   }
  }
  return m;
 }
 for(const s of [-1,1])autoPatch(m,shellZ,ss,(z,t)=>apron(z,s,t),()=>bodyCoat,s,(z,t)=>t===1?shoulderNormal(z,s):null);
 const hoodU=sampleGrid(-1,1,close?12:6);
 autoPatch(m,shellZ,hoodU,top,()=>bodyCoat,-1,(z,t)=>Math.abs(t)===1?shoulderNormal(z,Math.sign(t)):null);
 for(const direction of [-1,1]){
  autoPatch(m,ss,hoodU,(h,t)=>cap(direction,h,t),h=>h<.16?{c:'#343a40',kind:5.42,em:.12}:bodyCoat,direction);
 }
 const {roofStart:r0,roofEnd:r1,rearGlass:g0,frontGlass:g1,doorMid:mid}=v;
 const zCab=sampleGrid(r0,r1,close?20:10,[g0,g1,mid-.021,mid+.021,r0+.039,r1-.045,g0-.022,g1+.022]);
 const layers=sampleGrid(-1,1,close?12:6,[-.925,-.65,-.57,.57,.65,.925]);
 const glassP=(z,t)=>{
  const [width,rise]=canopy(z),base=top(z,t*.89)[1]-.026;
  let x=t*width,y=base+rise*Math.max(0,1-Math.abs(t)**2.25)**.68;
  const lean=van?.032:.065;
  x*=1-lean*Math.max(0,rise-.31)/.55*Math.max(0,1-Math.abs(t)**3);
  return [x,y,z*Z+.052*Math.max(0,Math.abs(z)-.36)*Math.sign(z)*(1-t*t)];
 };
 autoPatch(m,zCab,layers,glassP,(z,t)=>{
  const t0=Math.abs(t),edge=t0>.925||z<r0+.039||z>r1-.045,wing=z<g0||z>g1;
  const pane=t0>.65&&t0<.926&&Math.abs(z-mid)>.021;
  if(!edge&&(wing||pane))return {...WINDOW,c:wing?'#637689':'#546879'};
  if(t0>.57&&(!edge&&!pane||t0>.907))return {c:'#414953',kind:5.42,em:.13};
  return bodyCoat;
 },-1);
 for(const s of [-1,1]){
  for(const z of v.wheel)roundedWheel(m,s*.826,z,s,close);
  for(const center of wheelT){
   const points=shellZ.filter(z=>Math.abs(z-center)*Z<archRadius+.012);
   const well={kind:5.42,em:.035,normals:[[s,0,0]]};
   for(let k=1;k<points.length;k++){
    const a=apron(points[k-1],s,0),b=apron(points[k],s,0);
    const inner=p=>[p[0]-s*.275,p[1]-.016,p[2]],base=p=>[p[0]-s*.275,.255,p[2]];
    m.quad(a,b,inner(b),inner(a),'#292e33',well);
    m.quad(inner(a),inner(b),base(b),base(a),'#272b30',well);
   }
  }
  if(close){
   // Body-coloured wheel opening lips follow the actual cut instead of
   // covering the tyres with an unbroken side panel.
   for(const z of wheelT){
    for(let k=0;k<22;k++){
     const q=u=>z+Math.cos(u)*archRadius/Z;
     const a=q((k+.1)*Math.PI/22),b=q((k+1.1)*Math.PI/22);
     const arc=(t,h)=>{const p=apron(t,s,h);p[0]+=s*.008;return p};
     m.quad(arc(a,0),arc(b,0),arc(b,.058),arc(a,.058),'#c5c2bf',{...COAT_PAINT,normals:[[s,0,0]]});
    }
   }
   const seam=(z,t)=>{const q=apron(z,s,t);q[0]+=s*.014;return q};
   for(const z of [mid-.34,mid+.026,g1+.12]){
    const low=z<-.4||z>.45?.29:.10,upper=.95;
    for(let k=0;k<8;k++){
     const a=mixAuto(low,upper,k/8),b=mixAuto(low,upper,(k+1)/8);
     m.quad(seam(z-.0019,a),seam(z+.0019,a),seam(z+.0019,b),seam(z-.0019,b),'#373e46',{kind:5.42,em:.12,normals:[[s,0,0]]});
    }
   }
   for(const z of [mid-.086,g1-.029]){
    const p=apron(z,s,.825);
    oval(m,p[0]+s*.013,p[1],p[2],.015,.019,.079,'#bec8cb',{rows:3,sides:10,kind:5.23,em:.11});
   }
   const [mx,my,mz]=glassP(g1+.055,s*.92);
   oval(m,mx+s*.047,my+.016,mz,.098,.043,.076,'#566271',{rows:4,sides:10,kind:5.42});
   oval(m,mx+s*.109,my+.044,mz+.021,.097,.040,.073,paint,{rows:5,sides:13,kind:5,em:.095});
  }
  for(const direction of [-1,1]){
   const line=[[.47,.77,.075],[.62,.79,.13],[.77,.80,.135],[.90,.82,.13],[1,.83,.12],[1.035,.838,.112],[1.073,.845,.103],[1.11,.86,.09],[1.19,.88,.035]];
   const lens=([u,height,thickness],f,offset)=>{
    const h=height+thickness*f;
    const p=u<=1?cap(direction,h,u*s):apron(direction*(2-u),s,h);
    p[0]+=s*offset*Math.min(1,u);p[2]+=direction*offset*Math.min(1,2-u);
    return p;
   };
   for(let j=0;j<line.length-1;j++){
    const a=line[j],b=line[j+1],n=unit(s*(j<4?.38:.85),0,direction*(j<4?1:.36));
    m.quad(lens(a,-1,.023),lens(b,-1,.023),lens(b,1,.023),lens(a,1,.023),direction>0?'#b1bcc4':'#802c38',{kind:8,em:.34,normals:[n]});
    m.quad(lens(a,.05,.029),lens(b,.05,.029),lens(b,.55,.029),lens(a,.55,.029),direction>0?'#fff4db':'#fb6372',{kind:8,em:direction>0?1.85:1.52,normals:[n]});
   }
  }
 }
 const face=(dir,u,h,depth=.022)=>{const p=cap(dir,h,u);p[2]+=dir*depth;return p};
 for(let j=0;j<10;j++){
  const a=-.54+j*.108,b=a+.108,d=(u)=>.24*Math.sqrt(Math.max(0,1-(u/.555)**2));
  m.quad(face(1,a,.52-d(a)),face(1,b,.52-d(b)),face(1,b,.55+d(b)),face(1,a,.55+d(a)),'#293039',{kind:5.42,em:.10,normals:[[0,0,1]]});
  if(close)for(let k=0;k<3;k++){
   const h=.40+k*.115,span=.50*Math.sqrt(1-((h-.535)/.24)**2),l=Math.max(a,-span),r=Math.min(b,span);
   if(l<r)m.quad(face(1,l,h,.028),face(1,r,h,.028),face(1,r,h+.017,.028),face(1,l,h+.017,.028),'#8a979f',ALLOY);
  }
 }
 for(const d of [-1,1]){
  const h=d>0?.27:.53;
  m.quad(face(d,-.23,h-.12,.034),face(d,.23,h-.12,.034),face(d,.23,h+.12,.034),face(d,-.23,h+.12,.034),'#c3d0ba',{em:.21,normals:[[0,0,d]]});
  m.quad(face(d,-.135,h,.038),face(d,.135,h,.038),face(d,.135,h+.023,.038),face(d,-.135,h+.023,.038),'#4a5348',{em:.14,normals:[[0,0,d]]});
 }
 if(taxi){
  const lamp=glassP(-.055,0)[1];
  oval(m,0,lamp+.035,-.10,.210,.072,.112,'#fff2b9',{rows:6,sides:16,kind:8,em:1.85});
  if(close)for(const s of [-1,1]){
   const zip=apron(v.doorMid-.04,s,.40);
   m.wallX(zip[0]+s*.010,zip[2]-.24,zip[1]-.068,.48,.193,49,.70,0,s>0);
  }
 }
 return m;
}
export const carMesh=(van=false,close=true,taxi=false)=>carBody(van,close,taxi,false);
export const carHazardMesh=(van,taxi)=>carBody(van,false,taxi,true);
export function damagedCarMesh(source,van,level){
 const m=new Mesh(),data=m.data=source.slice(),length=van?2.765:2.35,force=level/3;
 for(let i=0;i<data.length;i+=VERTEX_FLOATS){
  const x=data[i],y=data[i+1],z=data[i+2],kind=data[i+9];
  const end=Math.max(0,(Math.abs(z)/length-.48)/.52),fold=.5+.5*Math.cos(z*10+x*17);
  const chest=Math.max(0,1-Math.abs(y-.62)*2.65),door=Math.max(0,1-Math.abs(z+.22)*1.18)*chest;
  const paint=kind===5||kind===5.42||kind===8||kind===5.23;
  if(paint&&y>.35){
   const outer=Math.min(1,Math.abs(x)/.83);
   data[i]=x*(1-force*(door*.10+end*chest*.035)*(.70+fold*.30));
   data[i+1]=y+force*end*(.24*fold+.035)*chest*(1-outer*.52)-door*force*.035;
   data[i+2]=z*(1-force*end*(.06+.025*fold));
   const scorch=1-force*(door*.29+end*(.26+.20*fold));
   for(let c=3;c<=5;c++)data[i+c]*=scorch;
   if(kind===8&&level===3&&y<1.2)data[i+8]*=.27;
  }else if(kind===6&&level>=2){
   const crease=Math.min(1,Math.abs(x*.68+z*.19+.11)*20);
   data[i+1]=y-force*.085;
   for(let c=3;c<=5;c++)data[i+c]=data[i+c]*(.57+.43*crease)+(.055*(1-crease));
  }
 }
 return m;
}
export function carDamageParticleMesh(kind){
 const m=new Mesh();
 if(kind==='spark'){
  const ink={kind:8,em:2.05};
  m.box(-.022,-.027,-.065,.044,.054,.13,'#ffbc54',ink);
  m.box(-.013,-.018,-.125,.026,.039,.134,'#ff8150',{kind:8,em:1.22});
 }else{
  oval(m,0,0,0,.28,.22,.27,'#41484e',{rows:4,sides:9,em:.15});
  oval(m,-.18,-.08,-.035,.20,.16,.19,'#343b42',{rows:4,sides:8,em:.14});
  oval(m,.13,.105,.09,.18,.13,.17,'#52595d',{rows:4,sides:8,em:.16});
 }
 return m;
}
export function lampMesh(c){
 const m=new Mesh();m.box(-.17,-.10,-.07,.34,.20,.14,c,{em:1.95});return m;
}
export function contactMesh(car=false){
 const m=new Mesh(),x=car?1.35:.53,z=car?2.58:.57;
 m.quad([-x,0,z],[x,0,z],[x,0,-z],[-x,0,-z],'#ffffff',{kind:7});
 return m;
}
