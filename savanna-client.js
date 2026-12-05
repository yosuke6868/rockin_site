import {connectObservationWatch} from '/observation.js';
import {WIDTH as W, HEIGHT as H, POND, SPECIES, seeded, createSavanna, advance, describe, pickAnimal, cameraView, worldPoint, fieldKey, readFieldLog, fieldProgress, FIELD_MAP_TOP, FIELD_STATES, fieldClock, fieldSnapshot, fieldCameraRect} from '/savanna-sim.mjs';

const $ = id => document.getElementById(id);
const app = $('savannaApp'), canvas = $('savannaCanvas'), ctx = canvas.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const world = createSavanna();
const palette = {
  day: {label:'昼の観察窓', sky:['#468fb1','#b5d5cd','#f9e2ab'], sun:[760,112,32,'#fff4c2','#ffeea0'], haze:'#efd2a0', hills:['#929d85','#a8a080','#aaa271'], field:['#ac9a5a','#a9914c','#665332'], tree:['#584b37','#525b37','#778158'], water:['#527e82','#8da299','#4c6b63'], foam:'#e4d39b', grass:['#ddc57e','#7d6d43','#5b5635'], notes:'昼の草原。水場の手前と奥を見比べよう。'},
  dusk: {label:'夕暮れの観察窓', sky:['#424059','#bd775e','#f8c685'], sun:[742,199,53,'#fff2ad','#f9bc70'], haze:'#f3ae7a', hills:['#8c7575','#917064','#987359'], field:['#b08559','#a97945','#533c2a'], tree:['#49362c','#423e2a','#6b5a35'], water:['#866a63','#e2a16c','#4e5550'], foam:'#ffd49b', grass:['#e8ba73','#977049','#524830'], notes:'夕暮れの水場。動物をタップで観察。'},
  night: {label:'月夜の観察窓', sky:['#10182e','#33445b','#6a7680'], sun:[747,151,34,'#e5e8d7','#bac9de'], haze:'#7c8796', hills:['#535e73','#4b5467','#484f5d'], field:['#636559','#4d5142','#30322c'], tree:['#2d3130','#343d32','#4f5847'], water:['#3d526a','#818b93','#2b3c49'], foam:'#b5c6c6', grass:['#938c6b','#5c6048','#353c32'], notes:'水に月の光が映る。草の影も見てみよう。'},
};
const shapes = new Map();
const path = d => {
  if (!shapes.has(d)) shapes.set(d, new Path2D(d));
  return shapes.get(d);
};
const shape = (c,d,color) => {c.fillStyle=color;c.fill(path(d));};
const ellipse = (c,x,y,rx,ry,color,angle=0) => {
  c.beginPath();c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);c.fillStyle=color;c.fill();
};
const line = (c, pts, color, size=1) => {
  c.beginPath();c.moveTo(...pts[0]);
  for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
  c.strokeStyle=color;c.lineWidth=size;c.stroke();
};
const gradient = (c,x0,y0,x1,y1,colors) => {
  const g=c.createLinearGradient(x0,y0,x1,y1);
  colors.forEach(([offset,color])=>g.addColorStop(offset,color));return g;
};

const lake = path('M 321 482 Q 341 458 407 445 Q 452 429 498 435 Q 529 428 577 425 Q 632 422 685 436 Q 741 439 766 454 Q 806 465 813 484 Q 816 505 761 526 Q 708 549 621 550 Q 571 559 493 550 Q 440 546 386 531 Q 329 518 320 498 Q 316 490 321 482 Z');
const backgrounds = new Map();
let light='dusk', paused=reduced.matches, selected=null, lens='wide';
let view=cameraView(W,H,'wide'), journal=[], storageAvailable=true;
try{journal=readFieldLog(JSON.parse(localStorage.getItem('mentor-savanna-field-v1')||'[]'));}catch{storageAvailable=false;}
function renderJournal(){
  const goals=fieldProgress(journal),count=goals.filter(g=>g.done).length;
  $('fieldCount').textContent=count+' / '+goals.length;
  $('fieldProgress').value=count;
  $('fieldGoals').replaceChildren(...goals.map(g=>{
    const el=document.createElement('div');el.className='field-goal';el.dataset.done=String(g.done);
    const name=document.createElement('strong');name.textContent=g.label;
    const state=document.createElement('small');state.textContent=g.done?'✓ 記録済み':'未発見';
    el.append(name,state);return el;
  }));
  $('fieldTimes').replaceChildren(...Object.entries({day:'昼',dusk:'夕暮れ',night:'夜'}).map(([mode,label])=>{
    const el=document.createElement('div'),n=document.createElement('strong');
    n.textContent=journal.filter(key=>key.endsWith(':'+mode)).length+' / 10';
    el.append(label,n);return el;
  }));
}
function capture(){
  const a=world.animals.find(item=>item.id===selected);
  const key=a&&fieldKey(a.kind,a.state,light);
  if(!key)return;
  if(journal.includes(key)){$('fieldMessage').textContent='この時間帯・行動は記録済みです。';return;}
  journal.push(key);
  try{localStorage.setItem('mentor-savanna-field-v1',JSON.stringify(journal));}catch{storageAvailable=false;}
  $('fieldMessage').textContent=SPECIES[a.kind].label+'の「'+describe(a)+'」を記録。'+(storageAvailable?'':'（端末保存不可：この画面内のみ）');
  renderJournal();update(true);
}
function setLens(mode){
  if(mode==='follow'&&!world.animals.some(a=>a.id===selected))return;
  lens=mode;draw();update(true);
}

let visible=true, frameId=0, lastFrame=0, lastUi=-1;

function hill(c,color,base,offset,points){
  c.beginPath();c.moveTo(-6,H);c.lineTo(-6,base);
  for (const [x,y] of points)c.lineTo(x,base+y+offset);
  c.lineTo(W+6,H);c.closePath();c.fillStyle=color;c.fill();
}
function acacia(c,x,y,scale,p,seed) {
  const rnd=seeded(seed);
  c.save();c.translate(x,y);c.scale(scale,scale);
  ellipse(c,13,0,79,6,'#251c1540');
  shape(c,'M -8 0 Q 1 -10 1 -36 L -3 -70 Q -6 -81 -18 -93 L -40 -115 L -32 -118 L 9 -88 L 21 -112 L 44 -122 L 48 -117 L 29 -105 L 13 -76 L 11 -34 Q 10 -14 18 0 L 7 -4 L 1 -1Z',p.tree[0]);
  line(c,[[6,-82],[-18,-91],[-38,-103],[-66,-102]],p.tree[0],4);
  line(c,[[11,-79],[28,-84],[61,-97],[75,-97]],p.tree[0],4);
  line(c,[[2,-51],[5,-73],[13,-88]],p.tree[2],2);
  for(let i=0;i<73;i++){
    const u=(rnd()-.5)*169;
    const w=(1-.56*Math.abs(u)/85);
    const v=-113-17*w*rnd()+(rnd()-.45)*10;
    ellipse(c,u,v,7+rnd()*15,3+rnd()*6,i<43?p.tree[1]:p.tree[2],(rnd()-.5)*.22);
  }
  for(let i=0;i<28;i++){
    const u=(rnd()-.5)*164;
    ellipse(c,u,-116-rnd()*10,2+rnd()*8,1+rnd()*3,p.tree[2]);
  }
  c.restore();
}
function paintBackground(c,p,mode) {
  const rnd=seeded(31055);
  c.fillStyle=gradient(c,0,0,0,H,[[0,p.sky[0]],[.30,p.sky[1]],[.47,p.sky[2]],[.55,p.field[0]],[1,p.field[2]]]);
  c.fillRect(0,0,W,H);
  const [sx,sy,sr,core,halo]=p.sun;
  const glow=c.createRadialGradient(sx,sy,0,sx,sy,sr*4.3);
  glow.addColorStop(0,halo+'db');glow.addColorStop(.26,halo+'50');glow.addColorStop(1,halo+'00');
  c.fillStyle=glow;c.fillRect(0,0,W,390);
  ellipse(c,sx,sy,sr,sr,core);
  if(mode==='night'){
    for(let i=0;i<125;i++){
      const x=rnd()*W,y=rnd()*285;
      if(Math.hypot(x-sx,y-sy)>sr*1.23){
        c.globalAlpha=.15+rnd()*.65;ellipse(c,x,y,.55+rnd()*1.35,.65+rnd()*.8,'#e6e9e9');
      }
    }
    c.globalAlpha=1;
    ellipse(c,sx-7,sy-4,8,5,'#bbc4bc',-.35);
    ellipse(c,sx+11,sy+11,6,3,'#c9d0c9',.2);
  }
  for(let i=0;i<31;i++){
    const x=rnd()*W,y=65+rnd()*220;
    const width=130+rnd()*250,g=c.createLinearGradient(x-width,y,x+width,y);
    g.addColorStop(0,p.haze+'00');g.addColorStop(.5,p.haze+(mode==='night'?'19':'42'));g.addColorStop(1,p.haze+'00');
    ellipse(c,x,y,width,1+rnd()*4,g,-.012);
  }
  hill(c,p.hills[0],295,0,[[0,-29],[95,-41],[181,-38],[220,-51],[328,-54],[362,-33],[413,-29],[476,-41],[549,-41],[596,-33],[682,-19],[770,-34],[846,-53],[907,-52],[986,-32],[1040,-36],[1125,-48]]);
  hill(c,p.hills[1],319,0,[[0,-28],[85,-34],[151,-27],[210,-17],[319,-17],[448,-31],[540,-24],[619,-25],[721,-15],[798,-20],[857,-32],[959,-27],[1056,-23],[1130,-24]]);
  const ground=gradient(c,0,307,0,H,[[0,p.field[0]],[.48,p.field[1]],[1,p.field[2]]]);
  c.beginPath();c.moveTo(0,331);c.bezierCurveTo(275,311,527,316,690,325);c.quadraticCurveTo(931,341,W,313);c.lineTo(W,H);c.lineTo(0,H);c.fillStyle=ground;c.fill();
  for(let i=0;i<48;i++){
    const y=318+rnd()*340,x=rnd()*W;
    const rx=18+rnd()*(y-290)*.35;
    ellipse(c,x,y,rx,2+rnd()*15,i%2?p.foam+'13':p.tree[0]+'20',-.04);
  }
  for(let i=0;i<17;i++){
    const x=rnd()*W,y=323+rnd()*66;
    acacia(c,x,y,.13+(y-322)*.0035,p,Math.floor(rnd()*80000));
  }
  for(let i=0;i<1750;i++){
    const x=rnd()*W,y=326+rnd()*354;
    const distance=(y-280)/400;
    const reach=1+rnd()*distance*14;
    const dx=(rnd()-.3)*reach;
    line(c,[[x,y],[x+dx*.45,y-reach*.65],[x+dx,y-reach]],p.grass[i%3]+(i%4===0?'b3':'73'),.35+distance*.7);
    if(i%10===0)ellipse(c,x+dx,y-reach,1.2,.7,p.foam+'85',-.35);
  }
  acacia(c,240,440,1.15,p,4138);
  acacia(c,907,410,.91,p,25205);
  acacia(c,57,487,1.42,p,524);
  acacia(c,1098,510,1.38,p,7358);
  c.strokeStyle=p.tree[0]+'75';c.lineWidth=20;c.stroke(lake);
  c.strokeStyle=p.foam+'58';c.lineWidth=9;c.stroke(lake);
  c.fillStyle=gradient(c,0,425,0,555,[[0,p.water[0]],[.45,p.water[1]],[1,p.water[2]]]);c.fill(lake);
  c.save();c.clip(lake);
  const reflection=gradient(c,sx-104,0,sx+84,0,[[0,halo+'00'],[.56,halo+'70'],[1,halo+'00']]);
  c.fillStyle=reflection;c.fillRect(0,429,W,132);
  c.restore();
  c.strokeStyle=p.foam+'75';c.lineWidth=2;c.stroke(lake);
  for(let i=0;i<27;i++){
    const a=Math.PI*(.18+rnd()*.8);
    const x=POND.x+Math.cos(a)*(POND.rx+13+rnd()*20);
    const y=POND.y+Math.sin(a)*(POND.ry+5+rnd()*12);
    for(let j=0;j<4;j++)line(c,[[x+j,y],[x+j+2,y-5-rnd()*13]],p.tree[j%3],1.1);
  }
}
function background() {
  if(!backgrounds.has(light)){
    const bg=document.createElement('canvas');bg.width=W;bg.height=H;
    paintBackground(bg.getContext('2d'),palette[light],light);backgrounds.set(light,bg);
  }
  return backgrounds.get(light);
}
function ripples(t,p) {
  ctx.save();ctx.clip(lake);
  for(let i=0;i<76;i++){
    const x=344+(i*97)%478,y=429+(i*23)%126,phase=i*.61+t*.92;
    const length=14+(i*31)%60;
    ctx.globalAlpha=.12+Math.pow(Math.sin(phase),2)*.37;
    ctx.beginPath();ctx.moveTo(x+Math.sin(phase)*6,y);
    ctx.quadraticCurveTo(x+length*.44,y-1.2,x+length,y+.4);
    ctx.strokeStyle=i%3===0?p.foam:p.water[i%2?0:2];ctx.lineWidth=i%5===0?2:1;ctx.stroke();
  }
  ctx.restore();
}

function leg(c,x,top,motion,width,color,order) {
  const angle=order*Math.PI;
  const sway=Math.sin(motion+angle)*width*.78;
  c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';
  c.beginPath();c.moveTo(x,top);
  c.quadraticCurveTo(x-sway*.4,top*.53,x+sway,-width*.43);c.stroke();
}
function elephant(c,a,t) {
  const walk=a.state==='walk'?a.stride:0;
  leg(c,-33,-35,walk,11,'#696460',.8);leg(c,26,-39,walk,10,'#6e6861',0);
  shape(c,'M-48 -56 Q-58 -79 -24 -80 Q11 -86 33 -70 Q50 -62 42 -42 Q28 -26 -5 -26 Q-38 -26 -48 -42Z','#948b80');
  ellipse(c,-7,-60,35,20,'#aaa091',-.1);
  leg(c,-32,-38,walk,11,'#91877b',0);leg(c,22,-40,walk,12,'#968d81',1);
  shape(c,'M 20 -70 Q31 -79 44 -76 Q60 -70 61 -57 Q61 -45 53 -39 Q40 -36 29 -44Z','#afa397');
  shape(c,'M 31 -72 Q51 -74 51 -56 Q49 -37 32 -39 Q20 -41 21 -52 Q20 -62 31 -72Z','#827972');
  shape(c,'M26 -66 Q40 -72 48 -65 Q49 -55 38 -48 Q27 -44 22 -52Z','#a2998d');
  c.strokeStyle='#968a7d';c.lineWidth=9;c.lineCap='round';
  c.beginPath();c.moveTo(56,-53);
  if(a.state==='drink')c.bezierCurveTo(67,-38,58,-18,72,-4);
  else c.bezierCurveTo(67,-42,55,-21,68+Math.sin(t*2+a.id)*3,-17);
  c.stroke();
  shape(c,'M 54 -49 Q 66 -38 75 -47 Q 69 -35 59 -42Z','#f1d9a7');
  ellipse(c,52,-61,1.6,1.6,'#201c18');ellipse(c,52.5,-61.7,.65,.65,'#fff3d1');
  line(c,[[-48,-59],[-57,-46],[-57+Math.sin(t*1.4)*4,-29]],'#645b50',2.2);
  ellipse(c,-44,-10,7,2.5,'#73655d');
}
function giraffe(c,a,t) {
  const motion=a.state==='walk'?a.stride:0;
  for(const x of [-24,18])leg(c,x,-48,motion,4,'#775034',x<0?1:0);
  const coat='M -37 -56 Q-28 -72 -5 -69 Q9 -70 16 -83 L27 -126 Q31 -140 43 -135 L45 -126 L36 -123 L31 -78 Q30 -61 22 -49 Q-4 -40 -33 -47Z';
  shape(c,coat,'#d39b5d');
  c.save();c.clip(path(coat));
  const rnd=seeded(541+a.variant);
  for(let i=0;i<62;i++){
    const x=-39+rnd()*88,y=-136+rnd()*95;
    shape(c,'M '+(x-4)+' '+y+' l 4 -3 5 2 1 4 -5 3 -5 -2 Z',i%2?'#9d6036':'#88502d');
  }
  c.restore();
  shape(c,'M 31 -128 Q29 -139 41 -143 Q49 -143 57 -138 L56 -132 Q45 -127 38 -128Z','#dbab70');
  shape(c,'M43 -139 L32 -149 L42 -146 L48 -140Z','#c38752');
  line(c,[[45,-141],[46,-151]],'#92623b',2.4);
  line(c,[[50,-141],[52,-150]],'#92623b',2.1);
  ellipse(c,49,-139,1.3,1.2,'#24201c');
  for(const x of [-28,21])leg(c,x,-46,motion,4.3,'#c1935d',x<0?0:1);
  line(c,[[-36,-54],[-42,-43],[-45+Math.sin(t*1.8)*4,-33]],'#755235',2);
}
function zebra(c,a,t) {
  const motion=a.state==='walk'?a.stride:0, drink=a.state==='drink';
  leg(c,-23,-30,motion,4.3,'#6b6156',0);leg(c,18,-30,motion,4.4,'#6f6057',1);
  const body='M -39 -39 Q-35 -53 -12 -54 Q 7 -57 16 -49 L25 -37 Q 15 -24 -9 -25 Q -30 -26 -39 -33Z';
  shape(c,body,'#e1d5bf');
  c.save();c.clip(path(body));
  for(let x=-43;x<27;x+=8)shape(c,'M '+x+' -56 q 12 18 4 34 l -5 0 q 7 -17 -4 -32 Z','#403d3b');
  c.restore();
  c.save();c.translate(19,-44);if(drink)c.rotate(1.06);
  const neck='M-11 9 Q-9 -7 0 -24 L6 -31 Q13 -36 21 -27 L25 -22 L23 -15 L13 -17 L10 -4 L12 8 Q6 13 -11 9Z';
  shape(c,neck,'#f2e6ce');
  c.save();c.clip(path(neck));
  for(let j=0;j<6;j++)line(c,[[-10,-27+j*7],[12,-23+j*7],[25,-28+j*7]],'#3e3b38',2.7);
  c.restore();
  shape(c,'M-4 -12 Q-3 -24 6 -32 L3 -35 Q-9 -30 -9 -13Z','#393435');
  shape(c,'M7 -30 L7 -40 Q13 -37 14 -31 M15 -31 L19 -39 Q21 -34 20 -31Z','#5f554a');
  ellipse(c,16,-27,1.3,1.3,'#262427');ellipse(c,23,-20,3,2,'#655a52');
  c.restore();
  leg(c,-28,-30,motion,4.9,'#ddd2bd',1);leg(c,17,-32,motion,4.9,'#ded4bd',0);
  line(c,[[-40,-43],[-43,-32],[-47+Math.sin(t*1.8+a.id)*3,-23]],'#3b3330',2);
}
function lion(c,a,t) {
  const walk=a.state==='walk', motion=walk?a.stride:0, male=a.variant===10;
  if(!walk)c.translate(0,7);
  const y=walk?-33:-23;
  leg(c,-20,y,motion,6,'#785231',1);leg(c,21,y,motion,5.5,'#775032',0);
  ellipse(c,-7,y-4,30,13,'#ad774c',.06);
  ellipse(c,-9,y-8,29,9,'#c48c59',.05);
  c.strokeStyle='#a57248';c.lineWidth=3;c.beginPath();
  c.moveTo(-32,y-5);c.bezierCurveTo(-54,y-4,-51,y-21,-59+Math.sin(t*.8)*4,y-20);c.stroke();
  ellipse(c,-58+Math.sin(t*.8)*4,y-21,4,3,'#704c36',.3);
  if(male){
    const mane='M 10 -44 Q7 -63 23 -63 Q42 -68 46 -48 Q51 -35 40 -26 Q22 -24 15 -34Z';
    if(!walk)c.translate(0,11);
    shape(c,mane,'#694433');ellipse(c,29,-47,15,15,'#8d593b');
    ellipse(c,36,-49,11,9,'#c99661');ellipse(c,42,-44,7,4,'#edd2a1');
    ellipse(c,31,-57,4,4,'#743d29');ellipse(c,39,-51,1.2,1.2,'#36261d');
    if(!walk)c.translate(0,-11);
  }else{
    ellipse(c,23,y-7,11,13,'#b7875a',-.17);ellipse(c,30,y-8,9,8,'#d2a270');
    ellipse(c,23,y-17,3.5,4,'#8f6746');ellipse(c,34,y-10,1.2,1.2,'#352820');
    ellipse(c,37,y-5,4,2.5,'#f4d1a1');
  }
  leg(c,-22,y,motion,6.5,'#bb8859',0);leg(c,17,y,motion,6.2,'#c08b5e',1);
}
const drawAnimal = {elephant,giraffe,zebra,lion};

function ambience(t,p) {
  for(let i=0;i<9;i++){
    const x=(t*(10+i%3)+i*30+120)%1210-40;
    const y=177+i*3.7+Math.sin(t*.56+i)*9;
    const f=Math.sin(t*5+i*1.2)*5;
    ctx.beginPath();ctx.moveTo(x-8,y+f);ctx.quadraticCurveTo(x-5,y-2,x,y);
    ctx.quadraticCurveTo(x+5,y-2,x+8,y+f);ctx.strokeStyle=p.tree[0];ctx.lineWidth=1.65;ctx.stroke();
  }
  ctx.save();
  for(let i=0;i<32;i++){
    const y=647+i*1.2,x=(i*83)%1130;
    for(let j=0;j<4;j++){
      const shift=Math.sin(t*1.1+i)*3+j*3-3,h=12+(13*i+7*j)%32;
      line(ctx,[[x,y],[x+shift*.42,y-h*.66],[x+shift,y-h]],p.tree[j%3]+'df',1.1+j*.18);
    }
  }
  ctx.globalAlpha=.24;
  for(let i=0;i<37;i++){
    const x=(t*(5+i%5)+i*118)%W,y=300+(i*19)%310+Math.sin(t*.24+i)*21;
    ellipse(ctx,x,y,.65+(i%4)*.25,.58+(i%3)*.17,p.foam);
  }
  ctx.restore();
}

function draw() {
  if(!ctx||!canvas.width||!canvas.height)return;
  const p=palette[light],t=world.time;
  view=cameraView(canvas.width,canvas.height,lens,world.animals.find(a=>a.id===selected));
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#211a17';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.setTransform(view.scale,0,0,view.scale,view.x,view.y);
  ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();
  ctx.drawImage(background(),0,0);
  ripples(t,p);
  for(const a of [...world.animals].sort((a,b)=>a.y-b.y)){
    const k=a.size;
    ellipse(ctx,a.x+6*k,a.y,42*k,6*k,light==='night'?'#141c2666':'#38211966');
    ellipse(ctx,a.x,a.y+1,29*k,3*k,'#29201830');
    ctx.save();ctx.translate(a.x,a.y);ctx.scale(k*a.facing,k);
    drawAnimal[a.kind](ctx,a,t);ctx.restore();
    if(selected===a.id){
      ctx.beginPath();ctx.ellipse(a.x,a.y+5,49*k,9*k,0,0,Math.PI*2);
      ctx.strokeStyle='#fff0bd';ctx.lineWidth=1.7;ctx.stroke();
    }
  }
  ambience(t,p);
  if(light==='night'){ctx.fillStyle='#15264747';ctx.fillRect(0,0,W,H);}
  ctx.restore();
}

function fit() {
  const b=canvas.getBoundingClientRect(), q=Math.min(devicePixelRatio||1,1.65);
  if(!b.width||!b.height)return;
  const w=Math.round(b.width*q),h=Math.round(b.height*q);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  draw();update(true);wake();
}
function wake(){
  if(!frameId&&!paused&&visible&&!document.hidden)frameId=requestAnimationFrame(frame);
}
function frame(now){
  frameId=0;
  if(paused||!visible||document.hidden){lastFrame=0;return;}
  if(lastFrame&&now-lastFrame<31){wake();return;}
  advance(world,lastFrame?Math.min(.09,(now-lastFrame)/1000):0);
  lastFrame=now;
  draw();
  update();
  wake();
}
// Build the roster once so live refresh never replaces the focused button.
const fieldButtons=new Map(),fieldMarkers=new Map();
let fieldStates={},fieldEvents=[],fieldRenderedEvents='';
const svgNode=name=>document.createElementNS('http://www.w3.org/2000/svg',name);
function fieldName(a){return SPECIES[a.kind].label+' '+String(a.id).padStart(2,'0');}
function initFieldControl(){
  for(const a of world.animals){
    const button=document.createElement('button'),name=document.createElement('strong'),status=document.createElement('small');
    button.type='button';name.textContent=fieldName(a);button.append(name,status);
    button.onclick=()=>{lens='follow';select(a);};
    $('fieldRoster').append(button);fieldButtons.set(a.id,{button,status});
    const g=svgNode('g'),circle=svgNode('circle'),label=svgNode('text');
    circle.setAttribute('r','16');circle.setAttribute('fill',SPECIES[a.kind].color);circle.setAttribute('stroke','#25201b');circle.setAttribute('stroke-width','3');
    label.setAttribute('text-anchor','middle');label.setAttribute('y','6');label.setAttribute('font-size','19');label.setAttribute('font-weight','bold');label.setAttribute('fill','#201c16');label.textContent=String(a.id);
    g.append(circle,label);$('fieldMarkers').append(g);fieldMarkers.set(a.id,{g,circle});
  }
  $('fieldFilter').onchange=()=>update(true);
  $('fieldOverview').onclick=()=>{lens='wide';select(null);};
}
function updateFieldControl(){
  const snap=fieldSnapshot(world,fieldStates,fieldEvents);
  fieldStates=snap.states;fieldEvents=snap.events;
  $('fieldClock').textContent='観察 '+fieldClock(world.time);
  $('fieldWalk').textContent=String(snap.counts.walk);$('fieldDrink').textContent=String(snap.counts.drink);$('fieldRest').textContent=String(snap.counts.rest);
  const filter=$('fieldFilter').value;let count=0;
  for(const a of world.animals){
    const {button,status}=fieldButtons.get(a.id),{g,circle}=fieldMarkers.get(a.id);
    const match=filter==='all'||filter===a.state;
    button.hidden=!match&&document.activeElement!==button;
    if(match)count++;
    status.textContent=FIELD_STATES[a.state];button.setAttribute('aria-pressed',String(selected===a.id));
    g.setAttribute('transform','translate('+a.x+' '+(a.y-FIELD_MAP_TOP)+')');
    g.setAttribute('opacity',match||selected===a.id?'1':'.25');
    circle.setAttribute('stroke',selected===a.id?'#fff1ba':'#25201b');
    circle.setAttribute('stroke-width',selected===a.id?'7':'3');
  }
  $('fieldRosterCount').textContent=count+' / '+world.animals.length+'頭';
  $('fieldEmpty').hidden=count!==0;
  const rect=fieldCameraRect(view,canvas.width,canvas.height);
  for(const [key,value] of Object.entries(rect))$('fieldCameraBox').setAttribute(key,String(value));
  const signature=JSON.stringify(fieldEvents);
  if(signature!==fieldRenderedEvents){
    fieldRenderedEvents=signature;
    $('fieldLiveLog').replaceChildren(...fieldEvents.map(e=>{
      const li=document.createElement('li'),time=document.createElement('time'),copy=document.createElement('span');
      time.textContent=fieldClock(e.time);copy.textContent=fieldName(e)+'：'+FIELD_STATES[e.state];li.append(time,copy);return li;
    }));
    $('fieldLogEmpty').hidden=fieldEvents.length!==0;
  }
}
function update(force=false) {
  const next=Math.floor(world.time*2);
  if(!force&&next===lastUi)return;
  lastUi=next;
  updateFieldControl();
  const current=world.animals.find(a=>a.id===selected);
  $('sighting').hidden=!current;
  if(current){
    $('sightingName').textContent=SPECIES[current.kind].label+' · '+String(current.id).padStart(2,'0');
    $('sightingState').textContent=describe(current);
  }
  const key=current&&fieldKey(current.kind,current.state,light);
  $('fieldQuickCapture').disabled=$('fieldCapture').disabled=!key||journal.includes(key);
  $('fieldQuickCapture').textContent=key&&journal.includes(key)?'記録済み':'記録';
  $('fieldHint').textContent=current?SPECIES[current.kind].label+' · '+describe(current)+(key&&journal.includes(key)?'（記録済み）':''):'動物を選択して観察を始めよう。';
  for(const button of document.querySelectorAll('[data-lens]')){
    button.setAttribute('aria-pressed',String(button.dataset.lens===lens));
    if(button.dataset.lens==='follow')button.disabled=!current;
  }
  $('lensHint').textContent=lens==='follow'?'選択した個体を追跡中':lens==='pond'?'水場を拡大中':'全景で動物を探す';
  const drinking=world.animals.find(a=>a.state==='drink');
  $('savannaStatus').textContent=drinking?SPECIES[drinking.kind].label+'が水辺で水を飲んでいる。':palette[light].notes;
  for(const button of $('savannaSpecies').querySelectorAll('button')) button.setAttribute('aria-pressed',String(current?.kind===button.dataset.kind));
}
function tune(mode) {
  if(!palette[mode])return;
  light=mode;document.documentElement.dataset.light=mode;
  for(const button of document.querySelectorAll('[data-sun]'))button.setAttribute('aria-pressed',String(button.dataset.sun===mode));
  $('savannaLightLabel').textContent=palette[mode].label;draw();update(true);
}
function select(a){
  selected=a?.id??null;if(!selected&&lens==='follow')lens='wide';draw();update(true);
}
function pause(value){
  paused=value;lastFrame=0;
  const button=$('savannaPause');
  button.textContent=paused?'再生':'一時停止';button.setAttribute('aria-pressed',String(paused));
  if(paused&&frameId){cancelAnimationFrame(frameId);frameId=0;}
  wake();
}
for(const [kind,info] of Object.entries(SPECIES)){
  const button=document.createElement('button');
  button.type='button';button.dataset.kind=kind;
  const english=document.createElement('b');english.textContent=info.english;
  const name=document.createElement('strong');name.textContent=info.label;
  const note=document.createElement('small');note.textContent=info.note;
  button.append(english,name,note);
  button.addEventListener('click',()=>{
    const list=world.animals.filter(a=>a.kind===kind);
    const index=list.findIndex(a=>a.id===selected);
    select(list[(index+1)%list.length]);
    if(!$('sighting').getBoundingClientRect().height)return;
    canvas.scrollIntoView({block:'nearest'});
  });
  $('savannaSpecies').append(button);
}
$('savannaCount').textContent=String(world.animals.length);
for(const button of document.querySelectorAll('[data-sun]'))button.onclick=()=>tune(button.dataset.sun);
$('savannaPause').onclick=()=>pause(!paused);
connectObservationWatch(app);
$('clearSighting').onclick=()=>select(null);
for(const button of document.querySelectorAll('[data-lens]'))button.onclick=()=>setLens(button.dataset.lens);
$('fieldCapture').onclick=capture;$('fieldQuickCapture').onclick=capture;
renderJournal();if(!storageAvailable)$('fieldMessage').textContent='端末保存を利用できません。この画面内のみ記録します。';
canvas.addEventListener('click',e=>{
  const b=canvas.getBoundingClientRect();if(!b.width||!b.height)return;
  const p=worldPoint(view,(e.clientX-b.left)*canvas.width/b.width,(e.clientY-b.top)*canvas.height/b.height);
  select(p.x<0||p.y<0||p.x>W||p.y>H?null:pickAnimal(world.animals,p.x,p.y));
});
if('ResizeObserver' in window)new ResizeObserver(fit).observe(canvas);
else addEventListener('resize',fit);
if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;lastFrame=0;wake();}).observe(canvas);
document.addEventListener('visibilitychange',()=>{lastFrame=0;wake();});
reduced.addEventListener('change',event=>{if(event.matches)pause(true);});
initFieldControl();fit();pause(paused);update(true);
