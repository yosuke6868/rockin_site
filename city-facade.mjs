// Cached procedural facades. At street level the window pattern belongs to the
// building, not to the camera. Screen size controls when to use the stamp.
const TW=96,TH=144;
const profiles={
 glass:{cols:8,rows:22,frame:2,gap:1,div:5,reflect:true},
 tower:{cols:6,rows:19,frame:3,gap:2,div:6,reflect:true},
 office:{cols:7,rows:15,frame:3,gap:3,div:4},
 residential:{cols:5,rows:11,frame:5,gap:5,div:3},
 house:{cols:3,rows:2,frame:11,gap:23,div:0},
 warehouse:{cols:5,rows:3,frame:6,gap:13,div:0},
};
const palettes={
 gold:['#4b4858','#282937','#988e93','#282638','#ffe1a1','#ffedc8','#b8d9ed','#d4a57c'],
 amber:['#35435b','#1d2a40','#73869b','#192536','#ffd69b','#fff0c5','#a4dcfb','#c69179'],
 ice:['#344960','#172942','#7795b3','#142436','#bedef8','#f5edda','#80c3ea','#7d99db'],
 teal:['#38586a','#163141','#7b9eaa','#1a3548','#b2eddf','#fce7b5','#94d8ed','#599994'],
 rose:['#514963','#292947','#947e9c','#302841','#ffd0b7','#fff2c6','#d1b4f0','#ba819b'],
 dusk:['#9c8490','#524a67','#e4b0a2','#514d68','#fac78f','#ffdfab','#b3aecf','#a76e7f'],
 brick:['#a47c78','#57495f','#dbab94','#60485c','#f3c68d','#ffdfa8','#a0b3ce','#b97a66'],
};
const variants=4;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

export function facadeProfile({style,height,seed}){
 if(style==='icon')return seed%2?'tower':'glass';
 if(style==='glass')return 'glass';
 if(style==='house'||style==='warehouse')return style;
 if(height>56&&seed%4<2)return 'tower';
 return seed%3===0?'residential':'office';
}
function paint(ctx,profile,palette,seed,side){
 const {cols,rows,frame,gap,div,reflect}=profile;
 const [wall,base,metal,dark,amber,warm,ice,accent]=palette;
 const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const grad=ctx.createLinearGradient(0,0,TW*.68,TH);
 grad.addColorStop(0,side?base:wall);grad.addColorStop(.64,side?dark:wall);
 grad.addColorStop(1,base);
 ctx.fillStyle=grad;ctx.fillRect(0,0,TW,TH);
 const cellW=(TW-10)/cols,cellH=(TH-16)/rows;
 for(let row=0;row<rows;row++){
  const y=5+row*cellH,occupied=rng();
  if(div&&row%div===div-1){
   ctx.fillStyle=base;ctx.fillRect(0,y+.4,TW,cellH*.54);
   ctx.fillStyle=metal+'8c';ctx.fillRect(0,y,TW,.7);
  }
  for(let col=0;col<cols;col++){
   const x=5+col*cellW+frame/2,w=cellW-frame,h=Math.max(1.4,cellH-gap),v=rng();
   ctx.fillStyle=dark;ctx.fillRect(x-.4,y-.3,w+.8,h+.6);
   const lit=v<(side?.30:.44)*(occupied>.26?1:.37);
   const color=v<.15?warm:v<.28?amber:ice;
   ctx.fillStyle=lit?color+(side?'a2':'dc'):metal+(v>.83?'74':'29');
   ctx.fillRect(x,y,w,h);
   if(lit){
    ctx.fillStyle=warm+'ba';ctx.fillRect(x,y+h*.56,w*.78,Math.max(.75,h*.13));
    ctx.fillStyle=dark+'9e';ctx.fillRect(x+w*.58,y,Math.max(.8,w*.12),h);
   }
   if(!lit&&reflect&&v>.69){
    ctx.fillStyle=ice+'38';ctx.fillRect(x,y,w,Math.min(.95,h/2));
   }
  }
 }
 if(reflect){
  const sheen=ctx.createLinearGradient(14,20,TW,TH*.65);
  sheen.addColorStop(0,ice+'00');sheen.addColorStop(.44,ice+'04');
  sheen.addColorStop(.58,ice+(side?'16':'39'));sheen.addColorStop(.75,accent+'00');
  ctx.fillStyle=sheen;ctx.fillRect(0,0,TW,TH);
 }
 ctx.fillStyle=metal+(side?'aa':'e0');ctx.fillRect(0,0,TW,1.75);
 ctx.fillRect(0,0,1.2,TH);
 ctx.fillStyle=dark;ctx.fillRect(0,TH-9,TW,9);
 ctx.fillStyle=accent+'ab';ctx.fillRect(0,TH-9,TW,1);
 for(let i=7;i<TW-4;i+=13){
  ctx.fillStyle=(rng()<.5?warm:ice)+(side?'62':'9c');ctx.fillRect(i,TH-6,8,3.8);
 }
}
function mapImage(g,image,a,b,d){
 g.transform((b[0]-a[0])/TW,(b[1]-a[1])/TW,(d[0]-a[0])/TH,(d[1]-a[1])/TH,a[0],a[1]);
 g.drawImage(image,0,0);
}
function tri(g,a,b,c){
 g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineTo(...c);g.closePath();g.clip();
}

// Quad is top-left, top-right, bottom-right, bottom-left. The common
// distant case needs one blit. Split visibly slanted surfaces into two
// triangles so the texture follows the perspective silhouette.
export function createFacadeRenderer(makeCanvas=()=>document.createElement('canvas')){
 const cache=new Map();
 return function draw(g,quad,{palette='ice',profile='office',seed=0,side=false},bounds){
  if(quad.some(p=>!p||!Number.isFinite(p[0])||!Number.isFinite(p[1])))return false;
  let l=Infinity,r=-Infinity,t=Infinity,f=-Infinity;
  for(const [x,y] of quad){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);f=Math.max(f,y)}
  if(bounds&&(r<bounds[0]||l>bounds[1]||f<bounds[2]||t>bounds[3]))return false;
  const [a,b,c,d]=quad,ux=b[0]-a[0],uy=b[1]-a[1],vx=d[0]-a[0],vy=d[1]-a[1];
  const area=Math.abs(ux*vy-uy*vx);
  if(r-l<4.5||f-t<8||area<45)return false;
  if(!Object.hasOwn(palettes,palette))palette='ice';
  if(!Object.hasOwn(profiles,profile))profile='office';
  const textureSeed=(seed>>>0)%variants,k=palette+'/'+profile+'/'+textureSeed+'/'+Number(side);
  let stamp=cache.get(k);
  if(!stamp){
   stamp=makeCanvas();stamp.width=TW;stamp.height=TH;
   paint(stamp.getContext('2d'),profiles[profile],palettes[palette],(textureSeed+1)*9343+Number(side)*16333,side);
   cache.set(k,stamp);
  }
  const ex=c[0]-b[0]-vx,ey=c[1]-b[1]-vy;
  g.save();
  if(Math.abs(ex)+Math.abs(ey)<1.75){
   mapImage(g,stamp,a,b,d);
   g.restore();
  }else{
   tri(g,a,b,d);mapImage(g,stamp,a,b,d);g.restore();
   g.save();tri(g,b,c,d);
   mapImage(g,stamp,[b[0]+d[0]-c[0],b[1]+d[1]-c[1]],b,d);
   g.restore();
  }
  return true;
 };
}
