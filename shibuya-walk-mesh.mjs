import {DISTRICT,MAP,ROADS,PLAZAS,seeded,terrain} from './shibuya-walk-world.mjs';

const AT=8,PIX=128,STRIDE=10;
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
 const c=doc.createElement('canvas');c.width=c.height=AT*PIX;
 const g=c.getContext('2d');
 if(!g)throw Error('Canvas 2D unavailable');
 const rng=seeded(66319);
 function cell(i,d){
  g.save();g.translate((i%AT)*PIX,Math.floor(i/AT)*PIX);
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
   fill(x+2,y+3,cw-4,ch-6,'#172739');fill(x+4,y+5,cw-8,ch-10,gradient(x,y,10,[f?(z>.81?'#ffe0a9':'#9fc9e1'):'#536c81',f?(z>.81?'#bd8272':'#477e9d'):'#273a51']));
   if(f){
    fill(x+5,y+ch*.58,cw-10,1.5,'#f0cfb49a');
    fill(x+cw*.58,y+6,2,ch-13,'#29374b77');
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
  const accent=['#e88ad8','#89b7ff','#faa786'][i],alt=['#3cd7e5','#d6a5ff','#ffde91'][i];
  fill(0,0,128,128,gradient(12,0,80,['#241b4c','#342668','#5a386a']));
  for(let j=0;j<13;j++){
   g.strokeStyle=(j%2?accent:alt)+(j>9?'86':'62');
   g.lineWidth=j%4===0?2.4:1.2;g.beginPath();g.ellipse(66,48,8+j*4.4,6+j*3.1,.55+j*.034,0,Math.PI*2);g.stroke();
  }
  for(let k=0;k<24;k++)fill(rng()*128,rng()*128,1+rng()*2,1.6,k%3?accent:alt);
  fill(0,87,128,41,'#111838');
  text(['SHIBUYA','CROSSING','TOKYO 24H'][i],64,98,19,'#f1fcff');
  text(['NIGHT EDITION','LIVE FROM THE CITY','WALK THE CITY'][i],64,116,9,alt);
  fill(0,0,128,1.5,alt);fill(0,126,128,1.5,accent);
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
  fill(0,0,128,128,gradient(0,0,24,['#6590a5','#33647c','#2b455b']));
  for(let k=0;k<6;k++){
   fill(k*22+4,7,14,113,k%2?'#83b5bf':'#a3cec7');
   fill(k*22+5,41,11,39,k%2?'#4b7c9d':'#547e90');
  }
  fill(0,7,128,4,'#cfdad9');fill(0,74,128,3,'#6e9ca9');fill(0,112,128,4,'#91c6cf');
 });
 return c;
}
export class Mesh{
 constructor(){this.data=[]}
 quad(a,b,c,d,hex,{shade=1,tile=0,em=0,kind=0}={}){
  const col=color(hex,shade),u=(tile%AT)/AT,v=Math.floor(tile/AT)/AT,lo=1.7/(AT*PIX),hi=1/AT-lo;
  const pts=[a,b,c,d],uv=[[u+lo,v+lo],[u+hi,v+lo],[u+hi,v+hi],[u+lo,v+hi]];
  for(const i of [0,1,2,0,2,3])this.data.push(...pts[i],...col,...uv[i],em,kind);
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
function stripes(m,x,z,axis,range=22){
 for(let k=-range*.5;k<range*.5;k+=1.37){
  if(axis==='x')m.ground(x+k,z,.73,3.2,'#c6d4d7',{em:.24},.11);
  else m.ground(x,z+k,3.2,.73,'#c6d4d7',{em:.24},.11);
 }
}
function diagonal(m,x,z,tx,tz){
 const vx=tx-x,vz=tz-z,d=Math.hypot(vx,vz),dx=vx/d,dz=vz/d;
 for(let i=2;i<d-2;i+=1.7){
  const at=(a,b)=>{
   const X=x+dx*a-dz*b,Z=z+dz*a+dx*b;
   return [X,terrain(X,Z)+.115,Z];
  };
  m.quad(at(i+1.03,1.21),at(i+1.03,-1.21),at(i,-1.21),at(i,1.21),'#b8cbd0',{em:.20});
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
 const y=terrain(x,z)+.025,c=['#46737b','#4b8787','#648378','#4a6c80'];
 m.box(x-.13*size,y,z-.13*size,.26*size,2.15*size,.26*size,'#6c7c85');
 for(let i=0;i<4;i++){
  const dx=(i%2-.5)*size,dz=(Math.floor(i/2)-.5)*size;
  m.box(x+dx-.53*size,y+(2+i%3*.24)*size,z+dz-.59*size,1.14*size,1.24*size,1.24*size,c[i],{em:.20});
 }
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
  m.land(r.x,r.z,r.w,r.d,p?'#a3b2bf':'#4d617b',{tile:p?10:0,kind:p?0:2,em:p?.21:.06},.031+i*.001,7);
  if(p)continue;
  const a=ax?r.z:r.x,end=a+(ax?r.d:r.w),center=ax?r.x+r.w*.5:r.z+r.d*.5;
  for(let by=a;by<end-2;by+=7){
   if(r.kind==='main'&&by>-18&&by<18)continue;
   if(ax)m.ground(center-.053,by,.106,2.8,'#cad6d3',{em:.37},.083);
   else m.ground(by,center-.053,2.8,.106,'#cad6d3',{em:.37},.083);
  }
 }
 for(const p of PLAZAS)m.land(p.x,p.z,p.w,p.d,p.id==='park'?'#9ca9a7':'#a5b9c1',{tile:p.id==='park'?11:10,em:.23},.065,5);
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

export function pedestrianMesh(){
 const m=new Mesh();
 m.box(-.23,.72,-.115,.46,.65,.23,'#f0f1f5',{em:.29});
 m.box(-.144,1.36,-.133,.288,.29,.267,'#dcb4a1',{em:.37});
 m.box(-.151,1.56,-.140,.301,.14,.271,'#433d4a',{em:.27});
 m.box(-.33,.74,-.095,.13,.48,.19,'#d5deea',{em:.24,kind:.38});
 m.box(.20,.74,-.095,.13,.48,.19,'#d5deea',{em:.24,kind:.38});
 for(const n of [-1,1]){
  m.box(n*.106-.080,.09,-.10,.16,.64,.20,'#525d78',{em:.22,kind:.40});
  m.box(n*.106-.089,.028,-.12,.18,.105,.245,'#324354',{em:.24,kind:.40});
 }
 return m;
}
export function carMesh(van=false){
 const m=new Mesh(),len=van?5.75:4.65,roof=van?2.07:1.50;
 m.box(-.94,.33,-len/2,1.88,.67,len,'#f5f1ef',{em:.36});
 m.box(-.82,1.0,-len*.37,1.64,roof-1.00,len*.61,'#dbe3ed',{em:.37});
 m.wallZ(-.80,-len*.378,1.05,1.60,roof-1.13,42,.31);
 m.wallZ(-.80,len*.243,1.05,1.60,roof-1.13,42,.37,0,true);
 for(const s of [-1,1]){
  m.wallX(s*.824,-len*.35,1.07,len*.55,roof-1.17,43,.31,0,s>0);
  for(const z of [-len*.29,len*.28])m.box(s*.83-.14,.07,z-.30,.28,.55,.60,'#1d2a40',{em:.15});
  m.box(s*.66-.26,.65,len/2+.01,.52,.17,.055,'#fff3ce',{em:1.75});
  m.box(s*.68-.21,.65,-len/2-.055,.42,.14,.055,'#ff898f',{em:1.65});
 }
 return m;
}
export function lampMesh(c){
 const m=new Mesh();m.box(-.17,-.10,-.07,.34,.20,.14,c,{em:1.95});return m;
}
