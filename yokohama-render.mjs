import {createFacadeRenderer} from './city-facade.mjs';
import {DAIKOKU_CENTER,paPoint,YOKOHAMA_SIGHTS} from './yokohama-scene.mjs';

export function makeYokohamaRenderer(g,mapMetres,{F,X,W,H,glow}){
 const facade=createFacadeRenderer();
 const toWorld=m=>mapMetres(paPoint(m));
 const all=YOKOHAMA_SIGHTS.map(s=>({...s,...mapMetres(s.ll)}));
 const look=mapMetres([139.6352,35.4555]);
 const pa=mapMetres(DAIKOKU_CENTER);
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.n-b.n);
 const visible=p=>dist(p,look)<7400;
 const lotNear=p=>dist(p,pa)<360;
 const offset=(p,dx,dn)=>({x:p.x+dx,n:p.n+dn});
 function pt(p,h,camera){
  const dx=p.x-camera.x,dn=p.n-camera.n;
  return {x:dx*camera.fn-dn*camera.fx,y:camera.h+1.69-h,z:dx*camera.fx+dn*camera.fn};
 }
 const screen=(p,base)=>[X+lens*p.x/p.z,base+lens*p.y/p.z];
 let cam,base,lens=F;
 function polygon(points,color,edge){
  let inside=[];
  for(let i=0;i<points.length;i++){
   const a=points[i],b=points[(i+1)%points.length];
   if(a.z>=3)inside.push(a);
   if((a.z>=3)!==(b.z>=3)){
    const t=(3-a.z)/(b.z-a.z);inside.push({x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y),z:3});
   }
  }
  if(inside.length<3)return;
  g.beginPath();
  inside.forEach((p,i)=>{const a=screen(p,base);i?g.lineTo(...a):g.moveTo(...a)});
  g.closePath();g.fillStyle=color;g.fill();
  if(edge){g.strokeStyle=edge;g.lineWidth=1;g.stroke()}
 }
 function plane(points,height,color,edge){polygon(points.map(p=>pt(p,height,cam)),color,edge)}
 function segment(a,ha,b,hb,color,width=1){
  const x=pt(a,ha,cam),y=pt(b,hb,cam);if(x.z<4||y.z<4)return;
  g.beginPath();g.moveTo(...screen(x,base));g.lineTo(...screen(y,base));g.strokeStyle=color;g.lineWidth=width;g.stroke();
 }
 function deviceLight(p,h,color,factor=1){
  const q=pt(p,h,cam);if(q.z<5)return;
  const [x,y]=screen(q,base),size=Math.min(7,Math.max(.7,92/q.z*factor));
  if(x<-40||x>W+40||y<-30||y>H+20)return;
  glow(x,y,5*size,4*size,color,.66);
  g.fillStyle=color==='warm'?'#ffe4ac':color==='tail'?'#ff9ca1':'#dbfffc';
  g.fillRect(x-size/2,y-size/2,size,size);
 }

 // Background buildings follow the actual Minato Mirai shoreline instead of
 // repeating at road-relative positions. The five named silhouettes are separate.
 const row=[
  [-214,-165,157,51],[-106,19,144,63],[98,-127,111,59],[161,37,129,67],[10,215,145,58],
  [-300,94,130,49],[-127,365,102,82],[120,384,110,56],[259,329,160,76],
  [-271,379,95,70],[292,-66,90,60],[335,175,132,52],[88,-277,106,65],
  [400,-303,89,48],[547,-403,64,76],[690,-347,52,71],[711,-125,43,83],
  [-413,469,89,87],[-539,521,128,73],[-651,553,146,55],[185,578,108,62],[278,643,78,58],
 ];
 // Additional silhouettes behind the shoreline towers give their heights context.
 row.push([-565,-210,125,80],[-470,-115,164,65],[-660,365,110,78],[-735,190,126,90],
  [-109,-375,96,72],[-262,-485,122,66],[-460,645,114,70],[-760,710,112,89]);
 const facades=row.map(([x,n,height,width],i)=>({...offset(look,x,n),height,width,kind:'silhouette',i}));
 const shore=[
  [139.6244,35.4628],[139.6286,35.4596],[139.6331,35.4635],[139.6367,35.4629],
  [139.6380,35.4585],[139.6407,35.4575],[139.6420,35.4539],[139.6469,35.4507],
  [139.6477,35.4469],[139.6533,35.4442],[139.6568,35.4382],[139.6631,35.4349],
 ].map(mapMetres);
 function building(o,view){
  const c=pt(o,0,cam);
  if(c.z<48||c.z>9500)return;
  const [x,y]=screen(c,base),k=lens/c.z,w=o.width*k,h=o.height*k,top=y-h;
  if(x+w<-50||x-w>W+50||top>H-80||y<10)return;
  const fill=o.kind==='silhouette'?'#24334a':'#253f56';
  const path=(pts,fill,stroke)=>{g.beginPath();pts.forEach((v,i)=>i?g.lineTo(...v):g.moveTo(...v));g.closePath();g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=.9;g.stroke()}};
  switch(o.kind){
   case 'wheel':{
    const r=w*.5,cy=top+r,alpha=Math.PI*2;
    glow(x,cy,r*1.75,r*1.75,'teal',.55);
    g.beginPath();g.ellipse(x,cy,r*.79,r,0,0,alpha);g.strokeStyle='#9cf7e8';g.lineWidth=Math.min(3,Math.max(1,w*.045));g.stroke();
    for(let i=0;i<16;i++){
     const t=i/16*alpha+view*.07,u=x+r*.79*Math.cos(t),v=cy+r*Math.sin(t);
     g.beginPath();g.moveTo(x,cy);g.lineTo(u,v);g.strokeStyle='#6adde570';g.lineWidth=.65;g.stroke();
     g.fillStyle=i%2?'#cbb2ff':'#b4fcf5';g.fillRect(u-.9,v-.9,1.8,1.8);
    }
    path([[x-r*.21,y],[x,cy],[x+r*.21,y]],'#7188ae');
    break;
   }
   case 'tower':
    path([[x-w*.54,y],[x-w*.50,y-h*.55],[x-w*.35,y-h*.55],[x-w*.32,top+h*.055],[x-w*.20,top+h*.055],[x-w*.18,top],[x+w*.18,top],[x+w*.20,top+h*.055],[x+w*.32,top+h*.055],[x+w*.35,y-h*.55],[x+w*.50,y-h*.55],[x+w*.54,y]],fill,'#7c99b0');
    g.fillStyle='#e8dbaf';g.fillRect(x-w*.29,top+h*.076,w*.58,Math.max(.75,h*.021));
    g.fillStyle='#ff9087';g.fillRect(x-1,top-1,2,1.5);glow(x,top,8,7,'tail',.5);break;
   case 'sail':
    g.beginPath();g.moveTo(x-w*.52,y);g.quadraticCurveTo(x-w*.47,top+h*.09,x+w*.22,top);g.quadraticCurveTo(x+w*.33,top+h*.44,x+w*.54,y);g.closePath();g.fillStyle='#6e8c9c';g.fill();g.strokeStyle='#c8e4df';g.lineWidth=1;g.stroke();break;
   case 'marine':
    path([[x-w*.32,y],[x-w*.105,top+h*.16],[x-w*.42,top+h*.13],[x-w*.42,top+h*.06],[x-w*.10,top+h*.055],[x,top],[x+w*.1,top+h*.055],[x+w*.42,top+h*.06],[x+w*.42,top+h*.13],[x+w*.105,top+h*.16],[x+w*.32,y]],'#7d8da4');
    glow(x,top+h*.10,7,5,'violet',.55);break;
   case 'brick':
    for(const j of [-1,1]){
     const cx=x+j*w*.47;
     path([[cx-w*.45,y],[cx-w*.45,top+h*.35],[cx,top],[cx+w*.45,top+h*.35],[cx+w*.45,y]],'#945942','#efac68');
    }
    break;
   default:{
    const seed=o.i??0,split=x+w*.24,baseX=x-w*.5;
    const quad=(a,b)=>[[a,top],[b,top],[b,y],[a,y]];
    const material={palette:['ice','teal','amber','rose'][seed%4],profile:seed%3===0?'glass':'office',seed};
    g.fillStyle=fill;g.fillRect(baseX,top,w,h);
    g.fillStyle='#162634';g.fillRect(split,top,w*.26,h);
    facade(g,quad(baseX,split),material);
    facade(g,quad(split,x+w*.5),{...material,side:true});
    if(h>18&&seed%3!==2){
     const crown=h*.047;
     path([[x-w*.30,top],[x-w*.27,top-crown],[x+w*.16,top-crown],[split,top]],'#546480');
     if(h>32&&seed%3===1){
      g.fillStyle='#f9a6a5';g.fillRect(x+w*.05,top-crown-1.3,1.8,1.3);
     }
    }
    return;
   }
  }
  if(!['wheel','marine'].includes(o.kind)){
   const ct=o.kind==='tower'?4:o.kind==='brick'?8:5;
   const floors=Math.min(19,Math.max(2,Math.round(h/3)));
   for(let r=1;r<floors;r++)for(let i=0;i<ct;i++){
    if((r*13+i*17+(o.i??2)*7)%11>5)continue;
    const spread=o.kind==='tower'&&r<floors*.52?.5:.83;
    const xx=x-w*spread/2+i/(ct-1)*w*spread;
    g.fillStyle=(r+i)%4===0?'#9de1e7a2':'#ffe1a7aa';
    if(o.kind==='sail'&&((xx-x)/w<-.15&&r<floors*.32||xx-x>w*.39&&r<floors*.6))continue;
    g.fillRect(xx,top+h*(r/floors),Math.max(.6,w*.09),Math.max(.6,h/floors*.14));
   }
  }
 }
 // These reflections are tied to projected building positions, not the screen.
 function reflections(objects,time){
  const tunes=['#91cbe644','#efbf8662','#8ecfdc49','#c9a7f24d'];
  for(const [i,b] of objects.entries()){
   const q=pt(b,0,cam);if(q.z<48||q.z>7500)continue;
   const [x,y]=screen(q,base),w=b.width*lens/q.z,h=Math.min(63,b.height*lens/q.z*.41);
   if(x+w<0||x-w>W||y<base-4||y>H||h<3)continue;
   for(let j=0;j<4;j++){
    const span=Math.max(1.5,w*(.3-j*.045)),drift=Math.sin(i*3+j*4+time*1.2)*w*.14;
    g.fillStyle=tunes[(i+j)%tunes.length];g.fillRect(x-span/2+drift,y+1+j*h*.23,span,1+h*.025);
   }
  }
 }
 const quayPoly=[...shore, ...[[139.640,35.429],[139.612,35.450],[139.618,35.472]].map(mapMetres)];
 function skyline(camera,horizon,{side=false,time=0}={}){
  cam=camera;base=horizon;
  lens=side?F*Math.max(.54,Math.min(1.65,dist(camera,all[0])/1400)):F;
  if(side){
   const sea=g.createLinearGradient(0,base,0,H);sea.addColorStop(0,'#143248');sea.addColorStop(1,'#071826');
   g.fillStyle=sea;g.fillRect(0,base,W,H-base);
   for(let i=0;i<31;i++){
    const a=(i*195.7)%W,y=base+20+i*8.1;
    g.fillStyle=i%3?'#75c4db19':'#bcd6f329';g.fillRect(a,y,18+i%9*6,1.1);
   }
   reflections(all,time);
   plane(quayPoly,0,'#1a2b3b');
  }
  const depthSort=list=>list.map(o=>({o,z:pt(o,0,cam).z})).sort((a,b)=>b.z-a.z).map(v=>v.o);
  const solids=side?[...depthSort(facades),...depthSort(all)]:depthSort([...facades,...all]);
  solids.forEach(o=>building(o,time));
  if(side){
   for(let i=0;i<shore.length-1;i++)segment(shore[i],2,shore[i+1],2,'#bcdbccac',1.1);
   for(let i=0;i<shore.length;i++){
    const p=pt(shore[i],2,cam);
    if(p.z>20){
     const [x,y]=screen(p,base);
     glow(x,y+7,9,16,'warm',.52);
     g.fillStyle='#ddbe895b';g.fillRect(x-1,y,2,14);
    }
   }
  }
 }
 const yardCorners=[[156,359],[251,279],[377,306],[403,404],[326,488],[212,484]].map(toWorld);
 const divider=[[228,460],[236,470],[316,390],[310,381]].map(toWorld);
 const yardRows=[
  [[180,407],[235,347],-1,11],
  [[310,428],[362,369],1,10],
  [[254,468],[317,406],1,10],
  [[194,392],[242,342],1,9],
 ];
 const stalls=[],cars=[];
 for(const [a,b,dir,count] of yardRows){
  const q=toWorld(a),r=toWorld(b),v={x:(r.x-q.x)/count,n:(r.n-q.n)/count};
  const u=offset({x:0,n:0},-v.n*dir,v.x*dir);
  const n=Math.hypot(u.x,u.n);
  for(let i=0;i<count;i++){
   const p=offset(q,v.x*i,v.n*i),p2=offset(p,u.x/n*6.1,u.n/n*6.1);
   stalls.push([p,p2]);
   if((i*7+count)%5!==1){
    const center=offset(p,v.x*.52+(p2.x-p.x)*.50,v.n*.52+(p2.n-p.n)*.50);
    const hx=u.x/n*2.15,hn=u.n/n*2.15,sx=v.x/n*.90,sn=v.n/n*.90;
    cars.push({center,rect:[offset(center,-hx-sx,-hn-sn),offset(center,hx-sx,hn-sn),offset(center,hx+sx,hn+sn),offset(center,-hx+sx,-hn+sn)],c:['#8baeb6','#aeced7','#8e5874','#a67750','#3e5b7d'][i%5]});
   }
  }
 }
 const service=[[[226,339],[253,312],[270,330],[242,357]],[[311,315],[343,288],[355,303],[327,330]]].map(a=>a.map(toWorld));
 const lamps=[[186,430],[227,389],[246,364],[274,341],[302,350],[330,317],[292,452],[340,398],[364,365],[225,453]].map(toWorld);
 const signPoints=[[260,385],[256,381],[253,377]].map(toWorld);
 const elevated=[
  [[65,480],[118,415],[170,349],[222,288],[280,223],[339,166],[392,126],[450,82],[493,48]],
  [[154,397],[179,455],[233,489],[307,501],[374,473],[431,416],[466,346],[477,282],[453,221],[402,175],[339,159],[278,168],[219,204],[166,271],[154,335],[154,397]],
  [[202,421],[231,456],[297,475],[355,458],[407,413],[449,351],[457,298],[443,249],[405,213],[354,196],[303,194],[251,214],[210,256],[194,305],[198,361],[202,421]],
 ].map(a=>a.map(toWorld));
 function box(rect,low,hi,wall,roof){
  for(let i=0;i<rect.length;i++){const p=rect[i],q=rect[(i+1)%rect.length];polygon([pt(p,low,cam),pt(q,low,cam),pt(q,hi,cam),pt(p,hi,cam)],i%2?wall:roof);}
  plane(rect,hi,roof);
 }
 function yard(camera,horizon){
  cam=camera;base=horizon;lens=F;
  plane(yardCorners,2.9,'#252b36','#68747b');plane(divider,3.12,'#364343');
  for(const [p,q] of stalls)segment(p,3.13,q,3.13,'#bac6cf9a',1);
  for(const c of cars){
   box(c.rect,3.2,4.4,'#3d4a62',c.c);
   const [p,q]=c.rect;segment(p,3.6,q,3.6,'#fd9f81',.9);
  }
  for(const [i,building] of service.entries()){
   const h=i?9:15;
   box(building,3.1,h,'#3a4b5e','#5d7183');
   for(let j=0;j<building.length;j++){
    const p=building[j],q=building[(j+1)%building.length];
    segment(p,5.6,q,5.6,'#e9c183c4',1.6);
    segment(p,8.6,q,8.6,'#b1e4e0b4',1.3);
   }
  }
  elevated.forEach((way,j)=>{
   const ht=[25,20,14][j];
   for(let i=1;i<way.length;i++){
    const p=way[i-1],q=way[i],dx=q.x-p.x,dn=q.n-p.n,len=Math.hypot(dx,dn),ox=-dn/len*4.6,on=dx/len*4.6;
    const a=offset(p,ox,on),b=offset(q,ox,on);
    const c=offset(q,-ox,-on),d=offset(p,-ox,-on);
    polygon([pt(a,ht-2.5,cam),pt(b,ht-2.5,cam),pt(b,ht,cam),pt(a,ht,cam)],'#46536b');
    plane([a,b,c,d],ht,'#374555','#617e91');
    segment(a,ht+.22,b,ht+.22,'#92bdcda6',1.1);
    if(i%2===0)segment(p,3.1,p,ht,'#3d4b59',2.6);
   }
  });
  for(const p of lamps){segment(p,3.1,p,11,'#83929b',1.3);deviceLight(p,11,'warm',1.9)}
  const center=signPoints[1],a=pt(center,9,cam);
  if(a.z>8&&a.z<115){
   const [x,y]=screen(a,base),size=Math.min(30,Math.max(7,380/a.z));
   g.fillStyle='#233947';g.fillRect(x-size*1.85,y-size*.7,size*3.7,size*1.4);
   g.strokeStyle='#f5d49a';g.lineWidth=.9;g.strokeRect(x-size*1.85,y-size*.7,size*3.7,size*1.4);
   g.font='800 '+size+'px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#ffeec2';g.fillText('大黒PA',x,y);
  }
 }
 return {visible,lotNear,look,skyline,yard};
}
