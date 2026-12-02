import {CROSSINGS, LANES, seeded} from './shibuya-sim.mjs';

export const W=1320,H=880;
export const project=(x,y,z=0)=>[W*.48+x*.96-y*.47, H*.614+x*.25+y*.436-z*1.04];
const depth=(x,y)=>x*.25+y*.436;
const LIMIT={left:-448,right:470,back:-443,front:346};
const palette={
 day:{studio:'#a9bac4',floor:'#d4d9d6',road:'#505353',walk:'#b9b2a4',curb:'#ded7c9',line:'#f2eee0',beam:'#f2d6a1',sun:[-.48,-.54],shadow:'#23374146',trim:'#ebe2d2',glass:'#507384',pane:'#a9bec2',warm:'#edca88',base:'#5a4941'},
 dusk:{studio:'#6b6476',floor:'#b28475',road:'#575057',walk:'#ac8f83',curb:'#d8b3a0',line:'#fff1d9',beam:'#ffce98',sun:[-.49,-.78],shadow:'#2c23375e',trim:'#d8ad97',glass:'#5d5c79',pane:'#c0908c',warm:'#ffe0a0',base:'#52383f'},
 night:{studio:'#101a2a',floor:'#263649',road:'#343942',walk:'#696664',curb:'#9b9990',line:'#e4e3d6',beam:'#e8ba80',sun:[.31,.44],shadow:'#10152572',trim:'#9c9382',glass:'#314b61',pane:'#4f7389',warm:'#ffce7c',base:'#272a33'},
};
const masses=[
 {x:-436,y:-422,w:110,d:123,h:178,type:'stone'},
 {x:-309,y:-427,w:122,d:85,h:238,type:'glass',name:'SHIBUYA'},
 {x:146,y:-439,w:128,d:96,h:223,type:'glass'},
 {x:295,y:-419,w:142,d:111,h:256,type:'tower'},
 {x:-449+9,y:-279,w:105,d:131,h:116,type:'brick',name:'CENTER GAI'},
 {x:-321,y:-326,w:178,d:160,h:174,type:'qfront',name:'QFRONT',screen:'Q’S EYE'},
 {x:152,y:-329,w:139,d:179,h:157,type:'magnet',name:'MAGNET',screen:'109'},
 {x:319,y:-290,w:107,d:142,h:173,type:'stone',name:'TOKYO',screen:'CITY VISION'},
 {x:-420,y:169,w:198,d:146,h:54,type:'station',name:'JR 渋谷駅  ハチ公口'},
 {x:385,y:212,w:78,d:115,h:49,type:'brick',name:'SHIBUYA'},
];
const materials={
 stone:['#b7aea2','#b9bbad'],glass:['#789fae','#737f8e'],tower:['#929ba2','#6a8294'],
 brick:['#b47a62','#ab796d'],qfront:['#9aa2ab','#758a94'],
 magnet:['#9a9da7','#8b7e8e'],station:['#a7a9a1','#999b8a'],
};
const lamps=[
 [-150,-177],[150,-176],[-150,192],[152,195],[-303,-143],[290,144],
 [-144,-305],[144,-292],[-144,284],[145,298],[-373,145],[400,-144],
];
const treeSpots=[[-385,140],[-340,151],[-289,147],[-248,181],[-237,281],
 [177,221],[204,274],[300,308],[367,171],[387,-135],[-381,-140],[179,-397]];
const signalsAt=[[-145,-144,'ew'],[145,-145,'ns'],[-148,146,'ns'],[148,147,'ew']];
const hexCache=new Map();
function rgb(c){
 if(hexCache.has(c))return hexCache.get(c);
 const n=Number.parseInt(c.slice(1),16), channels=[n>>16&255,n>>8&255,n&255];
 hexCache.set(c,channels);return channels;
}
const shadeCache=new Map();
function tint(c, n, toward=n>0?'#ffffff':'#0e1827'){
 const key=c+'/'+n+'/'+toward;
 if(!shadeCache.has(key)){
  const a=rgb(c),b=rgb(toward),k=Math.abs(n);
  shadeCache.set(key,'#'+a.map((v,i)=>Math.round(v+(b[i]-v)*k).toString(16).padStart(2,'0')).join(''));
 }
 return shadeCache.get(key);
}
const hash=(n)=>((Math.imul(n^(n>>>12),1103515245)>>>4)%4093)/4093;
const inside=(x,y)=>x>=LIMIT.left&&x<=LIMIT.right&&y>=LIMIT.back&&y<=LIMIT.front;
const rect=(x,y,w,d,z=0)=>[project(x,y,z),project(x+w,y,z),project(x+w,y+d,z),project(x,y+d,z)];

export function viewportFor(aspect, detail=false){
 const wide=Math.max(W*.64,Math.min(W*1.24,H*aspect));
 const width=detail?wide*.68:wide, height=width/aspect;
 return {width,height,x:(W-width)/2,y:((detail?H*1.16:H)-height)/2};
}

function polygon(g,points,fill,stroke,width=1){
 g.beginPath();
 for(let i=0;i<points.length;i++)i?g.lineTo(points[i][0],points[i][1]):g.moveTo(points[i][0],points[i][1]);
 g.closePath();
 if(fill){g.fillStyle=fill;g.fill()}
 if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
}
function line(g,a,b,color,width=1){
 g.beginPath();g.moveTo(...a);g.lineTo(...b);g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function oval(g,x,y,rx,ry,color){
 if(rx<=0||ry<=0)return;
 g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=color;g.fill();
}
function rounded(g,x,y,w,h,r,c){
 g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill();
}
function text(g,s,x,y,size,c,align='left',weight=750){
 g.font=weight+' '+size+'px system-ui,sans-serif';g.textAlign=align;
 g.textBaseline='middle';g.fillStyle=c;g.fillText(s,x,y);
}
function surface(g,a,b,depthZ,col){
 const grad=g.createLinearGradient(a[0],a[1],b[0],b[1]+depthZ);
 for(const [at,c] of col)grad.addColorStop(at,c);
 return grad;
}
function terrain(g,x,y,w,d,c,z=0){polygon(g,rect(x,y,w,d,z),c)}
function sideFace(g,x,y,w,d,z,h,front,side,top){
 if(h<=0)return;
 polygon(g,[project(x+w,y,z+h),project(x+w,y+d,z+h),project(x+w,y+d,z),project(x+w,y,z)],side);
 polygon(g,[project(x,y+d,z+h),project(x+w,y+d,z+h),project(x+w,y+d,z),project(x,y+d,z)],front);
 terrain(g,x,y,w,d,top,z+h);
}
function warmSide(g,x,y,w,d,z,h,c){
 sideFace(g,x,y,w,d,z,h,tint(c,-.13),tint(c,-.37),c);
}
function plane(g,x,y,z,side=false){
 const o=project(x,y,z);
 g.transform(side?-.47:.96,side?.436:.25,0,1.04,o[0],o[1]);
}
function closeRoof(g,b,p,base,n){
 const {x,y,w,d,h}=b;
 warmSide(g,x-2,y-2,w+4,d+4,h-2,4,tint(base,.19));
 const roof=tint(base,-.19);
 terrain(g,x+3,y+3,w-6,d-6,p.shadow,h+2.1);
 terrain(g,x+7,y+6,w-14,d-13,roof,h+2.4);
 terrain(g,x+7,y+d-13,w-14,2,tint(base,.06),h+2.5);
 terrain(g,x+9,y+13,1.2,d-30,tint(base,-.34),h+2.5);
 for(let i=0;i<(w>150?3:2);i++){
  const xx=x+14+i*w*.24, yy=y+19+hash(n*17+i)*d*.37;
  warmSide(g,xx,yy,16+i*2,12,h+2.4,6,tint(base,.33));
  const [u,v]=project(xx+8,yy+6,h+8.5);
  oval(g,u,v,4,2.3,tint(base,-.52));oval(g,u,v,1.4,.9,tint(base,.28));
 }
 if(b.type==='magnet'||b.type==='qfront'||b.type==='tower'){
  warmSide(g,x+w*.61,y+d*.24,w*.29,d*.31,h+2,13,tint(base,.08));
  const mast=project(x+w*.77,y+d*.32,h+15), tip=project(x+w*.77,y+d*.32,h+40);
  line(g,mast,tip,tint(base,.33),1.45);
  line(g,[tip[0]-6,tip[1]+5],[tip[0]+6,tip[1]+8],tint(base,.30),.8);
  oval(g,...tip,1.8,1.8,'#f07f72');
 }
 for(let j=0;j<4;j++)line(g,project(x+10,y+11+j*(d-25)/4,h+2.5),project(x+w-10,y+11+j*(d-25)/4,h+2.5),p.shadow,.52);
}
function windows(g,b,len,facade,p,base,mode,i){
 const {type,h}=b,store=!['tower','glass'].includes(type), pitch=type==='brick'?12:type==='tower'?10:14;
 const glass=type==='glass'||type==='tower';
 const cellW=glass?9:13, top=h-5, bottom=store?26:8;
 for(let row=0,z=top;z>=bottom+5;row++,z-=pitch){
  const band=h-z;
  if(glass){
   g.fillStyle=tint(p.glass,-.28);g.fillRect(1,band-1,len-2,pitch-2);
   g.fillStyle=tint(base,.1);g.fillRect(0,band+pitch-3,len,1.15);
  }else if(row%2===0){
   g.fillStyle=tint(base,-.10);g.fillRect(2,band+pitch-2,len-4,1);
  }
  for(let j=0,xx=4;xx+cellW-2<len-3;xx+=cellW,j++){
   const k=hash(983+37*i+67*j+157*row+53*facade);
   const ww=glass?cellW-1.5:cellW*(k>.55?.64:.46), hh=type==='brick'?7:pitch*.66;
   const lit=mode!=='day'&&k<(mode==='night'?.42:.20);
   const c=lit?(k<.13?p.warm:tint(p.warm,-.16,'#a9dceb')):tint(p.glass,mode==='day'?.12+k*.49:k*.24);
   g.fillStyle=tint(base,-.45);g.fillRect(xx-.6,band-.4,ww+1.2,hh+1.1);
   g.fillStyle=c;g.fillRect(xx,band,ww,hh);
   g.fillStyle=lit?tint(c,-.23):tint(c,-.24);
   if(k>.34)g.fillRect(xx+ww*.73,band,ww*.27,hh);
   if(k<.78){g.fillStyle=tint(c,.28);g.fillRect(xx,band+.3,1.1,hh-1.6)}
   if(lit&&k>.18){g.fillStyle='#5f525574';g.fillRect(xx+.8,band+hh*.72,ww*.64,hh*.28)}
  }
 }
 if(type==='glass'||type==='tower'){
  g.fillStyle=tint(base,.24);
  for(let u=7;u<len-2;u+=cellW*3)g.fillRect(u,3,2,h-8);
 }else{
  g.fillStyle=tint(base,.19);g.fillRect(0,2,2,h-2);
  g.fillStyle=tint(base,-.26);g.fillRect(len-2,2,2,h-2);
 }
}
function shop(g,b,p,base,mode,i){
 const {x,y,w,d,h}=b,station=b.type==='station';
 for(let j=0,u=5;u<w-15;j++,u+=23){
  const col=station?'#dedfba':['#edbc7c','#84b5aa','#bf9a8b','#adbec2'][Math.floor(hash(i*17+j*35)*4)];
  const glass=mode==='day'?tint(p.glass,.27):tint(col,-.16);
  g.fillStyle=tint(base,-.45);g.fillRect(u-1.2,h-19,21,19);
  g.fillStyle=glass;g.fillRect(u,h-17,19,16);
  g.fillStyle=mode==='day'?'#dcdfcf75':'#fff4d59d';
  g.fillRect(u+1,h-15,2,11);g.fillRect(u+3,h-16,12,1.5);
  g.fillStyle=tint(glass,-.60);g.fillRect(u+11,h-16,1.35,16);
  g.fillRect(u+3,h-5,5,4);g.fillRect(u+14,h-7,3,6);
  line(g,[u,h-10],[u+19,h-10],tint(glass,-.35),.64);
 }
 g.fillStyle=tint(base,-.18);g.fillRect(0,h-27,w,8);
 if(b.name&&b.screen!=='Q’S EYE'){
  g.fillStyle=station?'#276953':'#2c3742';g.fillRect(3,h-27,w-6,8);
  text(g,station?'JR  渋谷駅  ハチ公口':b.type==='magnet'?'SHIBUYA 109 MEN’S':b.name,w/2,h-23,station?7:6.6,'#f8ead5','center',800);
 }
 if(!station&&b.type!=='qfront'){
  for(let u=10;u<w-10;u+=29){
   g.fillStyle=['#ab5a57','#2d7373','#bc9568'][(u+i)%3];g.fillRect(u,h-19,17,2.1);
  }
 }
}
function building(g,b,p,light,idx,boards){
 const {x,y,w,d,h,type}=b, orig=materials[type][+(idx%2)];
 const base=tint(orig,light==='night'?-.35:light==='dusk'?-.09:0,light==='dusk'?'#684959':'#20394b');
 const front=surface(g,project(x,y+d,h),project(x,y+d,0),0,[[0,tint(base,.22)],[.51,base],[1,tint(base,-.26)]]);
 const side=surface(g,project(x+w,y,h),project(x+w,y,0),0,[[0,tint(base,-.11)],[1,tint(base,-.39)]]);
 sideFace(g,x,y,w,d,0,h,front,side,base);
 g.save();plane(g,x+w+.07,y,h,true);
 windows(g,b,d,1,p,tint(base,-.30),light,idx);
 g.restore();
 g.save();plane(g,x,y+d+.1,h);
 windows(g,b,w,0,p,base,light,idx);
 if(type!=='glass'&&type!=='tower')shop(g,b,p,base,light,idx);
 if(b.screen){
  const inset=type==='qfront'?7:type==='magnet'?9:11, ceiling=type==='qfront'?16:18;
  const height=type==='qfront'?96:type==='magnet'?104:77;
  g.fillStyle='#242e35';g.fillRect(inset-3,ceiling-4,w-2*inset+6,height+9);
  g.strokeStyle=tint(base,.25);g.lineWidth=1.25;g.strokeRect(inset-3,ceiling-4,w-2*inset+6,height+9);
  text(g,b.name,w*.5,ceiling-7,type==='qfront'?11:8.2,'#f4eee3','center',850);
  if(type==='qfront')text(g,'SHIBUYA  TSUTAYA',w*.5,ceiling+height+10,7.7,'#f6e7dc','center',900);
  boards.push({x:x+inset,y:y+d+.45,z:h-ceiling,w:w-inset*2,h:height,k:type,title:b.screen});
 }
 g.restore();
 if(type==='station'){
  warmSide(g,x+9,y+d-4,w-20,15,22,4,'#52776b');
  for(let u=x+18;u<x+w-13;u+=36)line(g,project(u,y+d+8),project(u,y+d+8,22),p.trim,1.6);
  g.save();plane(g,x,y+d+.23,h);
  g.fillStyle='#23423c';g.fillRect(27,6,w-54,12);
  text(g,'JR   渋谷駅  /  SHIBUYA STATION',w*.50,12,8,'#f5eedd','center',850);
  g.restore();
 }
 if(type==='magnet'||type==='qfront'){
  const trim=tint(base,.27);
  for(const u of [2,w-6])warmSide(g,x+u,y+d-1,3.5,3.8,28,h-32,trim);
  warmSide(g,x+5,y+d-.7,w-10,6,27,2.5,trim);
 }
 closeRoof(g,b,p,base,idx);
 if(type==='magnet'){
  const [tx,ty,ww,dd,z]=[x+w*.07,y+d*.60,w*.82,d*.34,h+2.6];
  warmSide(g,tx,ty,ww,dd,z,1.1,'#979895');
  for(let i=0;i<=7;i++){
   const u=tx+ww*i/7;
   line(g,project(u,ty+dd,z+1),project(u,ty+dd,z+6),'#bdc5bd',.85);
  }
  line(g,project(tx,ty+dd,z+6),project(tx+ww,ty+dd,z+6),'#d7d6cb',1.15);
 }
}
function plate(g,p){
 const {left:l,right:r,back:b,front:f}=LIMIT,w=r-l,d=f-b;
 const drop=-25, wall=tint(p.base,-.10), warm=tint(p.base,.34,'#ddad84');
 const points=rect(l,b,w,d);
 g.save();g.shadowColor='#07111a9e';g.shadowBlur=32;g.shadowOffsetY=17;
 polygon(g,rect(l,b,w,d,drop),p.base);g.restore();
 polygon(g,[project(l,f),project(r,f),project(r,f,drop),project(l,f,drop)],p.base);
 polygon(g,[project(r,b),project(r,f),project(r,f,drop),project(r,b,drop)],wall);
 for(const [v,c,t] of [[0,warm,2.2],[-4,'#b68d6970',.95],[-19,'#b68d6950',.8],[-24,'#090e1b7d',2]]){
  line(g,project(l,f,v),project(r,f,v),c,t);line(g,project(r,b,v),project(r,f,v),c,t);
 }
 for(let i=0;i<39;i++){
  const x=l+hash(i*31+9)*w,len=25+hash(i*17+67)*88,z=-5-hash(i*24+92)*16;
  line(g,project(x,f,z),project(Math.min(r,x+len),f,z),'#e5be9c12',.63);
 }
 g.save();plane(g,-60,f+1,-5);
 rounded(g,-5,0,120,15,2,'#c9a47b');rounded(g,-3,1,116,13,2,'#e2ccab');
 text(g,'SHIBUYA   •   渋谷',55,8,7.5,'#503e35','center',850);g.restore();
 polygon(g,points,p.road);
 return points;
}
function trafficMark(g,x,y,axis,weight,p){
 const r=project(x,y), rot=axis==='x'?Math.atan2(.25,.96):Math.atan2(.436,-.47);
 g.save();g.translate(...r);g.rotate(rot);g.globalAlpha=.66;g.scale(weight,weight*.57);
 polygon(g,[[-12,-1],[-1,-1],[-1,-5],[10,0],[-1,5],[-1,1],[-12,1]],p.line);g.restore();
}
function sceneGround(g,p,light){
 const {left:l,right:r,back:b,front:f}=LIMIT;
 for(const [x,y,x2,y2] of [[l,b,-133,-133],[133,b,r,-133],[l,133,-133,f],[133,133,r,f]]){
  const [x0,y0]=project(x,y,0), [x3,y3]=project(x2,y2,0);
  const c=surface(g,[x0,y0],[x3,y3],0,[[0,tint(p.walk,.12)],[1,tint(p.walk,-.07)]]);
  sideFace(g,x,y,x2-x,y2-y,0,2.3,p.curb,tint(p.curb,-.38),c);
  g.save();
  polygon(g,rect(x,y,x2-x,y2-y,2.3));g.clip();
  for(let yy=y+7,j=0;yy<y2;yy+=10,j++){
   line(g,project(x,yy,2.35),project(x2,yy,2.35),'#19202a26',.63);
   for(let xx=x+14+(j%2)*8;xx<x2;xx+=18){
    line(g,project(xx,yy,2.35),project(xx,yy+10,2.35),'#19202a26',.55);
    if(hash(xx*5+yy*7)<.22)terrain(g,xx+.8,yy+.6,16,8.9,'#e9dbc41f',2.35);
   }
  }
  g.restore();
 }
 const random=seeded(38);
 for(let i=0;i<5000;i++){
  const x=l+random()*(r-l),y=b+random()*(f-b);
  if(Math.abs(x)>131&&Math.abs(y)>131)continue;
  const [u,v]=project(x,y);
  oval(g,u,v,.2+random()*.58,.34,i%3===0?'#f1eada30':'#1219223c');
 }
 for(const axis of ['x','y']){
  const lo=axis==='x'?l:b,hi=axis==='x'?r:f,F=(a,j)=>axis==='x'?project(a,j):project(j,a);
  for(const k of [-129,-62,0,62,129]){
   for(const [start,end] of [[lo,-161],[161,hi]]){
    if(k===0||Math.abs(k)===129){
     line(g,F(start,k),F(end,k),k===0?'#d4af71c7':'#f5eee2b8',k===0?1.7:1.2);
    }else for(let i=start+7;i<end-10;i+=37)line(g,F(i,k),F(i+19,k),p.line,1.25);
   }
  }
  for(const stop of [-168,168]){
   line(g,F(stop,-105),F(stop,105),p.line,3.2);
   const sign=Math.sign(stop);
   for(const offset of [-82,82])trafficMark(g,...(axis==='x'?[stop+64*sign,offset]:[offset,stop+64*sign]),axis,sign<0?1:-1,p);
  }
 }
 for(const [i,[a,b0]] of CROSSINGS.entries()){
  const dx=b0[0]-a[0],dy=b0[1]-a[1],length=Math.hypot(dx,dy),breadth=i<4?17:13;
  const nx=-dy/length*breadth,ny=dx/length*breadth;
  if(i>=4){g.save();polygon(g,rect(-98,-94,196,188));g.clip();}
  for(let j=17;j<length-17;j+=i<4?15:22){
   const pt=(at,side)=>project(a[0]+dx*at/length+nx*side,a[1]+dy*at/length+ny*side);
   const tail=j+(i<4?8.6:9);
   polygon(g,[pt(j,1),pt(tail,1),pt(tail,-1),pt(j,-1)],i<4?p.line:tint(p.line,-.14),null);
   if(hash(j+i*123)>.6)line(g,pt(j+1.7,.74),pt(tail-1.4,.74),'#4c484329',.62);
  }
  if(i>=4)g.restore();
 }
 for(const [x,y] of [[-150,-146],[148,-146],[-149,149],[148,150]]){
  terrain(g,x-9,y-9,17,15,tint('#e4bf63',light==='night'?-.15:0),2.4);
  for(let i=-7;i<7;i+=3)for(let j=-7;j<6;j+=3)oval(g,...project(x+i,y+j,2.55),.74,.53,'#ffe7a4');
 }
 for(const [i,[x,y]] of [[-106,-163],[107,194],[-255,67],[259,-107],[34,175],[89,-262],[-287,113]].entries()){
  const [u,v]=project(x,y),c=i%2?'#171e2587':'#b0a79374';
  oval(g,u,v,4.2,2.2,c);line(g,[u-2.8,v],[u+2.8,v-1],p.shadow,.65);
 }
}
function silhouette(points){
 const sorted=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const bend=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const chain=arr=>{
  const side=[];
  for(const p of arr){
   while(side.length>1&&bend(side.at(-2),side.at(-1),p)<=0)side.pop();
   side.push(p);
  }
  return side.slice(0,-1);
 };
 return chain(sorted).concat(chain(sorted.reverse()));
}
function shadeBuilding(g,b,p){
 const {x,y,w,d,h}=b, [sx,sy]=p.sun;
 const tiles=rect(x,y,w,d);
 const old=g.globalAlpha;
 for(let i=3;i>=0;i--){
  const reach=h*(1+i*.09);
  const far=rect(x+reach*sx,y+reach*sy,w,d);
  g.globalAlpha=old*(i===0?.55:.14);
  polygon(g,silhouette(tiles.concat(far)),p.shadow);
 }
 g.globalAlpha=old;
}
function plaque(g,x,y,z,label,colour){
 const p=project(x,y,z);
 rounded(g,p[0]-14,p[1]-6,28,10,2,'#203648');
 text(g,label,p[0],p[1]-.8,5.7,colour,'center');
}
function prop(g,x,y,p,light,kind){
 const [u,v]=project(x,y,2);
 if(kind==='lamp'){
  oval(g,u+3,v+2,8,2.1,p.shadow);
  line(g,project(x,y,2),project(x,y,35),tint(p.curb,-.36),2.7);
  line(g,project(x-.65,y,3),project(x-.65,y,34),p.trim,.77);
  line(g,project(x,y,34),project(x+8,y,37),p.curb,1.8);
  const [a,b]=project(x+9,y,36);
  oval(g,a,b,4.7,2.3,tint(p.trim,-.07));
  oval(g,a,b+.67,3.8,1.3,light==='day'?'#eae8d8':p.warm);
 }else if(kind==='tree'){
  const n=Math.abs(x*13+y*19);
  terrain(g,x-8,y-7,16,14,'#414641',2.6);
  oval(g,u+4,v+1.2,11,3.5,p.shadow);
  const top=24+hash(n)*12;
  line(g,[u,v],project(x,y,top),light==='day'?'#665544':'#4a473d',2.9);
  line(g,project(x,y,11),project(x-6,y,top-4),'#696052',1.15);
  const tree=light==='day'?'#718353':light==='dusk'?'#6a7752':'#3b544c';
  for(let i=0;i<20;i++){
   const vx=(hash(n+i*79)-.5)*22, vy=(hash(n+i*439+1)-.5)*19;
   const c=tint(tree,(hash(n+i*337)-.5)*.47);
   oval(g,u+vx,v-top+vy,3+hash(i*n+4)*6,3+hash(i*n+95)*5,c);
  }
 }else if(kind==='statue'){
  warmSide(g,x-8,y-7,16,14,2,5,'#777e78');warmSide(g,x-6,y-5,12,10,7,6,'#a3a294');
  const [a,b]=project(x,y,14);
  const bone='#766151', shine='#b19372';
  line(g,[a-4,b],[a-2,b-6],bone,3);
  oval(g,a+2,b-3,4,4.5,bone);oval(g,a,b-7,3,4.4,bone);
  polygon(g,[[a-2,b-10],[a-3,b-14],[a-5,b-11],[a-6,b-9],[a-3,b-7],[a,b-9],[a,b-13]],shine);
  line(g,[a+5,b-2],[a+7,b-6],shine,1.7);
  plaque(g,x-12,y+17,5,'ハチ公','#fae2b7');
 }else{
  warmSide(g,x,y,7,4,2,9,kind==='vending'?'#ba5148':'#8e9d90');
  line(g,project(x+.9,y+4,9),project(x+5.5,y+4,9),'#e9eabd',1.7);
 }
}
function panels(g,boards,t,event,light){
 for(const v of boards){
  const {x,y,z,w,h,k,title}=v, q=k==='qfront', mag=k==='magnet';
  g.save();plane(g,x,y,z);g.beginPath();g.rect(0,0,w,h);g.clip();
  const show=event==='screen', flip=(Math.floor(t/9)+(q?0:mag?1:2))%3;
  const looks=show?['#824b7e','#218578','#247aa1']:['#257f81','#ba5960','#6269a3'];
  const color=looks[flip];
  const ad=g.createLinearGradient(0,h,w,0);
  ad.addColorStop(0,tint(color,-.43));ad.addColorStop(.65,color);ad.addColorStop(1,tint(color,.27));
  g.fillStyle=ad;g.fillRect(0,0,w,h);
  if(q){
   const center=[w*.70,h*.54];
   for(let n=11;n>=0;n--){
    const a=n*.617+t*.13,size=22+n*2.8;
    const dx=Math.cos(a)*size, dy=Math.sin(a)*size*.58;
    oval(g,center[0]+dx,center[1]+dy,4+n*.63,3+n*.41,n%2?'#fff6cf9d':'#ffbfa28f');
   }
   text(g,'Q’S EYE',w*.08,h*.22,8,'#f4edda','left',900);
   text(g,show?'LIGHT':'TOKYO',w*.10,h*.53,17,'#fff4df','left',920);
   text(g,show?'SHIBUYA SHOW':'CITY IN MOTION',w*.105,h*.75,5.6,'#fff2d8','left',800);
  }else if(mag){
   for(let n=0;n<6;n++){
    const a=(n*27+t*3)%(w+25)-18;
    polygon(g,[[a,0],[a+8,0],[a-16,h],[a-24,h]],n%2?'#fcdabc50':'#221b542e');
   }
   text(g,'109',w/2,h*.49,w*.42,'#fff4e8','center',950);
   text(g,'MAGNET',w/2,h*.78,w*.094,'#fff4e8','center',850);
  }else{
   text(g,title,w/2,h*.18,w*.077,'#fff4dd','center',850);
   for(let n=0;n<13;n++){
    const pos=n*(w/13), v=.25+.35*(Math.sin(n*1.37+t*.62)*.5+.5);
    g.fillStyle=n%3?'#ffecc995':'#d9f3e2b5';g.fillRect(pos+1.9,h*(.87-v),w/13-2.3,h*v);
   }
  }
  if(light==='day'){g.fillStyle='#24435521';g.fillRect(0,0,w,h)}
  g.fillStyle='#0e213f20';for(let n=0;n<h;n+=3)g.fillRect(0,n,w,.7);
  g.restore();
 }
}
const clothing=['#526577','#9a7963','#75978b','#c6b29c','#854f53','#7d8ea0','#696475','#ddd1af',
 '#4b676b','#b48a65','#667d9e','#73674d','#ad866d','#ddaf92','#536577','#779888',
 '#b86f69','#a59384','#545f67','#758199'];
const flesh=['#e1b798','#edbca5','#b47d61','#825d4d','#d79f79'];
const hair=['#3d2c2a','#47342b','#312e2e','#5f4738','#817065'];
const personCacheMax=840;
const cap=Math.PI*2;
function personSprite(g,look,dir,frame,mode){
 const tourist=look>=20, luggage=look>=24, camera=look>=20&&look<24;
 const base=clothing[tourist?([7,8,13,10,9,2,3,16][look-20]??0):look];
 const coat=mode==='night'?tint(base,-.10):mode==='dusk'?tint(base,-.02,'#7d4f46'):base;
 const shadow=tint(coat,-.40), highlight=tint(coat,.36), trim=tint(coat,-.18);
 const skin=flesh[(look*7)%flesh.length],topHair=hair[(look*3)%hair.length];
 const pants=look%5===0?'#797168':look%7===0?'#9e8c78':look%3===0?'#425263':'#303844';
 const tw=dir===1||dir===2?.76:1, face=dir===1?-1:dir===2?1:0, back=dir===3;
 const photo=frame===7, sway=frame>=6?0:Math.sin(frame/6*cap),rise=Math.abs(sway)*.65;
 const body=-9-rise, legs=look%6===0?-6.7:-8.0, left=sway*2.1, right=-left;
 const turn=side=>side*tw+face*.65;
 for(const j of [-1,1]){
  const swing=j===-1?left:right, calf=turn(j*1.65)+swing, heel=calf+face*.44;
  line(g,[turn(j*1.55),legs],[calf,-1.35+Math.max(0,swing)*-.37],j===-1?tint(pants,-.20):pants,2.15);
  oval(g,heel+.42*face,-.9+Math.max(0,swing)*-.37,1.44,.8,look%4===0?'#e7ddd0':'#2e2e37');
 }
 const shoulder=3.05*tw, seam=face*.66;
 line(g,[-shoulder+seam,body-4.3],[-3.9*tw+seam-right*.18,body+1.55],shadow,2.15);
 oval(g,-3.9*tw+seam-right*.18,body+2.25,.85,1,skin);
 polygon(g,[[-shoulder+seam,body-4.8],[shoulder+seam,body-4.75],[seam+2.65*tw,body+2.6],[-2.4*tw+seam,body+2.75]],coat);
 polygon(g,[[seam-shoulder,body-4.75],[seam-.7,body-4.75],[seam-.5,body+2.62],[-2.4*tw+seam,body+2.75]],tint(coat,-.10));
 line(g,[seam+shoulder-.3,body-4.15],[seam+2.5*tw,body+2.5],shadow,.7);
 if(!back)line(g,[seam+face*.35,body-4.75],[seam+face*.55,body+2.6],look%4===1?'#e0d2b8':trim,.66);
 if(look%6===0)polygon(g,[[-2.2*tw,body+.1],[2.2*tw,body+.1],[3.05*tw,body+4.4],[-3.0*tw,body+4.4]],shadow);
 if(back||tourist){
  const x=back?-.14:face*-1.9;
  rounded(g,x-1.9,body-4.03,3.9,5.6,.86,tourist?(luggage?'#ae7d4c':'#8b543e'):'#3c4854');
  line(g,[x-1.4,body-2.05],[x+1.4,body-2.05],'#d7b99e99',.65);
 }else if(look%3===0){
  line(g,[seam-1.7,body-4.6],[seam+2.3,body+1.1],'#733e34',.66);
  rounded(g,seam+1.3,body+.4,3,3.45,.65,'#b1835c');
 }
 const wrist=photo?[face*.8+2.9,body-6.6]:[3.8*tw+seam-left*.22,body+1.9];
 line(g,[shoulder+seam-.18,body-4.15],wrist,trim,2.1);
 oval(g,wrist[0],wrist[1]+.32,.81,.96,skin);
 const hx=face*.55,hy=body-6.77;
 oval(g,hx,hy,2.22,2.67,back?topHair:skin);
 if(look%5===1)oval(g,hx-face*.7,hy+.17,1.91,2.5,topHair);
 oval(g,hx-.25*face,hy-1.14,2.28,1.71,topHair);
 if(!back)oval(g,hx+face*.95,hy+.06,.62,.86,tint(skin,.29));
 if(tourist&&look%2===0){
  oval(g,hx,hy-2.1,2.46,1.14,'#ccb188');
  oval(g,hx+face*.55,hy-1.19,3.12,1.0,'#bba176');
 }
 if(camera){
  const cy=photo?body-7.4:body-2.85;
  line(g,[seam-1,body-4.6],[wrist[0],cy+.9],'#292a37',.65);
  rounded(g,seam+.47,cy,3.9,2.8,.48,'#202a34');
  oval(g,seam+2.73,cy+1.37,1.04,1.03,'#708891');
  oval(g,seam+2.88,cy+1.25,.36,.34,'#d0e2d9');
 }
 if(luggage){
  const dx=face===0?4.8:face*5.3, sx=dx>0?1:-1;
  line(g,wrist,[dx,-5.7],'#555e63',.7);
  rounded(g,dx-1.55,-5.61,3.25,5.33,.79,look%2?'#926052':'#57717b');
  line(g,[dx+.40*sx,-5],[dx+.40*sx,-1.5],'#eed8ab88',.58);
  oval(g,dx+.85*sx,-.55,.72,.55,'#232930');
 }
 if(look%7===2)line(g,[seam-1.4,body-4.37],[seam+2,body-4.4],highlight,1.02);
}
function personDirection(p){
 const a=p.state==='enter'?p.depart:p.state==='exit'?p.to:p.from;
 const b=p.state==='enter'?p.from:p.state==='exit'?p.exit:p.to;
 if(!a||!b)return 0;
 const dx=b[0]-a[0],dy=b[1]-a[1],sx=dx*.96-dy*.47,sy=depth(dx,dy);
 return Math.abs(sx)>Math.abs(sy)*1.25?(sx<0?1:2):sy<0?3:0;
}

export function vehicleAt(car){
 const lane=LANES[car.lane],s=car.offset??0;
 return lane.axis==='ns'?[lane.x+s,lane.dir*car.position]:[lane.dir*car.position,lane.y+s];
}

function vehicleBasis(lane, angle=0, reverse=false){
 const a=(reverse?-1:1)*lane.dir, fx=lane.axis==='ns'?0:a, fy=lane.axis==='ns'?a:0;
 const c=Math.cos(angle),s=Math.sin(angle);
 return [fx*c-fy*s,fx*s+fy*c];
}

function carBody(g,kind,coat,f,light){
 const bus=kind==='bus',van=kind==='van'||kind==='ambulance',taxi=kind==='taxi',emergency=kind==='ambulance';
 const size=bus?[27,8.7,17]:van?[19,8.7,14]:[15.8,7.6,9.3], [L,B,Ht]=size;
 const [x,y]=f, [ox,oy]=project(0,0);
 const D=(a,b,z)=>{const q=project(a*x-b*y,a*y+b*x,z);return [q[0]-ox,q[1]-oy]};
 const near=depth(-y,x)>0?1:-1, seeFront=depth(x,y)>0;
 const body=light==='night'?tint(coat,-.18,'#355678'):light==='dusk'?tint(coat,-.10,'#9a655a'):coat;
 const top=tint(body,.23), trim=tint(body,-.42), underside=tint(body,-.62), panel=tint(body,-.15);
 const dark=light==='night'?'#203747':'#425d65', glass=light==='night'?'#577e91':'#759aa4';
 const wheelPath=(at,side,R,z,fill)=>{
  const pts=[];
  for(let i=0;i<12;i++){
   const a=i*cap/12;pts.push(D(at+Math.cos(a)*R,side,z+Math.sin(a)*R));
  }
  polygon(g,pts,fill);
 };
 const wheel=bus?3.55:van?3.05:2.8;
 for(const l of [-L*.62,L*.64]){
  wheelPath(l,-near*(B-.4),wheel,3.05,'#20242b');
  wheelPath(l,near*(B+.04),wheel,3.04,'#262932');
 }
 const z0=3.1,z1=bus||van?Ht-1:5.9,th=kind==='ambulance'?.65:1.2;
 const chamfer=bus?2.1:van?2.9:4.2;
 const outline=[[-L,-B+chamfer],[-L+chamfer,-B],[L-chamfer,-B],[L,-B+chamfer],[L,B-chamfer],[L-chamfer,B],[-L+chamfer,B],[-L,B-chamfer]];
 const faces=[];
 for(let i=0;i<outline.length;i++){
  const a=outline[i],b=outline[(i+1)%outline.length], aa=D(...a,0),bb=D(...b,0);
  // Cull back-facing vertical panels in screen space.
  if(aa[0]<=bb[0])continue;
  faces.push({a,b,i,mid:(aa[1]+bb[1])*.5});
 }
 faces.sort((a,b)=>a.mid-b.mid);
 for(const {a,b,i} of faces){
  const upper=D(...a,z1), lower=D(...a,z0);
  const paint=surface(g,upper,lower,0,[[0,i%2?panel:body],[.46,panel],[1,trim]]);
  polygon(g,[upper,D(...b,z1),D(...b,z0),lower],paint);
  line(g,D(...a,z0),D(...b,z0),underside,.85);
 }
 polygon(g,outline.map(([a,b])=>D(a,b,z1)),top);
 for(const l of [-L*.62,L*.64]){
  wheelPath(l,near*(B+.10),wheel*.89,2.91,'#272b32');
  wheelPath(l,near*(B+.16),wheel*.53,2.9,light==='night'?'#b2b9b9':'#d4d4ce');
  wheelPath(l,near*(B+.19),wheel*.23,2.89,'#565965');
 }
 const quad=(a,b,c,d,fill,stroke,w)=>polygon(g,[D(...a),D(...b),D(...c),D(...d)],fill,stroke,w);
 const long=(lo,hi,z,fill,width)=>line(g,D(lo,near*B+.04*near,z),D(hi,near*B+.04*near,z),fill,width);
 if(bus||van){
  const roof=[[-L+.9,-B+.8],[L-.5,-B+.9],[L-.5,B-.9],[-L+.9,B-.8]];
  polygon(g,roof.map(q=>D(...q,Ht)),tint(body,.28));
  const count=bus?6:3, edge=(L*2-6)/count;
  for(let i=0;i<count;i++){
   const a=-L+3+i*edge, b=a+edge-1.15, y0=near*(B+.04);
   quad([a,y0,Ht-2.4],[b,y0,Ht-2.4],[b,y0,Ht-(bus?8:6.4)],[a,y0,Ht-(bus?8:6.4)],emergency&&i===0?dark:glass);
   line(g,D(a+.75,y0,Ht-3.2),D(b-.4,y0,Ht-3.2),'#edf9fa78',.65);
  }
  const cap=seeFront?L+.06:-L-.06;
  quad([cap,-B*.67,Ht-2.9],[cap,B*.67,Ht-2.9],[cap,B*.67,Ht-7.45],[cap,-B*.67,Ht-7.45],dark);
  line(g,D(cap,-B*.55,Ht-3.5),D(cap,B*.51,Ht-3.9),glass,.92);
  long(-L+2.7,L-1.7,Ht-(bus?10.1:8.2),emergency?'#d73339':bus?'#b5dfca':'#e6ddd0',emergency?2.35:1.2);
  if(bus){
   quad([-3,-4,Ht+.12],[7,-4,Ht+.12],[7,4,Ht+.12],[-3,4,Ht+.12],tint(top,-.18));
   for(let k=-2;k<=5;k+=2)line(g,D(k,-3,Ht+.21),D(k,3,Ht+.21),'#cad5d1',.65);
  }
  if(emergency){
   const z=Ht+.3;
   quad([1,-5,z],[5,-5,z],[5,5,z],[1,5,z],'#b3212b');
   long(-9,-4,5.3,'#fedbda',1.15);
  }
 }else{
  const l=-L*.60,r=L*.56, e=L*.29,k=-L*.38, bz=z1+th*.15, width=B*.81, tw=B*.65;
  quad([l,near*width,bz],[k,near*tw,Ht],[e,near*tw,Ht],[r,near*width,bz],glass);
  quad([e,-tw,Ht],[r,-width,bz],[r,width,bz],[e,tw,Ht],tint(glass,-.22));
  quad([l,-width,bz],[k,-tw,Ht],[k,tw,Ht],[l,width,bz],tint(glass,-.27));
  quad([k,-tw,Ht],[e,-tw,Ht],[e,tw,Ht],[k,tw,Ht],top);
  line(g,D(-.2,near*tw,Ht),D(-.1,near*width,bz),trim,1.32);
  line(g,D(l,near*width,bz),D(r,near*width,bz),'#f0f7eea0',.65);
  long(-L*.46,L*.57,4.8,tint(body,.35),.62);
  if(taxi)quad([-1.7,-2.7,Ht+.7],[2.25,-2.7,Ht+.7],[2.25,2.7,Ht+.7],[-1.7,2.7,Ht+.7],'#fff2b9');
 }
 for(const s of [-1,1]){
  oval(g,...D(L-.78,s*B*.69,z1-(bus||van?8.8:1.6)),1.55,.95,'#fff5db');
  oval(g,...D(-L+.56,s*B*.67,z1-(bus||van?8.1:1.52)),1.36,.93,'#e17172');
 }
 return {L,B,height:Ht};
}

function poleHead(g,x,y,axis,phase,t,halo){
 const [u,v]=project(x,y), shake=phase==='quake';
 const walk=phase==='walk'||(phase==='clear'&&Math.floor(t*3)%2===0);
 const selected=phase===axis?0:phase===axis+'-amber'?1:2;
 const traffic=['#86e5ac','#ffd576','#f2716a'];
 oval(g,u+1,v+1.2,3.9,1.5,'#171f2553');
 line(g,[u,v+1],[u,v-30],'#25313e',2.65);
 line(g,[u-.55,v],[u-.55,v-29],'#a3b1a7',.83);
 rounded(g,u-11,v-32,22,8,2,'#222a32');
 rounded(g,u-10.5,v-31.5,21,6.8,2,'#485054');
 for(let i=0;i<3;i++){
  const vx=u+(i-1)*6.3;
  oval(g,vx,v-28.25,2.52,2.52,'#1d252b');
  if(i===selected){halo(vx,v-28.3,5.5,5.5,selected===2?'red':selected===1?'warm':'green',.38);oval(g,vx,v-28.25,1.93,1.93,traffic[i]);}
 }
 rounded(g,u+2,v-22,8,10,1.4,'#212a2d');
 const colour=walk?'#b2fbac':phase==='clear'&&!walk?'#596466':traffic[2];
 oval(g,u+6,v-19,.85,.85,colour);
 line(g,[u+6,v-17.7],[u+6,v-14.5],colour,1.5);
 if(shake)line(g,[u+3,v-12],[u+9,v-12],traffic[2],.7);
}

export function incidentActors(event,time){
 if(event?.id!=='crash')return [];
 const {lane,position,start}=event, elapsed=Math.max(0,time-start);
 const offset=Math.sign(LANES[lane].x??LANES[lane].y);
 const ease=1-(1-Math.min(elapsed/5.2,1))**2;
 return [
  {kind:'car',coat:'#a6b9cd',size:1,lane,position:position-15,offset:-offset*2.5,angle:.22,emergency:'hazard'},
  {kind:'van',coat:'#8a97a5',size:.96,lane,position:position+14,offset:offset*3.5,angle:-.19,emergency:'hazard'},
  {kind:'ambulance',coat:'#f0eee4',size:1.14,lane,position:452+(position+39-452)*ease,offset:offset*30,reverse:true,emergency:'rescue',arriving:ease<1},
 ];
}
export function shakeAt(event,t,reduced=false){
 if(event?.id!=='quake'||reduced)return [0,0];
 const u=t-event.start;
 if(u<0||u>3.15)return [0,0];
 const amp=Math.min(1,u*4)*Math.max(0,1-u/3.15)**1.35;
 return [Math.sin(u*36)*4.15*amp+Math.sin(u*60)*.83*amp,Math.sin(u*42+1.8)*2.3*amp];
}
function cones(g,event){
 if(event?.id!=='crash')return;
 const lane=LANES[event.lane],wide=Math.sign(lane.x??lane.y);
 for(let i=0;i<4;i++){
  const [x,y]=vehicleAt({lane:event.lane,position:event.position-41-i*10,offset:wide*(11-i*2.2)});
  const [u,v]=project(x,y);
  oval(g,u+1,v+.7,3.8,1.75,'#222b3279');
  polygon(g,[[u-2.35,v-.65],[u-.1,v-6.1],[u+2.2,v-.65]],'#e5844f');
  line(g,[u-1.45,v-2.9],[u+1.2,v-2.9],'#ffedc2',1);
 }
}

export function createDiorama(ctx,{reduced=false}={}){
 const baked=document.createElement('canvas'),over=document.createElement('canvas'),ratio=1.5;
 for(const cv of [baked,over]){cv.width=W*ratio;cv.height=H*ratio;}
 const back=baked.getContext('2d'),front=over.getContext('2d');
 const boards=[], personCache=new Map(),vehicleCache=new Map();
 const haloColors={warm:'#ffd38b',red:'#ff5e51',green:'#8df8b6',white:'#fff3d9',blue:'#80b0ff',pink:'#ff997e'};
 const bulbs=Object.entries(haloColors).reduce((all,[id,col])=>{
  const c=document.createElement('canvas');c.width=c.height=64;
  const b=c.getContext('2d'),gr=b.createRadialGradient(32,32,1,32,32,31.5);
  gr.addColorStop(0,col+'dc');gr.addColorStop(.27,col+'65');gr.addColorStop(.60,col+'23');gr.addColorStop(1,col+'00');
  b.fillStyle=gr;b.fillRect(0,0,64,64);all[id]=c;return all;
 },{});
 const halo=(g,x,y,rx,ry,id,alpha=1)=>{
  const a=g.globalAlpha;g.globalAlpha=a*alpha;g.drawImage(bulbs[id],x-rx,y-ry,rx*2,ry*2);g.globalAlpha=a;
 };
 const pr=seeded(736);
 const rain=Array.from({length:138},()=>[pr()*W,pr()*H,150+pr()*270,8+pr()*11]);
 const leaves=Array.from({length:23},()=>[pr()*W,pr()*H,pr()*.82+.18]);
 const localTone=(g,p,x,y,w,h)=>{
  const grad=g.createLinearGradient(0,0,W*.27,H);
  grad.addColorStop(0,p.studio);grad.addColorStop(.63,p.floor);grad.addColorStop(1,tint(p.floor,-.20));
  g.fillStyle=grad;g.fillRect(x,y,w,h);
 };
 let modeKey='';
 function bake(light){
  const p=palette[light];
  back.setTransform(ratio,0,0,ratio,0,0);front.setTransform(ratio,0,0,ratio,0,0);
  back.clearRect(0,0,W,H);front.clearRect(0,0,W,H);
  const corners=plate(back,p);
  back.save();polygon(back,corners);back.clip();
  sceneGround(back,p,light);
  for(const item of masses)shadeBuilding(back,item,p);
  if(light!=='day'){
   for(const [x,y] of lamps){
    const [u,v]=project(x,y);
    halo(back,u+3,v,32,15,'warm',light==='night'?.5:.28);
   }
   for(const [x,y,key] of [[-247,-158,'white'],[213,-147,'pink'],[282,-135,'blue'],[-219,160,'warm']]){
    const [u,v]=project(x,y);halo(back,u,v,54,18,key,.56);
   }
  }
  back.restore();
  boards.length=0;
  const elements=[];
  masses.forEach((data,i)=>elements.push({x:data.x+data.w*.5,y:data.y+data.d,building:data,index:i}));
  for(const [kind,points] of [['lamp',lamps],['tree',treeSpots],['statue',[[-189,176]]],
    ['vending',[[-153,-271],[-302,-143],[204,-146]]],['bin',[[-159,154],[169,216],[307,171]]]]){
   for(const [x,y] of points)elements.push({x,y,kind});
  }
  for(const e of elements.sort((a,b)=>depth(a.x,a.y)-depth(b.x,b.y))){
   const isNear=e.building&&e.building.y>0 || e.y>140&&depth(e.x,e.y)>107&&e.kind==='tree';
   const g=isNear?front:back;
   if(e.building)building(g,e.building,p,light,e.index,boards);
   else{
    prop(g,e.x,e.y,p,light,e.kind);
    if(e.kind==='lamp'&&light!=='day'){
     const [u,v]=project(e.x+9,e.y,36);
     halo(g,u,v,17,17,'warm',light==='night'?.51:.27);
    }
   }
  }
  modeKey=light;personCache.clear();vehicleCache.clear();
 }
 function person(p,t,event,light,following,view,hit){
  if(!inside(p.x,p.y))return;
  const [u,v]=project(p.x,p.y,Math.abs(p.x)>131&&Math.abs(p.y)>131?2.3:0);
  if(u<view.x-17||u>view.x+view.width+17||v<view.y-10||v>view.y+view.height+31)return;
  if(masses.some(b=>p.x>b.x&&p.x<b.x+b.w&&p.y>b.y&&p.y<b.y+b.d))return;
  const tourist=p.role?.startsWith('観光客');
  const look=tourist?(p.role.includes('旅行')?24:20)+p.id%4:p.id%20;
  const walking=p.state!=='wait'&&event!=='quake';
  const photo=look>=20&&look<24&&p.state==='wait'&&event!=='quake'&&(t+p.sway)%7>5.1;
  const s=p.size*(.99+v/H*.12), dir=personDirection(p);
  const frame=photo?7:walking?Math.floor((t*(5.5+p.speed/36)+p.sway)%6):6;
  if(following===p.id){
   ctx.save();ctx.strokeStyle='#dcf9e8';ctx.lineWidth=1.7;ctx.beginPath();ctx.ellipse(u,v,11,5,0,0,cap);ctx.stroke();
   polygon(ctx,[[u,v-32],[u-4,v-39],[u+4,v-39]],'#dbffec');ctx.restore();
  }
  const [sx,sy]=palette[light].sun;
  oval(ctx,u+sx*6,v+sy*4,5.7*s,1.95*s,light==='day'?'#1b2a344f':'#131b2b60');
  oval(ctx,u,v,3.8*s,1.35*s,'#1b25365a');
  const key=look*32+dir*8+frame;
  if(!personCache.has(key)){
   if(personCache.size>=personCacheMax)personCache.clear();
   const c=document.createElement('canvas');c.width=50;c.height=72;
   const g=c.getContext('2d');g.setTransform(2.5,0,0,2.5,25,63);g.lineCap='round';g.lineJoin='round';
   personSprite(g,look,dir,frame,light);personCache.set(key,c);
  }
  ctx.drawImage(personCache.get(key),u-10*s,v-25.2*s,20*s,28.8*s);
  if(event==='rain'&&p.umbrella){
   const x=u+1.3*s,y=v-19.2*s, r=8.8*s, c=clothing[look%20];
   line(ctx,[x,y],[x,v-8*s],'#c5cbd0',.76);
   ctx.beginPath();ctx.moveTo(x-r,y+1.4*s);ctx.bezierCurveTo(x-r*.61,y-7*s,x+r*.62,y-7*s,x+r,y+1.4*s);
   ctx.quadraticCurveTo(x,y+5*s,x-r,y+1.4*s);ctx.fillStyle=c;ctx.fill();
   ctx.beginPath();ctx.moveTo(x-r,y+1.4*s);ctx.quadraticCurveTo(x-r*.22,y+.2*s,x,y-4.1*s);
   ctx.quadraticCurveTo(x+r*.06,y-.3*s,x+r*.60,y+2.35*s);ctx.strokeStyle='#fff6e36e';ctx.lineWidth=.60;ctx.stroke();
   oval(ctx,x,y-4.3*s,1*s,.8*s,'#e8d9bf');
  }
  hit.push({id:p.id,x:u,y:v-11*s});
 }
 function vehicle(c,v,view,light,t){
  const [x,y]=vehicleAt(c);
  if(!inside(x,y))return;
  const [u,p]=v;
  if(u<view.x-54||u>view.x+view.width+54||p<view.y-43||p>view.y+view.height+43)return;
  const f=vehicleBasis(LANES[c.lane],c.angle,c.reverse);
  const a=c.kind==='bus'?30:c.kind==='van'||c.kind==='ambulance'?21:18,s=c.size;
  const cKey=[c.kind,c.coat,...f].join('/');
  if(!vehicleCache.has(cKey)){
   const buff=document.createElement('canvas');buff.width=171;buff.height=120;
   const g=buff.getContext('2d');g.setTransform(2.25,0,0,2.25,85.5,77);g.lineCap='round';g.lineJoin='round';
   const model=carBody(g,c.kind,c.coat,f,light);
   vehicleCache.set(cKey,{buff,...model});
  }
  const {buff,L,B,height}=vehicleCache.get(cKey),d=(a,b,z)=>project(x+s*(a*f[0]-b*f[1]),y+s*(a*f[1]+b*f[0]),z*s);
  polygon(ctx,[d(-a-2,-B-1,0),d(a+3,-B-1,0),d(a+3,B+2,0),d(-a-2,B+2,0)],light==='day'?'#1a283663':'#111a2e8b');
  if(light!=='day'){
   const [hx,hy]=d(L+12,0,.2), [rx,ry]=d(-L-3,0,0);
   halo(ctx,hx,hy,13*s,6*s,'warm',.47);halo(ctx,rx,ry,9*s,4*s,'red',c.speed<6?.45:.27);
  }
  ctx.drawImage(buff,u-38*s,p-77/2.25*s,76*s,120/2.25*s);
  if(c.emergency){
   const flash=Math.floor(t*3)%2===0;
   if(c.emergency==='rescue'){
    const [posX,posY]=d(3,flash?-3.8:3.8,height+.67);
    halo(ctx,posX,posY,15*s,12*s,'red',.87);oval(ctx,posX,posY,2.55*s,1.55*s,flash?'#fff4d3':'#ff755c');
   }else if(flash){
    for(const side of [-1,1]){
     const [px,py]=d(-L,side*B*.69,4);
     halo(ctx,px,py,7,5,'warm',.78);oval(ctx,px,py,1.55,1.15,'#ffca77');
    }
   }
  }
 }
 function weather(view,t,event,p){
  if(event==='rain'){
   for(const [x,y,v,len] of rain){
    const px=(x+t*v*.29)%W,py=(y+t*v)%H;
    line(ctx,[px,py],[px-4,py+len],'#c3e7f65e',.85);
   }
  }else if(event==='wind'){
   for(const [x,y,v] of leaves){
    const a=(x+t*(67+140*v))%W,b=y+Math.sin(t*4+x)*15;
    line(ctx,[a,b],[a+3*v,b-2*v],'#ffcb7f',1.5);
   }
  }else if(event==='music'){
   const [u,v]=project(161,198);
   halo(ctx,u,v,17,9,'warm',.7);
   oval(ctx,u,v,4,2,'#222d388a');
   line(ctx,[u,v],[u,v-13],'#b38382',4.5);oval(ctx,u,v-16,2.6,3,'#efc7a5');
   oval(ctx,u-3,v-8,3.29,4.1,'#e8b76e');
   for(let i=0;i<3;i++)text(ctx,'♪',u+8+i*7,v-10-((t*15+i*13)%40),8.5,i%2?p.warm:'#fef5de');
  }
  const v=ctx.createRadialGradient(W*.52,H*.56,223,W*.51,H*.53,H*.77);
  v.addColorStop(0,'#0a183000');v.addColorStop(1,'#0a18304e');
  ctx.fillStyle=v;ctx.fillRect(view.x,view.y,view.width,view.height);
 }
 return (city,light,view,following)=>{
  if(modeKey!==light)bake(light);
  const p=palette[light],event=city.event?.id,t=city.time;
  const [dx,dy]=shakeAt(city.event,t,reduced), {canvas}=ctx;
  const sx=canvas.width/view.width,sy=canvas.height/view.height;
  ctx.setTransform(sx,0,0,sy,-view.x*sx,-view.y*sy);
  localTone(ctx,p,view.x,view.y,view.width,view.height);
  ctx.save();ctx.translate(dx,dy);ctx.drawImage(baked,0,0,W,H);
  panels(ctx,boards,t,event,light);
  if(event==='rain'){
   for(const [x,y,c] of [[75,57,'blue'],[-93,-30,'warm'],[-143,67,'white'],[109,144,'pink'],[223,95,'blue']]){
    const [u,v]=project(x,y);halo(ctx,u,v,24,5,c,.63);
   }
  }
  cones(ctx,city.event);
  const movers=[];
  for(const c of city.cars.concat(incidentActors(city.event,t))){
   const [x,y]=vehicleAt(c);if(inside(x,y))movers.push({c,v:project(x,y),d:depth(x,y)});
  }
  for(const p of city.humans)if(inside(p.x,p.y))movers.push({h:p,d:depth(p.x,p.y)});
  for(const [x,y,axis] of signalsAt)movers.push({signal:[x,y,axis],d:depth(x,y)});
  const hit=[];
  for(const e of movers.sort((a,b)=>a.d-b.d)){
   if(e.c)vehicle(e.c,e.v,view,light,t);
   else if(e.h)person(e.h,t,event,light,following,view,hit);
   else poleHead(ctx,...e.signal,city.phase.id,t,(...args)=>halo(ctx,...args));
  }
  ctx.drawImage(over,0,0,W,H);
  weather(view,t,event,p);
  ctx.restore();
  return hit;
 };
}
