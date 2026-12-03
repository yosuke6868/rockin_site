import {createFacadeRenderer} from './city-facade.mjs';
import {W,H,skyline,drawStars,lerp} from './sim-lab-paint.mjs';
import {BUS_STOPS,BUS_LIGHTS,busRed,tugPlane,tugGoal,TUG_CONES,balloonPad,balloonWind,GRID,SNOW_BASE,CRANE_PICK,CRANE_DROP,loadX} from './sim-lab-motion.mjs';
import {clamp,seeded,formatTime,deg} from './sim-lab-common.mjs';
const facade=createFacadeRenderer();
const rnd=seeded(162722);
const blocks=Array.from({length:56},(_,i)=>({z:13+i*9.0,w:3+rnd()*5,h:7+rnd()*17,d:5+rnd()*6,x:(i%2?-1:1)*(10+rnd()*6),seed:i}));
const flakes=Array.from({length:90},()=>[rnd()*W,rnd()*H,1+rnd()*2,rnd()]);
const bands=Array.from({length:36},(_,i)=>[i*29-43,8+rnd()*24,12+rnd()*54]);

export function busScene(p,s){
 const {g,box,line,poly,oval,label,ramp,fade,plaque,ovalGlow}=p;
 const horizon=208,middle=484+Math.sin(s.x*.012)*99;
 box(0,0,W,H,ramp(['#152544','#38425d','#aa756f','#23324d'],0,350));
 fade(690,144,98,'#e7b49b','3a');
 drawStars(p,212,s.time*.12);
 skyline(p,horizon+11,{shift:Math.sin(s.x*.015)*27});
 box(0,horizon,W,H-horizon,ramp(['#29334b','#101b33','#293146'],horizon,H));
 const P=(z,x,y=0)=>{
  const d=Math.max(4,z),k=500/d,f=clamp(d/150,0,1);
  return [middle+f*(W*.50-middle)+x*k,horizon+(2.23-y)*k+f*25];
 };
 const X=(a,b,c,d,h,shade)=>poly([P(a,c,h),P(a,d,h),P(b,d,h),P(b,c,h)],shade);
 for(let d=220;d>=5;d-=5){
  const k=Math.floor((s.x+d)/5),far=d+5,road=k%2?'#29334b':'#2b364d';
  X(d,far,-55,-5.3,.022,'#39415a');X(d,far,5.3,54,.022,'#373b54');
  X(d,far,-5.3,5.3,0,road);
  for(const x of [-5.14,5.10])X(d,far,x,x+.055,.03,'#dabc9e');
  if(k%3===0)X(d,far,-.045,.045,.023,'#c8c5b694');
  if(k%2===0){
   X(d,far,3.8,4.86,.02,'#7ca5d41b');X(d,far,-4.63,-3.78,.02,'#b895d018');
  }
 }
 const objs=[];
 for(const o of blocks)if(o.z-s.x>7&&o.z-s.x<163)objs.push({...o,kind:'building'});
 for(const [i,z] of BUS_LIGHTS.entries())if(z-s.x>6&&z-s.x<175)objs.push({z,kind:'signal',i});
 for(const [i,o] of BUS_STOPS.entries())if(o.x-s.x> -18&&o.x-s.x<152)objs.push({z:o.x,kind:'stop',i,people:o.people});
 for(let z=18;z<442;z+=19)if(z-s.x>6&&z-s.x<143)objs.push({z,kind:'lamp',x:(z%2?-1:1)*6});
 objs.sort((a,b)=>b.z-a.z);
 for(const o of objs){
  const d=o.z-s.x;
  if(o.kind==='building'){
   const a=o.x-o.w/2,b=o.x+o.w/2,edge=o.x<0?b:a,h=o.h,f=d+o.d;
   const material={profile:o.seed%3===0?'glass':'office',seed:o.seed,palette:['gold','teal','ice','rose'][o.seed%4]};
   const front=[P(d,a,h),P(d,b,h),P(d,b),P(d,a)];
   const side=o.x<0?[P(d,edge,h),P(f,edge,h),P(f,edge),P(d,edge)]:[P(f,edge,h),P(d,edge,h),P(d,edge),P(f,edge)];
   if(!facade(g,front,material,[0,W,0,H]))poly(front,'#33435a');
   if(!facade(g,side,{...material,side:true},[0,W,0,H]))poly(side,'#27354e');
  }else if(o.kind==='lamp'){
   const b=P(d,o.x),a=P(d,o.x,5.2),k=P(d,o.x*.81,5.2);
   line([b,a,k],'#869bb0',Math.max(1,44/d));ovalGlow(k[0],k[1],clamp(64/d,1,6),'#ffdfab');
  }else if(o.kind==='signal'){
   const [x,y]=P(d,5.6,4.4),r=clamp(133/d,2,18);
   line([P(d,5.75),P(d,5.75,4.95),P(d,5.12,4.95)],'#7f9eac',Math.max(1,70/d));
   box(x-r*.75,y-r*1.37,r*1.5,r*2.74,'#14273b','#627889',1);
   ovalGlow(x,y+(busRed(s.time,o.i)?-r*.58:r*.58),r*.57,busRed(s.time,o.i)?'#ff979a':'#86f2b6');
   X(d+1,d+1.12,-4.8,4.8,.032,'#bbc9d4');
  }else if(o.kind==='stop'){
   const active=o.i===s.stop,at=Math.max(d,6),side=6.7;
   if(active){
    X(Math.max(d-7,5),Math.max(d+9,6),-2.7,2.7,.032,'#91efc736');
    for(const x of [-2.7,2.65])X(Math.max(d-7,5),Math.max(d+9,6),x,x+.057,.05,'#a9edda');
   }
   const a=P(at,side,3.15),b=P(at,side+4,3.15),aB=P(at,side),bB=P(at,side+4);
   poly([a,b,bB,aB],'#7199b435','#b6e4e0a3',1.6);
   line([aB,a,b,bB],'#a1c7c9',2);
   for(let j=0;j<Math.min(o.people,7);j++){
    const q=P(at+1+(j%3)*2,side+.5+j*.49,1.42),k=clamp(270/(at+1),2.4,37);
    box(q[0]-k*.26,q[1],k*.52,k*.97,['#9b8294','#738cb2','#b69784'][j%3]);
    oval(q[0],q[1]-k*.14,k*.22,k*.21,'#ddbbac');
   }
   if(active&&at<92&&a[0]<W-80)plaque(BUS_STOPS[o.i].name,a[0],Math.max(83,a[1]-15),'#b8ffe9');
  }
 }
 const glass=ramp(['#7dc9d20d','#1f384517','#ffe7bb10']);
 box(0,0,W,408,glass);
 poly([[0,0],[W,0],[W,19],[913,25],[47,25],[0,19]],'#20283d','#576277',2);
 for(const x of [0,W])poly([[x,0],[x+(x? -39:39),13],[x+(x?-22:22),359],[x,427]],'#232a3d','#56657a',2);
 poly([[0,H],[0,432],[125,397],[294,388],[679,388],[846,403],[W,429],[W,H]],ramp(['#4b4d5e','#27374a','#172a39'],389,510),'#617987',2);
 oval(481,520,106,61,null,'#72818d',10);
 oval(481,520,93,48,null,'#242b3c',14);
 box(372,405,216,36,'#133444','#76a5a6');
 label(s.doors?'DOOR OPEN / 乗車中':'NIGHT BUS  /  '+formatTime(s.time),480,423,16,'#afeae3','center');
}

function plane(p,x,y,h,paint='#d8e2e6',scale=1){
 const {g,poly,line,oval,box}=p;
 g.save();g.translate(x,y);g.rotate(h);g.scale(scale,scale);
 poly([[2,-47],[9,-36],[10,-10],[52,10],[57,20],[12,15],[10,32],[29,40],[27,48],[7,45],[0,59],[-7,45],[-26,49],[-29,40],[-10,31],[-12,14],[-55,21],[-53,10],[-10,-10],[-8,-36]],'#15273799');
 poly([[0,-52],[7,-43],[10,-35],[9,-17],[51,3],[56,13],[11,9],[8,24],[28,35],[26,43],[6,40],[0,53],[-6,40],[-26,43],[-28,35],[-8,24],[-11,9],[-56,13],[-51,3],[-9,-17],[-10,-35],[-7,-43]],paint,'#759aa6',1.8);
 poly([[-7,-38],[0,-44],[7,-38],[5,-32],[-5,-32]],'#29496b');
 box(-2,-25,4,61,'#81a0aa70');
 for(const d of [-1,1]){oval(d*24,1,7,11,'#718b9a','#bfd2d7');line([[d*48,9],[d*52,9]],d<0?'#ff9c97':'#a2ffcb',3)}
 g.restore();
}

export function pushbackScene(p,s){
 const {g,box,poly,line,oval,label,ovalGlow,ramp}=p;
 const X=x=>480+x*6.34,Y=z=>258-z*3.47;
 box(0,0,W,H,ramp(['#244156','#202e41','#2f4154']));
 for(let i=0;i<19;i++){
  box(i*58-18,0,1,H,'#b0bbcd27');
  for(let j=0;j<9;j++)box(i*58-18,j*62+.5,58,1,'#1b304266');
 }
 box(0,Y(-23),W,Y(-52)-Y(-23),'#334a59','#69868e',1);
 line([[0,Y(-39)],[W,Y(-39)]],'#e3b76f',2,[13,11]);
 line([[X(0),0],[X(0),Y(-23)]],'#c9ac77',1.8,[13,10]);
 for(const x of [-43,43]){
  const a=X(x);
  box(a-31,34,62,90,'#5d768192','#6f92a3');label('RAMP',a,71,14,'#d3e9e4','center');
  line([[a,126],[a,367]],'#6f94a7',2,[8,10]);
  for(let j=0;j<4;j++)ovalGlow(a,155+j*66,2.6,'#9cddfb');
 }
 for(const [x,z] of TUG_CONES){
  const a=X(x),b=Y(z);oval(a,b+4,9,5,'#172d41');
  poly([[a-7,b+4],[a-3,b-6],[a+3,b-6],[a+7,b+4]],'#ffae88','#d68d7d',1);
  line([[a-5,b],[a+5,b]],'#fff0df',1.7);
 }
 const t=tugGoal(s),tx=X(t.x),ty=Y(t.z);
 g.save();g.translate(tx,ty);g.rotate(t.h);box(-64,-48,128,96,'#5ddcc322','#9bf3dc',2);
 for(const i of [-1,1])line([[i*60,-42],[i*60,42]],'#b4ffdf',1,[5,5]);
 line([[0,35],[0,-24],[-8,-11],[0,-24],[8,-11]],'#a5ebdd',2);g.restore();
 label('引き渡し枠',tx+74,ty+31,20,'#b8ffe4');
 const a=tugPlane(s),x=X(s.x),y=Y(s.z);
 plane(p,X(a.x),Y(a.z),a.h,'#d0dee7',1.13);
 line([[x,y],[X(a.x+Math.sin(a.h)*9.4),Y(a.z+Math.cos(a.h)*9.4)]],'#fbd795',4);
 g.save();g.translate(x,y);g.rotate(s.h);
 box(-16,-13,32,26,'#fac086','#f8dcab',1.7);
 box(-11,-9,22,11,'#b6deea','#456b81');box(-11,3,22,8,'#6c696d');
 for(const t of [-1,1]){box(t*13-4,-10,8,20,'#12283b');ovalGlow(t*9,-10,1.8,'#ffdfab')}
 g.restore();
 label('APRON  07',28,43,21,'#def4ef');label('TUG + AIRFRAME',28,69,14,'#b0cbd7');
}

export function balloonScene(p,s){
 const {g,box,line,poly,oval,label,fade,ramp,plaque}=p;
 const drift=clamp(s.x*3.8,-123,123),y0=195-(s.y-47)*.38,pad=balloonPad(s);
 box(0,0,W,H,ramp(['#35305a','#a06887','#eda080','#f7d4a0'],0,y0+84));
 fade(663,128,116,'#ffd1a6','52');oval(663,132,29,27,'#f9d4a6');
 for(let i=0;i<6;i++){
  const y=73+i*23,x=((i*243-s.z*.32)%1050+1050)%1050-25;
  oval(x,y,74+i*11,4+i*.71,i%2?'#f3c1a964':'#af84a562');
 }
 for(let i=0;i<3;i++){
  const shape=[[0,H]];
  for(let x=0;x<=W;x+=12)shape.push([x,y0+i*29+Math.sin((x+drift)*.012+i*3)*31+Math.cos((x+drift)*.020+i)*8]);
  shape.push([W,H]);poly(shape,['#8d7596','#6b688a','#455971'][i]);
 }
 const land=y0+57,scale=clamp((70+48-s.y)/(80+Math.max(1,pad.z-s.z)),.25,2.6);
 poly([[0,land+65],[340,land],[548,land-6],[960,land+45],[960,H],[0,H]],'#52746b');
 for(let i=0;i<16;i++){
  const a=(i*105-drift+1240)%1130-70,y=land+i%4*37;
  poly([[a-13,y],[a+56,y-26],[a+106,y+.2],[a+32,y+40]],['#5d8272','#77917b','#6c8271','#4b6e68'][i%4],'#b4b49333');
 }
 poly([[761,land-2],[659,land+33],[688,land+84],[798,land+116],[712,H],[866,H],[902,land+140],[773,land+80],[722,land+40],[837,land]],ramp(['#8291a7','#567994','#426a86'],land,H),'#b2b3ab',1.9);
 for(const [x,w,h] of bands){const xx=(x-drift+1120)%990;box(xx,land-12-h*.45,w,h*.45,'#62687d');if(w>20)box(xx+5,land-8-h*.3,2,2,'#f2cd9d')}
 const landX=clamp(505+(pad.x-s.x)*10*scale,100,865),landY=clamp(land+50+scale*42,land+62,420);
 oval(landX,landY,43*scale,20*scale,'#8de7a559','#e9ffe5',2);
 line([[landX-11*scale,landY],[landX+11*scale,landY]],'#a5f5df',1.5);line([[landX,landY-6*scale],[landX,landY+6*scale]],'#a5f5df',1.5);
 plaque('着陸場',landX,landY-23*scale,'#b9ffdd');
 const x=420+Math.sin(s.z*.04)*35,y=111+Math.sin(s.z*.075)*7+clamp(-s.vy*3,-13,15);
 const burning=s.heat>.61;
 g.save();g.translate(x,y);
 if(burning)fade(0,79,36,'#ffaf6d');
 oval(0,12,74,79,'#dc826d','#805674',2);
 for(const [i,f] of [.78,.55,.30,.13].entries())oval((i%2?4:-2),12,74*f,79,['#e4a57d','#f4c59a','#d77b73','#f3af8a'][i],'#a76b765e',1.3);
 poly([[-41,71],[41,71],[19,92],[-19,92]],'#b87e80','#985873',2);
 line([[-18,91],[-13,113],[14,113],[18,91]],'#ffe4c8',2.1);
 box(-21,113,42,22,'#7d625e','#e1a581',1.7);box(-17,118,34,6,'#a78270');
 g.restore();
 label(balloonWind(s.y,s.hard).label,30,38,21,'#fff1d2');
}

export function snowScene(p,s){
 const {g,box,poly,line,oval,label,ramp,fade}=p,c=45,x0=72,y0=29;
 box(0,0,W,H,ramp(['#303b5e','#42546d','#6c8c9c']));
 fade(819,33,196,'#c1d8fc','4d');
 const at=(x,y)=>[x0+c*x,y0+c*y];
 box(x0-14,y0-12,12*c+28,10*c+25,'#96aabf','#c7d9e3',1.6);
 for(const [y,row] of GRID.entries())for(let x=0;x<row.length;x++){
  const [a,b]=at(x,y);
  if(row[x]==='#'){
   const cleared=s.cleared[x+','+y];
   box(a,b,c+1,c+1,cleared?'#587284':'#cadbe8');
   if(cleared){box(a,b,c,3,'#bde2f070');line([[a+7,b+c/2],[a+c-8,b+c/2]],'#c7d9df95',1.3,[4,4])}
   else{
    for(let i=0;i<3;i++)oval(a+9+i*12,b+10+(x+i*11+y)%19,9,3,i%2?'#dfeaf2':'#b9cfdf');
    box(a+1,b+1,c-2,c-2,'#d8e6ef15','#9badbf5b');
   }
  }else{
   box(a,b,c,c,(x+y)%2?'#a4b8cd':'#a0afc6');
   if((x*7+y*13)%8<5){
    const a1=a+22,b1=b+23;
    oval(a1+6,b1+9,16,9,'#7291a486');
    poly([[a1-12,b1+8],[a1,b1-16],[a1+12,b1+8]],'#507690','#6e96a2');
    poly([[a1-9,b1-1],[a1,b1-15],[a1+10,b1-1],[a1+1,b1-4]],'#d9e9f1');
    box(a1-1,b1+8,3,5,'#506879');
   }else if(x>0&&x<11&&y>0&&y<9){
    box(a+8,b+14,28,18,'#638095','#a5bac6');poly([[a+6,b+16],[a+22,b+4],[a+39,b+16]],'#e4eaf0');
    box(a+18,b+20,8,6,'#f1d8a5');
   }
  }
 }
 const [bx,by]=at(...SNOW_BASE);
 box(bx+3,by+3,c-6,c-6,'#73c9aa70','#a6ffe1',2);
 label('P',bx+c/2,by+c/2,19,'#e3fff1','center');
 const q=clamp(1-s.cool/(s.plow?.225:.145),0,1),cx=lerp(s.px,s.x,q),cy=lerp(s.py,s.y,q),[x,y]=at(cx+.5,cy+.5);
 const rot={up:0,right:Math.PI/2,down:Math.PI,left:-Math.PI/2}[s.head];
 g.save();g.translate(x,y);g.rotate(rot);
 if(s.plow)for(let i=0;i<7;i++){const d=(i-3)*5;oval(d,-18-((s.time*68+i*2)%16),3.5,2.1,'#e4f3faa0')}
 poly([[-11,-14],[11,-14],[14,13],[-14,13]],'#ffbf80','#fbe1b3',1.2);box(-10,-7,20,12,'#91bfd2','#48758c');
 box(-13,4,26,8,'#ad7f6b');
 for(const d of [-1,1])box(d*10-3,-9,6,19,'#30495f');
 line([[-16,-17],[0,-22],[16,-17]],s.plow?'#fda780':'#d7c9cb',4);g.restore();
 for(const [a,b,r,t] of flakes){
  const X=(a+s.time*(4+t*35))%W,Y=(b+s.time*(11+t*20))%H;
  oval(X,Y,r*.64,r*.71,t>.76?'#e2f5f8ab':'#e0e9f28a');
 }
 const side=647;
 box(side,113,260,258,'#253b51de','#7195a9');
 label('MOUNTAIN ROAD',side+20,145,19,'#ccebf4');
 label('夜明けの除雪当番',side+20,173,23,'#e7f4f1');
 for(const [i,[name,color]] of [['残雪','#ccdbe8'],['除雪済み','#587284'],['車庫','#80dfb9']].entries()){
  box(side+22,220+i*42,19,19,color,'#ddebf1');
  label(name,side+53,229+i*42,20,'#d2ecf0');
 }
}

export function craneScene(p,s){
 const {box,poly,line,oval,label,ramp,fade,ovalGlow,plaque}=p,X=x=>63+x*8.32,Y=y=>404-y*4.77;
 const top=52,ambient=208;
 box(0,0,W,H,ramp(['#342d58','#645273','#c18b88','#343c57'],0,375));
 fade(735,172,188,'#ffac8e','48');oval(723,173,21,15,'#f1c4a8');
 drawStars(p,179,s.time*.08);
 skyline(p,291,{colors:['#5b526c','#5c5e77','#625872'],lit:'#eec4a3',count:1});
 box(0,292,W,116,ramp(['#565173','#353e59'],292,408));
 for(let i=0;i<27;i++){
  const x=(i*193)%W,y=299+i*4;
  box(x+Math.sin(i*7+s.time)*9,y,24+i%8*12,1.35,i%2?'#ddbba261':'#a4cadd48');
 }
 box(0,404,W,106,ramp(['#4c5366','#28394b'],404,510));
 line([[0,407],[W,407]],'#afb3b3',2);
 for(let i=0;i<11;i++)line([[14+i*96,461],[49+i*96,461]],'#bca38285',3);
 const pack=(x,y,w,h,c)=>{
  box(x,y,w,h,c,'#2d3c4c',1.4);
  box(x+2,y+1,w-4,3,'#ffedd441');
  for(let k=6;k<w-4;k+=7)line([[x+k,y+5],[x+k,y+h-2]],'#35405655',1.25);
 };
 for(const [i,row] of [[44,0],[48,0],[53,0],[44,1],[49,1],[53,1],[48,2]].entries()){
  pack(X(row[0]),Y(8+row[1]*8),36,37,['#7e6797','#a86874','#689798','#b9826d'][i%4]);
 }
 for(let i=0;i<(s.hard?4:3);i++){
  const a=CRANE_PICK[i],b=CRANE_DROP[i],active=i===s.index;
  if(i<s.index)pack(X(b.x)-21,Y(b.y),42,36,a.c);
  if(i>s.index||active&&!s.loaded)pack(X(a.x)-22,Y(a.y),44,36,active?'#efb480':a.c);
  if(active){box(X(b.x)-28,Y(b.y)-5,56,47,'#91f8cb1a','#98ffcb',1.8);if(s.loaded)plaque('降ろす位置',X(b.x),Y(b.y)-23,'#bcffe5')}
 }
 for(const x of [53,901]){
  poly([[x-12,top],[x+12,top],[x+27,416],[x-25,416]],'#774f63','#b68f8c',2.4);
  for(let y=76;y<410;y+=39)line([[x-13,y],[x+15,y+37]],'#c8857d',1.7);
  box(x-29,415,58,15,'#273c55','#9f8d8d');
 }
 box(27,top-8,902,27,'#915e71','#eca497',2);
 line([[28,64],[928,64]],'#f5c4a4',2.4);
 for(let i=0;i<37;i++)line([[32+i*24,top-7],[55+i*24,top+18]],'#d79b8f',1.35);
 for(let i=0;i<9;i++)ovalGlow(52+i*106,75,3.1,'#ffcf9e');
 const hx=X(s.x),lx=X(loadX(s)),ly=Y(s.y);
 box(hx-16,62,32,21,'#f2bc8c','#e8d1b2');box(hx-10,68,20,9,'#285368');
 line([[hx-6,81],[lx-7,ly],[lx+7,ly],[hx+6,81]],'#f0d9b4',1.6);
 box(lx-13,ly-4,26,8,'#ebb880','#fff1d5',1.2);
 if(s.loaded)pack(lx-22,ly,44,35,CRANE_PICK[Math.min(s.index,3)].c);
 label('QUAY  /  04',24,464,20,'#f8d7bc');
 label(s.loaded?'荷役中 · 揺れに注意':'空荷フック',922,465,20,'#f4bdd9','right');
}
