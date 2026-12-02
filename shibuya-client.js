import {createCity,CROSSINGS,LANES,seeded} from '/shibuya-sim.mjs';

const $=id=>document.getElementById(id);
const cv=$('street'), ctx=cv.getContext('2d');
const W=1080,H=740, city=createCity(), rnd=seeded(1104);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const sky={
 night:{bg:'#151934',fog:'#364575',ground:'#243449',road:'#303950',lane:'#8c93ab',stripe:'#f1e9e8',tile:'#4a536a',tileAlt:'#3c4962',wall:'#293551',wall2:'#202945',roof:'#3c4d66',glass:'#243956',edge:'#687e9e',beam:'#69fff2',label:'#e6f8ff',shadow:'#0d1630'},
 dusk:{bg:'#52394f',fog:'#d48481',ground:'#644c61',road:'#574c62',lane:'#a893a0',stripe:'#fff1e7',tile:'#847083',tileAlt:'#716074',wall:'#5c556b',wall2:'#433650',roof:'#8b788c',glass:'#4b5a80',edge:'#c69da1',beam:'#ffd79f',label:'#fff4e5',shadow:'#2c2039'},
 day:{bg:'#a7cbd9',fog:'#cedee9',ground:'#849fae',road:'#556b7d',lane:'#a9bec6',stripe:'#fff6df',tile:'#a7babb',tileAlt:'#bac5c4',wall:'#778fa6',wall2:'#4b6587',roof:'#bdcbd0',glass:'#4b7094',edge:'#b3c7d4',beam:'#84f2dc',label:'#fcf7ef',shadow:'#354c67'},
};
const stateLabel={wait:'信号が変わるのを待っています',approach:'交差点に向かっています',enter:'横断を始めました',cross:'交差点を渡っています',exit:'向こう側の歩道へ'};
let light='night',speed=1,paused=reduce,following=null,dirty=true,viewVisible=true,last=0,lastUi=-1,phaseKey='',logKey=-1,hit=[],backgroundKey='',visibleWidth=W,paintedAt=0;
const stage=document.createElement('canvas');stage.width=W*1.5;stage.height=H*1.5;
let g=ctx;
const P=(x,y,z=0)=>{
 const depth=x*.16+y*.47,k=1.12+Math.max(-.25,Math.min(.25,depth/1450));
 return [W*.51+(x*1.02-y*.435)*k,H*.626+(depth-z*.92)*k];
};
function poly(points,fill,stroke,line=1){
 g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
 if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=line;g.stroke()}
}
function segment(a,b,stroke,w=1){g.beginPath();g.moveTo(...a);g.lineTo(...b);g.strokeStyle=stroke;g.lineWidth=w;g.stroke()}
function ground(x1,y1,x2,y2,c,stroke){poly([P(x1,y1),P(x2,y1),P(x2,y2),P(x1,y2)],c,stroke)}
function disk(x,y,rx,ry,c){g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=c;g.fill()}
function txt(s,x,y,size,c,weight=700,align='left'){g.font=weight+' '+size+'px system-ui,sans-serif';g.textAlign=align;g.textBaseline='middle';g.fillStyle=c;g.fillText(s,x,y)}
const neons=['#83ffee','#ff84bf','#8db8ff','#ffd581','#b99cff','#edfbff'];
const wallGroups=[
 // The station-side view is compressed like a street-level telephoto, with urban layers behind both corners.
 {x:-790,y:-910,w:170,d:151,h:461,accent:2,tower:true},
 {x:-600,y:-870,w:147,d:112,h:510,accent:0,tower:true},
 {x:-455,y:-855,w:138,d:112,h:465,accent:5,tower:true},
 {x:-338,y:-835,w:113,d:189,h:390,accent:2,tower:true},
 {x:-230,y:-806,w:119,d:174,h:480,accent:4,tower:true},
 {x:147,y:-815,w:139,d:118,h:487,accent:2,tower:true},
 {x:291,y:-810,w:146,d:152,h:520,accent:0,tower:true},
 {x:423,y:-814,w:185,d:188,h:424,accent:4,tower:true},
 {x:-738,y:-682,w:156,d:291,h:301,accent:1,tower:true},
 {x:-584,y:-674,w:107,d:276,h:366,accent:2,tower:true},
 {x:-468,y:-633,w:144,d:247,h:316,accent:2,tower:true},
 {x:-316,y:-653,w:110,d:181,h:400,accent:3,tower:true},
 {x:-207,y:-632,w:86,d:239,h:256,accent:1, sign:'CENTER GAI'},
 {x:141,y:-657,w:100,d:199,h:326,accent:0,tower:true},
 {x:239,y:-632,w:143,d:215,h:393,accent:4,tower:true},
 {x:380,y:-520,w:165,d:183,h:424,accent:2,tower:true},
 {x:-674,y:-384,w:167,d:243,h:238,accent:4,sign:'CINEMA'},
 {x:-505,y:-375,w:125,d:237,h:262,accent:3,sign:'渋谷センター街',screen:'city'},
 {x:-378,y:-390,w:235,d:180,h:316,accent:0,sign:'SHIBUYA TSUTAYA',title:'QFRONT',screen:'ocean'},
 {x:146,y:-435,w:94,d:139,h:214,accent:5,sign:'井の頭通り'},
 {x:145,y:-362,w:174,d:148,h:270,accent:1,sign:'SHIBUYA109',title:'MAGNET',screen:'pop'},
 {x:326,y:-349,w:132,d:205,h:315,accent:2,tower:true,sign:'SHIBUYA',screen:'music'},
 {x:462,y:-373,w:174,d:231,h:284,accent:4,sign:'TOKYO'},
 {x:-596,y:165,w:397,d:159,h:77,accent:0,station:true,sign:'JR　渋谷駅　ハチ公口'},
 {x:-746,y:165,w:152,d:265,h:147,accent:1,sign:'MARK CITY'},
 {x:351,y:166,w:117,d:122,h:105,accent:4,sign:'渋谷駅前'},
 {x:473,y:159,w:178,d:155,h:146,accent:0,sign:'SHIBUYA STATION'},
];
const blocks=wallGroups.sort((a,b)=>P(a.x+a.w*.5,a.y+a.d)[1]-P(b.x+b.w*.5,b.y+b.d)[1]);
const views=[];
const lamps=[[-150,-179],[-152,189],[152,-179],[152,194],[-275,138],[274,-137],[137,328],[-136,-328],[-323,142],[338,-140],[141,-438],[-141,388]];
const rain=Array.from({length:145},()=>[rnd()*W,rnd()*H,180+rnd()*380,6+rnd()*9]);
const specs=Array.from({length:65},()=>[rnd()*W,rnd()*H,rnd()*.8+.2]);
const halo=Object.fromEntries(Object.entries({warm:'#ffdf8a',hot:'#ff5693',white:'#e6faff',mint:'#7effd6',blue:'#9886ff',red:'#ff647f'}).map(([k,c])=>{
 const a=document.createElement('canvas');a.width=64;a.height=64;const b=a.getContext('2d');
 const q=b.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,c+'bd');q.addColorStop(.2,c+'62');q.addColorStop(1,c+'00');
 b.fillStyle=q;b.fillRect(0,0,64,64);return [k,a];
}));
function glow(x,y,rx,ry,key,alpha=1){
 const held=g.globalAlpha;g.globalAlpha*=alpha;
 g.drawImage(halo[key],x-rx,y-ry,2*rx,2*ry);g.globalAlpha=held;
}

function onFace(b,y,z,w,h,offset=0){
 const right=b.x+(b.w+w)/2+offset, left=right-w;
 const a=P(left,y,z),v=P(right,y,z),bottom=P(left,y,z-h);
 g.transform((v[0]-a[0])/w,(v[1]-a[1])/w,0,(bottom[1]-a[1])/h,a[0],a[1]);
}
function building(b,p){
 const {x,y,w,d,h}=b,a=P(x,y,h),q=P(x+w,y,h),r=P(x+w,y+d,h),s=P(x,y+d,h),Z=P(x+w,y+d),Y=P(x,y+d),X=P(x+w,y);
 const neon=neons[b.accent], fend=y+d, face=(u,z)=>P(u,fend+.4,z), side=(v,z)=>P(x+w+.4,v,z);
 const front=g.createLinearGradient(s[0],s[1],Y[0],Y[1]);front.addColorStop(0,b.tower?p.wall2:p.wall);front.addColorStop(.65,p.wall);front.addColorStop(1,p.wall2);
 poly([s,r,Z,Y],front,p.edge,1.1);poly([q,r,Z,X],p.wall2,p.edge,.85);
 const rows=Math.max(1,Math.floor((h-10)/15)), cols=Math.floor(w/15), sideCols=Math.floor(d/22);
 const lit=['#fbdf91','#ebdbca','#a6d6f2','#aeb3ff','#bdeee9'];
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const u=x+5+i*15,z=9+j*15;if(u+10>x+w-3)continue;
  const salt=(j*133+i*99+w+Math.abs(x))%41,wed=i%5===0&&b.tower;
  const tint=light==='day'?p.glass:salt<17?lit[(j*3+i*7)%lit.length]:p.glass;
  g.globalAlpha=wed?.47:1;
  poly([face(u,z+8),face(u+(wed?5:10),z+8),face(u+(wed?5:10),z),face(u,z)],tint);
 }
 g.globalAlpha=1;
 for(let j=0;j<rows;j++)for(let i=0;i<sideCols;i++){
  const v=y+7+i*22,z=9+j*15;
  const tint=light==='day'?p.glass:(j*17+i*11+w)%19<6?lit[(j+i)%lit.length]:'#385174';
  poly([side(v,z+7),side(v+13,z+7),side(v+13,z),side(v,z)],tint);
 }
 for(let i=1;i<cols;i+=3){
  segment(face(x+i*15-2,5),face(x+i*15-2,h-2),p.edge,b.tower?1.25:.55);
 }
 for(const k of [27,.43*h,.74*h,h-5]){
  if(k>h-2)continue;
  segment(face(x,k),face(x+w,k),p.edge,k===27?2:1);
 }
 poly([a,q,r,s],p.roof,p.edge,1.35);
 poly([P(x+5,y+6,h+1),P(x+w-5,y+6,h+1),P(x+w-5,fend-7,h+1),P(x+5,fend-7,h+1)],p.wall2);
 if(h<210){const ux=x+w*.22,uy=y+d*.21;poly([P(ux,uy,h+5),P(ux+w*.34,uy,h+5),P(ux+w*.34,uy+d*.28,h+5),P(ux,uy+d*.28,h+5)],p.roof,p.edge)}
 if(light!=='day'){g.globalAlpha=.48;segment(s,r,neon,b.tower?.75:1.6);g.globalAlpha=1}
 if(!b.tower||b.sign){
  const sh=Math.min(w-12,b.station?245:177);
  g.save();onFace(b,fend+.8,b.station?53:33,sh,22);
  g.fillStyle=b.station?'#102b3c':'#10192f';g.fillRect(0,0,sh,22);
  g.strokeStyle=neon;g.lineWidth=1.1;g.strokeRect(0,0,sh,22);
  txt(b.sign||'SHIBUYA',sh/2,11,b.station?15:Math.min(13,sh/9),neon,900,'center');
  g.restore();
  // Bright shop windows and canopies keep the sidewalk from reading as an empty suburb.
  for(let i=0;i<Math.floor((w-14)/31);i++){
   const a=x+8+i*31, z=b.station?27:15;
   poly([face(a,z),face(a+24,z),face(a+24,2),face(a,2)],i%3===0?'#6ab3cd':i%3===1?'#f8d699':'#9a8cbf',p.wall2);
   segment(face(a,z),face(a+24,z),neon,1.7);
  }
 }
 if(b.title){
  g.save();onFace(b,fend+.55,h-6,w-14,25);
  g.fillStyle='#141c37';g.fillRect(0,0,w-14,25);txt(b.title,(w-14)/2,12,b.title==='QFRONT'?20:18,'#fff7ff',950,'center');g.restore();
 }
 if(b.screen){
  const screenH=b.screen==='ocean'?172:b.screen==='pop'?151:b.screen==='city'?104:115;
  const screenW=b.w-(b.screen==='ocean'?18:16), top=b.h-(b.title?36:29);
  views.push({b,y:fend+1,z:top,w:screenW,h:screenH});
 }
}

function scenery(){
 const p=sky[light];g=stage.getContext('2d');g.setTransform(1.5,0,0,1.5,0,0);
 const tone=g.createLinearGradient(0,0,0,H);tone.addColorStop(0,p.bg);tone.addColorStop(.54,p.fog);tone.addColorStop(1,p.ground);g.fillStyle=tone;g.fillRect(0,0,W,H);
 const grid=[[-1040,-1100,-133,-133],[133,-1100,1040,-133],[-1040,133,-133,920],[133,133,1040,920]];
 ground(-1050,-1070,1040,950,p.ground);
 ground(-131,-1070,131,950,p.road);ground(-1050,-131,1040,131,p.road);
 for(const [x,y,x2,y2] of grid){
  ground(x,y,x2,y2,p.tile,p.edge);
  ground(x+6,y+6,x2-6,y2-6,p.tileAlt,p.tile);
  g.save();g.globalAlpha=.46;
  for(let xx=x+18;xx<x2-7;xx+=23)segment(P(xx,y+8),P(xx,y2-8),p.edge,.65);
  for(let yy=y+15;yy<y2-7;yy+=19)segment(P(x+8,yy),P(x2-8,yy),p.edge,.65);
  g.restore();
 }
 // Reflected pixels stay mostly near the façades, leaving the roadway legible.
 if(light!=='day'){
  for(const [x,y,key] of [[-220,-155,'mint'],[-188,-106,'blue'],[178,-147,'hot'],[148,-89,'hot'],[-199,166,'warm'],[201,66,'blue'],[-300,-125,'warm'],[140,-318,'white']]){
   const [a,b]=P(x,y);glow(a,b,104,27,key,light==='night'?.52:.28);
  }
 }
 for(const s of [-1,1]){
  for(const offset of [-129,-60,0,60,129]){
   const side=Math.abs(offset)===129, center=offset===0;
   const colour=side?p.edge:center?'#c5a471':p.lane, weight=side?2.2:center?1.8:1.25;
   if(side||center){
    segment(P(offset,137*s),P(offset,930*s),colour,weight);
    segment(P(137*s,offset),P(930*s,offset),colour,weight);
   }else for(let j=175;j<880;j+=39){
    segment(P(offset,s*j),P(offset,s*(j+19)),colour,weight);
    segment(P(s*j,offset),P(s*(j+19),offset),colour,weight);
   }
  }
  segment(P(-117,164*s),P(118,164*s),p.stripe,3.8);
  segment(P(165*s,-118),P(165*s,118),p.stripe,3.8);
 }
 for(const [i,[a,b]] of CROSSINGS.entries()){
  const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy),nx=-dy/L,ny=dx/L;
  const breadth=i<4?18:16, step=i<4?15:19;
  for(let pos=14;pos<L-13;pos+=step){
   const f=t=>[a[0]+dx*t/L,a[1]+dy*t/L],k=f(pos),m=f(Math.min(pos+(i<4?8:9.5),L-12));
   const map=([x,y],side)=>P(x+nx*breadth*side,y+ny*breadth*side);
   g.globalAlpha=i<4?.94:.79;poly([map(k,1),map(m,1),map(m,-1),map(k,-1)],p.stripe);
  }
  g.globalAlpha=1;
 }
 for(const [x,y] of [[-155,-151],[154,-153],[-154,152],[153,154]]){
  ground(x-9,y-10,x+9,y+10,'#dcb769');
  for(let i=-6;i<=6;i+=3)for(let j=-7;j<=7;j+=4){const [u,v]=P(x+i,y+j);disk(u,v,.75,.6,'#fff0ad')}
 }
 views.length=0; for(const b of blocks)building(b,p);
 for(const [x,y] of lamps){
  const [a,b]=P(x,y);segment([a,b],[a,b-35],p.edge,2.25);segment([a,b-35],[a+9,b-38],p.edge,2.5);
  disk(a+8,b-38,4.5,2,p.label);
  if(light!=='day')glow(a+8,b-38,27,25,'warm',.8);
 }
 // Small public-space details near the station flag the foreground as a plaza, not a vacant lot.
 const [hx,hy]=P(-187,190);
 poly([[hx-13,hy+4],[hx+6,hy+7],[hx+13,hy+2],[hx-7,hy-2]],'#1f2b43');
 g.fillStyle='#46566c';g.fillRect(hx-7,hy-5,13,7);
 disk(hx,hy-9,5,3,'#a5816f');disk(hx-3,hy-13,2.7,2.8,'#a5816f');
 const [nxp,nyp]=P(-202,210);
 txt('ハチ公前',nxp,nyp,9,p.label,820,'center');
 g=ctx;
}

function screens(t,mode){
 const p=sky[light];
 for(const v of views){
  const {b,w,h}=v;
  if(P(b.x+b.w*.5,b.y+b.d,b.h/2)[0]<-180||P(b.x+b.w*.5,b.y+b.d,b.h/2)[0]>W+180)continue;
  g.save();onFace(b,v.y,v.z,w,h);
  g.fillStyle='#111c32';g.fillRect(-4,-5,w+8,h+10);
  g.strokeStyle=neons[b.accent];g.lineWidth=1.6;g.strokeRect(-2,-2,w+4,h+4);
  g.beginPath();g.rect(0,0,w,h);g.clip();
  const colours=b.screen==='ocean'?['#0666aa','#14cdc4','#072c68']:b.screen==='pop'?['#902170','#ed68a7','#64227e']:b.screen==='city'?['#864418','#df824b','#c84b54']:['#361468','#565cba','#2381b3'];
  const grad=g.createLinearGradient(0,h,w,0);grad.addColorStop(0,colours[0]);grad.addColorStop(.5,colours[1]);grad.addColorStop(1,colours[2]);
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  if(b.screen==='ocean'){
   const ex=w*.5,ey=h*.55;
   for(let j=0;j<5;j++){
    g.beginPath();g.moveTo(0,h*(.42+j*.14));g.bezierCurveTo(w*.24,h*(.21+j*.15),w*.68,h*(.67+j*.08),w,h*(.31+j*.14));
    g.strokeStyle=j%2?'#acffea75':'#e1fff26d';g.lineWidth=j===0?2.6:1.25;g.stroke();
   }
   if(mode==='screen'){
    for(let i=0;i<5;i++){
     const x=w*(.16+i*.17),y=h*(.48+Math.sin(t*2+i)*.075),r=7+(i%3)*3;
     glow(x,y,r*2,r*2,'mint');disk(x,y,r,r*.58,'#aaffef');
     for(let j=-2;j<=2;j++)segment([x+j*r*.34,y+2],[x+j*r*.34+Math.sin(t*4+j)*r*.28,y+r*1.38],'#adf9ff',1.5);
    }
    txt('さかなの海',ex,h*.78,w*.093,'#efffff',940,'center');
   }else{
    const fishX=ex+Math.sin(t*.8)*w*.088;
    disk(fishX,ey,w*.16,h*.105,'#c7fff2');poly([[fishX-w*.13,ey],[fishX-w*.27,ey-h*.09],[fishX-w*.26,ey+h*.1]],'#bcfff9');
    disk(fishX+w*.10,ey-h*.018,3.3,3.4,'#164575');
    txt('SAKANA VISION',ex,h*.78,w*.086,'#f1ffff',980,'center');
   }
   txt('Q’s EYE  /  SHIBUYA CROSSING',w*.07,h*.13,w*.045,'#eaffff',850);
   txt('SHIBUYA  •  TOKYO',ex,h*.91,w*.048,'#d1fbff',800,'center');
  } else if(b.screen==='pop'){
   for(let j=0;j<7;j++){
    const x=((t*7+j*w*.22)%(w+w*.30))-w*.15;
    disk(x,h*.44+Math.cos(t+j)*h*.1,w*.12,w*.12,j%2?'#ffbce477':'#ffd08788');
   }
   txt('109',w*.50,h*.50,w*.45,'#fff5fc',1000,'center');
   txt('SHIBUYA',w*.51,h*.79,w*.139,'#fff2fb',950,'center');
   txt('C I T Y  P O P',w*.52,h*.91,w*.055,'#fff4c5',850,'center');
  } else if(b.screen==='city'){
   for(let i=0;i<6;i++)poly([[i*w/5,0],[i*w/5+10,0],[i*w/5-24,h],[i*w/5-31,h]],'#ffedcb55');
   txt('渋谷',w*.52,h*.37,w*.35,'#fff6cd',960,'center');
   txt('CENTER GAI',w*.50,h*.73,w*.102,'#fff4da',960,'center');
  } else {
   for(let i=0;i<9;i++) {
    const bar=h*(.17+(Math.sin(t*2+i*.7)+1)*.10);
    g.fillStyle=i%2?'#97ecff80':'#e8baff89';g.fillRect(w*.045+i*w*.106,h*.86-bar,w*.06,bar);
   }
   txt('TOKYO',w*.5,h*.32,w*.21,'#f7fbff',980,'center');
   txt('AFTER DARK',w*.5,h*.57,w*.091,'#d6ffff',960,'center');
  }
  g.globalAlpha=.09;g.fillStyle='#0e1238';for(let y=1;y<h;y+=3)g.fillRect(0,y,w,1);g.globalAlpha=1;
  g.strokeStyle=p.label;g.lineWidth=.7;g.strokeRect(.4,.4,w-.8,h-.8);g.restore();
 }
}

function signals(t){
 const phase=city.phase.id,walk=phase==='walk'||(phase==='clear'&&Math.floor(t*3)%2===0);
 function frame(x,y,axis){
  const [u,v]=P(x,y),walkColour=phase==='clear'&&!walk?'#465c66':walk?'#80ffae':'#ff718e';
  const lit=phase===axis?0:phase===axis+'-amber'?1:2, carColour=['#85ffc1','#ffe082','#ff8093'][lit];
  segment([u,v+2],[u,v-33],'#7392a4',2.5);
  g.fillStyle='#0d1d2d';g.fillRect(u-13,v-32,26,11);g.strokeStyle='#839ab0';g.strokeRect(u-13,v-32,26,11);
  for(let i=0;i<3;i++)disk(u+(i-1)*7,v-26.5,i===lit?2.8:2.3,i===lit?3.2:2.6,i===lit?carColour:'#435463');
  g.fillStyle='#0f2232';g.fillRect(u+3,v-19,10,10);g.strokeStyle='#8094a2';g.strokeRect(u+3,v-19,10,10);
  segment([u+7,v-14],[u+9,v-14],walkColour,2.8);disk(u+8,v-17,1.15,1.15,walkColour);
  g.globalAlpha=.25;disk(u+(lit-1)*7,v-26,6,6,carColour);g.globalAlpha=1;
 }
 frame(-149,-151,'ew');frame(149,-151,'ns');frame(-149,151,'ns');frame(149,151,'ew');
}

function carXY(c){const lane=LANES[c.lane];return lane.axis==='ns'?[lane.x,lane.dir*c.position]:[lane.dir*c.position,lane.y]}
function drawCar(c){
 const lane=LANES[c.lane],[x,y]=carXY(c),[vx,vy]=P(x,y);
 if(vx< -60||vx>W+60||vy< -55||vy>H+55)return;
 const transport=c.kind==='bus',van=c.kind==='van';
 const L=(transport?26:van?20:16)*c.size,B=(transport?9.2:8.5)*c.size,roof=transport?16:van?12:8,axis=lane.axis==='ns';
 const pt=(a,b,z=0)=>P(x+(axis?b:a),y+(axis?a:b),z);
 poly([pt(-L-2,-B),pt(L+4,-B),pt(L+4,B+4),pt(-L-2,B+4)],'#0e142c9e');
 const at=(l,b,z)=>pt(l*L,b*B,z);
 if(transport||van){
  poly([at(-1,-1,roof),at(1,-1,roof),at(1,1,roof),at(-1,1,roof)],c.coat,'#37486e');
  poly([at(-1,1,roof),at(1,1,roof),at(1,1,0),at(-1,1,0)],c.coat,'#34496a');
  poly([at(lane.dir,-1,roof-2),at(lane.dir,1,roof-2),at(lane.dir,1,6),at(lane.dir,-1,6)],'#577998');
  for(let i=0;i<(transport?5:2);i++){
   const u=-.83+i*(transport?.33:.63);
   poly([at(u,1,roof-2),at(u+.25,1,roof-2),at(u+.25,1,roof-7),at(u,1,roof-7)],'#274563');
  }
  segment(at(-.9,1,5),at(.9,1,5),transport?'#559a96':'#606786',2.2);
 }else{
  poly([at(-1,-1,5),at(1,-1,5),at(1,1,5),at(-1,1,5)],c.coat,'#24354b');
  poly([at(-1,1,5),at(1,1,5),at(1,1,0),at(-1,1,0)],'#455674');
  poly([at(-.60,-.85,5),at(.64,-.85,5),at(.58,.85,5),at(-.59,.85,5)],'#425d84');
  poly([at(-.35,-.62,roof),at(.31,-.62,roof),at(.31,.62,roof),at(-.35,.62,roof)],c.coat);
  if(c.kind==='taxi'){
   const [tx,ty]=pt(0,0,roof+.9);disk(tx,ty,3.3,2,'#ffedb3');
   if(light!=='day')glow(tx,ty,10,8,'warm',.54);
  }
 }
 for(const side of [-1,1]){
  const [a,b]=pt(lane.dir*L,side*B*.72,4);disk(a,b,2.4,1.7,'#fffce4');
  const [u,v]=pt(-lane.dir*L,side*B*.67,4);disk(u,v,2.1,1.5,'#ff748e');
  if(light!=='day'){
   glow(a,b,17,11,'warm',.75);
   glow(u,v,10,7,'red',c.speed<10?.6:.31);
  }
 }
}

function human(p,t,mode){
 const [u,v]=P(p.x,p.y),s=p.size*(.90+v/H*.30),moving=p.state!=='wait',stride=moving?Math.sin(t*12+p.sway)*2.2:0;
 if(u<0||u>W||v<0||v>H)return;
 if((p.state==='approach'||p.state==='exit')&&blocks.some(b=>p.x>b.x&&p.x<b.x+b.w&&p.y>b.y&&p.y<b.y+b.d))return;
 if(following===p.id){
  g.save();g.strokeStyle='#adffea';g.lineWidth=1.8;g.beginPath();g.ellipse(u,v,12,5,0,0,Math.PI*2);g.stroke();poly([[u,v-26],[u-4,v-32],[u+4,v-32]],'#baf8ee');g.restore();
 }
 disk(u+1.8,v+1,5.2*s,2.2*s,'#10152eae');
 segment([u-1.2*s,v-5*s],[u-2.3*s+stride,v],'#162036',2.3*s);
 segment([u+1.2*s,v-5*s],[u+2.4*s-stride,v],'#34445e',2.15*s);
 segment([u-2*s,v-7*s],[u-3.1*s+stride*.45,v-4*s],p.coat,1.6*s);
 segment([u+2*s,v-7*s],[u+3.1*s-stride*.45,v-4*s],p.coat,1.6*s);
 segment([u,v-4*s],[u,v-10*s],p.coat,5.2*s);
 if(p.bag)disk(u+2.6*s,v-6*s,1.7*s,2.4*s,'#ceb491');
 disk(u,v-12.3*s,2.5*s,2.65*s,p.skin);
 disk(u-.4*s,v-13.8*s,2.1*s,1.4*s,'#30334c');
 if(mode==='rain'&&p.umbrella){
  const x=u+1,y=v-16*s;segment([x,y],[x,v-7],'#8faabb',.9);
  disk(x,y,7.9*s,4.65*s,p.coat);segment([x-5*s,y+1],[x+5*s,y+1],'#f3fcff53',.8);
 }
 hit.push({id:p.id,x:u,y:v-8*s});
}

function atmosphere(t,mode,p){
 if(mode==='rain'){
  for(const [x0,y0,v,len] of rain){
   const x=(x0+t*v*.35)%W,y=(y0+t*v)%H;
   segment([x,y],[x-4,y+len],'#b0d5f25e',.9);
  }
  const grad=g.createLinearGradient(0,H*.3,0,H);grad.addColorStop(0,'#8cade600');grad.addColorStop(1,'#9bd8f222');
  g.fillStyle=grad;g.fillRect(0,0,W,H);
 }else if(mode==='wind'){
  for(const [i,[a,b,c]] of specs.slice(0,24).entries()){
   const x=(a+t*(50+160*c))%W,y=b+Math.sin(t*3+i)*13;
   g.save();g.translate(x,y);g.rotate(t*4*c+i);g.fillStyle=i%2?'#f0bb81':'#fcda9c';g.fillRect(0,0,3.5,2);g.restore();
  }
 }else if(mode==='music'){
  const [x,y]=P(158,199);
  disk(x,y,16,5,'#f4c4815b');segment([x,y],[x,y-14],'#ec9ea7',5);disk(x,y-16,3,3,'#eac5a8');disk(x-4,y-8,3.5,4,'#e4bb7d');
  for(let i=0;i<4;i++)txt('♪',x+6+i*10,y-9-((t*17+i*11)%39),10,i%2?p.beam:'#fce0a4');
 }
 const vignette=g.createRadialGradient(W*.5,H*.53,H*.36,W*.5,H*.53,W*.80);vignette.addColorStop(0,'#08131b00');vignette.addColorStop(1,light==='day'?'#20374935':'#090f3f59');
 g.fillStyle=vignette;g.fillRect(0,0,W,H);
}

function draw(){
 const p=sky[light],mode=city.event?.id;
 if(light!==backgroundKey){scenery();backgroundKey=light}
 const scaleX=cv.width/visibleWidth, scaleY=cv.height/H;
 g=ctx;g.setTransform(scaleX,0,0,scaleY,-(W-visibleWidth)*scaleX/2,0);g.drawImage(stage,0,0,W,H);
 if(mode==='rain'){
  g.save();g.globalAlpha=.27;
  for(const [x,y,k] of [[-87,122,0],[60,-42,1],[92,178,2],[-198,-52,0],[-66,-81,3]]){const [a,b]=P(x,y);disk(a,b,25,8,neons[k]);disk(a,b+2,34,3,neons[k])}g.restore();
 }
 screens(city.time,mode);
 hit=[];
 const movers=[...city.cars.map(c=>({c,v:P(...carXY(c))[1]})),...city.humans.map(h=>({h,v:P(h.x,h.y)[1]}))];
 movers.sort((a,b)=>a.v-b.v);
 for(const o of movers)o.c?drawCar(o.c):human(o.h,city.time,mode);
 signals(city.time);atmosphere(city.time,mode,p);
}

function fit(){
 const box=cv.getBoundingClientRect();
 const dpr=Math.min(devicePixelRatio||1,1.75);
 if(!box.width||!box.height)return;
 visibleWidth=Math.min(W,H*box.width/box.height);
 cv.width=Math.min(1800,Math.round(box.width*dpr));cv.height=Math.min(1120,Math.round(box.height*dpr));dirty=true;
 if(paused||!viewVisible)draw();
}
function updateUi(force=false){
 const uiTick=Math.floor(city.time*5);
 if(!force&&uiTick===lastUi)return;
 lastUi=uiTick;
 const f=city.phase;
 if(phaseKey!==f.id){
  phaseKey=f.id;$('phaseName').textContent=f.label;$('phaseDetail').textContent=f.detail;
  $('phaseDot').dataset.tint=f.id.includes('stop')?'red':f.id.includes('amber')||f.id==='clear'?'amber':'green';
 }
 $('seconds').textContent=Math.ceil(f.left);
 $('walked').textContent=city.walked.toLocaleString('ja-JP');$('vehicles').textContent=city.vehicles.toLocaleString('ja-JP');
 $('waiting').textContent=city.humans.filter(p=>p.state==='wait').length;
 const person=city.humans.find(p=>p.id===following);
 $('personDetail').hidden=!person;
 if(person){$('personName').textContent=person.role;$('personState').textContent=stateLabel[person.state]||''}else following=null;
 const current=city.event;
 $('eventBanner').hidden=!current;$('eventNext').disabled=!!current||paused;
 if(current)$('eventName').textContent=current.name;
 const stamp=city.history[0]?.start??-1;
 if(logKey!==stamp){
  logKey=stamp;
  const list=$('eventLog');list.replaceChildren();
  for(const event of city.history){
   const line=document.createElement('li'),name=document.createElement('strong'),time=document.createElement('time');
   name.textContent=event.name;time.textContent=Math.floor(event.start)+'秒';
   line.append(name,time,document.createElement('br'),event.detail);list.append(line);
  }
 }
 $('eventHint').textContent=current?current.detail:city.history.length?'ふたたび、いつもどおりの交差点。':'いつもどおりの交差点。しばらく眺めると何かが起きます。';
}
function renderNow(){dirty=true;updateUi(true);if(paused||!viewVisible)draw()}
function syncPause(){
 $('pause').setAttribute('aria-pressed',String(paused));$('pause').textContent=paused?'再生':'一時停止';last=0;renderNow();
}
$('pause').addEventListener('click',()=>{paused=!paused;syncPause();startFrame()});
$('speed').addEventListener('click',()=>{speed=speed===1?2:1;$('speed').textContent=speed+'×';$('speed').setAttribute('aria-label','再生速度 '+speed+'倍。切り替える')});
$('watch').addEventListener('click',()=>{
 const mode=$('shibuyaApp').classList.toggle('watching');
 $('watch').setAttribute('aria-pressed',String(mode));$('watch').textContent=mode?'鑑賞を終了':'鑑賞';
 if(mode)$('shibuyaApp').scrollIntoView({block:'start'});
});
document.querySelectorAll('[data-light-choice]').forEach(b=>b.addEventListener('click',()=>{
 light=b.dataset.lightChoice;document.documentElement.dataset.light=light;
 document.querySelectorAll('[data-light-choice]').forEach(e=>e.setAttribute('aria-pressed',String(e===b)));renderNow();
}));
$('density').addEventListener('change',e=>{city.density=Number(e.target.value)});
$('eventNext').addEventListener('click',()=>{city.trigger();renderNow()});
$('follow').addEventListener('click',()=>{
 const people=city.humans.filter(p=>p.id!==following&&hit.some(h=>h.id===p.id));
 const p=people.find(p=>p.state==='cross')??people[0];
 if(p){following=p.id;renderNow();$('personDetail').scrollIntoView({block:'nearest'})}
});
$('unfollow').addEventListener('click',()=>{following=null;renderNow()});
cv.addEventListener('click',e=>{
 const r=cv.getBoundingClientRect(),x=(W-visibleWidth)/2+(e.clientX-r.left)*visibleWidth/r.width,y=(e.clientY-r.top)*H/r.height;
 let best=32;
 for(const a of hit){const d=Math.hypot(a.x-x,a.y-y);if(d<best){best=d;following=a.id}}
 if(best<32)renderNow();
});
let raf=0, idleTimer=0;
function startFrame(){
 if(raf||idleTimer||document.hidden||paused&&!dirty)return;
 if(viewVisible||paused)raf=requestAnimationFrame(frame);
 else idleTimer=setTimeout(()=>{idleTimer=0;frame(performance.now())},200);
}
function frame(now){
 raf=0;
 if(document.hidden)return;
 if(!paused){
  if(last)city.step(Math.min(1,(now-last)/1000)*speed);
  last=now;
  if(viewVisible&&(dirty||now-paintedAt>=1000/33)){draw();dirty=false;paintedAt=now}
  updateUi();
 }
 else if(dirty){draw();dirty=false;last=0}
 startFrame();
}
document.addEventListener('visibilitychange',()=>{last=0;clearTimeout(idleTimer);idleTimer=0;startFrame()});
if('IntersectionObserver' in window)new IntersectionObserver(entries=>{viewVisible=entries[0].isIntersecting;clearTimeout(idleTimer);idleTimer=0;startFrame()}).observe(cv);
if('ResizeObserver' in window)new ResizeObserver(fit).observe(cv);
else window.addEventListener('resize',fit);
fit();syncPause();startFrame();
