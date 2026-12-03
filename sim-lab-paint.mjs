import {seeded,clamp} from './sim-lab-common.mjs';
export const W=960,H=510;
export function painter(g){
 const box=(x,y,w,h,c,e=null,l=1)=>{g.fillStyle=c;g.fillRect(x,y,w,h);if(e){g.lineWidth=l;g.strokeStyle=e;g.strokeRect(x,y,w,h)}};
 const poly=(pts,c,e,w=1)=>{
  if(pts.length<2)return;
  g.beginPath();
  for(const [i,[x,y]] of pts.entries())i?g.lineTo(x,y):g.moveTo(x,y);
  g.closePath();
  if(c){g.fillStyle=c;g.fill()}if(e){g.strokeStyle=e;g.lineWidth=w;g.stroke()}
 };
 const line=(pts,c,w=1,dash=[])=>{
  if(pts.length<2)return;
  g.beginPath();
  for(const [i,[x,y]] of pts.entries())i?g.lineTo(x,y):g.moveTo(x,y);
  g.strokeStyle=c;g.lineWidth=w;if(dash.length)g.setLineDash(dash);
  g.stroke();if(dash.length)g.setLineDash([]);
 };
 const oval=(x,y,rx,ry,c,e,w=1)=>{
  if(rx<=0||ry<=0)return;
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  if(c){g.fillStyle=c;g.fill()}if(e){g.lineWidth=w;g.strokeStyle=e;g.stroke()}
 };
 const label=(v,x,y,size=19,c='#edf5ee',align='left',weight=780)=>{
  g.textAlign=align;g.textBaseline='middle';g.font=weight+' '+size+'px system-ui,sans-serif';g.fillStyle=c;g.fillText(v,x,y);
 };
 const ramp=(palette,y0=0,y1=H)=>{
  const q=g.createLinearGradient(0,y0,0,y1);
  palette.forEach((v,i)=>q.addColorStop(i/(palette.length-1),v));return q;
 };
 const fade=(x,y,r,color,middle='48')=>{
  g.save();
  const q=g.createRadialGradient(x,y,r*.03,x,y,r);
  q.addColorStop(0,color+'ab');q.addColorStop(.28,color+middle);q.addColorStop(1,color+'00');
  box(x-r,y-r,r*2,r*2,q);g.restore();
 };
 const plaque=(v,x,y,fg='#c9fff0',bg='#102438e6')=>{
  g.font='800 16px system-ui,sans-serif';
  const w=g.measureText(v).width+28;
  box(x-w/2,y-12,w,24,bg,fg+'67');
  label(v,x,y,16,fg,'center');
 };
 const ovalGlow=(x,y,r,c)=>{fade(x,y,r*5,c);oval(x,y,r,r*.77,c)};
 return {g,box,poly,line,oval,label,ramp,fade,plaque,ovalGlow};
}
export const stars=(()=>{
 const rng=seeded(745012);
 return Array.from({length:135},()=>[rng()*W,rng()*H,.5+rng()*2,rng()]);
})();
export function drawStars(p,h=280,pulse=0){
 for(const [x,raw,r,t] of stars){
  const y=raw/H*h;
  p.oval(x,y,r*(.72+t*.28),r*(.60+t*.28),t>.93?'#f2f4ecb0':t>.66?'#c0daf47f':'#99abdf42');
 }
 if(!pulse)return;
 const x=(pulse*43)%W;p.line([[x,54],[x+22,49]],'#dbe4f143',1.1);
}
const towerSeeds=seeded(841);
export const towers=Array.from({length:43},(_,i)=>({x:i*25-40,w:15+towerSeeds()*30,h:26+towerSeeds()*103,q:towerSeeds(),offset:Math.floor(towerSeeds()*100)}));
export function skyline(p,y,{colors=['#242e47','#30415b','#273d54'],lit='#eacac2',width=W,shift=0,count=0}={}){
 for(const [i,o] of towers.entries()){
  const x=((o.x+shift)%1010+1010)%1010-32,w=o.w*width/W,h=o.h*(count?.57:1);
  if(x>width||x+w<0)continue;
  const c=colors[i%colors.length];
  p.box(x,y-h,w,h,c);
  p.box(x+w*.78,y-h,w*.22,h,'#131f3745');
  if(o.q>.41){
   p.box(x+w*.16,y-h-3,w*.62,3,'#94bec04a');
   if(o.q>.84)p.line([[x+w*.59,y-h],[x+w*.59,y-h-13]],lit+'83',1.1);
  }
  for(let j=4;j<h-4;j+=8){
   p.box(x+3,y-h+j,w*.65,1.01,'#9aaec22b');
   for(let k=4;k<w*.81;k+=7)if((o.offset+j*11+k*7)%10<4)p.box(x+k,y-h+j+.3,2.6,1.65,(k+j)%3?lit+'86':'#a4d4f4b0');
  }
 }
}
export const lerp=(a,b,t)=>a+(b-a)*clamp(t,0,1);
