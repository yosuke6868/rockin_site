import {W,H,drawStars,skyline,lerp} from './sim-lab-paint.mjs';
import {clamp,seeded,percent,formatTime} from './sim-lab-common.mjs';
import {BAG_DEST,BAG_SCAN,BAG_JUNCTION,skyObject,scopeError,greenhouseWeather} from './sim-lab-operations.mjs';
const rnd=seeded(80542);
const dust=Array.from({length:180},()=>[rnd(),rnd(),rnd(),rnd()]);

export function lockScene(p,s){
 const {g,box,line,poly,oval,label,fade,ramp,plaque,ovalGlow}=p;
 box(0,0,W,H,ramp(['#153948','#436675','#9b8d83','#2b495b'],0,H));
 fade(192,104,175,'#fbcc93','29');drawStars(p,125);
 skyline(p,174,{colors:['#3e5469','#385267','#4c626e'],count:1});
 const h=228,z=474;
 poly([[0,209],[350,157],[625,160],[W,206],[W,H],[0,H]],'#607277');
 for(let i=0;i<35;i++)line([[i*27,228],[i*27+57,H]],'#83919c30',1);
 const left=186,right=746,T=159,B=435;
 for(const [a,b,w,tint] of [[0,left,.16,'#4c899d'],[left,right,s.water,'#56a8ac'],[right,960,.86,'#4e8fa3']]){
  const y=380-175*w;
  poly([[a-6,y-14],[b+6,y-14],[b+6,B],[a-6,B]],ramp([tint,'#254f67'],y,B));
  for(let i=0;i<19;i++){
   const x=a+((i*157+s.time*(1+i%3)*9)%(b-a)),m=y+(17+i*17)%(B-y-13);
   line([[x,m],[Math.min(b,x+14+i%6*8),m]],i%2?'#a7e5d36b':'#90d3e644',1.5);
  }
 }
 for(const y of [T-17,B-18]){
  const slant=y<T?30:12;
  poly([[0,y],[W,y],[W,y+25],[0,y+25]],y<T?'#677f83':'#637378','#98a89e',1.5);
  for(let i=0;i<31;i++)line([[i*32,y+6],[i*32+slant,y+23]],'#4e6b7459',1);
  line([[0,y+3],[W,y+3]],'#bbaf92',2.2);
 }
 for(const [i,gate] of [[left,s.low],[right,s.high]].entries()){
  const [x,open]=gate;
  box(x-12,T-11,24,32,'#618395','#9cb1ac');box(x-12,B-28,24,30,'#658492','#9cb1ac');
  if(!open){
   poly([[x-9,T+13],[x+11,T+13],[x+11,B-23],[x-9,B-23]],'#627d80','#a4bca8',2);
   for(let k=T+21;k<B-30;k+=16)line([[x-8,k],[x+10,k+7]],'#385e6c',1.6);
  }else for(const side of [-1,1])box(x-8,side<0?T+15:B-54,16,26,'#72baa6','#b5ead2');
  ovalGlow(x,B-15,5,open?'#a4f5d4':'#efaa9c');
  plaque(i===0?'下流ゲート':'上流ゲート',x,B+27,open?'#b7ffe3':'#ffceaa');
 }
 for(let y=185;y<406;y+=16){
  const k=(y-185)/221;
  box(919,y,10,k*.6+1,'#d9f2da');
 }
 const fillMark=402-s.water*212;
 box(916,fillMark,22,3,'#c7ffe1');label('水位',928,429,15,'#cbecdf','center');
 const from=s.from[Math.min(s.boat,s.from.length-1)],a=from==='low'?61:873,b=from==='low'?861:67;
 const u=s.duration?1-s.left/s.duration:0;
 const x=s.stage==='entering'?lerp(a,466,u):s.stage==='leaving'?lerp(466,b,u):s.stage==='inside'?466:s.boat===s.from.length?b:a;
 const surface=x<left?.16:x>right?.86:s.water;
 const sy=370-143*surface,wake=s.left>0;
 if(wake)for(let i=0;i<5;i++)line([[x+(from==='low'?-1:1)*(42+i*14),sy+i],[x+(from==='low'?-1:1)*(88+i*16),sy+i+10]],'#9ee3da7a',1.8);
 poly([[x-47,sy],[x+48,sy],[x+37,sy+17],[x-29,sy+17]],'#d7b596','#efe4c1',1.4);
 box(x-26,sy-16,51,19,'#bed4cc','#eddfbb');
 for(let j=0;j<5;j++)box(x-21+j*9,sy-12,6,7,'#385c71');
 box(x-8,sy-25,12,9,'#a6d1c7');
 label('CANAL  /  LEVEL CONTROL',31,42,21,'#e0f8e8');
 label('低い運河',53,118,20,'#bce7df');
 label('閘室',468,117,23,'#d4efe3','center');
 label('高い運河',867,119,20,'#c4eedf','center');
 if(s.valve)plaque(s.valve==='high'?'給水中':'排水中',472,447,'#d1fff0');
}

function track(p,pts,glow=false){
 p.line(pts,glow?'#455859':'#374f53',13);
 p.line(pts,'#adaba4',10,[2,8]);
 p.line(pts,glow?'#f7d4a5':'#cbd0b1',2.3);
}
export function tramScene(p,s){
 const {g,box,poly,line,oval,label,fade,ramp,plaque,ovalGlow}=p;
 box(0,0,W,H,ramp(['#3e4c5b','#765e62','#394757']));
 for(let x=0;x<960;x+=63){
  line([[x,0],[x+22,H]],'#b2adc034',1.25);
  for(let j=0;j<4;j++){
   let y=j*147+22+(x%8)*4+(j>1?66:0);if(y>154&&y<335)continue;
   const w=37+(x*17+j*7)%27,h=38+(x*7+j*9)%37;
   poly([[x+9,y+8],[x+w+11,y+7],[x+w+21,y+h+12],[x+12,y+h+9]],'#24394889');
   box(x+4,y,w,h,['#7c7d7b','#887377','#877e8b','#7b8c87'][Math.floor(x/63+j)%4],'#a4a89e',1);
   line([[x+8,y+7],[x+w-2,y+7]],'#cbb8a3',2);
   for(let k=9;k<w-2;k+=9)box(x+k,y+13,4,4,'#e4c69db8');
  }
 }
 const west=84,east=876,m=256,ys=[221,293],left=304,right=656;
 box(0,m-46,W,92,'#2a424d','#7b807f');
 box(338,ys[0]-20,283,18,'#7b8d88','#b3b5a1');
 box(338,ys[1]+2,283,18,'#7b8d88','#b3b5a1');
 track(p,[[west,m],[left,m]]);track(p,[[right,m],[east,m]]);
 for(const [i,y] of ys.entries())track(p,[[left,m],[377,y],[584,y],[right,m]],i===s.branch);
 for(const [x,side] of [[west,'西ホーム'],[east,'東ホーム']]){
  box(x-57,m-27,114,17,'#a09486','#e5cbaa',1);
  plaque(side,x,m+46,'#fff1d2');
 }
 plaque('交換駅',480,179,'#f9ddba');
 const glyph=(x,y,on)=>{line([[x,y],[x,y-15]],'#a2b6a7',2);ovalGlow(x,y-18,3,on?'#99edbb':'#f5a495')};
 glyph(left-17,m-12,!s.trains.some(t=>t.stage==='wait'&&t.side==='west'));
 glyph(right+17,m-12,!s.trains.some(t=>t.stage==='wait'&&t.side==='east'));
 for(const t of s.trains){
  if(t.stage==='arrived'||t.stage==='queued')continue;
  const a=t.side==='west'?1:-1,start=a===1?west:east,fork=a===1?left:right;
  const to=a===1?east:west,first=a===1?437:523,row=ys[t.lane??0];
  const x=t.stage==='wait'?fork-12*a:t.stage==='approach'?lerp(start,fork-12*a,t.u):t.stage==='enter'?lerp(fork-12*a,first,t.u):t.stage==='hold'?first:lerp(first,to,t.u);
  const y=t.stage==='enter'?lerp(m,row,t.u):t.stage==='hold'?row:t.stage==='exit'?lerp(row,m,clamp(t.u*2.35,0,1)):m;
  const color=a===1?'#f2cb94':'#a9d9d2';
  box(x-32,y-12,66,26,'#25364c90');
  box(x-33,y-15,65,25,color,'#ece6cc',1.5);
  box(x-25,y-11,45,11,'#476178','#254056');
  for(let i=0;i<3;i++)box(x-20+i*14,y-9,8,7,'#c8e0dd');
  ovalGlow(x+a*31,y-3,2.6,'#fff2c4');label(String(t.id),x,y+19,18,'#f9ead0','center');
 }
 for(const [i,y] of ys.entries())plaque(i===0?'上の線':'下の線',700,y+(i?25:-28),i===s.branch?'#ffdfaa':'#c4dbd9');
 label('SINGLE TRACK CONTROL',29,40,21,'#f2dfc8');
}

export function bagsScene(p,s){
 const {box,poly,line,oval,label,ramp,plaque,ovalGlow}=p;
 box(0,0,W,H,ramp(['#294d56','#203b52','#192a3d']));
 for(let x=0;x<=W;x+=55)line([[x,63],[x+60,H]],'#b3d7d834');
 for(let y=83;y<H;y+=32)line([[0,y],[W,y]],'#afc4c61b');
 const X=n=>77+n*776,Y=260,split=X(BAG_JUNCTION),scanner=X(BAG_SCAN),cols=[164,262,353];
 const main=[[52,Y],[split,Y]];
 const belt=(pts,on)=>{
  line(pts,'#172434',64);line(pts,'#82a0a0',58);line(pts,'#304a53',53);
  line(pts,'#8bafac79',48,[2,14]);line(pts,on?'#e3c99f':'#a5ccc1',2);
 };
 belt(main,true);
 for(const [i,y] of cols.entries()){
  belt([[split,Y],[split+70,y],[869,y]],s.select===i);
  const target=BAG_DEST[i];
  box(856,y-37,72,74,'#254254',target.color,2);
  box(863,y-27,58,54,target.color+'42',target.color+'85');
  label(target.tag,891,y-8,20,target.color,'center');
  label(target.name,891,y+17,17,'#e2efe6','center');
 }
 box(scanner-20,Y-68,38,136,'#75bda62b','#81dfbd',2);
 box(scanner-25,Y-68,47,7,'#99dcbf');box(scanner-22,Y+61,43,7,'#99dcbf');
 line([[scanner,Y-57],[scanner,Y+61]],'#baffd76b',2,[7,5]);
 plaque('SCAN',scanner,Y-92,'#adf9c8');
 for(const b of s.items){
  if(b.done||b.at>s.time)continue;
  const tag=BAG_DEST[b.tag],x=X(b.p),y=b.branch===null?Y:lerp(Y,cols[b.branch],(x-split)/84);
  const known=b.p>=BAG_SCAN,color=known?tag.color:'#7c9095';
  const tilt=6+b.id%4*2,w=35+b.id%3*7;
  box(x-w/2+4,y-13,w,28,'#17293e90');
  box(x-w/2,y-17,w,30,color,'#d6dcc7',1.25);
  box(x-w/2+7,y-21,w-14,5,'#658c92');
  line([[x-w/2+tilt,y-15],[x-w/2+tilt,y+11]],'#688886',2);
  label(known?tag.tag:'·',x+6,y-2,18,'#25415a','center');
 }
 ovalGlow(split+27,Y-32,4.3,BAG_DEST[s.select].color);
 label('ARRIVALS  /  SORTING BELT',31,45,21,'#cae9d5');
 label('出発地別の荷物が流れます',33,73,19,'#adcfd5');
 label('DIVERT '+BAG_DEST[s.select].tag,split,410,23,BAG_DEST[s.select].color,'center');
}

export function scopeScene(p,s){
 const {g,box,poly,line,oval,label,ramp,fade,plaque}=p;
 box(0,0,W,H,ramp(['#181736','#26305c','#543f60']));
 drawStars(p,474,s.time*.13);
 const r=211,px=467,py=249,k=265,o=skyObject(s),err=scopeError(s),targetX=px+(o.x-s.x)*k,targetY=py-(o.y-s.y)*k;
 g.save();g.beginPath();g.ellipse(px,py,r,r,0,0,Math.PI*2);g.clip();
 box(px-r,py-r,2*r,2*r,ramp(['#091830','#142340','#402951'],py-r,py+r));
 for(const [a,b,c,d] of dust){
  const x=px-r+(((a-s.x*.34)%1+1)%1)*2*r,y=py-r+(((b+s.y*.38)%1+1)%1)*2*r;
  oval(x,y,c*(d>.89?2.5:1.5)+.5,c*1.34+.48,d>.91?'#e9dff58d':d>.54?'#aec5ee6a':'#939dca34');
 }
 const blur=clamp(err.focus,0,.7);
 fade(targetX,targetY,96+blur*62,o.color,'65');
 if(o.kind==='nebula'||o.kind==='galaxy'){
  const twirl=o.kind==='nebula'?.21:1.25;
  for(const [a,b,c,d] of dust){
   const t=a*Math.PI*2+b*twirl;
   const e=o.kind==='nebula'?20+b*34:5+b*46;
   const x=targetX+Math.cos(t)*(e+blur*43),y=targetY+Math.sin(t)*(e*.61+blur*25);
   if(c>.21)oval(x,y,c*3.1+blur*4,c*1.9+blur*3,d>.61?o.color+'b0':'#9fa7df6a');
  }
  oval(targetX,targetY,8+blur*23,5+blur*17,'#f4d5ec9a');
 }else for(const [i,[dx,dy]] of [[-13,7],[14,-8]].entries()){
  fade(targetX+dx,targetY+dy,26+blur*29,i===0?'#a9dbff':'#e9bbff','73');
  oval(targetX+dx,targetY+dy,3+blur*12,3+blur*12,i===0?'#b2ddff':'#efe0f4');
 }
 for(const d of [-1,1]){
  line([[px+d*10,py],[px+d*58,py]],'#bdeefe9c',1.4);
  line([[px,py+d*10],[px,py+d*58]],'#bdeefe9c',1.4);
 }
 if(err.distance>.078&&Math.hypot(targetX-px,targetY-py)<r-23){
  const dx=targetX,dy=targetY;
  poly([[dx,dy-7],[dx+7,dy],[dx,dy+7],[dx-7,dy]],null,'#dec6ff',1.4);
 }
 g.restore();
 oval(px,py,r+2,r+2,null,'#9ca9cf',3.4);oval(px,py,r+9,r+9,null,'#5d6898',1.2);
 const x=765,y=147;
 box(x-30,y-45,207,203,'#12283ee6','#adb9dc70');
 label('FOCUS',x-10,y-20,20,'#cad9ff');const sy=y+53;
 line([[x-8,sy],[x+152,sy]],'#879dba',5);
 for(let i=0;i<11;i++)line([[x-8+i*16,sy-6],[x-8+i*16,sy+8]],'#becbe3',1.1);
 box(x-10+o.focus*160,sy-13,4,26,'#a7f5be');
 oval(x-8+s.focus*160,sy,5,8,'#f1d3f8');
 label(o.name,x-10,y+103,22,'#eadfff');
 label(s.tracking?'追尾 ON':'追尾 OFF',x-10,y+129,17,s.tracking?'#adf7ca':'#becce1');
 if(s.left>0){
  const w=1-s.left/s.exposure;
  box(px-125,py+137,250,7,'#55728f');
  box(px-125,py+137,250*w,7,'#beedca');
  plaque('露光中',px,py+121,'#cbffe4');
 }
 label('OBSERVATORY',23,43,21,'#d4d6fb');
 for(const [i,z] of s.images.entries()){
  fade(74+i*44,455,24,z.color,'7b');oval(74+i*44,455,8,8,z.color,'#e1ebeb');
 }
}

export function greenhouseScene(p,s){
 const {box,poly,line,oval,label,ramp,fade,ovalGlow}=p,w=greenhouseWeather(s.time,s.hard),wet=w.name.includes('雨');
 const sky=wet?['#557b94','#93b1b5','#bdc3a0']:w.sun>.9?['#8bb2b5','#e2c691','#edd59f']:['#749eac','#b4bea4','#eac492'];
 box(0,0,W,H,ramp(sky,0,340));
 fade(743,123,140,wet?'#c8dae0':'#ffe5b3','54');if(!wet)oval(741,116,27,28,'#fff1c1');
 skyline(p,296,{colors:['#779095','#8a999a','#9b9d8e'],lit:'#f1dbc0',count:1});
 poly([[0,310],[W,305],[W,H],[0,H]],ramp(['#68887e','#526e69','#365650'],302,H));
 poly([[44,318],[44,161],[226,66],[744,66],[916,161],[916,318]],'#90c5b637','#fae8bc',2.1);
 for(const a of [46,186,329,471,612,758,914]){
  line([[a,315],[a,164],[382+(a-382)*.63,68]],'#e0eacaae',2);
  line([[a+9,314],[a+10,171],[391+(a-382)*.63,72]],'#85b69285',1.4);
 }
 line([[46,162],[914,162]],'#e5eec4',4);
 line([[46,254],[914,254]],'#a9d7adad',2);
 if(s.shade)poly([[84,163],[229,76],[744,76],[887,163]],'#4c726fd0','#d2e8bc',1.8);
 if(s.fan)for(let i=0;i<4;i++){
  const x=365+i*76+Math.sin(s.time*3+i)*9,y=136+(i%2)*14;
  line([[x,y],[x+35,y-8]],'#e0fff077',1.4);
 }
 if(wet)for(const [a,b,c] of dust.slice(0,56)){
  const x=a*W,y=(b*H+s.time*(38+c*38))%352;
  line([[x,y],[x-6,y+12+c*7]],'#e1f8f690',1.3);
 }
 for(const [i,b] of s.beds.entries()){
  const X=49+i*300,y=307;
  const soil=b.water>.81?'#6b7771':b.water<.41?'#957e75':'#625d5c';
  poly([[X+41,y],[X+224,y],[X+270,441],[X+4,441]],soil,'#dbbe93',2);
  poly([[X+4,441],[X+270,441],[X+263,467],[X+12,467]],'#656d61','#a1ac87',1.4);
  for(let j=0;j<5;j++)for(let z=0;z<4;z++){
   const y0=y+25+z*30,x=X+42+j*(43+z*.3)+z*2;
   const r=4.5+b.growth*12+((i*14+j*19+z*13)%6)*.49;
   const health=b.water>.87?'#b1b69c':b.water<.42?'#a8a57c':'#8ed493';
   oval(x+5,y0+7,r*1.38,r*.72,'#425d4fb0');
   oval(x-r*.56,y0-r*.3,r*.78,r*.7,health);
   oval(x+r*.48,y0-r*.68,r*.83,r*.63,'#558471');
   oval(x,y0-r*.73,r*.59,r,'#a4cc88');
  }
  box(X+26,243,223,48,'#335049ea','#b1d0a3');
  const m=b.water>.81?'過湿':b.water<.48?'乾燥':'適湿';
  label(String.fromCharCode(65+i)+'   '+m+' '+percent(b.water),X+41,259,20,m==='適湿'?'#e9f7cd':'#f5d6aa');
  box(X+42,273,175,5,'#a4bbb666');box(X+42,273,175*b.growth,5,'#bef2a6');
  if(b.growth>=1)ovalGlow(X+220,274,4.2,'#bbf6a8');
 }
 label('ROOFTOP GREENHOUSE',24,34,22,'#213d47');
}
