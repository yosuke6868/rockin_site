import {createCity,CROSSINGS,LANES,seeded} from '/shibuya-sim.mjs';

const $=id=>document.getElementById(id);
const cv=$('street'), ctx=cv.getContext('2d');
const W=1080,H=670, city=createCity(), rnd=seeded(1104);
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const sky={
 night:{bg:'#12253e',fog:'#172f48',ground:'#182c3b',road:'#243243',lane:'#627080',stripe:'#b5c8cd',tile:'#374960',tileAlt:'#3d5365',wall:'#263950',wall2:'#1e2c44',roof:'#42566b',glass:'#253f58',edge:'#607c89',beam:'#69e6dd',label:'#e6f8ff',shadow:'#080f21'},
 dusk:{bg:'#5d405e',fog:'#825c68',ground:'#564353',road:'#51495d',lane:'#897b8b',stripe:'#e5d3cf',tile:'#716173',tileAlt:'#7d6676',wall:'#4c4960',wall2:'#413c55',roof:'#796777',glass:'#435374',edge:'#a08a91',beam:'#ffbe99',label:'#fff4e5',shadow:'#241d39'},
 day:{bg:'#90baca',fog:'#b8dbdf',ground:'#91b1b2',road:'#586b7a',lane:'#aeb8b5',stripe:'#f7efdc',tile:'#a8b9b7',tileAlt:'#b7c2bc',wall:'#8099a9',wall2:'#58758a',roof:'#bacbd1',glass:'#6087a1',edge:'#c5d5d5',beam:'#78e1cf',label:'#fcf7eb',shadow:'#3b5465'},
};
const stateLabel={wait:'信号が変わるのを待っています',approach:'交差点に向かっています',enter:'横断を始めました',cross:'交差点を渡っています',exit:'向こう側の歩道へ'};
let light='night',speed=1,paused=reduce,following=null,dirty=true,viewVisible=true,last=0,lastUi=-1,phaseKey='',logKey=-1,hit=[],backgroundKey='',visibleWidth=W;
const stage=document.createElement('canvas');stage.width=W;stage.height=H;
let g=ctx;
const P=(x,y,z=0)=>[540+x*.985-y*.385,330+x*.173+y*.535-z];
function poly(points,fill,stroke,line=1){
 g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
 if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.lineWidth=line;g.stroke()}
}
function segment(a,b,stroke,w=1){g.beginPath();g.moveTo(...a);g.lineTo(...b);g.strokeStyle=stroke;g.lineWidth=w;g.stroke()}
function ground(x1,y1,x2,y2,c,stroke){poly([P(x1,y1),P(x2,y1),P(x2,y2),P(x1,y2)],c,stroke)}
function disk(x,y,rx,ry,c){g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=c;g.fill()}
function txt(s,x,y,size,c,weight=700,align='left'){g.font=weight+' '+size+'px system-ui,sans-serif';g.textAlign=align;g.textBaseline='middle';g.fillStyle=c;g.fillText(s,x,y)}
const neons=['#7bf1dd','#fba9c8','#9cc7ff','#fcd99c'];
const blocks=[
 {x:-363,y:-300,w:153,d:126,h:86,sign:'SAKANA VISION',accent:0,vision:true},
 {x:-386,y:-468,w:180,d:134,h:128,sign:'CITY FM',accent:2},
 {x:173,y:-395,w:170,d:220,h:107,sign:'SHIBUYA',accent:1},
 {x:370,y:-370,w:124,d:175,h:72,sign:'NIGHT BOOKS',accent:3},
 {x:-440,y:202,w:217,d:126,h:75,sign:'COFFEE',accent:3},
 {x:-515,y:377,w:298,d:93,h:125,sign:'SAKANA LINE',accent:0},
 {x:208,y:234,w:170,d:126,h:62,sign:'RECORDS',accent:2},
 {x:411,y:170,w:153,d:206,h:116,sign:'SKY',accent:1},
].sort((a,b)=>P(a.x+a.w,a.y+a.d)[1]-P(b.x+b.w,b.y+b.d)[1]);
const views=[];
const trees=[[-180,-197],[-239,-164],[171,-179],[302,-159],[-161,202],[-185,257],[154,204],[179,247],[-270,177],[347,173]];
const lamps=[[-143,-196],[-145,199],[145,-196],[145,199],[-276,132],[276,-132],[133,329],[-133,-329]];
const rain=Array.from({length:123},()=>[rnd()*W,rnd()*H,180+rnd()*380,6+rnd()*9]);
const specs=Array.from({length:63},()=>[rnd()*W,rnd()*H,rnd()*.8+.2]);

function building(b,p){
 const {x,y,w,d,h}=b, a=P(x,y,h),q=P(x+w,y,h),r=P(x+w,y+d,h),s=P(x,y+d,h),Z=P(x+w,y+d),Y=P(x,y+d),X=P(x+w,y);
 const neon=neons[b.accent];
 poly([s,r,Z,Y],p.wall,p.edge);poly([q,r,Z,X],p.wall2,p.edge);
 const rows=Math.floor((h-16)/16),cols=Math.floor(w/19);
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const u=x+8+i*18,z=12+j*16;
  if(u+11>x+w-3)continue;
  const tint=light==='day'?p.glass:((j*5+i*3+w)%11<4?'#c8d790':(i+j)%7===0?'#649eae':p.glass);
  poly([P(u,y+d+.2,z+7),P(u+10,y+d+.2,z+7),P(u+10,y+d+.2,z),P(u,y+d+.2,z)],tint);
 }
 for(let j=0;j<rows;j++)for(let i=0;i<Math.floor(d/23);i++){
  const v=y+8+i*23,z=12+j*16,tint=light==='day'?p.glass:((j+i+Math.floor(w/75))%4===0?'#749fb2':p.glass);
  poly([P(x+w+.2,v,z+7),P(x+w+.2,v+12,z+7),P(x+w+.2,v+12,z),P(x+w+.2,v,z)],tint);
 }
 poly([a,q,r,s],p.roof,p.edge,1.7);
 poly([P(x+8,y+8,h+1),P(x+w-8,y+8,h+1),P(x+w-8,y+d-8,h+1),P(x+8,y+d-8,h+1)],p.wall2,p.edge);
 const ux=x+w*.16,uy=y+d*.21;
 poly([P(ux,uy,h+5),P(ux+w*.37,uy,h+5),P(ux+w*.37,uy+d*.35,h+5),P(ux,uy+d*.35,h+5)],p.roof,p.edge);
 segment(a,q,neon,1.4);segment(q,r,neon,1.2);
 const [sx,sy]=P(x+w*.5,y+d+1,h-16);
 if(b.vision){views.push([sx,sy+20]);return}
 const sw=Math.min(w*.82,138);
 g.save();g.translate(sx,sy);g.transform(1,.176,0,1,0,0);
 g.fillStyle='#17283f';g.fillRect(-sw/2,-9,sw,18);g.strokeStyle=neon;g.lineWidth=1;g.strokeRect(-sw/2,-9,sw,18);
 txt(b.sign,0,0,Math.min(12,sw/10),neon,850,'center');g.restore();
}
function scenery(){
 const p=sky[light];g=stage.getContext('2d');
 const tone=g.createLinearGradient(0,0,W,H);tone.addColorStop(0,p.fog);tone.addColorStop(1,p.bg);g.fillStyle=tone;g.fillRect(0,0,W,H);
 const grid=[[-830,-805,-133,-133],[133,-805,830,-133],[-830,133,-133,805],[133,133,830,805]];
 ground(-820,-820,820,820,p.ground);
 ground(-129,-820,129,820,p.road);ground(-820,-124,820,124,p.road);
 for(const [x,y,x2,y2] of grid){
  ground(x,y,x2,y2,p.tile,p.edge);
  ground(x+7,y+7,x2-7,y2-7,p.tileAlt,p.tile);
  g.save();g.globalAlpha=.36;
  for(let xx=x+22;xx<x2-7;xx+=31)segment(P(xx,y+8),P(xx,y2-8),p.edge,.65);
  for(let yy=y+17;yy<y2-7;yy+=25)segment(P(x+8,yy),P(x2-8,yy),p.edge,.65);
  g.restore();
 }
 for(const s of [-1,1]){
  segment(P(-128,137*s),P(-128,780*s),p.edge,2);
  segment(P(128,137*s),P(128,780*s),p.edge,2);
  segment(P(132*s,-124),P(790*s,-124),p.edge,2);
  segment(P(132*s,124),P(790*s,124),p.edge,2);
  for(let j=179;j<820;j+=40){
   segment(P(0,s*j),P(0,s*(j+20)),p.lane,1.55);
   segment(P(s*j,0),P(s*(j+20),0),p.lane,1.55);
  }
  segment(P(-94,164*s),P(95,164*s),p.stripe,2.8);
  segment(P(165*s,-96),P(165*s,96),p.stripe,2.8);
 }
 for(const [i,[a,b]] of CROSSINGS.entries()){
  const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy),nx=-dy/L,ny=dx/L;
  const breadth=i<4?16:12, step=i<4?18:20;
  for(let pos=21;pos<L-20;pos+=step){
   const f=t=>[a[0]+dx*t/L,a[1]+dy*t/L], k=f(pos),m=f(Math.min(pos+(i<4?9:8),L-20));
   const map=([x,y],side)=>P(x+nx*breadth*side,y+ny*breadth*side);
   g.globalAlpha=i<4?.83:.60;poly([map(k,1),map(m,1),map(m,-1),map(k,-1)],p.stripe);
  }
  g.globalAlpha=1;
 }
 // Patterns around the scene are baked once per lighting mode.
 views.length=0;
 for(const b of blocks)building(b,p);
 for(const [x,y,name] of [[-207,172,'STATION PLAZA'],[225,160,'EAST WALK']]){
  const [a,b]=P(x,y);g.save();g.translate(a,b);g.transform(1,.176,0,1,0,0);
  g.fillStyle='#16283c';g.fillRect(-47,-7,94,13);txt(name,0,-.5,7,p.label,790,'center');g.restore();
 }
 for(const [x,y] of trees){
  const [a,b]=P(x,y);disk(a+3,b+1,15,6,p.shadow);segment(P(x,y),P(x,y,21),p.wall2,4);
  disk(a,b-20,13,11,light==='day'?'#527e70':'#274c4d');disk(a-3,b-24,8,7,light==='day'?'#79a583':'#37696a');
 }
 for(const [x,y] of lamps){
  const [a,b]=P(x,y);segment([a,b],[a,b-29],p.edge,2);segment([a,b-29],[a+7,b-31],p.edge,2);
  disk(a+7,b-31,4,2,p.label);
  if(light!=='day'){
   const grad=g.createRadialGradient(a+5,b-30,0,a+5,b-30,24);grad.addColorStop(0,'#ffd9a457');grad.addColorStop(1,'#ffd9a400');disk(a+5,b-30,24,24,grad);
  }
 }
 for(const [x,y] of [[-169,-167],[174,-164],[-163,161],[166,163]]){
  const [a,b]=P(x,y);poly([[a-5,b],[a,b-3],[a+5,b],[a,b+3]],'#e5b66c');
 }
 g=ctx;
}

function screens(t,mode){
 const p=sky[light];
 for(const [sx,sy] of views){
  g.save();g.translate(sx,sy);g.transform(1,.176,0,1,0,0);
  g.fillStyle='#101a32';g.fillRect(-66,-25,132,46);
  let grad=g.createLinearGradient(-64,-20,64,19);grad.addColorStop(0,mode==='screen'?'#2b4e87':'#30533f');grad.addColorStop(1,mode==='screen'?'#20495e':'#1e3453');
  g.fillStyle=grad;g.fillRect(-63,-22,126,40);
  g.strokeStyle=p.beam;g.strokeRect(-65,-24,130,44);
  if(mode==='screen'){
   for(let i=0;i<4;i++){const x=-42+i*26,y=-4+Math.sin(t*2+i)*5;disk(x,y,7,4,'#a1faed');for(let j=-2;j<=2;j++)segment([x+j*2,y+2],[x+j*2+Math.sin(t*3+j)*2,y+9],'#a2f5ff',1)}
   txt('SAKANA OCEAN',0,13,8,'#eafaff',800,'center');
  }else{
   txt('SAKANA VISION',0,-8,12,'#d7fff6',860,'center');txt('SHIBUYA  •  CROSSING',0,9,8,'#abdedf',700,'center');
   const x=(t*19)%125-62;g.fillStyle='#affff2';g.fillRect(x,16,4,1);
  }g.restore();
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
 const lane=LANES[c.lane],[x,y]=carXY(c),L=17*c.size,B=8.5*c.size,axis=lane.axis==='ns';
 const pt=(a,b,z=0)=>P(x+(axis?b:a),y+(axis?a:b),z);
 poly([pt(-L-2,-B),pt(L+4,-B),pt(L+4,B+4),pt(-L-2,B+4)],'#111c2a83');
 poly([pt(-L,-B,7),pt(L,-B,7),pt(L,B,7),pt(-L,B,7)],c.coat,'#24354b');
 poly([pt(-L,B,7),pt(L,B,7),pt(L,B),pt(-L,B)],'#35475b');
 poly([pt(-L*.55,-B*.83,7),pt(L*.45,-B*.83,7),pt(L*.48,B*.83,7),pt(-L*.58,B*.83,7)],'#4e6c82');
 poly([pt(-L*.34,-B*.62,10),pt(L*.26,-B*.62,10),pt(L*.27,B*.62,10),pt(-L*.37,B*.62,10)],c.coat);
 for(const side of [-1,1]){
  const [a,b]=pt(lane.dir*L,side*B*.72,5);disk(a,b,2.25,1.7,'#fff7d3');
  const [u,v]=pt(-lane.dir*L,side*B*.67,5);disk(u,v,1.9,1.5,'#ff8296');
  if(light!=='day'){
   const grad=g.createRadialGradient(a,b,0,a,b,17);grad.addColorStop(0,'#ffe9ad61');grad.addColorStop(1,'#ffe9ad00');disk(a,b,16,12,grad);
  }
 }
}

function human(p,t,mode){
 const [u,v]=P(p.x,p.y),s=p.size,moving=p.state!=='wait',stride=moving?Math.sin(t*12+p.sway)*2:0;
 if(u<0||u>W||v<0||v>H)return;
 if(following===p.id){
  g.save();g.strokeStyle='#adffea';g.lineWidth=1.8;g.beginPath();g.ellipse(u,v,12,5,0,0,Math.PI*2);g.stroke();poly([[u,v-26],[u-4,v-32],[u+4,v-32]],'#baf8ee');g.restore();
 }
 disk(u+1.8,v+1,4.7*s,2.1*s,'#0d1b2e9e');
 segment([u-1.1*s,v-5*s],[u-2.1*s+stride,v],'#1c2f45',2.15*s);
 segment([u+1.1*s,v-5*s],[u+2.1*s-stride,v],'#30455c',2.1*s);
 segment([u,v-4*s],[u,v-10*s],p.coat,4.9*s);
 disk(u,v-12.3*s,2.5*s,2.65*s,'#e1b8a2');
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
 const vignette=g.createRadialGradient(W*.5,H*.51,H*.29,W*.5,H*.5,W*.74);vignette.addColorStop(0,'#08131b00');vignette.addColorStop(1,light==='day'?'#20374961':'#061120c2');
 g.fillStyle=vignette;g.fillRect(0,0,W,H);
}

function draw(){
 const p=sky[light],mode=city.event?.id;
 if(light!==backgroundKey){scenery();backgroundKey=light}
 const scaleX=cv.width/visibleWidth, scaleY=cv.height/H;
 g=ctx;g.setTransform(scaleX,0,0,scaleY,-(W-visibleWidth)*scaleX/2,0);g.drawImage(stage,0,0);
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
 const dpr=Math.min(devicePixelRatio||1,2);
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
  if(viewVisible){draw();dirty=false}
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
