import {DISTRICT,MAP,ROADS,PLAZAS,ELECTION_STAND,PEDESTRIAN_LOOKS,VEHICLE_DIMENSIONS,CENTER_HATCH_DIMENSIONS,vehicleType,seeded,terrain} from './shibuya-walk-world.mjs';
import {BILLBOARD_BUILDING,DEFAULT_NEWS_BODY} from './shibuya-walk-billboard.mjs';

const AT=8,PIX=128,STRIDE=13,SAMPLING=2;
export const WALK_ATLAS_SIZE=AT*PIX*SAMPLING;
export const VERTEX_FLOATS=STRIDE;
export const SIGNS=['渋谷','CROSS VIEW','CENTRAL','渋谷駅','珈琲店','レコード','TOKYO','ゲーム','花と緑','ラーメン','BOOKS','日暮れ横丁','渋谷センター街','井の頭通り','スペイン坂','駅前広場','NEON / 24H','高架下','INOKASHIRA','CUTS'];
const SHOPS=[
 ['渋谷','SHIBUYA  /  STREET LEVEL','東京の夜','wayfinding'],['交差点','CROSS VIEW','DIGITAL GALLERY','neon'],
 ['中央商店','CENTRAL MARKET','暮らしの道具','paper'],['渋谷駅','SHIBUYA STATION','東口  /  WEST EXIT','wayfinding'],
 ['灯珈琲','AKARI COFFEE','自家焙煎  喫茶','paper'],['音盤堂','VINYL & SOUND','レコード  B1F','neon'],
 ['東京洋品','TOKYO GARMENTS','衣料と古着','paper'],['遊戯街','GAME ARCADE','2F  /  OPEN LATE','neon'],
 ['花と緑','HANATO FLORIST','季節の花束','paper'],['月見拉麺','TSUKIMI RAMEN','中華そば  1F','lantern'],
 ['坂の書店','NIGHT BOOKS','本と雑誌  2F','paper'],['日暮れ横丁','HIGURE YOKOCHO','夜の小路','lantern'],
 ['渋谷センター街','SHIBUYA CENTER STREET','WELCOME  /  TOKYO','wayfinding'],['井の頭通り','INOKASHIRA STREET','渋谷  /  神南','wayfinding'],
 ['スペイン坂','SPAIN SLOPE','SHIBUYA  /  TOKYO','wayfinding'],['駅前広場','STATION SQUARE','MEETING POINT','wayfinding'],
 ['夜間劇場','MIDNIGHT CINEMA','SCREEN 02  /  3F','neon'],['高架下','UNDER THE TRACKS','渋谷駅東口','lantern'],
 ['神南商会','JINNAN SUPPLY','文具と生活雑貨','paper'],['鋏と鏡','CUTS STUDIO','BARBER  /  2F','neon']
];
export const COLORS=['#82d4ec','#ff9ca8','#b399ea','#f6c087','#71ddca','#9cd7ac','#f18bbf','#87aeea'];
const rgb=hex=>[parseInt(hex.slice(1,3),16)/255,parseInt(hex.slice(3,5),16)/255,parseInt(hex.slice(5,7),16)/255];
const ton=(c,f)=>rgb(c).map(k=>k*f);
const cache=new Map();
const color=(c,k=1)=>{
 const key=c+'/'+k;if(!cache.has(key))cache.set(key,ton(c,k));return cache.get(key);
};

const NEWS_TILE=40, NEWS_RESOLUTION=PIX*SAMPLING;
export const NEWS_TILE_RECT=Object.freeze({x:(NEWS_TILE%AT)*NEWS_RESOLUTION,
 y:Math.floor(NEWS_TILE/AT)*NEWS_RESOLUTION,size:NEWS_RESOLUTION});
const NONSTART=/^[、。，．！？」』）】]/u;
export function newsScreenLines(body){
 const units=Array.from(body||DEFAULT_NEWS_BODY).slice(0,56);
 const lines=[];
 while(units.length){
  const count=units.length>13&&NONSTART.test(units[13])?14:13;
  lines.push(units.splice(0,count).join(''));
 }
 return lines;
}
export function paintNewsTile(atlas,body){
 const g=atlas.getContext('2d'),{x,y,size}=NEWS_TILE_RECT;
 g.save();g.translate(x,y);g.scale(size/128,size/128);
 const ink=(text,x,y,px,color,align='center')=>{
  g.fillStyle=color;g.font='800 '+px+'px system-ui, sans-serif';
  g.textAlign=align;g.textBaseline='middle';g.fillText(text,x,y,113);
 };
 g.fillStyle='#12284a';g.fillRect(0,0,128,128);
 g.fillStyle='#1f3d6c';g.fillRect(0,0,128,32);
 g.fillStyle='#e89786';g.fillRect(7,9,2,16);g.fillRect(0,31,128,1);
 ink('街のニュース',13,16,16,'#fff','left');
 ink('SHIBUYA NEWS',64,26,5.9,'#c8d9f1');
 const lines=newsScreenLines(body),font=lines.length===1?15:lines.length===2?12:9.4;
 const advance=lines.length<=2?21:14;
 lines.forEach((line,i)=>ink(line,64,73+(i-(lines.length-1)/2)*advance,font,'#fff'));
 g.fillStyle='#1f3d6c';g.fillRect(0,112,128,16);
 ink('渋谷さんぽ · ゲーム内の架空放送',64,120,6.2,'#d5e7ff');
 g.restore();
}

const CROSS_CAMPAIGN=[
 {over:'SHIBUYA AFTER DARK',headline:['この街は、','眠らない。'],foot:'CROSS VISION   /   SHIBUYA NIGHT EDITION',accent:'#78f3dc'},
 {over:'SHIBU WORK  /  01',headline:['転職なら、','シブワーク。'],foot:'渋谷で、次の一歩を。  /  架空CM',accent:'#fff5b1'},
 {over:'SHIBU WORK  /  02',headline:['新しい仕事、','見つけよう。'],foot:'FIND YOUR NEXT  /  架空CM',accent:'#f9c79d'},
 {over:'SHIBU WORK  /  03',headline:['次の仕事へ。'],foot:'シブワーク  /  架空CM',accent:'#b2efde'}
];
function paintCrossCampaign(g,tile,art=null){
 const d=CROSS_CAMPAIGN[tile-15],part=tile-15;
 const fill=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
 const ellipse=(x,y,rx,ry,c,angle=0)=>{
  g.beginPath();g.ellipse(x,y,rx,ry,angle,0,Math.PI*2);g.fillStyle=c;g.fill();
 };
 const bg=g.createLinearGradient(0,0,128,128);
 bg.addColorStop(0,['#102a36','#3a2527','#223632','#1c2e46'][part]);
 bg.addColorStop(1,'#0d1922');fill(0,0,128,128,bg);
 if(art&&part===0){
  g.save();g.globalAlpha=.76;g.drawImage(art,25,-3,103,131);g.restore();
 }
 const fade=g.createLinearGradient(0,0,105,0);
 fade.addColorStop(0,'#102029');fade.addColorStop(.62,'#15222c92');fade.addColorStop(1,'#15222c00');
 fill(0,0,128,128,fade);
 if(part===0){
  for(let i=0;i<8;i++){
   fill(102+i*3,94-i*7,2.4,14+i*4,i%2?'#4fa4928b':'#77f3dc5d');
  }
 }else if(part===1){
  for(let j=0;j<4;j++)ellipse(104+j*6,54-j*10,15,35,j%2?'#ffc870':'#e9754e',-.46);
  for(let j=0;j<7;j++)fill(87+j*5,81-j*4,2.0,20+j,'#fff5bb86');
 }else if(part===2){
  for(let j=0;j<12;j++)ellipse(106,56,25-j*1.8,41-j*3.1,j%2?'#477f77':'#e3b98ec5',-.57);
 }else{
  for(let j=0;j<5;j++){
   fill(97+j*4.8,48-j*5.5,3.1,38,'#72dcce');
   fill(79+j*4.8,46-j*3.9,18,2.0,'#72dcce');
  }
 }
 const text=(value,x,y,size,ink,max=96)=>{
  g.fillStyle=ink;g.font='800 '+size+'px system-ui, sans-serif';g.textAlign='left';g.textBaseline='middle';
  g.fillText(value,x,y,max);
 };
 fill(6,10,.8,22,d.accent);
 text(d.over,10,20,6.1,d.accent);
 d.headline.forEach((line,i)=>text(line,7,48+i*25,line.length>5?17.6:21.5,'#f8f2dd'));
 fill(0,102,128,26,'#0e1b24');fill(7,102,39,.85,d.accent);
 text(d.foot,7,115,5.8,'#e4ebe2',114);
}
export function addCrossCampaign(atlas,onReady){
 const ImageCtor=atlas.ownerDocument?.defaultView?.Image;if(!ImageCtor)return;
 const im=new ImageCtor();im.decoding='async';
 im.onload=()=>{
  if(im.naturalWidth!==512||im.naturalHeight!==320)return;
  const g=atlas.getContext('2d');
  for(let tile=15;tile<=18;tile++){
   g.save();g.scale(SAMPLING,SAMPLING);g.translate(tile%AT*PIX,Math.floor(tile/AT)*PIX);
   g.beginPath();g.rect(0,0,PIX,PIX);g.clip();paintCrossCampaign(g,tile,im);g.restore();
  }
  onReady();
 };
 im.src='/shibuya/cross-campaign.webp';
}
export function makeAtlas(doc){
 const c=doc.createElement('canvas');c.width=c.height=WALK_ATLAS_SIZE;
 const g=c.getContext('2d');
 if(!g)throw Error('Canvas 2D unavailable');
 const rng=seeded(66319);
 function cell(i,d){
  g.save();g.scale(SAMPLING,SAMPLING);g.translate((i%AT)*PIX,Math.floor(i/AT)*PIX);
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
   fill(x+.7,y+1.7,cw-1.4,ch-3.4,'#141d25');
   fill(x+2.2,y+3.3,cw-4.4,ch-6.5,gradient(x,y,50,[f?(z>.81?'#ffd89f':'#a9c8d0'):'#40516a',f?(z>.81?'#8c5e42':'#3f6273'):'#1e303d']));
   g.save();g.beginPath();g.rect(x+2.2,y+3.3,cw-4.4,ch-6.5);g.clip();
   if(f){
    const glow=(g.createRadialGradient?.(x+cw*.42,y+ch*.27,0,x+cw*.42,y+ch*.27,ch*.73)??g.createLinearGradient(x,y,x+cw,y+ch));
    glow.addColorStop(0,z>.81?'#fff0c5c5':'#e0fbff8a');glow.addColorStop(1,'#23313d00');
    fill(x+2.2,y+3.3,cw-4.4,ch-6.5,glow);
    fill(x+cw*.18,y+ch*.25,cw*.51,1.01,'#fff3dbce');
    for(let t=0;t<3;t++)fill(x+cw*(.12+t*.17),y+ch*(.72+t*.018),cw*.12,3,t%2?'#4c594477':'#372f3788');
   }
   g.beginPath();g.moveTo(x+2,y+ch*.73);g.lineTo(x+cw,y+2);g.lineTo(x+cw,y+ch*.32);g.lineTo(x+2,y+ch*.92);
   g.fillStyle='#c9dfed22';g.fill();g.restore();
   fill(x+2.2,y+3.3,cw-4.4,.67,'#d8e9ee90');
   fill(x+cw*.54,y+3.3,.65,ch-6.5,'#17232cb0');
   if(f){
    fill(x+4,y+ch*.46,cw*.36,.82,'#fff4d396');
    fill(x+cw*.56,y+ch*.53,cw*.31,ch*.26,z>.8?'#422e2788':'#15233472');
    fill(x+cw*.73,y+ch*.58,cw*.125,ch*.18,'#ecdab766');
   }else if(z>.35){
    for(let k=0;k<7;k++)fill(x+3,y+4+k*(ch-8)/8,cw*.43,.6,'#bad0dd3d');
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
  const accent=['#92d7d4','#ffe5be','#fc8b80'][i];
  const paper=['#143b55','#c45d36','#8c334d'][i],base=['#101b34','#613128','#3e263c'][i];
  fill(0,0,128,128,gradient(0,0,120,[base,paper,base]));
  g.beginPath();g.ellipse(84,42,38,39,.18,0,Math.PI*2);g.fillStyle=accent+'b9';g.fill();
  for(let j=0;j<26;j++)fill(3+j*4.75,15,(j%3?1:.38),94,base+'3e');
  fill(11,12,24,13,base+'bf');text('LIVE',23,19,7,'#fff5dc');
  text(['東京夜景','渋谷','夜の街'][i],64,61,i===1?47:31,'#fff4db');
  fill(0,91,128,37,base);
  text(['TOKYO AFTER DARK','SHIBUYA CROSSING','WALK THE CITY'][i],64,104,11,accent);
  text(['2026 — NIGHT EDITION','渋谷駅前ライブ','TOKYO 24H'][i],64,119,6,'#f6efde');
  fill(0,0,128,1.3,accent);fill(0,126,128,1.7,accent);
 });
 cell(14,()=>{
  fill(0,0,128,128,gradient(4,0,120,['#152a30','#17404a','#101c29']));
  g.save();g.translate(47,67);g.rotate(-.25);
  fill(-35,-32,77,44,'#34676c');fill(-33,-27,71,2.2,'#92c2b0');
  for(let i=0;i<6;i++)fill(-30+i*11,-21,8,10,'#cad8bd');
  fill(-36,.4,77,2,'#de7950');fill(-88,13,186,1.5,'#9dbbb1');
  fill(-74,21,174,.68,'#8daca7');g.restore();
  text('渋谷ナイトパス',64,72,16,'#f2e6d6');
  fill(0,95,128,33,'#10272f');text('SHIBUYA NIGHT PASS',64,105,8,'#dfdbbb');
  text('深夜の街へ  /  架空広告',64,119,7.0,'#bbe1d7');
 });
 for(let i=15;i<=18;i++)cell(i,()=>paintCrossCampaign(g,i));
 cell(19,()=>{
  const bg=gradient(0,1,55,['#18447a','#297fa5','#8cd1d4']);
  fill(0,0,128,128,bg);fill(0,92,128,36,'#15355a');
  g.beginPath();g.arc(101,40,18,0,2*Math.PI);g.fillStyle='#ffdf8d';g.fill();
  for(let j=0;j<8;j++){
   g.beginPath();const a=j*Math.PI/4;g.moveTo(101+Math.cos(a)*23,40+Math.sin(a)*23);
   g.lineTo(101+Math.cos(a)*29,40+Math.sin(a)*29);g.strokeStyle='#fff1b7';g.lineWidth=2;g.stroke();
  }
  text('天気予報',47,43,20,'#edfaff');text('今夜は晴れ',60,75,16,'#f2fbff');
  text('SHIBUYA WEATHER',64,105,10,'#b4f0f2');text('渋谷さんぽ · 架空放送',64,120,7,'#d1ecec');
 });
 paintNewsTile(c,DEFAULT_NEWS_BODY);
 cell(41,()=>{
  fill(0,0,128,64,gradient(0,0,125,['#ff78bd','#d42a7c','#821955']));
  fill(1,3,126,55,'#f948a5');fill(1,3,126,3,'#ffe2a4');fill(1,55,126,3,'#f9b9db');
  for(const k of [15,35,88,108]){fill(k,12,3,39,'#fff3ba35');fill(k-4,28,11,3,'#fff3ba55')}
  text('バニラ求人',64,24,24,'#fff6dc');text('VANILLA / 渋谷さんぽ',64,45,8,'#ffe4ef');
  fill(0,64,128,64,'#244933');fill(4,69,120,54,'#e8efe0');
  text('星野あかり',64,88,22,'#184934');text('駅前演説会　架空候補',64,110,9,'#237047');
 });
 for(const [i,[name,latin,extra,style]] of SHOPS.entries())cell(i+20,()=>{
  const accent=COLORS[i%COLORS.length],bg=['#202639','#322238','#2a3540','#263b45'][i%4];
  const lines=(ink)=>{fill(5,6,118,1.5,ink);fill(5,120,118,1.5,ink)};
  if(style==='paper'){
   const base=['#e5d7ba','#d9dacb','#decbc2'][i%3],ink=['#263f37','#4a342c','#35334a'][i%3];
   fill(0,0,128,128,base);lines(ink);
   for(let j=0;j<280;j++)fill(rng()*128,rng()*128,.3+rng()*1.9,.47,j%2?'#51443718':'#fff6e750');
   fill(6,13,116,17,ink);text(latin,64,21,9,'#f5ecdc');
   text(name,64,63,name.length>5?17:25,ink);text(extra,64,99,10,ink);
  }else if(style==='lantern'){
   fill(0,0,128,128,gradient(0,0,20,['#46271f','#933d2d','#3f2424']));lines('#f6c681');
   fill(8,14,112,100,'#b9563c53');
   for(let j=14;j<117;j+=4)fill(8,j,112,.48,'#eb936273');
   text(extra,64,26,10,'#fee2bc');text(name,64,62,24,'#fff2d6');text(latin,64,98,9,'#ffce94');
  }else if(style==='neon'){
   fill(0,0,128,128,gradient(0,0,46,[bg,'#161929',bg]));
   for(let j=0;j<6;j++){
    g.beginPath();g.ellipse(91,54,14+j*8,6+j*5,-.53,0,Math.PI*2);
    g.strokeStyle=accent+(j%2?'53':'29');g.lineWidth=j%3?.65:1.7;g.stroke();
   }
   g.save();g.shadowColor=accent;g.shadowBlur=9;text(name,64,60,24,'#fff1eb');g.restore();
   fill(6,90,116,21,'#141824');text(latin,64,101,10,accent);text(extra,64,20,8,'#eaedf0');lines(accent);
  }else{
   fill(0,0,128,128,gradient(0,0,70,['#253a46','#142c3a','#263948']));
   fill(6,9,116,110,'#d1ebe629');fill(8,11,112,106,'#173142');lines(accent);
   text(name,64,53,name.length>5?17:25,'#f0f9ef');text(latin,64,83,9,accent);text(extra,64,102,7,'#d4e8df');
  }
 });
 for(let i=0;i<4;i++)cell(42+i,()=>{
  const walls=['#564438','#314658','#634039','#2d4643'],trim=['#5b5354','#325368','#75392f','#376451'];
  const rooms=['#efb784','#b6d6d4','#ffc096','#d1e5c1'],deep=['#4c2b25','#263c48','#553627','#38483a'];
  fill(0,0,128,128,walls[i]);
  fill(5,20,118,97,gradient(0,0,24,[rooms[i],deep[i],deep[i]]));
  fill(12,31,104,6,rooms[i]);fill(7,97,113,22,deep[i]);
  for(const x of [18,52,95]){
   fill(x,30,14,1.6,'#fff4d5');fill(x+7,22,1,8,'#b4a293');
   const halo=(g.createRadialGradient?.(x+7,35,1,x+7,35,22)??g.createLinearGradient(x,30,x,55));
   halo.addColorStop(0,'#fff4c29c');halo.addColorStop(1,'#fff4c200');fill(x-15,23,46,37,halo);
  }
  fill(68,29,3,82,'#202933');fill(102,29,3,84,'#293638');
  fill(71,98,31,9,'#0c1c24bc');fill(72,84,30,.8,'#fcffeb51');
  for(let p=0;p<4;p++){const x=10+p*8;fill(x,66,5,9,p%2?'#d7b970':'#b7dacf');fill(x,67,5,.7,'#f2ecdd')};
  g.beginPath();g.moveTo(8,85);g.lineTo(117,28);g.lineTo(117,38);g.lineTo(8,103);g.fillStyle='#cfebf025';g.fill();
  for(let k=0;k<7;k++){
   const x=9+k*16;
   fill(x,46,11,40,k%2?deep[i]:rooms[i]+'7f');
   for(let n=0;n<4;n++){
    const y=52+n*9;
    fill(x,y,11,1.2,'#fff0c88c');
    for(let h=0;h<3;h++)fill(x+h*3.4,y-2-rng()*3,1.8,2+rng()*3,['#ddb17d','#98a6a7','#a87563','#d1d0b3'][(k+h+n+i)%4]);
   }
  }
  fill(0,0,128,20,trim[i]);fill(0,17,128,1.2,rooms[i]);fill(0,20,128,3,'#18262c');
  for(const x of [4,36,72,100,122]){
   fill(x,23,1.8,96,'#1e282f');fill(x+1.8,23,.7,96,'#e1dfcd8c');
  }
  fill(71,23,33,97,'#cadfdd23');fill(73,76,10,1.5,'#bec7c4');
  fill(0,112,128,14,trim[i]);fill(0,113,128,1.1,rooms[i]+'7c');
 });
 cell(46,()=>{
  fill(0,0,128,128,'#515459');
  for(let i=0;i<3600;i++){
   const x=rng()*128,y=rng()*128,t=rng(),s=.33+rng()*.9;
   fill(x,y,s,s,t>.93?'#a7a6a7a8':t>.56?'#20272e70':'#90959731');
  }
 });
 cell(47,()=>{
  fill(0,0,128,128,gradient(0,0,88,['#95adb8','#3e515d','#2b3742']));
  for(const y of [18,51,88,112])fill(0,y,128,1.0,'#95a9ba65');
  g.beginPath();g.moveTo(0,90);g.lineTo(128,28);g.lineTo(128,47);g.lineTo(0,112);g.fillStyle='#d8e7ed28';g.fill();
  fill(0,15,128,.65,'#eef8f789');
 });
 cell(48,()=>{
  fill(0,0,128,128,'#d9dccf');
  for(let i=0;i<1040;i++)fill(rng()*128,rng()*128,.6+rng()*1.35,.6+rng()*.77,i%9?'#535a605f':'#2c343e98');
  fill(0,0,128,1.4,'#5658549a');fill(0,126.4,128,1.6,'#5658549a');
 });
 cell(49,()=>{
  fill(0,0,128,128,'#e3c867');fill(8,16,112,96,'#3a3b31');text('渋谷 TAXI',64,65,19,'#fff0a8');
 });
 cell(50,()=>{
  fill(0,0,128,128,'#353b3e');
  for(let i=0;i<11;i++)for(let j=0;j<11;j++)fill(7+i*11,7+j*11,6,6,(i+j)%3?'#61605b':'#4a4b45');
 });
 cell(51,()=>fill(0,0,128,128,'#555960'));
 cell(52,()=>fill(0,0,128,128,'#777371'));
 for(let i=53;i<=58;i++)cell(i,()=>{
  const base=['#b8b9c2','#c2c1bc','#d6dbd9','#d5cbbd','#f1ded1','#c6bcb0'][i-53];
  fill(0,0,128,128,base);
  for(let j=0;j<128;j++){
   if(i===58){
    fill(j,0,.42,128,j%4===0?'#fdf1d64a':'#564d4569');
   }else if(i<57){
    fill(j,0,.28,128,j%2===0?'#fffaf223':'#272f3e24');
    fill(0,j,128,.30,j%3===0?'#3539352a':'#fffdf018');
   }
  }
  for(let j=0;j<1000;j++)fill(rng()*128,rng()*128,.37+rng()*1.2,.43+rng()*.8,j%2?'#2a273626':'#fffbf63b');
  if(i===53){
   for(let j=0;j<128;j+=5)fill(0,j,128,.52,'#171e3265');
   for(let j=0;j<16;j++){
    const y=16+rng()*101,x=9+rng()*92,w=8+rng()*26;
    fill(x,y,w,1.15,'#f7f6ff27');fill(x+1,y+1.4,w*.83,.72,'#3a40562a');
   }
  }
  if(i===55)for(let j=0;j<128;j+=25){
   fill(0,j+2,128,5,'#fffaf645');fill(0,j,128,1.6,'#292f3960');
  }
  if(i===56)for(let j=0;j<128;j+=24){
   fill(j,0,6,128,'#58413755');fill(0,j,128,6,'#58413755');
   fill(j+13,0,1.3,128,'#884d4674');fill(0,j+13,128,1.3,'#884d4674');
  }
 });
 cell(59,()=>{
  fill(0,0,128,128,gradient(0,0,114,['#526679','#3e5263','#253544']));
  fill(0,0,128,50,'#d7dfc8');
  text('渋谷 ３３０',64,9,11,'#3a5545');text('さ  ８２–１０',64,29,22,'#284b3b');
  for(let h=58;h<=111;h+=8)fill(0,h,128,.9,'#e6a36a73');
  fill(2,19,124,.7,'#afc0c34f');
 });
 // Feathered, self-contained effects atlas. Alpha is used by both renderers.
 const spot=(x,y,w,h,stops)=>{
  g.save();g.translate(x,y);g.scale(w,h);
  const shade=g.createRadialGradient?.(0,0,0,0,0,1)??g.createLinearGradient(-1,0,1,0);
  for(const [at,ink] of stops)shade.addColorStop(at,ink);
  fill(-1,-1,2,2,shade);g.restore();
 };
 cell(60,()=>{
  spot(64,78,52,47,[[0,'#ff7b24bf'],[.52,'#ed330e70'],[1,'#e1280f00']]);
  const edge=[[0,'#fff4bd'],[.28,'#ffd34af8'],[.56,'#ff781be8'],[.8,'#d9310c8a'],[1,'#c3290a00']];
  spot(58,64,30,56,edge);spot(80,78,25,45,edge);spot(46,85,24,37,edge);
  spot(64,92,36,30,[[0,'#ffffff'],[.4,'#fff5bfeb'],[.72,'#ffbc3554'],[1,'#ffad2600']]);
 });
 cell(61,()=>{
  const coal=[[0,'#202631d3'],[.37,'#252e3ad6'],[.7,'#3338468f'],[1,'#41465400']];
  spot(59,67,54,51,coal);spot(45,48,38,39,coal);spot(83,54,39,36,coal);spot(76,83,42,34,coal);
  spot(63,46,31,22,[[0,'#71808c4d'],[.6,'#5f657026'],[1,'#67788c00']]);
 });
 cell(62,()=>{
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3;
   spot(64+Math.sin(a)*22,64+Math.cos(a)*19,41,38,[[0,'#fff7b5fc'],[.27,'#ffbd5fe8'],[.61,'#f76a20b0'],[.84,'#e92c184e'],[1,'#a6231400']]);
  }
  spot(64,64,40,40,[[0,'#fffff9'],[.52,'#fffab2dc'],[.78,'#ff9c3e5f'],[1,'#ff9b3100']]);
 });
 cell(63,()=>{
  spot(64,64,54,35,[[0,'#defbfff4'],[.28,'#c8f1ffcd'],[.67,'#72b9db58'],[1,'#55afdc00']]);
  spot(54,53,37,29,[[0,'#f3ffffff'],[.53,'#e5fdff78'],[1,'#a2d7f000']]);
 });
 return c;
}
export function addPhotographicSurfaces(atlas,onReady){
 const ImageCtor=atlas.ownerDocument?.defaultView?.Image;
 if(!ImageCtor)return;
 const im=new ImageCtor();im.decoding='async';
 im.onload=()=>{
  if(im.naturalWidth!==512||im.naturalHeight!==256)return;
  const g=atlas.getContext('2d'),s=PIX*SAMPLING;
  const copy=(cell,col,alpha)=>{
   g.globalAlpha=alpha;
   g.drawImage(im,col*s,0,s,s,(cell%AT)*s,Math.floor(cell/AT)*s,s,s);
  };
  g.save();copy(51,0,1);copy(52,1,1);copy(46,0,.86);
  for(let i=9;i<=12;i++)copy(i,1,.61);
  g.restore();onReady();
 };
 im.src='/shibuya/street-surfaces.webp';
}
export const PILOT_ATLAS_WIDTH=1024,PILOT_ATLAS_HEIGHT=512;
export function makePilotAtlas(doc,standard){
 const c=doc.createElement('canvas');c.width=PILOT_ATLAS_WIDTH;c.height=PILOT_ATLAS_HEIGHT;
 const g=c.getContext('2d'),size=PIX*SAMPLING;
 // Synchronous illustrated fallback, even if the photo-like texture doesn't load.
 [42,43,45,10,12,50].forEach((tile,i)=>{
  g.drawImage(standard,tile%AT*size,Math.floor(tile/AT)*size,size,size,(i%4)*size,Math.floor(i/4)*size,size,size);
 });
 const signs=[
  ['月見拉麺','中華そば  TSUKIMI RAMEN','#8c382d','#f6ddbb'],
  ['音盤堂','RECORDS  /  USED VINYL','#252534','#edecd9'],
  ['灯珈琲','AKARI  COFFEE','#d2c4a5','#2d3a39']
 ];
 for(const [i,[name,sub,paper,ink]] of signs.entries()){
  const x=(i<2?2:3)*size,y=size+(i%2)*size*.5;
  g.fillStyle=paper;g.fillRect(x,y,size,size*.5);
  g.fillStyle=ink;g.fillRect(x+8,y+9,size-16,1);g.fillRect(x+8,y+118,size-16,1);
  g.textAlign='center';g.textBaseline='middle';
  g.font='800 53px system-ui, sans-serif';g.fillText(name,x+128,y+47,235);
  g.font='700 16px system-ui, sans-serif';g.fillText(sub,x+128,y+95,232);
 }
 return c;
}
export function addPilotSurfaces(atlas,onReady){
 const ImageCtor=atlas.ownerDocument?.defaultView?.Image;
 if(!ImageCtor)return;
 const im=new ImageCtor();im.decoding='async';
 im.onload=()=>{
  if(im.naturalWidth!==PILOT_ATLAS_WIDTH||im.naturalHeight!==PILOT_ATLAS_HEIGHT)return;
  const g=atlas.getContext('2d');
  for(let i=0;i<6;i++){
   const x=i%4*256,y=Math.floor(i/4)*256;
   g.drawImage(im,x,y,256,256,x,y,256,256);
  }
  onReady();
 };
 im.src='/shibuya/center-pilot.webp';
}
export class Mesh{
 constructor(){this.data=[]}
 quad(a,b,c,d,hex,{shade=1,tile=0,em=0,kind=0,normals,uv:coords}={}){
  const col=color(hex,shade),u=(tile%AT)/AT,v=Math.floor(tile/AT)/AT,lo=1.7/(AT*PIX),hi=1/AT-lo;
  const pts=[a,b,c,d],uv=coords?.map(([x,y])=>[u+lo+x*(hi-lo),v+lo+y*(hi-lo)])??[[u+lo,v+lo],[u+hi,v+lo],[u+hi,v+hi],[u+lo,v+hi]];
  const n=normals??[faceNormal(a,b,c,d)];
  for(const i of [0,1,2,0,2,3])this.data.push(...pts[i],...col,...uv[i],em,kind,...(n[i]??n[0]));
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
function unit(x,y,z){
 const d=Math.hypot(x,y,z)||1;
 return [x/d,y/d,z/d];
}
function faceNormal(a,b,c,d){
 const u=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],v=[d[0]-b[0],d[1]-b[1],d[2]-b[2]];
 return unit(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);
}
function oval(m,x,y,z,rx,ry,rz,c,{sides=10,rows=5,top=Math.PI/2,low=-Math.PI/2,kind=0,em=.08,paint=1}={}){
 const points=[],normals=[];
 for(let j=0;j<=rows;j++)for(let i=0;i<sides;i++){
  const v=low+(top-low)*j/rows,q=i*2*Math.PI/sides,a=Math.cos(v)*Math.sin(q),b=Math.sin(v),d=Math.cos(v)*Math.cos(q);
  points.push([x+rx*a,y+ry*b,z+rz*d]);normals.push(unit(a/rx,b/ry,d/rz));
 }
 for(let j=0;j<rows;j++)for(let i=0;i<sides;i++){
  const a=j*sides+i,b=j*sides+(i+1)%sides,c0=b+sides,d=a+sides,dir=normals[a];
  m.quad(points[a],points[b],points[c0],points[d],c,{shade:paint*(.81+.12*dir[1]+.07*dir[2]-.035*dir[0]),kind,em,normals:[normals[a],normals[b],normals[c0],normals[d]]});
 }
}
const MARK={tile:48,kind:18,em:.38};
function ribbonGround(m,a,b,width,col,opts,raise){
 const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);
 if(d<.0001)return;
 const ox=-dz/d*width/2,oz=dx/d*width/2;
 const at=([x,z],sign)=>[x+ox*sign,terrain(x+ox*sign,z+oz*sign)+raise,z+oz*sign];
 m.quad(at(a,1),at(b,1),at(b,-1),at(a,-1),col,opts);
}
function zebra(m,a,b,width,pitch,skip=()=>false){
 const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);
 const u=dx/d,v=dz/d;
 for(let i=pitch*.45;i<d-pitch*.34;i+=pitch){
  if(skip(i,d))continue;
  const x=a[0]+i*u,z=a[1]+i*v,l=width/2;
  ribbonGround(m,[x-v*l,z+u*l],[x+v*l,z-u*l],pitch*.64,'#f4f0e3',MARK,.116);
 }
}
// The kerb radii widen the square outside the moving car lanes. The pedestrian
// routes and signal timing are unchanged. The outer band is wheelchair level.
export function scrambleCorners(){
 return [-1,1].flatMap(sx=>[-1,1].map(sz=>{
  const rx=5.3,rz=4.70,x=9.32+rx,z=8.85+rz;
  const arc=(extra=0)=>Array.from({length:9},(_,i)=>{
   const a=i*Math.PI/16;return [sx*(x-(rx+extra)*Math.cos(a)),sz*(z-(rz+extra)*Math.sin(a))];
  });
  return {sx,sz,arc:arc(),tactile:arc(-.42),outer:[sx*23.8,sz*21.4]};
 }));
}
function cornerPlaza(m,{sx,sz,arc,tactile,outer}){
 const [ox,oz]=outer,points=[[arc[0][0],oz],...arc,[ox,arc.at(-1)[1]]];
 const tile={tile:10,kind:9,em:.21};
 const xyz=([x,z],y)=>[x,terrain(x,z)+y,z];
 const edge=xyz(outer,.097);
 for(let j=0;j<points.length-1;j++){
  const a=points[j],b=points[j+1],A=xyz(a,.097),B=xyz(b,.097);
  const [p,q]=sx*sz>0?[B,A]:[A,B];
  m.quad(edge,p,q,edge,'#cab6a4',{...tile,uv:[[.5,.5],[0,0],[1,0],[.5,.5]]});
 }
 for(let i=1;i<arc.length;i++){
  const A=arc[i-1],B=arc[i];
  ribbonGround(m,A,B,.16,'#d8c9b2',{kind:9,em:.29},.123);
  ribbonGround(m,tactile[i-1],tactile[i],.28,'#dba44d',{tile:50,em:.36},.126);
  const a=xyz(A,.120),b=xyz(B,.120),c=xyz(B,.072),d=xyz(A,.072);
  m.quad(a,b,c,d,'#8d877d',{em:.19});
 }
 const pave=(a,b)=>ribbonGround(m,a,b,.055,'#847e78',{em:.13},.105);
 for(let i=0;i<5;i++){
  const x=sx*(15.8+i*1.55),z=sz*(10.8+i*1.48);
  pave([x,sz*11],[x,oz]);pave([sx*14.8,z],[ox,z]);
 }
}
function scrambleRoad(m){
 const tar={tile:46,kind:2,em:.042};
 m.land(-14.7,-14,29.4,28,'#9e9388',tar,.071,4.8);
 m.land(-29,-9.3,58,18.6,'#958c89',tar,.067,5);
 m.land(-10,-29,20,58,'#9b9292',tar,.066,5);
 for(const turn of [-1,1]){
  const start=turn<0?-37:16,end=turn<0?-16:37;
  for(const [a,b] of [[2.75,5.6],[-5.6,-2.75]]){
   // Keep travel lane edges visible when the camera is near the ground.
   const u=(a+b)*.5-.045;
   for(let t=start+.8;t<end;t+=5.1){
    ribbonGround(m,[u,t],[u,t+2.3],.135,'#e6deda',MARK,.088);
    ribbonGround(m,[t,u],[t+2.3,u],.135,'#e6deda',MARK,.088);
   }
  }
  const shoulder=turn<0?-8.85:7.36;
  m.land(shoulder,start,1.49,end-start,'#795950',tar,.069,5.6);
  m.land(start,shoulder,end-start,1.49,'#795950',tar,.069,5.6);
  ribbonGround(m,[-.10,start],[-.10,end],.106,'#bc9753',MARK,.09);
  ribbonGround(m,[.14,start],[.14,end],.075,'#bc9753',MARK,.09);
  ribbonGround(m,[start,-.09],[end,-.09],.12,'#d7a35a',MARK,.09);
  ribbonGround(m,[start,.14],[end,.14],.078,'#d7a35a',MARK,.09);
  for(const lateral of [2.72,5.61]){
   const arrow=(axis)=>{
    const t=turn*23.6,c=turn*lateral,at=(u,v)=>axis?[t-turn*v,c+u]:[c+u,t-turn*v];
    ribbonGround(m,at(0,-1.30),at(0,.95),.17,'#ece1d8',MARK,.104);
    ribbonGround(m,at(-.45,.39),at(0,.95),.16,'#ece1d8',MARK,.105);
    ribbonGround(m,at(.45,.39),at(0,.95),.16,'#ece1d8',MARK,.105);
   };
   arrow(false);arrow(true);
  }
  for(const [a,b] of [[[-8.18,turn*14.80],[8.18,turn*14.80]],[[turn*15.65,-7.75],[turn*15.65,7.75]]])
   ribbonGround(m,a,b,.23,'#eee9df',MARK,.109);
 }
 for(const c of scrambleCorners())cornerPlaza(m,c);
 for(const n of [-1,1]){
  zebra(m,[-9.5,n*11.7],[9.5,n*11.7],3.18,1.18);
  zebra(m,[n*12.25,-8.5],[n*12.25,8.5],3.14,1.18);
 }
 // The center of the diagonal X is intentionally open. Two sets of zebra
 // stripes would overlap at the crossing otherwise.
 for(const s of [-1,1])zebra(m,[-10.1,s*-9.2],[10.1,s*9.2],2.9,1.34,(i,d)=>Math.abs(i-d*.5)<2.0);
 for(const [x,z] of [[4.1,-11.5],[-6.3,7.6],[10.6,-5],[-13.2,5.7]]){
  m.ground(x-.42,z-.40,.84,.80,'#5c5754',{tile:50,em:.11},.120);
  m.ground(x-.34,z-.32,.69,.64,'#989381',{tile:50,em:.15},.123);
 }
}
function districtRoad(m,r,i){
 const axial=r.axis==='z',walk=r.kind==='walk',main=r.kind==='main';
 const half=(axial?r.w:r.d)*.5,side=main?3:walk?1.6:2.5;
 const from=axial?r.z:r.x,end=from+(axial?r.d:r.w),center=(axial?r.x:r.z)+half;
 const cross=r.id==='center',slope=r.id==='slope',east=r.id==='eastpass'||r.id==='eastnorth';
 const point=(t,v)=>axial?[center+v,t]:[t,center+v];
 const patch=(t,v,length,span,c,kind,y,cell=6,tile=kind===2?46:10)=>{
  const [x,z]=point(t,v);
  m.land(x,z,axial?span:length,axial?length:span,c,{tile,kind,em:walk?.20:.11},y,cell);
 };
 const height=.037+i*.001;
 patch(from,-half-side,end-from,2*(half+side),cross?'#b68873':slope?'#a0a69b':east?'#939e9b':'#aea394',9,.020,7);
 patch(from,-half,end-from,2*half,walk?(cross?'#ab806e':slope?'#859489':'#a5978d'):(main?'#8b8683':'#858583'),walk?9:2,height,walk?5:8);
 const ink=cross?'#d3ae8b':slope?'#c0b48e':'#bcb2a2';
 if(walk){
  // Street-length channels, side bands and physical paver seams give each
  // corridor its own perspective lines. Height adapts continuously on the hill.
  for(const v of [-half+.58,half-.58]){
   patch(from,v,end-from,.56,ink,9,height+.008,7);
   patch(from,v+.24,end-from,.080,'#615b56',0,height+.013,7,0);
  }
  if(cross||slope){
   const step=cross?3.12:3.45;
   for(let t=from+.5;t<end-.35;t+=step){
    const lo=t+.03;
    patch(lo,-half+.028,.048,half*2-.056,'#797065',0,height+.014,12,0);
    patch(lo,-.13,step-.12,.26,cross?'#7f6b62':'#66746b',9,height+.01,7);
    if(Math.floor((t-from)/step)%5===0)patch(lo,.96,.45,.38,'#7e7766',0,height+.017,3,50);
   }
  }
 }else{
  const a=main?-33:Infinity,b=main?33:-Infinity;
  for(let t=from;t<end-2;t+=5.7){
   if(t>a&&t<b)continue;
   ribbonGround(m,point(t,0),point(t+2.22,0),.116,'#d8d4c8',MARK,.083);
   for(const v of [-half+.22,half-.22])
    ribbonGround(m,point(t,v),point(t+5.69,v),.076,'#d3c9ba',{em:.26},.078);
  }
 }
}

function screenBounds({x,z,w,base,h}){
 return {x:x+w*.050,z:z-.765,y:base+h*.217,w:w*.851,h:h*.411};
}
const AD_SCREEN=screenBounds(DISTRICT.buildings.find(b=>b.id===BILLBOARD_BUILDING));
export const billboardPosition={x:AD_SCREEN.x+AD_SCREEN.w*.5,y:AD_SCREEN.y+AD_SCREEN.h*.5,z:AD_SCREEN.z};
export function streetLiveMesh(){
 const m=new Mesh();
 m.box(-1.2,0,-.55,4,.17,1.55,'#354563',{em:.22});
 m.box(-1.24,.17,.32,.53,.82,.45,'#24324b',{em:.2});
 m.box(2.17,.17,.32,.53,.82,.45,'#24324b',{em:.2});
 m.box(.0,.17,.47,.065,1.20,.065,'#cbd5e4',{em:.35});
 m.box(-.07,1.32,.43,.20,.11,.15,'#485578',{em:.28});
 m.box(-1.16,.10,-.57,3.9,.065,.04,'#e781be',{em:1.2});
 return m;
}
export function billboardMesh(frame){
 const m=new Mesh(),{x,y,z,w,h}=AD_SCREEN;
 m.wallZ(x,z-.018,y,w,h,[15,16,17,18,19,40][frame],1.38,3,false,'#fff6ed');
 return m;
}
const CENTER_SHOPS=[4,9,7,5,10,6,8,11,16,18,19];
export function urbanFacadePlan(b){
 const {x,z,w,d,h,seed=0}=b,midX=x+w*.5,midZ=z+d*.5;
 return [
  {id:'south',x:midX,z,zSide:true,sign:-1,length:w},
  {id:'north',x:midX,z:z+d,zSide:true,sign:1,length:w},
  {id:'west',x,z:midZ,zSide:false,sign:-1,length:d},
  {id:'east',x:x+w,z:midZ,zSide:false,sign:1,length:d},
 ].map((face,k)=>{
  const facing=ROADS.filter(r=>face.zSide?r.axis==='x':r.axis==='z').map(r=>{
   const centre=face.zSide?r.z+r.d*.5:r.x+r.w*.5;
   const along=face.zSide?face.x:face.z,min=face.zSide?r.x:r.z,max=min+(face.zSide?r.w:r.d);
   return {road:r,gap:(centre-(face.zSide?face.z:face.x))*face.sign,open:along>=min-face.length*.5&&along<=max+face.length*.5};
  }).filter(r=>r.open&&r.gap>=0).sort((a,b)=>a.gap-b.gap)[0];
  const name=facing?.gap<29?facing.road.id:null,center=name==='center';
  const shop=b.id==='station'?3:center?CENTER_SHOPS[(Math.floor((face.x+162)/6)+seed+k*2)%CENTER_SHOPS.length]:
   (seed*7+k*3)%CENTER_SHOPS.length;
  const tile=20+(b.id==='station'?3:center?shop:CENTER_SHOPS[shop]);
  const style=(seed+3*k+(b.facade??0))%4;
  return {...face,road:name,tile,style,shop,arch:h>11&&style===2,bays:Math.max(1, Math.min(5,Math.floor(face.length/3.7)))};
 });
}
const paintOn=(m,f,start,y,w,h,tile,em=0,kind=0,push=.02,c='#ffffff')=>{
 const {x,z,zSide,sign,length}=f;
 if(zSide)m.wallZ(x-length*.5+start,z+sign*push,y,w,h,tile,em,kind,sign>0,c);
 else m.wallX(x+sign*push,z-length*.5+start,y,w,h,tile,em,kind,sign>0,c);
};
const volumeOn=(m,f,start,y,w,h,push,depth,c,opts)=>{
 const {x,z,zSide,sign,length}=f;
 const o=sign>0?push:-(push+depth);
 if(zSide)m.box(x-length*.5+start,y,z+o,w,h,depth,c,opts);
 else m.box(x+o,y,z-length*.5+start,depth,h,w,c,opts);
};
// These three buildings keep their original footprints and height. Their
// first floors are rebuilt as physical, recessed rooms framed by the street.
const PILOT_FRONTS=new Map([
 [158,{side:'south',rooms:[0,1],signs:[29,25],skin:3,mullion:'#382d2c',trim:'#5e5149',depth:1.45}],
 [161,{side:'south',rooms:[2,5],signs:[24,null],skin:4,mullion:'#333a3d',trim:'#696b67',depth:1.30}],
 [20,{side:'north',rooms:[1,2],signs:[25,24],skin:3,mullion:'#3a3936',trim:'#645d51',depth:1.20}],
]);
export function centerPilotFacade(b,f){
 const d=PILOT_FRONTS.get(b.seed);
 return d&&d.side===f.id&&Math.abs(f.x+99)<12&&f.road==='center'?d:null;
}
function pilotFront(m,b,f,d){
 const {length}=f,y=b.base,bar=d.mullion,trim=d.trim;
 const box=(u,Y,w,h,reach,depth,c,opts)=>volumeOn(m,f,u,y+Y,w,h,reach,depth,c,opts);
 const photo=(u,Y,w,h,tile,push,em=0,kind=16,c='#ffffff')=>paintOn(m,f,u,y+Y,w,h,tile,em,kind,push,c);
 const slate='#4f504d',hi='#ada399';
 const baseW=(length-.93)*.5;
 const V=(u,Y,p)=>[f.x-length*.5+u,y+Y,f.z+f.sign*p];
 const slab=(u,Y,w,back,front,c,opts={})=>
  m.quad(V(u,Y,front),V(u+w,Y,front),V(u+w,Y,back),V(u,Y,back),c,{...opts,normals:[[0,1,0]]});
 const returnWall=(u,Y,h,back,fore,normal,c,opts={})=>
  m.quad(V(u,Y+h,fore),V(u,Y+h,back),V(u,Y,back),V(u,Y,fore),c,{...opts,normals:[[normal,0,0]]});
 for(let i=0;i<2;i++){
  const u=.29+i*(baseW+.33),shutter=d.rooms[i]===5;
  // Dark reveals and real floor/side geometry create parallax behind mullions.
  const back=shutter?-.23:-d.depth,face=shutter?-.205:-.31;
  returnWall(u,.14,2.88,back,0,1,trim,{kind:16,tile:d.skin,em:.08});
  returnWall(u+baseW,.14,2.88,back,0,-1,trim,{kind:16,tile:d.skin,em:.09});
  slab(u,.125,baseW,back,.08,'#6d6058',{kind:16,tile:4,em:.07});
  slab(u,3.04,baseW,back,.14,'#403a37',{em:.13,normals:[[0,-1,0]]});
  photo(u,.14,baseW,2.88,d.rooms[i],back,shutter?.07:.78,shutter?16:15,shutter?'#9da5a4':'#f0e4d4');
  box(u,.13,baseW,.10,-.14,.27,slate,{kind:5});
  box(u,2.865,baseW,.10,face,.075,bar,{kind:5});
  if(shutter){
   box(u+.018,2.78,baseW-.04,.27,-.24,.31,'#52585b',{kind:5,em:.14});
   box(u+.12,.23,baseW-.24,.08,-.174,.047,'#343937');
   box(u+baseW*.47,.37,.18,.058,-.155,.05,'#949b92',{kind:5});
  }else{
   const panes=d.rooms[i]===0?3:4;
   for(let q=0;q<=panes;q++)box(u+q*(baseW-.045)/panes,.19,.046,2.66,face,.060,bar,{kind:5,em:.06});
   box(u,.72,baseW,.054,face,.057,bar,{kind:5});
   box(u,2.30,baseW,.05,face,.043,bar,{kind:5});
   box(u+baseW*.72,1.02,.021,.26,face+.056,.064,hi,{kind:5,em:.32});
   const inset=d.rooms[i]===0?.84:1.04;
   box(u+.22,.69,baseW*.34,.071,-inset,.23,d.rooms[i]===1?'#6d4f3d':'#715746',{kind:5,em:.08});
   box(u+.24,.18,.048,.53,-inset,.048,bar,{em:.15});
   for(let l=0;l<2;l++)box(u+baseW*(.18+.47*l),2.63,.32,.025,-.87,.27,'#ffe6c6',{kind:8,em:1.26});
   photo(u+.18,1.39,.22,.28,d.signs[i],face+.06,.40,0,'#cfcbba');
  }
  if(d.signs[i]!=null){
   const span=baseW*(d.rooms[i]===0?.83:.74),du=(baseW-span)*.5;
   box(u+du-.06,3.06,span+.12,.80,.025,.20,bar,{em:.21});
   const ending=d.rooms[i],startV=ending===1?.52:.026,endV=ending===1?.968:.481;
   const label=[V(u+du,3.79,.234),V(u+du+span,3.79,.234),V(u+du+span,3.11,.234),V(u+du,3.11,.234)];
   const oriented=f.sign>0?[label[1],label[0],label[3],label[2]]:label;
   m.quad(...oriented,'#f2eee6',{tile:ending===2?7:6,em:.41,kind:17,normals:[[0,0,f.sign]],
    uv:[[.02,startV],[.98,startV],[.98,endV],[.02,endV]]});
   box(u+.12,2.99,baseW-.24,.028,.095,.055,'#eeb893',{em:.93,kind:8});
   if(d.rooms[i]===0){
    // Irregular hanging noren: separate fabric panels, not text on a full wall.
    for(let n=0;n<5;n++){
     const a=u+.59+n*.59,h=.44+.055*Math.sin(n*2);
     box(a,2.81-h,.552,h,.015,.027,n===2?'#733c30':'#3d4551',{em:.14});
    }
    box(u+.57,2.82,2.97,.043,.018,.041,'#80706c',{kind:5});
   }else if(d.rooms[i]===1){
    box(u+.27,2.795,baseW-.54,.11,.04,.49,'#343536',{em:.14});
    box(u+.40,2.793,baseW-.80,.024,.42,.070,'#e9c7a2',{kind:8,em:.97});
   }
  }
 }
 for(const [x,w] of [[0,.29],[.29+baseW,.33],[length-.31,.31]]){
  box(x,0,w,3.10,-.23,.29,trim,{em:.18});
  photo(x+.013,.22,w-.026,2.67,d.skin,.069,.11,16,'#ab9f93');
 }
 // Facade seam, building entry thresholds and the developer's wayfinding stripe.
 box(0,3.88,length,.16,0,.28,bar,{em:.19,kind:5});
 const z=f.sign<0?f.z-2.55:f.z+.08;
 for(let i=0;i<Math.ceil(length/1.25);i++){
  const w=Math.min(1.25,length-i*1.25);
  const x=f.x-length*.5+i*1.25;
  m.ground(x,z,w,2.47,'#777773',{tile:4,kind:16,em:.17},.094);
  m.ground(x,z+(f.sign>0?2.41:0),w,.047,'#342f2c',{em:.1},.102);
 }
}
// Different districts have their own massing, materials, floor heights and signage.
const DISTRICT_STYLES={
 glass:{wall:'#46636b',trim:'#bac6b8',clad:47,glaze:'#a0c2c8',neon:'#77efdf',tile:2,step:3.7},
 brick:{wall:'#794e45',trim:'#d8b99a',clad:56,glaze:'#d2b693',neon:'#ffc19a',tile:3,step:3.13},
 stone:{wall:'#8c8174',trim:'#e9d4b3',clad:12,glaze:'#d1bca6',neon:'#ffe0a1',tile:4,step:3.32},
 metal:{wall:'#46505b',trim:'#b8b5a6',clad:53,glaze:'#b3c4d5',neon:'#a5bbfa',tile:6,step:3.34},
};
export function districtBuildingProfile(b){
 const {id,x,z,w,d,h,seed=0}=b;
 if(id==='q')return {style:'glass',podium:5.65,tiers:[
  {x,z,w,d,lo:5.65,hi:24.5,cut:0},{x:x+1.1,z:z+.25,w:w-1.8,d:d-.7,lo:24.5,hi:31.0,cut:1.55},
  {x:x+2.7,z:z+1.4,w:w-4.1,d:d-2.4,lo:31,hi:44.0,cut:1.55},
  {x:x+4.1,z:z+2.5,w:w-6.9,d:d-4.4,lo:44,hi:50.2,cut:1.17},
 ]};
 if(id==='magnet')return {style:'brick',podium:4.85,tiers:[
  {x,z,w,d,lo:4.85,hi:11.2,cut:0},{x:x+.18,z:z+.12,w:w-.34,d:d-.22,lo:11.2,hi:25,cut:3.0},
  {x:x+1.55,z:z+1.9,w:w-3.22,d:d-3.81,lo:25,hi:34,cut:1.7},
 ]};
 if(id==='station')return {style:'metal',podium:6.45,tiers:[
  {x,z,w,d,lo:6.45,hi:12.8,cut:0},{x:x+1.52,z:z+1.54,w:w-3.06,d:d-3.08,lo:12.8,hi:19.5,cut:1.59},
  {x:x+4.82,z:z+2.80,w:w-9.64,d:d-5.60,lo:19.5,hi:30.1,cut:1.4},
  {x:x+6.44,z:z+4.1,w:w-12.88,d:d-8.2,lo:30.1,hi:37.3,cut:1.2},
 ]};
 if(id==='tower')return {style:'glass',podium:5.2,tiers:[
  {x,z,w,d,lo:5.2,hi:14.8,cut:0},{x:x+.45,z:z+.80,w:w-.9,d:d-1.6,lo:14.8,hi:51.7,cut:1.4},
  {x:x+.92,z:z+1.72,w:w-1.84,d:d-3.44,lo:51.7,hi:65,cut:1.45},
 ]};
 const center=z>10&&z<59&&x<-12,up=z>=59&&x<-12,under=x>38;
 const style=id==='west'?'stone':center?['brick','metal','glass','stone'][seed%4]:up?['stone','brick','metal'][seed%3]:under?['metal','stone','brick'][seed%3]:['glass','stone','metal'][seed%3];
 const podium=3.60+seed%4*.25;
 const height=Math.max(podium+3.2,h*(center?.78+(seed%7)*.099:up?.82+(seed%5)*.119:.91+(seed%6)*.083));
 const first=height>12&&seed%4!==2?height*.70:height;
 const inset=Math.min(.80,w*.095,d*.08);
 const tiers=[{x:x+inset*.34,z:z+inset*.34,w:w-inset*.68,d:d-inset*.68,lo:podium,hi:first,cut:style==='stone'?0:Math.min(.87,w*.11,d*.10)}];
 if(first<height){
  const I=Math.min(1.65,w*.17,d*.14),bias=seed%2?.58:1.32;
  tiers.push({x:x+I*bias,z:z+I*(2-bias),w:w-I*2,d:d-I*2,lo:first,hi:height,cut:Math.min(1,d*.11,w*.11)});
 }
 return {style,podium,tiers};
}
function tierOutline({x,z,w,d,cut:c}){
 return c?[[x+c,z],[x+w-c,z],[x+w,z+c],[x+w,z+d-c],[x+w-c,z+d],[x+c,z+d],[x,z+d-c],[x,z+c]]
  :[[x,z],[x+w,z],[x+w,z+d],[x,z+d]];
}
function towerTier(m,b,t,s){
 const pts=tierOutline(t),lo=b.base+t.lo,hi=b.base+t.hi;
 const rows=Math.max(1,Math.round((hi-lo)/s.step)),rh=(hi-lo)/rows,seed=b.seed??0;
 for(let j=0;j<pts.length;j++){
  const [x,z]=pts[j],[X,Z]=pts[(j+1)%pts.length],len=Math.hypot(X-x,Z-z);
  const px=(Z-z)/len,pz=(x-X)/len;
  const point=(u,y,push=0)=>[x+(X-x)*u+px*push,y,z+(Z-z)*u+pz*push];
  const surface=(a,c,y,Y,p,hex,opts)=>m.quad(point(a,Y,p),point(c,Y,p),point(c,y,p),point(a,y,p),hex,opts);
  surface(0,1,lo,hi,0,s.wall,{tile:s.clad,em:.20});
  const pillars=1+Math.floor(len/9.8),open=s.clad===47?.96:s.clad===56?.74:.84;
  for(let row=0;row<rows;row+=2){
   const count=Math.min(2,rows-row),y=lo+row*rh,height=rh*count;
   for(let k=0;k<pillars;k++){
    const pad=Math.min(.14,(1-open)/2+.063/len);
    const tile=1+(s.tile+Math.floor(row/2)*3+k+j+seed)%8;
    // Crop to two atlas rows so the floor height stays consistent on stepped towers.
    surface((k+pad)/pillars,(k+1-pad)/pillars,y+.32,y+height-.28,.017,s.glaze,
     {tile,kind:11,em:.58,uv:[[0,0],[1,0],[1,count*2/(4+(tile-1)%2)],[0,count*2/(4+(tile-1)%2)]]});
   }
   surface(0,1,y+.04,y+.25,.026,s.trim,{em:.17});
   if(s.clad===56&&count===2)surface(0,1,y+rh-.10,y+rh+.07,.028,s.trim,{em:.19});
  }
  surface(0,1,hi-.27,hi,.040,s.trim,{em:.24});
  if(t.hi>30&&(j%2===0||pts.length===4)){
   surface(.012,.026,lo+.25,hi-.28,.058,s.neon,{kind:8,em:1.22});
   surface(.974,.988,lo+.25,hi-.28,.058,s.neon,{kind:8,em:1.22});
  }
  if(j>0&&j<pts.length-1){
   const v=([a,c])=>[a,hi,c],a=v(pts[0]);
   m.quad(a,v(pts[j+1]),v(pts[j]),a,s.wall,{tile:12,em:.15});
  }
 }
}
function streetPodium(m,b,faces,p,s){
 const {x,z,w,d,base:y}=b,front=faces.find(f=>centerPilotFacade(b,f));
 // Footprint stays authoritative for collision, including behind the authored pilot shops.
 if(front){
  const cut=1.60,lowerZ=front.sign<0?z+cut:z;
  m.box(x,y-5,lowerZ,w,8.048,d-cut,s.wall,{tile:s.clad,em:.14});
  m.box(x,y-5,z,.068,8.048,d,s.wall,{em:.14});
  m.box(x+w-.068,y-5,z,.068,8.048,d,s.wall,{em:.14});
  m.box(x,y+3.045,z,w,p.podium-3.045,d,s.wall,{tile:s.clad,em:.14});
 }else m.box(x,y-5,z,w,p.podium+5,d,s.wall,{tile:s.clad,em:.14});
 for(const f of faces){
  const pilot=centerPilotFacade(b,f);
  if(pilot){pilotFront(m,b,f,pilot);continue}
  if(!f.road&&!b.id)continue;
  const center=f.road==='center',side=f.road==='slope'||f.road==='inok',plaza=b.id==='station';
  const {length,bays}=f,n=plaza?4:bays,bay=length/n;
  const brick=center&&p.style==='brick',stone=center&&p.style==='stone';
  const entrance=plaza&&f.id==='west';
  const storefrontHeight=p.podium-1.27,base=y+.19,top=y+storefrontHeight;
  for(let j=0;j<n;j++){
   const u=bay*j,rim=.13+p.podium*.018;
   const room=entrance?43:42+(b.seed+j+f.shop)%4;
   paintOn(m,f,u+rim,base,bay-rim*1.6,storefrontHeight-.27,room,.83,14,.035,entrance?'#e2f3e8':'#ffffff');
   paintOn(m,f,u+bay*.61,base,.061,storefrontHeight-.27,0,.13,0,.042,'#384a4c');
   paintOn(m,f,u+bay*.61,base+1.05,.18,.06,0,.38,0,.049,s.trim);
   volumeOn(m,f,u,base,rim,storefrontHeight-.08,.007,.117,s.trim,{em:.15});
   if(brick&&j%2===0){
    // Red noren curtains are suspended beneath the ramen-shop canopies.
    const width=(bay-2*rim)*.73/5,a=u+(bay-width*5)*.5;
    for(let n=0;n<5;n++)volumeOn(m,f,a+n*width,top-.96+(n%2)*.028,width-.031,.49,.50,.027,n%2?'#9e433c':'#a94d44',{tile:56,em:.44});
    volumeOn(m,f,a-.06,top-.47,width*5+.10,.053,.45,.115,'#63423c',{em:.17});
   }
   if(center&&j%2===0){
    const sw=Math.min(2.9,bay*.68),a=u+(bay-sw)*.5,tile=j?20+CENTER_SHOPS[(f.shop+j+3)%CENTER_SHOPS.length]:f.tile;
    volumeOn(m,f,a,top-.56,sw,.96,.047,.35,s.wall,{em:.22});
    paintOn(m,f,a+.04,top-.51,sw-.08,.86,tile,1.08,13,.405);
    const aw=sw+.34;
    volumeOn(m,f,a-.17,top-.73,aw,.13,.02,.82,s.wall,{em:.16});
    paintOn(m,f,a,top-.82,sw,.072,0,1.72,8,.855,s.neon);
   }
  }
  if(!center){
   const sw=Math.min(length*.80,plaza?18:side?5.2:10.8),a=(length-sw)*.5;
   volumeOn(m,f,a-.1,top,sw+.20,.99,.02,.23,s.wall,{em:.15});
   paintOn(m,f,a,top+.055,sw,.88,f.tile,.99,13,.264);
   volumeOn(m,f,0,top-.125,length,entrance?.31:.14,.014,entrance?3.4:plaza?1.45:.56,s.trim,{em:.25});
   paintOn(m,f,0,top-.14,length,.046,0,1.8,8,entrance?3.43:plaza?1.48:.59,s.neon);
   if(entrance){
    // Transfer concourse and glazed station canopy. The walking route below stays clear.
    volumeOn(m,f,.23,top+.20,length-.46,1.11,2.91,.55,'#466575',{tile:47,em:.47});
    paintOn(m,f,.52,top+.27,length-1.04,.91,23,1.27,13,3.48);
    for(let j=0;j<8;j++){
     const u=length*j/8+.29;
     volumeOn(m,f,u,top-.163,.038,.039,.25,2.94,'#ffeecc',{kind:8,em:1.54});
    }
    for(let j=0;j<4;j++)paintOn(m,f,j*length/4+.17,y+2.63,length/4-.34,.58,j%2?35:23,1.14,13,.063);
   }
  }
  if(stone&&length>5){
   const width=length*.60,start=(length-width)*.5,top=y+p.podium+.5;
   volumeOn(m,f,start,top,width,.15,0,.57,'#a79d8b',{em:.19});
   paintOn(m,f,start+.09,top+.14,width-.18,.64,47,.51,0,.56,'#7fabad');
   for(let j=0;j<4;j++)paintOn(m,f,start+width*j/4,top+.15,.044,.69,0,.32,0,.587,'#d3c6b7');
  }
  if((center||b.id==='west'||side&&b.seed%2===0)&&length>4){
   const u=length*(b.seed%2?.11:.74),tall=Math.min(7.15,p.tiers[0].hi-p.podium-0.18);
   const a=top+.55;
   volumeOn(m,f,u,a,1.18,tall,.023,1.0,s.wall,{em:.19});
   const num=Math.max(2,Math.round(tall/1.28)),bh=tall/num;
   for(let j=0;j<num;j++){
    const tile=j===num-1?f.tile:20+CENTER_SHOPS[(b.seed+j*3+f.shop)%CENTER_SHOPS.length];
    paintOn(m,f,u+.10,a+j*bh+.025,.99,bh-.075,tile,1.1,13,1.03);
    const q={zSide:!f.zSide,sign:f.sign,length:.99,x:f.zSide?f.x-length*.5+u+(f.sign>0?1.18:0):f.x+f.sign*.525,
     z:f.zSide?f.z+f.sign*.525:f.z-length*.5+u+(f.sign>0?1.18:0)};
    paintOn(m,q,.052,a+j*bh+.025,.886,bh-.075,tile,.96,13,.018);
   }
   paintOn(m,f,u+.025,a,.053,tall,0,1.94,8,1.042,s.neon);
  }
 }
}
function landmarkDisplays(m,b){
 if(!b.screen)return;
 const {x,z,w,d,base:y}=b,primary=b.id==='q';
 const {x:a,y:bY,z:c,w:L,h:H}=screenBounds(b);
 const frame=primary?'#283437':'#493331',glow=primary?'#b1f9f0':'#ffa27b';
 m.box(a-.22,bY-.23,c+.019,L+.44,H+.46,.88,frame,{em:.27});
 m.box(a,bY-.195,c-.01,L,.084,.044,glow,{kind:8,em:1.7});
 if(!primary)m.wallZ(a,c-.019,bY,L,H,14,1.1,3);
 // Second screens run around the corner on independent faces, with the
 // same creative continuity as the main screen.
 const edge=primary?x+w:x,sign=primary?1:-1,W=d*(primary?.72:.53),from=z+d*.12;
 const side={zSide:false,x:edge,z:from+W*.5,length:W,sign};
 const h=primary?10.8:8.5,lo=y+(primary?8.3:6.9);
 volumeOn(m,side,0,lo,W,h,.013,.53,frame,{em:.18});
 paintOn(m,side,.16,lo+.18,W-.32,h-.38,primary?15:38,1.21,3,.564);
 paintOn(m,side,0,lo+.032,W,.076,0,1.71,8,.579,glow);
}
function geometry(m,b,distant=false){
 const {x,z,w,d,h,base}=b;
 if(distant){
  // One facade per side, with a setback crown on every third skyline tower.
  const cap=b.seed%3===0?h*.78:h,tile=1+b.facade;
  m.box(x,base,z,w,cap,d,'#54717c',{em:.1});
  for(const f of [{x:x+w/2,z,sign:-1,zSide:true,length:w},{x:x+w/2,z:z+d,sign:1,zSide:true,length:w},
   {x,z:z+d/2,sign:-1,zSide:false,length:d},{x:x+w,z:z+d/2,sign:1,zSide:false,length:d}]){
   for(let y=0;y<cap;y+=17)paintOn(m,f,0,base+y,f.length,Math.min(cap-y,17),tile,.48,11,.016,'#8d9eaa');
  }
  if(cap<h)m.box(x+w*.18,base+cap,z+d*.15,w*.64,h-cap,d*.70,'#647c82',{tile,em:.29});
  return;
 }
 const p=districtBuildingProfile(b),s=DISTRICT_STYLES[p.style],faces=urbanFacadePlan(b);
 streetPodium(m,b,faces,p,s);
 for(const t of p.tiers)towerTier(m,b,t,s);
 const last=p.tiers.at(-1),top=base+last.hi;
 m.box(last.x+last.w*.27,top,last.z+last.d*.24,last.w*.47,.57+(b.seed%3)*.27,last.d*.54,s.wall,{tile:s.clad,em:.22});
 if(b.id==='q'||b.id==='tower'||b.id==='station'){
  const f=last.w*.62,v=last.d*.68,H=b.id==='q'?1.1:1.6;
  m.box(last.x+(last.w-f)/2,top+.64,last.z+(last.d-v)/2,f,H,v,s.trim,{tile:47,em:.42});
  m.box(last.x+(last.w-f)/2,top+.64+H,last.z+(last.d-v)/2,f,.10,v,s.neon,{em:1.42,kind:8});
 }
 landmarkDisplays(m,b);
}

export const facadeLamps=DISTRICT.buildings.flatMap(b=>urbanFacadePlan(b).filter(f=>f.road).flatMap(f=>{
 const pilot=centerPilotFacade(b,f);
 if(pilot)return pilot.rooms.flatMap((room,i)=>room===5?[]:[{...f,x:f.x+(i===0?-1:1)*f.length*.25,
  y:b.base+2.02,tile:pilot.signs[i],tint:rgb(room===0?'#f5ad67':'#e2c3a0'),strength:.69}]);
 const tint=COLORS[(f.tile-20+(f.road==='inok'?2:0))%COLORS.length];
 return [{...f,y:b.base+2.05,tint:rgb(tint),strength:f.road==='center'?.75:.52}];
}));
export function nearbyFacadeLamps(p,limit=4){
 const out=[];
 for(const a of facadeLamps){
  const dx=p.x-a.x,dz=p.z-a.z,d=dx*dx+dz*dz;
  if(d>41**2||(a.zSide?dz:dx)*a.sign<-.20)continue;
  const n=out.findIndex(v=>v.d>d);
  if(n>=0)out.splice(n,0,{...a,d});else if(out.length<limit)out.push({...a,d});
  if(out.length>limit)out.pop();
 }
 return out;
}
function trunk(m,x,z,size=1){
 const y=terrain(x,z)+.025,c=['#364c43','#495943','#4c6046','#344c47','#637356','#53634b'];
 const rnd=seeded(Math.round(Math.abs(x*9631+z*4107)));
 oval(m,x,y+1.28*size,z,.115*size,1.28*size,.123*size,'#61594f',{rows:6,sides:9});
 for(let i=0;i<10;i++){
  const a=i*2.39996, r=.42+rnd()*.62,dx=Math.cos(a)*r*size,dz=Math.sin(a)*r*size;
  const h=y+(2.31+rnd()*.80)*size,j=rnd(),twig=[x+dx*.93,h,z+dz*.93];
  ribbon(m,[x,y+1.42*size,z],twig,.043*size,i%2?'#514f46':'#5b554a',{em:.09});
  oval(m,x+dx,h,z+dz,(.42+j*.29)*size,(.34+j*.29)*size,(.43+j*.24)*size,c[i%6],{rows:5,sides:9,kind:12,em:.09});
 }
 oval(m,x,y+3.18*size,z,.73*size,.57*size,.78*size,c[4],{rows:5,sides:9,kind:12,em:.11});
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
 m.land(-264,-226,480,481,'#697472',{tile:12},-.08,16);
 for(const [i,r] of ROADS.entries())districtRoad(m,r,i);
 for(const p of PLAZAS){
  const style={hachi:'#c2ad98',park:'#93a09a',east:'#a3aaa3',pocket:'#b6a690'}[p.id];
  m.land(p.x,p.z,p.w,p.d,style,{tile:10,kind:9,em:.25},.073,4.5);
  for(let x=p.x+.5;x<p.x+p.w-.6;x+=2.7){
   for(let z=p.z+.17;z<p.z+p.d-.5;z+=5.0)
    m.ground(x,z,.05,Math.min(4.97,p.z+p.d-z),'#716d66',{em:.16},.078);
  }
  for(let z=p.z+2.;z<p.z+p.d;z+=3.2)
   m.land(p.x,z,p.w,.055,'#77716b',{em:.16},.079,7);
 }
 scrambleRoad(m);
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
 // The gateways face along the walking direction, with individual frames
 // on either side of the street. The poles are outside the pedestrian paths.
 const arch=(x,z,wide,board,hex,axis)=>{
  const y=terrain(x,z),g=axis==='x';
  const put=(u,Y,v,W,H,D,c,opts)=>g?m.box(x+v,y+Y,z+u,D,H,W,c,opts):m.box(x+u,y+Y,z+v,W,H,D,c,opts);
  const f=(sign)=>({x,z,zSide:!g,sign,length:wide+1.4});
  for(const s of [-1,1]){
   put(s*wide/2-.27,0,-.26,.54,4.7,.52,'#585c59',{em:.22});
   put(s*wide/2-.32,0,-.36,.64,.74,.72,'#8c8178',{tile:12,em:.24});
   put(s*wide/2-.16,.78,-.29,.32,3.87,.58,hex,{em:1.26,kind:8});
  }
  put(-wide/2-.70,4.4,-.31,wide+1.4,1.42,.62,'#333d42',{em:.32});
  for(const s of [-1,1]){
   paintOn(m,f(s),.20,y+4.55,wide+1.0,1.10,board,1.15,13,.332);
   paintOn(m,f(s),0,y+5.765,wide+1.4,.055,0,1.42,8,.325,hex);
  }
 };
 arch(-21.0,29.5,9.48,32,'#ffc8a9','x');
 arch(-75.1,78.4,10.55,34,'#9de1c5','z');
 const h=terrain(26,-23);
 m.box(25.4,h,-23.75,1.2,.6,1.3,'#718da1',{em:.30});
 m.box(25.68,h+.6,-23.51,.49,.79,.66,'#a3897f',{em:.38});
 m.box(25.73,h+1.23,-23.97,.40,.40,.46,'#b89b86',{em:.46});
 m.box(25.73,h+.68,-22.89,.12,.43,.15,'#ac9283',{em:.43});
 // East exit. The underside now reads as a station arcade: contrasting
 // structural bays, amber louvres, wayfinding canopies and platform glass.
 for(let z=-117;z<141;z+=18){
  const local=z>=-27&&z<63,C=local?'#8d8072':'#777975';
  for(const [x,k] of [[70.55,0],[80.66,1]]){
   m.box(x-.26,.03,z-.34,1.19,.54,1.26,'#726e66',{tile:12,em:.15});
   m.box(x,.55,z,.66,4.67,.68,C,{tile:12,em:.17});
   m.box(x-.19,5.21,z-.14,1.02,.23,.97,'#6f7c78',{em:.19});
   m.box(x+.048,5.43,z+.035,.56,.135,.52,'#343b3c',{kind:5});
   if(local){
    const side=k?1:-1,v=k?x+.68:x-.02;
    m.wallX(v,z+.019,.79,.642,2.13,37,.68,13,side>0);
    m.wallX(v,z+.11,3.09,.14,1.91,0,1.1,8,side>0,'#f5bd76');
   }
  }
  m.box(70.21,5.39,z-.40,11.54,.54,1.21,'#747773',{tile:12,em:.17});
  for(const x of [69.24,82.28]){
   m.box(x,5.52,z,.43,.61,18,local?'#684938':'#3a4c4e',{em:.18});
   m.box(x-.05,5.56,z,.54,.11,18,'#a38c76',{em:.23});
  }
  for(let dz=2.4;dz<17;dz+=local?2.5:5.0){
   const rz=z+dz;
   m.box(70.7,5.24,rz,11.05,.35,.24,local?'#8f5d3f':'#434d51',{em:.24});
   for(const [u,c] of [[71.42,'#ffd7a3'],[79.91,'#ffeac4']])
    m.box(u,5.195,rz+.016,1.05,.058,.20,c,{kind:8,em:1.48});
  }
  m.box(69.06,6.01,z,13.94,.54,18,'#7f8179',{tile:12,em:.13});
  for(const x of [69.0,82.94]){
   m.box(x,6.50,z,.16,local?1.52:.86,18,'#5b6b6d',{tile:local?47:12,em:.26});
   m.box(x-.022,local?8.01:7.35,z,.206,.08,18,local?'#d4c4a6':'#859192',{em:.43});
  }
 }
 for(const [x,z,side] of [[68.91,14,-1],[83.12,17,1],[68.91,35,-1],[83.12,-13,1]]){
  m.box(x-.10,3.0,z,.23,1.48,4.63,'#394740',{em:.26});
  m.wallX(x+side*.139,z+.11,3.10,4.37,1.23,37,1.16,13,side>0);
  m.box(x-.135,3.03,z+.069,.279,.044,4.45,'#ffcf99',{em:1.4,kind:8});
 }
 // Walkable level surface detailing that doesn't alter collision or routes.
 for(const [x,z] of [[-29,25.45],[-57,33.53],[-89,25.49],[-109,33.46],[-126,67.58],[-72.48,89],[65.82,18.5],[83.21,23.3]]){
  m.ground(x,z,.56,.91,'#445257',{tile:50,kind:5},.101);
  m.ground(x+.59,z,.64,.91,'#7a807d',{tile:9},.100);
  m.ground(x,z-.043,1.23,.028,'#272f31',{em:.08},.102);
 }
 for(const [x,z] of [[25,-27],[-20,25],[-57,32],[-118,68],[75,19]]){
  const y=terrain(x,z);
  m.box(x,y,z,1.17,2.12,.57,'#a288a8',{em:.44});
  m.wallZ(x+.08,z-.006,y+.35,1.0,1.58,27,1.05);
  m.box(x+.12,y+.3,z-.015,.86,.06,.078,'#fff1d6',{em:1.35});
 }
 const {x,z}=ELECTION_STAND,y=terrain(x,z);
 m.box(x-1.10,y+.10,z-.62,2.20,.17,1.24,'#6c7d77',{em:.25});
 m.box(x-.45,y+.27,z-.44,.90,1.06,.42,'#214c3f',{em:.32});
 m.box(x-.57,y+1.27,z-.53,1.14,.075,.58,'#b8cbb4',{em:.34});
 m.quad([x-.46,y+1.17,z-.446],[x+.46,y+1.17,z-.446],[x+.46,y+.47,z-.446],[x-.46,y+.47,z-.446],
  '#ffffff',{tile:41,em:.78,uv:[[0,.51],[1,.51],[1,1],[0,1]]});
 for(const side of [-1,1]){
  m.box(x+side*.89-.032,y+.26,z-.18,.064,1.23,.064,'#748487',{em:.29});
  m.box(x+side*.89-.155,y+1.36,z-.24,.31,.37,.26,'#303b46',{em:.31});
  for(let j=0;j<7;j++)m.box(x+side*.89-.118,y+1.402+j*.039,z-.25,.237,.011,.017,'#7b8893',{em:.28});
 }
 m.box(x-.09,y+1.34,z-.17,.032,.20,.032,'#313b44',{em:.32});
 oval(m,x-.075,y+1.55,z-.15,.044,.035,.044,'#313b44',{em:.25});
 return m;
}

// One static draw per visible block. Buildings now have richer street-level
// meshes across the map, without submitting the opposite district each frame.
export function urbanMeshBatches(data=buildCityMesh().data){
 const batch=new Map(),stride=VERTEX_FLOATS*6;
 for(let i=0;i<data.length;i+=stride){
  const x=(data[i]+data[i+2*VERTEX_FLOATS])*.5,z=(data[i+2]+data[i+2*VERTEX_FLOATS+2])*.5;
  // The crossing has several overlapping sightlines. Smaller central batches
  // keep its tall upper floors from pulling unrelated side streets into view.
  const near=Math.abs(x)<48&&Math.abs(z)<48,span=near?14:25;
  const X=Math.floor(x/span),Z=Math.floor(z/span),key=X+Z*128+(near?16384:0);
  let b=batch.get(key);
  if(!b){b={x0:Infinity,y0:Infinity,z0:Infinity,x1:-Infinity,y1:-Infinity,z1:-Infinity,indices:[]};batch.set(key,b)}
  b.indices.push(i);
  for(let j=i;j<i+stride;j+=VERTEX_FLOATS){
   const x=data[j],y=data[j+1],z=data[j+2];
   b.x0=Math.min(b.x0,x);b.x1=Math.max(b.x1,x);b.y0=Math.min(b.y0,y);b.y1=Math.max(b.y1,y);b.z0=Math.min(b.z0,z);b.z1=Math.max(b.z1,z);
  }
 }
 return [...batch.values()].map(b=>{
  const buf=new Float32Array(b.indices.length*stride);
  let off=0;
  for(const i of b.indices)for(let j=i;j<i+stride;j++)buf[off++]=data[j];
  return {data:buf,x:(b.x0+b.x1)*.5,y:(b.y0+b.y1)*.5,z:(b.z0+b.z1)*.5,
   hx:(b.x1-b.x0)*.5,hy:(b.y1-b.y0)*.5,hz:(b.z1-b.z0)*.5};
 });
}
export function urbanBatchVisible(b,x,y,z,sn,cs,sp,cp,tx,ty,mirror=false){
 const dx=b.x-x,dy=b.y-y,dz=b.z-z,forward=sn*dx+cs*dz,side=mirror?-1:1;
 const d=cp*forward+sp*dy*side,r=cs*dx-sn*dz,u=-sp*forward+cp*dy*side;
 const fx=cp*sn,fy=sp*side,fz=cp*cs;
 const support=(x,y,z)=>Math.abs(x)*b.hx+Math.abs(y)*b.hy+Math.abs(z)*b.hz;
 const fd=support(fx,fy,fz);
 if(d+fd<=.10||d-fd>=397)return false;
 for(const k of [-1,1]){
  if(k*r-d*tx>=support(k*cs-fx*tx,-fy*tx,-k*sn-fz*tx))return false;
  if(k*u-d*ty>=support(-k*sp*sn-fx*ty,k*cp*side-fy*ty,-k*sp*cs-fz*ty))return false;
 }
 return true;
}
const LOOKS=[
 // Individually designed silhouettes and garments. No real person is represented.
 {cut:'coat',top:'#617786',inner:'#bcb6a8',pants:'#53535b',shoe:'#504740',trim:'#858381',skin:'#d7aa8d',hair:'#302a2a',hairline:'side',build:1.03,bottom:.66},
 {cut:'suit',top:'#455367',inner:'#e7ded2',pants:'#424d60',shoe:'#46464a',trim:'#8796a9',skin:'#c6967e',hair:'#362c30',hairline:'crop',build:.97,bottom:.82},
 {cut:'hoodie',top:'#ae6766',inner:'#ce8b82',pants:'#566278',shoe:'#d9d5c0',trim:'#dda092',skin:'#e1b5a0',hair:'#4d3430',hairline:'fringe',build:1.04,bottom:.87},
 {cut:'trench',top:'#b09d83',inner:'#77695d',pants:'#625e56',shoe:'#51463c',trim:'#d4bfa7',skin:'#ce9c82',hair:'#3b2929',hairline:'bob',build:.86,bottom:.65},
 {cut:'denim',top:'#7590a5',inner:'#dcc4a2',pants:'#454f61',shoe:'#c3b9a9',trim:'#97a5a9',skin:'#b98773',hair:'#3a332f',hairline:'tail',build:.95,bottom:.86},
 {cut:'puffer',top:'#c1ac9e',inner:'#9d756d',pants:'#625360',shoe:'#685255',trim:'#a59790',skin:'#dfad8c',hair:'#453836',hairline:'tie',build:1.10,bottom:.84},
 {cut:'knit',top:'#9a8875',inner:'#d2c6af',pants:'#797868',shoe:'#574f45',trim:'#b5a598',skin:'#bd917a',hair:'#696361',hairline:'wave',build:1.01,bottom:.89},
 {cut:'cardigan',top:'#809485',inner:'#d4b0a2',pants:'#56565b',shoe:'#bcb6ae',trim:'#aebdaa',skin:'#e2b3a1',hair:'#5a423b',hairline:'bob',build:.89,bottom:.91},
];
const CENTER_LOOKS=[
 {cut:'trench',top:'#796b5c',inner:'#d9c0a0',pants:'#35363b',shoe:'#494742',trim:'#9e8c74',skin:'#d3ae99',hair:'#393131',hairline:'bob',build:.83,bottom:.59,fiber:54,shoulder:.93,leg:.83},
 {cut:'denim',top:'#334552',inner:'#adafaa',pants:'#4a4a45',shoe:'#5b5450',trim:'#697477',skin:'#b68470',hair:'#3b3530',hairline:'crop',build:1.05,bottom:.84,fiber:53,shoulder:1.05,leg:1.12}
];
export const centerPedestrianMesh=(level,look)=>pedestrianMesh(level,look===1?3:4,null,CENTER_LOOKS[look-1]);
const FIBER={coat:56,suit:54,hoodie:54,trench:54,denim:53,puffer:55,knit:54,cardigan:54};

// Rings with a continuous cloth surface. All vertices on a limb carry the
// same part ID, so the renderer bends the sleeve or trouser at the joint.
function tailored(m,guide,sides,c,{tile=0,kind=.31,em=.12,grain=0,style=0,detail=false}={}){
 if(detail){
  const profile=autoCurve(guide.map(([y,rx,rz,x=0,z=0,front=0])=>[y,rx,rz,x,z,front]));
  const levels=[guide[0][0]];
  for(let j=1;j<guide.length;j++){
   const a=guide[j-1][0],b=guide[j][0],n=Math.ceil((b-a)/.062);
   for(let i=1;i<=n;i++)levels.push(i===n?b:a+(b-a)*i/n);
  }
  guide=levels.map(y=>[y,...profile(y)]);
 }
 const pts=[],ns=[],height=guide.at(-1)[0]-guide[0][0]||1;
 for(let j=0;j<guide.length;j++){
  const [y,rx,rz,x=0,z=0,front=0]=guide[j],t=(y-guide[0][0])/height;
  for(let i=0;i<sides;i++){
   const angle=Math.PI*2*i/sides,s=Math.sin(angle),k=Math.cos(angle),wrinkle=1+grain*Math.sin(angle*5+t*21+style*.8)*Math.sin(Math.PI*t);
   pts.push([x+s*rx*wrinkle,y,z+k*rz*wrinkle+front*Math.max(0,k)**4]);
  }
 }
 for(let j=0;j<guide.length;j++)for(let i=0;i<sides;i++){
  const a=pts[j*sides+(i+sides-1)%sides],b=pts[j*sides+(i+1)%sides];
  const l=pts[Math.max(j-1,0)*sides+i],u=pts[Math.min(j+1,guide.length-1)*sides+i];
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],dx2=u[0]-l[0],dy2=u[1]-l[1],dz2=u[2]-l[2];
  ns.push(unit(dy*dz2-dz*dy2,dz*dx2-dx*dz2,dx*dy2-dy*dx2));
 }
 for(let j=0;j<guide.length-1;j++){
  const v=(guide[j][0]-guide[0][0])/height,w=(guide[j+1][0]-guide[0][0])/height;
  for(let i=0;i<sides;i++){
   const a=j*sides+i,b=j*sides+(i+1)%sides,c0=b+sides,d=a+sides,n=ns[a];
   const u=i/sides,ux=(i+1)/sides;
   m.quad(pts[a],pts[b],pts[c0],pts[d],c,{em,kind,shade:.93,tile,normals:[n,ns[b],ns[c0],ns[d]],uv:[[u,1-v],[ux,1-v],[ux,1-w],[u,1-w]]});
  }
 }
}
function ribbon(m,a,b,thickness,c,{em=.14,kind=0}={}){
 const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,x=-dy*thickness/len/2,y=dx*thickness/len/2;
 m.quad([a[0]+x,a[1]+y,a[2]],[a[0]-x,a[1]-y,a[2]],[b[0]-x,b[1]-y,b[2]],[b[0]+x,b[1]+y,b[2]],c,{em,kind});
}
function head(m,l,detail,j,medium=false){
 const n=detail?24:medium?13:8,f=j===2||j===3||j===7?.94:1;
 const skull=[
  [1.404,.041,.057,0,.011,.013],[1.422,.065*f,.064,0,.016,.019],[1.454,.082*f,.077,0,.012,.021],
  [1.482,.091*f,.085,0,.011,.020],[1.512,.092*f,.087,0,.010,.010],[1.541,.090*f,.088,0,.003,.020],
  [1.574,.090*f,.084,0,.002,.016],[1.608,.078*f,.073,0,-.009,.013],[1.638,.046,.048,0,-.014,.003],[1.650,.006,.010,0,-.020,0],
 ];
 tailored(m,detail?skull:skull.filter((_,i)=>i%2===0||i===9),n,l.skin,{tile:detail?57:0,em:.21,style:j,kind:.34,detail});
 const hairline=(angle)=>{
  const s=Math.sin(angle),f=Math.cos(angle);
  const rear=Math.max(0,-f),front=Math.max(0,f);
  switch(l.hairline){
   case 'crop':return 1.474+.109*front+.007*rear;
   case 'fringe':return 1.46+.074*front-.014*Math.sin(s*4.4)*front;
   case 'bob':return 1.429+.135*front**1.85+.008*s*front;
   case 'tail':return 1.433+.149*front**2;
   case 'tie':return 1.446+.148*front;
   case 'wave':return 1.444+.115*front+.014*Math.sin(s*4)*front;
   default:return 1.462+.111*front+.024*s*front;
  }
 };
 const points=[],hairNormals=[],hr=detail?10:medium?6:4;
 for(let row=0;row<=hr;row++){
  const t=row/hr,shape=Math.cos(t*Math.PI*.5);
  for(let i=0;i<n;i++){
   const angle=i*2*Math.PI/n,s=Math.sin(angle),c=Math.cos(angle),line=hairline(angle);
   const sweep=l.hairline==='side'?(t*.017):l.hairline==='wave'?Math.sin(i*2.4)*.0045*(1-t):0;
   const peak=1.672+(l.hairline==='wave'?.021:l.hairline==='fringe'?.016:.007);
   const side=l.hairline==='bob'?(1.08+.08*(1-t)):1.04;
   const tufts=detail?.012*Math.sin(angle*11+t*4)*Math.sin(t*Math.PI):0;
   const fullness=shape*(1+.29*t+tufts);
   points.push([s*.108*f*fullness*side+sweep,line+(peak-line)*Math.sin(t*Math.PI*.5),c*(c>0?.128:.103)*fullness-.010]);
  }
 }
 for(let row=0;row<=hr;row++)for(let i=0;i<n;i++){
  const q=points[row*n+i],s=Math.sin(i*2*Math.PI/n),c=Math.cos(i*2*Math.PI/n),t=row/hr;
  hairNormals.push(unit(s*Math.cos(t*Math.PI*.5),.10+(q[1]-1.47)*4.8,c*Math.cos(t*Math.PI*.5)));
 }
 for(let row=0;row<hr;row++)for(let i=0;i<n;i++){
  const a=row*n+i,b=row*n+(i+1)%n,u=i/n,v=1-row/hr,k=1-(row+1)/hr;
  m.quad(points[a],points[b],points[b+n],points[a+n],l.hair,{kind:.345,tile:detail?58:0,em:.10,shade:.93,normals:[hairNormals[a],hairNormals[b],hairNormals[b+n],hairNormals[a+n]],uv:[[u,v],[(i+1)/n,v],[(i+1)/n,k],[u,k]]});
 }
 const ovalDetail=(x,y,z,rx,ry,rz,c,opts={})=>oval(m,x,y,z,rx,ry,rz,c,{sides:detail?10:6,rows:detail?5:3,em:.18,kind:.34,...opts});
 if(l.hairline==='tail'||l.hairline==='tie'){
  const tie=l.hairline==='tie';
  ovalDetail(0,tie?1.58:1.52,-.108,.047,.046,.036,l.hair);
  ovalDetail(-.029,tie?1.51:1.441,-.131,.042,tie?.096:.119,.043,l.hair);
  if(detail)ovalDetail(0,tie?1.58:1.52,-.134,.036,.016,.025,'#875a60');
 }
 if(l.hairline!=='bob')for(const s of [-1,1]){
  ovalDetail(s*.086*f,1.484,.006,.019,.034,.026,l.skin);
  if(detail)ovalDetail(s*.098*f,1.483,.023,.008,.019,.009,'#8b6057',{rows:3,sides:6});
 }
 if(!detail&&!medium)return;
 const skullCurve=autoCurve(skull);
 const onFace=(x,y,bias)=>{
  const [rx,rz,dx,dz,nose]=skullCurve(y),u=autoClamp((x-dx)/rx,-.99,.99),n=Math.sqrt(1-u*u);
  return [x,y,dz+rz*n+nose*n**4+bias];
 };
 const mark=(cx,y,w,h,bias,ink)=>{
  const at=(s,side)=>onFace(cx+s*w,y+h*side*Math.sin((s+1)*Math.PI*.5)**.8,bias);
  const segments=detail?8:3;
  for(let t=0;t<segments;t++){
   const a=t*2/segments-1,b=a+2/segments;
   m.quad(at(a,1),at(b,1),at(b,-1),at(a,-1),ink,{kind:.34,em:.18,normals:[[0,.07,.99755]]});
  }
 };
 for(const s of [-1,1]){
  const x=s*.034*f,y=1.526;
  if(!detail){
   mark(x,y,.012,.0045,.0040,'#544442');
   ribbon(m,onFace(s*.021,1.542,.002),onFace(s*.051*f,1.545,.002),.0028,l.hair,{kind:.345});
   continue;
  }
  mark(x,y,.016,.0057,.0019,'#755b58');
  mark(x,y-.0006,.0134,.0038,.0029,'#e0d5cb');
  mark(x+s*.0012,y-.0005,.0052,.0035,.0046,j%3?'#514743':'#5d6567');
  mark(x+s*.0012,y-.0005,.00235,.0029,.0053,'#29272b');
  mark(x-.001,y+.001,.0014,.0013,.0060,'#eee1d1');
  ribbon(m,onFace(s*.018,1.542,.003),onFace(s*.055*f,1.547,.003),.0029,l.hair,{em:.10,kind:.345});
 }
 if(!detail){mark(0,1.454,.013,.0025,.0033,'#8e625d');return}
 ovalDetail(0,1.506,.100,.012,.025,.012,l.skin);
 ovalDetail(0,1.485,.110,.017,.009,.013,l.skin,{em:.19});
 mark(0,1.455,.018,.0030,.0033,'#8e625d');
 mark(0,1.451,.015,.0028,.0035,'#bc8a7e');
 if(j===6)for(const s of [-1,1]){
  const x=s*.035;
  const G=(y,z)=>[x,y,z];
  ribbon(m,[x-.02,1.534,.116],[x+.02,1.534,.116],.003,'#5a5e64');
  ribbon(m,[x-.018,1.516,.114],[x+.018,1.516,.114],.0025,'#58646c');
  ribbon(m,G(1.533,.116),G(1.533,.118),.002,'#4e5057');
 }
}
export function pedestrianMesh(level=true,style=0,uniform=null,center=null){
 const close=level===true,medium=level==='mid',m=new Mesh(),j=style%PEDESTRIAN_LOOKS,l=center??uniform??LOOKS[j],b=l.build;
 const n=close?18:medium?10:6,legKind=.403,shoeKind=.415,armKind=.38;
 const wr=l.fiber??FIBER[l.cut],opts={tile:close?wr:0,em:.22,grain:close?.032:0,style:j,detail:close};
 const strip=(rings,sides,c,o={})=>tailored(m,rings,sides,c,{...opts,...o});
 const shape=(x,y,z,rx,ry,rz,c,o={})=>oval(m,x,y,z,rx,ry,rz,c,{sides:close?10:medium?7:5,rows:close?5:3,em:.18,kind:.31,...o});
 const torso=[
  [l.bottom,.193*b,.121,0,-.004],[l.bottom+.034,.208*b,.137],[.870,.192*b,.142],[.981,.175*b,.135],
  [1.075,.198*b,.147],[1.151,.233*b*(l.shoulder??1),.141],[1.231,.214*b*(l.shoulder??1),.123],[1.279,.154*b,.105],[1.342,.076,.072,0,.004],
 ].filter((v,i,a)=>!i||v[0]>a[i-1][0]+.008);
 strip(close||medium?torso:torso.filter((_,i,a)=>i%2===0||i===a.length-1),n,l.top);
 strip([[1.284,.068,.055],[1.346,.067,.058,0,-.008],[1.382,.061,.058,0,-.001],[1.434,.046,.051,0,.011]],close?14:medium?8:5,l.skin,{tile:close?57:0,em:.20,grain:0,kind:.34});
 head(m,l,close,j,medium);

 for(const s of [-1,1]){
  const L=v=>s*v;
  const arm=[
   [.817,.036,.043,L(.230*b),.018],[.857,.055,.050,L(.243*b),.018],[.961,.063,.061,L(.245*b),.012],
   [1.017,.068,.070,L(.236*b),.002],[1.12,.077,.076,L(.225*b),-.003],[1.190,.082,.076,L(.211*b),-.001],
   [1.239,.071,.068,L(.198*b),-.007],[1.278,.045,.047,L(.174*b),-.015],[1.294,.017,.027,L(.159*b),-.015],
  ];
  strip(close||medium?arm:arm.filter((_,i,a)=>i%2===0||i===a.length-1),n,l.top,{kind:armKind});
  shape(L(.230*b),.798,.025,close?.030:.035,.041,.032,l.skin,{kind:armKind,em:.20});
  if(close){
   for(let i=0;i<4;i++)shape(L(.215*b+i*.010),.771+(i===3?.007:0),.038-i*.008,.0073,.020,.011,l.skin,{kind:armKind,sides:5,rows:3});
   shape(L(.206*b),.795,.045,.012,.026,.015,l.skin,{kind:armKind,sides:7,rows:4});
   strip([[.821,.037,.041,L(.232*b),.017],[.846,.050,.051,L(.238*b),.017]],8,l.trim,{kind:armKind});
  }
  const wide=j===2||j===3||j===6?.011:0;
  const leg=[
   [.116,.053+wide,.070,L(.107*b),-.014],[.186,.056+wide,.066,L(.108*b),-.020],
   [.303,.070+wide,.074,L(.111*b),-.019],[.416,.067+wide,.080,L(.111*b),.001],
   [.492,.073+wide,.079,L(.108*b),.011],[.578,.078+wide,.087,L(.107*b),.002],
   [.699,.087+wide,.103,L(.108*b),-.010],[.850,Math.min(.101,.102*b),.118,L(.110*b),-.008],
  ];
  const cutLeg=center?leg.map(([y,x,z,...a])=>[y,x*l.leg,z,...a]):leg;
  strip(close||medium?cutLeg:cutLeg.filter((_,i,a)=>i%2===0||i===a.length-1),close?15:medium?9:6,l.pants,{kind:legKind,tile:close?53:0,grain:close?.043:0});
  const shoe=[
   [.020,.077,.122,L(.106*b),.047],[.047,.077,.125,L(.106*b),.049],[.075,.071,.119,L(.106*b),.046],
   [.119,.059,.086,L(.106*b),.018],[.151,.053,.059,L(.106*b),-.012],[.161,.043,.051,L(.106*b),-.012],
  ];
  strip(close||medium?shoe:shoe.filter((_,i,a)=>i%2===0||i===a.length-1),close?12:medium?8:6,l.shoe,{kind:shoeKind,tile:0,grain:0});
  if(close){
   strip(shoe.slice(0,2),10,j%2?'#726d65':'#a0998d',{kind:shoeKind,tile:0,grain:0});
   for(let k=0;k<3;k++)ribbon(m,[L(.106*b)-.025,.119-k*.011,.066+k*.022],[L(.106*b)+.025,.119-k*.011,.066+k*.022],.003,l.trim,{kind:shoeKind});
  }
 }
 if(!close||uniform)return m;
 if(l.cut==='hoodie'){
  shape(0,1.253,-.126,.141,.125,.081,l.top,{rows:7,sides:11});
  for(const s of [-1,1])ribbon(m,[s*.041,1.292,.080],[s*.031,1.091,.153],.006,'#e3cbbc');
 }else if(l.cut==='suit'||l.cut==='trench'||l.cut==='coat'){
  const D=l.cut==='suit'?.20:.23;
  m.quad([-.066,1.318,.064],[.066,1.318,.064],[.044,1.005,.159],[-.041,1.005,.159],l.inner,{em:.22});
  for(const s of [-1,1]){
   const a=[s*.083,1.308,.073],m0=[s*.127*b,1.174,.140],end=[s*.024,1.049,.160],in0=[s*.045,1.209,.144];
   m.quad(a,m0,end,in0,l.trim,{tile:wr,em:.11});
   ribbon(m,[s*.100,.982,.125],[s*D*b,.963,.085],.010,l.trim);
  }
  if(l.cut==='suit')m.quad([-.018,1.272,.103],[.018,1.272,.103],[.020,1.108,.166],[-.019,1.106,.166],'#8b514a',{em:.18});
 }else{
  strip([[1.275,.105,.077],[1.317,.075,.068]],10,l.trim,{tile:wr});
 }
 if(l.cut==='puffer'||l.cut==='hoodie'||l.cut==='denim'||l.cut==='cardigan'){
  ribbon(m,[0,1.322,.071],[0,1.180,.148],.007,l.trim);
  ribbon(m,[0,1.181,.148],[0,.979,.142],.007,l.trim);
  ribbon(m,[0,.979,.142],[0,l.bottom+.05,.136],.007,l.trim);
  if(j===4||j===7)for(const s of [-1,1])ribbon(m,[s*.045,1.156,.143],[s*.124,1.128,.118],.011,l.trim);
 }
 // Tailored seams and pocket welts give close models scale without raising
 // the crowd's distant geometry budget.
 for(const side of [-1,1]){
  ribbon(m,[side*.161*b,.984,.105],[side*.106*b,1.009,.142],.006,l.trim,{kind:.31,em:.13});
  ribbon(m,[side*.084*b,1.266,.099],[side*.174*b,1.249,.080],.003,l.trim,{kind:.31,em:.14});
 }
 if(j===0||j===4||j===7){
  const x=.125*b;
  shape(x,1.100,.151,.036,.051,.009,l.inner,{sides:7,rows:3,em:.17});
  ribbon(m,[x-.027,1.127,.158],[x+.024,1.133,.154],.004,l.trim,{kind:.31});
 }
 if(j===0||j===3||j===7){
  for(let k=0;k<4;k++)shape(j===3?.036:.012,1.135-k*.098,.150,.012,.012,.006,'#a29685',{sides:6,rows:2,em:.20});
 }
 if(j===3||j===5){
  shape(0,1.300,.013,.096,.044,.087,l.inner,{sides:12,rows:4});
  shape(-.027,1.230,.108,.048,.101,.021,l.inner,{sides:9,rows:6,em:.22});
  ribbon(m,[-.049,1.286,.077],[-.014,1.155,.152],.019,l.trim,{em:.21});
 }
 if([2,4,6].includes(j)){
  shape(0,1.04,-.181,.147,.209,.093,j===6?'#6e6558':'#414850',{sides:10,rows:6});
  for(const s of [-1,1])ribbon(m,[s*.115,1.279,.076],[s*.136,1.071,.121],.025,'#4e5559');
 }else if(j===1||j===3||j===7){
  ribbon(m,[.141,1.255,.084],[-.165,.920,.119],.030,'#6d564c');
  shape(-.206,.895,.091,.065,.118,.085,'#745d50',{sides:10,rows:5});
  ribbon(m,[-.246,.930,.155],[-.161,.930,.163],.009,'#b6a18a');
 }
 for(let i=9;i<m.data.length;i+=VERTEX_FLOATS)if(m.data[i]===0)m.data[i]=.31;
 return m;
}
// Unit-length stations describe the lower body, not the cabin. The beltline,
// shallow bonnet and nearly level rear deck are independent of glass.
const CAR_SECTIONS=[
 {body:[
  [-1,.775,.285,.797,.016],[-.988,.836,.247,.842,.019],[-.943,.884,.225,.871,.028],
  [-.785,.910,.225,.892,.029],[-.58,.910,.224,.885,.024],[-.18,.904,.223,.837,.022],
  [.31,.898,.222,.802,.027],[.57,.904,.222,.795,.039],[.83,.895,.237,.753,.038],
  [.95,.867,.258,.718,.032],[1,.787,.303,.674,.022]],
  cab:{base:[-1.50,1.04],roof:[-.86,.34],feet:[.757,.776],eaves:[.640,.648],crown:.031,pillar:[.49,.539],rake:.075},
  doors:[-.53,-.04,.395],handles:[-.37,.060]},
 {body:[
  [-1,.87,.292,.955,.02],[-.986,.942,.259,.993,.022],[-.940,.970,.244,1.014,.026],
  [-.78,.992,.236,1.024,.018],[-.45,.987,.237,1.019,.017],[-.02,.986,.239,1.017,.022],
  [.37,.982,.251,1.019,.024],[.63,.978,.255,1.007,.035],[.85,.964,.271,.924,.043],
  [.965,.924,.304,.837,.035],[1,.847,.337,.781,.025]],
  cab:{base:[-2.51,1.56],roof:[-2.45,.76],feet:[.879,.864],eaves:[.806,.763],crown:.035,pillar:[.645,.677],rake:.070},
  doors:[-.65,.20,.59],handles:[-.47,.32]},
 {body:[
  [-1,.757,.30,.883,.015],[-.986,.817,.265,.935,.019],[-.928,.857,.233,.971,.023],
  [-.73,.867,.230,.974,.022],[-.29,.870,.229,.967,.022],[.25,.858,.232,.945,.021],
  [.53,.858,.241,.913,.035],[.77,.850,.247,.834,.037],[.916,.839,.267,.786,.031],
  [.980,.806,.300,.766,.028],[1,.756,.337,.731,.023]],
  cab:{base:[-2.09,1.16],roof:[-1.83,.53],feet:[.763,.744],eaves:[.692,.645],crown:.034,pillar:[.48,.53],rake:.074},
  doors:[-.67,-.035,.505],handles:[-.49,.09]},
];
const CENTER_HATCH={
 body:[
  [-1,.772,.29,.823,.027],[-.98,.836,.26,.869,.032],[-.93,.890,.23,.909,.035],
  [-.72,.910,.224,.911,.037],[-.46,.902,.223,.878,.027],[-.05,.897,.222,.826,.033],
  [.42,.899,.226,.787,.053],[.72,.911,.243,.775,.059],[.94,.878,.261,.710,.047],[1,.777,.299,.675,.029]],
 cab:{base:[-1.98,1.015],roof:[-1.492,.29],feet:[.755,.79],eaves:[.637,.651],crown:.042,pillar:[.523,.57],rake:.071},
 doors:[-.62,-.08,.387],handles:[-.42,.095]
};
const COAT_PAINT={kind:5,em:.08}, WINDOW={kind:6,tile:47,em:.09}, ALLOY={kind:5.23,em:.10};
const WHEEL_CENTER=.319;
export const CAR_RIDE_HEIGHT=.055;
const autoClamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mixAuto=(a,b,t)=>a+(b-a)*t;

// A bounded monotone Hermite spline avoids straight bands and does not
// overshoot the width and roof control points.
function autoCurve(keys){
 return z=>{
  const hi=keys.findIndex(a=>a[0]>=z);
  if(hi<=0)return (hi===0?keys[0]:keys.at(-1)).slice(1);
  const a=keys[hi-1],b=keys[hi],p=keys[Math.max(0,hi-2)],q=keys[Math.min(keys.length-1,hi+1)];
  const d=b[0]-a[0],t=(z-a[0])/d,t2=t*t,t3=t*t2;
  return a.slice(1).map((v,j)=>{
   const k=j+1,delta=b[k]-v,old=v-p[k],next=q[k]-b[k];
   const m0=old*delta<=0?0:(b[k]-p[k])*d/(b[0]-p[0]);
   const m1=next*delta<=0?0:(q[k]-v)*d/(q[0]-a[0]);
   return autoClamp((2*t3-3*t2+1)*v+(t3-2*t2+t)*m0+(-2*t3+3*t2)*b[k]+(t3-t2)*m1,Math.min(v,b[k]),Math.max(v,b[k]));
  });
 };
}
function sampleGrid(from,to,count,points=[]){
 const z=Array.from({length:count+1},(_,i)=>mixAuto(from,to,i/count)).concat(points);
 return [...new Set(z.filter(v=>v>=from&&v<=to).map(v=>Math.round(v*100000)/100000))].sort((a,b)=>a-b);
}
function crossOf(a,b,sign){
 return unit((a[1]*b[2]-a[2]*b[1])*sign,(a[2]*b[0]-a[0]*b[2])*sign,(a[0]*b[1]-a[1]*b[0])*sign);
}
function autoPatch(m,rows,columns,surface,material,sign=1,edgeNormal){
 const nodes=[],normals=[],last=columns.length;
 for(const z of rows)for(const t of columns){
  const p=surface(z,t);nodes.push(p);
  const t0=Math.max(columns[0],t-.0006),t1=Math.min(columns.at(-1),t+.0006);
  const z0=Math.max(rows[0],z-.0007),z1=Math.min(rows.at(-1),z+.0007);
  const a=surface(z,t0),b=surface(z,t1),c=surface(z0,t),d=surface(z1,t);
  const n=crossOf(b.map((v,i)=>v-a[i]),d.map((v,i)=>v-c[i]),sign);
  normals.push(edgeNormal?.(z,t)??n);
 }
 for(let j=0;j<rows.length-1;j++)for(let i=0;i<last-1;i++){
  const a=j*last+i,b=a+1,c=b+last,d=a+last,ns=[normals[a],normals[b],normals[c],normals[d]];
  const v=material((rows[j]+rows[j+1])*.5,(columns[i]+columns[i+1])*.5);
  const c0=v.c??'#edeaec';
  const u0=(columns[i]-columns[0])/(columns.at(-1)-columns[0]),u1=(columns[i+1]-columns[0])/(columns.at(-1)-columns[0]);
  const uvBand=v.uvBand??0,z0=uvBand+(1-uvBand)*(rows[j]-rows[0])/(rows.at(-1)-rows[0]),z1=uvBand+(1-uvBand)*(rows[j+1]-rows[0])/(rows.at(-1)-rows[0]);
  m.quad(nodes[a],nodes[b],nodes[c],nodes[d],c0,{...v,normals:ns,shade:v.shade??.93,uv:[[u0,z0],[u1,z0],[u1,z1],[u0,z1]]});
 }
}
function roundedWheel(m,x,z,s,close){
 const n=close?22:12;
 // Cross-section from inboard bead to outboard bead, the rubber shoulder and sidewall stay round.
 const section=[[-.126,.229],[-.133,.287],[-.125,.314],[-.092,.333],[-.047,.342],[.052,.342],[.089,.334],[.119,.316],[.135,.279],[.138,.228]];
 const rings=close?section:section.filter((_,i)=>[0,2,4,5,7,9].includes(i));
 const point=(a,ring)=>{
  const [w,r]=rings[ring];
  return [x+w*s,WHEEL_CENTER+Math.cos(a)*r,z+Math.sin(a)*r];
 };
 for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){
  const a=j*2*Math.PI/n,b=(j+1)*2*Math.PI/n;
  const pts=[point(a,k),point(b,k),point(b,k+1),point(a,k+1)];
  const dir=Math.sin(((k+.5)/(rings.length-1)-.5)*Math.PI);
  const make=v=>unit(s*dir,.75*Math.cos(v),.75*Math.sin(v));
  m.quad(...pts,rings[k][1]===.342&&rings[k+1][1]===.342?'#24282d':'#262a2f',{em:.095,kind:5.42,normals:[make(a),make(b),make(b),make(a)]});
 }
 const rim=(r,a,d)=>[x+s*d,WHEEL_CENTER+Math.cos(a)*r,z+Math.sin(a)*r];
 for(let j=0;j<n;j++){
  const a=j*2*Math.PI/n,b=(j+1)*2*Math.PI/n;
  const out=(r,d)=>[rim(r,a,d),rim(r,b,d)];
  const [A,B]=out(.230,.139),[C,D]=out(.199,.128),[E,F]=out(.177,.121),[G,H]=out(.059,.116);
  const orient={...ALLOY,normals:[[s,0,0]]};
  m.quad(A,B,D,C,'#565c64',orient);
  m.quad(C,D,F,E,'#b5bdc1',orient);
  m.quad(E,F,H,G,'#373d43',{kind:5.42});
  m.quad(G,H,rim(0,0,.122),rim(0,0,.122),'#8a929b',orient);
 }
 if(close){
  const rotor=.132,face=.139;
  for(let k=0;k<12;k++){
   const a=k*Math.PI/6,b=a+.095;
   m.quad(rim(rotor,a,face),rim(rotor,b,face),rim(rotor-.016,b,face),rim(rotor-.016,a,face),'#30363e',{kind:5.42,normals:[[s,0,0]]});
  }
  for(let k=0;k<6;k++){
   const a=k*Math.PI/3,b=a+Math.PI/3;
   m.quad(rim(.039,a,.148),rim(.039,b,.148),rim(0,a,.152),rim(0,a,.152),'#a9b6c1',{kind:5.23,normals:[[s,0,0]]});
  }
  for(let k=0;k<5;k++){
   const a=k*Math.PI*2/5,b=.14;
   m.quad(rim(.027,a-b,.156),rim(.034,a-b,.156),rim(.034,a+b,.156),rim(.027,a+b,.156),'#5d626a',{kind:5.23,normals:[[s,0,0]]});
  }
 }
 const spoke=(r,angle,offset,x0)=>[x+s*x0,WHEEL_CENTER+Math.cos(angle)*r-Math.sin(angle)*offset,z+Math.sin(angle)*r+Math.cos(angle)*offset];
 for(let i=0;i<(close?8:5);i++){
  const a=i*2*Math.PI/(close?8:5);
  const path=[spoke(.046,a,-.016,.135),spoke(.177,a+.075,-.010,.144),spoke(.179,a+.075,.011,.144),spoke(.046,a,.016,.135)];
  m.quad(...path,'#919ca8',{...ALLOY,normals:[[s,0,0]]});
 }
}
function carBody(van,close,taxi,hazards,hatch=false){
 const m=new Mesh(),type=vehicleType(van,taxi),v=hatch?CENTER_HATCH:CAR_SECTIONS[type],dimensions=hatch?CENTER_HATCH_DIMENSIONS:VEHICLE_DIMENSIONS[type];
 const Z=dimensions.length*.5,paint='#edeae5',curve=autoCurve(v.body),archRadius=.406;
 const wheelT=dimensions.axles.map(z=>z/Z);
 const special=v.body.map(k=>k[0]);
 for(const z of wheelT)for(const a of (close?[-1,-.97,-.88,-.7,-.46,0,.46,.7,.88,.97,1]:[-1,-.86,-.55,0,.55,.86,1]))special.push(z+a*archRadius/Z);
 const shellZ=sampleGrid(-1,1,close?31:9,special),ss=sampleGrid(0,1,close?5:3,[.18,.86]);
 const bodyCoat={...COAT_PAINT,...(hatch?{kind:5.075,em:.067}:{}),c:paint};
 const wrap=(z,u)=>z*Z-Math.sign(z)*.124*Math.abs(z)**7*Math.abs(u)**3;
 const shoulderNormal=(z,s)=>unit(s*.80,.60,z**7*.39);
 const apron=(z,s,ev)=>{
  const [width,bottom,shoulder]=curve(z);
  let floor=bottom;
  for(const a of wheelT){
   const r=(z-a)*Z/archRadius;
   if(Math.abs(r)<1)floor=Math.max(floor,bottom+(WHEEL_CENTER+.408-bottom)*Math.sqrt(Math.max(0,1-r*r)));
  }
  const y=mixAuto(floor,shoulder,ev),t=(y-bottom)/(shoulder-bottom);
  const sideWidth=width*(.945+.064*Math.sin(t*Math.PI*.74)-.055*t**8);
  return [s*sideWidth,y,wrap(z,s*.95)];
 };
 const top=(z,u)=>{
  const [width,,shoulder,crown]=curve(z);
  const sideWidth=width*(.89+.064*Math.sin(Math.PI*.74));
  const y=shoulder+crown*(1-u*u);
  return [sideWidth*u,y,wrap(z,Math.sign(u)*.95*Math.abs(u))];
 };
 // The cap follows the exact side and bonnet edges, including the tucked corners.
 const cap=(direction,h,t)=>{
  const side=apron(direction,1,h),edge=top(direction,1),a=top(direction,t);
  return [side[0]*t,side[1]+(a[1]-edge[1])*h,a[2]+direction*(.054-.024*h)*Math.sin(h*Math.PI)*(1-t**4)];
 };
 if(hazards){
  for(const d of [-1,1])for(const s of [-1,1]){
   const lamp=(u,h)=>{
    const p=u<=1?cap(d,h,u*s):apron(d*(2-u),s,h);
    p[0]+=s*.023;p[2]+=d*.025;return p;
   };
   const nodes=[.81,.89,.96,1,1.052,1.08];
   for(let i=1;i<nodes.length;i++){
    const a=nodes[i-1],b=nodes[i],n=unit(s*.64,0,d);
    m.quad(lamp(a,.60),lamp(b,.60),lamp(b,.705),lamp(a,.705),'#ffb041',{kind:8,em:2.2,normals:[n]});
   }
  }
  return m;
 }
 for(const s of [-1,1])autoPatch(m,shellZ,ss,(z,t)=>apron(z,s,t),()=>bodyCoat,s,(z,t)=>t===1?shoulderNormal(z,s):null);
 const hoodU=sampleGrid(-1,1,close?10:4);
 autoPatch(m,shellZ,hoodU,top,()=>bodyCoat,-1,(z,t)=>Math.abs(t)===1?shoulderNormal(z,Math.sign(t)):null);
 for(const direction of [-1,1]){
  autoPatch(m,ss,hoodU,(h,t)=>cap(direction,h,t),h=>h<.16?{c:'#343a40',kind:5.42,em:.12}:bodyCoat,direction);
 }
 const cab=v.cab,roofEnd=dimensions.height-CAR_RIDE_HEIGHT-cab.crown;
 // Four surfaces meet at identical vertices. The glass leans in to a broad,
 // almost flat roof instead of stretching into a body-coloured dome.
 const rail=(q,h,s)=>{
  const z0=mixAuto(...cab.base,q),z1=mixAuto(...cab.roof,q);
  const baseWidth=mixAuto(...cab.feet,q),roofWidth=mixAuto(...cab.eaves,q);
  const rim=Math.max(0,(h-.86)/.14);
  const x=baseWidth+(roofWidth-baseWidth)*h+Math.sin(Math.PI*h)*.016+.020*(h-rim**2);
  const y0=top(z0/Z,s*.83)[1]-.017;
  const y1=roofEnd-.046*(2*q-1)**4-(q>.6?(q-.6)*.035:0);
  return [s*x,mixAuto(y0,y1,h),mixAuto(z0,z1,h)];
 };
 const endGlass=(end,h,t)=>{
  const a=rail(end,h,1),u=1-t*t;
  const base=top(cab.base[end]/Z,t)[1]-top(cab.base[end]/Z,.83)[1];
  return [a[0]*t,a[1]+u*(cab.crown*h+base*(1-h)),a[2]+(end?1:-1)*u*cab.rake*Math.sin(Math.PI*h)];
 };
 const cPillar=van?.061:taxi?.082:.107,cTrim=cPillar+.033;
 const qGrid=sampleGrid(0,1,close?9:4,[cPillar,cTrim,...cab.pillar,.885,.939]);
 const heightGrid=sampleGrid(0,1,close?5:2,[.105,.155,.84,.905,.958]);
 const across=sampleGrid(-1,1,close?10:4,[-.938,-.869,.869,.938]);
 const black={c:'#34424e',kind:5.42,em:.09};
 const screen={...WINDOW,c:'#77878f',em:.09},rearScreen={...WINDOW,tile:59,uvBand:.42,c:'#586d79',em:.07};
 const eave=s=>unit(s*.56,.83,0);
 for(const s of [-1,1]){
  autoPatch(m,qGrid,heightGrid,(q,h)=>rail(q,h,s),(q,h)=>{
   if(h>.958||q<cPillar||q>.939)return bodyCoat;
   if(h<.155||h>.905||q<cTrim||q>.885||q>cab.pillar[0]&&q<cab.pillar[1])return black;
   return {...WINDOW,c:q>.70?'#657889':'#53677b'};
  },s,(_,h)=>h===1?eave(s):null);
 }
 autoPatch(m,qGrid,across,(q,t)=>{
  const a=rail(q,1,1);
  return [a[0]*t,a[1]+cab.crown*(1-t*t),a[2]];
 },()=>bodyCoat,-1,(_,t)=>Math.abs(t)===1?eave(Math.sign(t)):null);
 for(const end of [0,1]){
  autoPatch(m,heightGrid,across,(h,t)=>endGlass(end,h,t),(h,t)=>{
   if(Math.abs(t)>.938||h>.958||h<.105)return bodyCoat;
   if(Math.abs(t)>.869||h>.905||h<.155)return black;
   return end?screen:rearScreen;
  },end?1:-1);
 }
 const underWidth=dimensions.width*.37;
 m.box(-underWidth,.234,-Z+.26,2*underWidth,.095,dimensions.length-.52,'#30353c',{kind:5.42});
 for(const s of [-1,1]){
  for(const z of dimensions.axles)roundedWheel(m,s*dimensions.track*.5,z,s,close);
  for(const center of wheelT){
   const points=shellZ.filter(z=>Math.abs(z-center)*Z<archRadius+.012);
   const well={kind:5.42,em:.035,normals:[[s,0,0]]};
   for(let k=1;k<points.length;k++){
    const a=apron(points[k-1],s,0),b=apron(points[k],s,0);
    const inner=p=>[p[0]-s*.275,p[1]-.016,p[2]],base=p=>[p[0]-s*.275,.255,p[2]];
    m.quad(a,b,inner(b),inner(a),'#292e33',well);
    m.quad(inner(a),inner(b),base(b),base(a),'#272b30',well);
   }
  }
  if(close){
   // Body-coloured wheel opening lips follow the actual cut instead of
   // covering the tyres with an unbroken side panel.
   for(const z of wheelT){
    for(let k=0;k<22;k++){
     const q=u=>z+Math.cos(u)*archRadius/Z;
     const a=q((k+.1)*Math.PI/22),b=q((k+1.1)*Math.PI/22);
     const arc=(t,h)=>{const p=apron(t,s,h);p[0]+=s*.008;return p};
     m.quad(arc(a,0),arc(b,0),arc(b,.058),arc(a,.058),'#c5c2bf',{...COAT_PAINT,normals:[[s,0,0]]});
    }
   }
   const seam=(z,t)=>{const q=apron(z,s,t);q[0]+=s*.014;return q};
   for(const z of v.doors){
    const low=z<-.46||z>.48?.30:.09,upper=.984;
    for(let k=0;k<8;k++){
     const a=mixAuto(low,upper,k/8),b=mixAuto(low,upper,(k+1)/8);
     m.quad(seam(z-.0019,a),seam(z+.0019,a),seam(z+.0019,b),seam(z-.0019,b),'#373e46',{kind:5.42,em:.12,normals:[[s,0,0]]});
    }
   }
   for(const z of v.handles){
    const p=apron(z,s,.825);
    oval(m,p[0]+s*.013,p[1],p[2],.015,.019,.079,'#bec8cb',{rows:3,sides:10,kind:5.23,em:.11});
   }
   const edge=sampleGrid(v.doors[0],v.doors.at(-1),12,v.doors);
   for(let i=1;i<edge.length;i++)m.quad(seam(edge[i-1],.958),seam(edge[i],.958),seam(edge[i],.974),seam(edge[i-1],.974),
    '#b1aaa4',{...COAT_PAINT,em:.05,normals:[unit(s,.10,0)]});
   const [mx,my,mz]=rail(.86,.055,s);
   oval(m,mx+s*.047,my+.016,mz,.098,.043,.076,'#566271',{rows:4,sides:10,kind:5.42});
   oval(m,mx+s*.109,my+.044,mz+.021,.097,.040,.073,paint,{rows:5,sides:13,kind:5,em:.095});
  }
  for(const direction of [-1,1]){
   const line=direction>0?[[.43,.82,.057],[.58,.845,.106],[.79,.86,.12],[.94,.86,.113],[1,.865,.105],[1.045,.873,.091],[1.10,.883,.064],[1.16,.898,.026]]:
    van||taxi?[[.77,.83,.133],[.89,.835,.14],[1,.84,.13],[1.034,.845,.11],[1.075,.865,.08],[1.11,.88,.038]]:
    [[.36,.80,.056],[.47,.81,.083],[.66,.82,.112],[.88,.832,.117],[1,.854,.111],[1.046,.863,.092],[1.094,.877,.064],[1.14,.89,.025]];
   const lens=([u,height,thickness],f,offset)=>{
    const h=height+thickness*f;
    const p=u<=1?cap(direction,h,u*s):apron(direction*(2-u),s,h);
    p[0]+=s*offset*Math.min(1,u);p[2]+=direction*offset*Math.min(1,2-u);
    return p;
   };
   for(let j=0;j<line.length-1;j++){
    const a=line[j],b=line[j+1],corner=a[0]>=.95,n=unit(s*(corner?.85:.23),0,direction*(corner?.42:1));
    m.quad(lens(a,-1,.027),lens(b,-1,.027),lens(b,1,.027),lens(a,1,.027),direction>0?'#94a3ae':'#6a2531',{kind:8,em:.18,normals:[n]});
    m.quad(lens(a,.10,.037),lens(b,.10,.037),lens(b,.42,.037),lens(a,.42,.037),direction>0?'#f1f8ff':'#ee4d56',{kind:8,em:direction>0?1.47:1.42,normals:[n]});
    if(close&&direction>0)for(const height of [-.43,.65]){
     m.quad(lens(a,height,.035),lens(b,height,.035),lens(b,height+.13,.035),lens(a,height+.13,.035),
      height<0?'#98a8b4':'#cad5d9',{kind:5.23,em:.36,normals:[n]});
    }
    if(close&&direction<0)m.quad(lens(a,-.6,.035),lens(b,-.6,.035),lens(b,-.38,.035),lens(a,-.38,.035),
     '#e49991',{kind:8,em:.38,normals:[n]});
   }
  }
 }
 const panel=(d,lower,upper,bottomWidth,topWidth,ink,material,depth=.028,center=0)=>{
  const n=close?8:4;
  const at=(t,h)=>{const p=cap(d,h,center+t*mixAuto(bottomWidth,topWidth,(h-lower)/(upper-lower)));p[2]+=d*depth;return p};
  for(let i=0;i<n;i++){
   const a=i*2/n-1,b=a+2/n;
   m.quad(at(a,lower),at(b,lower),at(b,upper),at(a,upper),ink,{...material,normals:[[0,0,d]]});
  }
 };
 const fascia={kind:5.42,em:.065};
 panel(1,.19,van?.64:.52,.68,.61,'#29313a',fascia);
 panel(1,.67,.746,.52,.54,'#343d45',fascia,.033);
 panel(-1,.125,.271,.77,.82,'#353942',fascia);
 if(close){
  for(const h of (van?[.30,.39,.48,.57]:[.27,.35,.43]))panel(1,h,h+.017,.60-h*.08,.60-h*.08,'#65727b',ALLOY,.039);
  panel(-1,.752,.773,.44,.44,'#81868b',ALLOY,.032); // Trunk release trim
  if(!van&&!taxi&&!hatch){
   const ts=sampleGrid(-.76,.76,14);
   for(let i=1;i<ts.length;i++){
    const line=(t,offset)=>{const p=top(-.947+offset+.018*t*t,t);p[1]+=.009;return p};
    m.quad(line(ts[i-1],0),line(ts[i],0),line(ts[i],.0034),line(ts[i-1],.0034),'#726e6b',{...COAT_PAINT,em:.04,normals:[[0,1,0]]});
   }
  }
  for(const s of [-1,1])panel(-1,.28,.322,.075,.086,'#a8444a',{kind:8,em:.18},.036,s*.79);
 }
 for(const d of [-1,1]){
  const h=d>0?.377:.531;
  const [,y,p]=cap(d,h,0),z=p+d*.021;
  const flat=(x,w,lo,hi,depth,ink,em)=>{
   const f=z+d*depth;m.quad([x,y+lo,f],[x+w,y+lo,f],[x+w,y+hi,f],[x,y+hi,f],ink,{em,normals:[[0,0,d]]});
  };
  m.box(-.182,y-.060,z-.006,.364,.12,.012,'#424850',{...fascia,normals:[[0,0,d]]});
  flat(-.165,.330,-.049,.049,.010,'#e2e3d3',.24);
  if(close){
   const face=z+d*.014,back=d<0;
   const L=back?.148:-.148,R=-L;
   m.quad([L,y+.043,face],[R,y+.043,face],[R,y-.045,face],[L,y-.045,face],'#f2f3dd',
    {tile:59,em:.37,normals:[[0,0,d]],uv:[[0,0],[1,0],[1,.38],[0,.38]]});
  }
 }
 if(hatch){
  // Short overhang and a roof spoiler separate the hatch from the sedan.
  m.box(-.587,roofEnd-.018,-1.64,1.174,.055,.22,paint,{...bodyCoat});
  m.box(-.405,roofEnd-.021,-1.654,.81,.019,.021,'#ad5154',{kind:8,em:.81});
  m.box(-.541,.325,-Z+.03,.088,.061,.061,'#65676a',{kind:5.23});
 }
 if(taxi){
  const lamp=roofEnd+cab.crown;
  oval(m,0,lamp+.035,-.10,.210,.072,.112,'#fff2b9',{rows:6,sides:16,kind:8,em:1.85});
  if(close)for(const s of [-1,1]){
   const zip=apron(-.10,s,.40);
   m.wallX(zip[0]+s*.010,zip[2]-.24,zip[1]-.068,.48,.193,49,.70,0,s>0);
  }
 }
 return m;
}
export const centerHatchMesh=(close,hazards=false)=>carBody(false,close,false,hazards,true);
export const carMesh=(van=false,close=true,taxi=false)=>carBody(van,close,taxi,false);
export function promoTruckMesh(close=true){
 const m=carMesh(true,close),d=m.data;
 for(let i=0;i<d.length;i+=VERTEX_FLOATS)if(d[i+9]===5){
  d[i+4]*=.42;d[i+5]*=.73;
 }
 const paint={kind:5,em:.22},bezel={kind:5.23,em:.24};
 coachPanel(m,[0,1.790,-1.03],[1.91,1.84,3.17],[.103,.102,.125],'#db407f',paint,close?4:2);
 const uv=[[0,0],[1,0],[1,.484],[0,.484]],panel={tile:41,em:1.23,kind:3,uv};
 for(const side of [-1,1]){
  coachPanel(m,[side*.94,1.92,-1.06],[.066,1.42,2.99],[.030,.067,.077],'#8b225e',bezel,2);
  const x=side*.979,a=-1.06-side*1.42,b=-1.06+side*1.42;
  m.quad([x,2.56,a],[x,2.56,b],[x,1.28,b],[x,1.28,a],'#fff0fa',panel);
  coachPanel(m,[side*.923,1.18,-1.08],[.054,.064,2.86],[.023,.02,.070],'#ffe6c4',{kind:8,em:.65},2);
 }
 m.quad([-.80,2.49,-2.622],[.80,2.49,-2.622],[.80,1.33,-2.622],[-.80,1.33,-2.622],'#fff0fa',panel);
 for(const side of [-1,1]){
  coachPanel(m,[side*.49,2.775,-.19],[.34,.15,.38],[.054,.055,.066],'#413244',bezel,2);
  oval(m,side*.49,2.778,.003,.105,.052,.030,'#a39aa5',{rows:4,sides:12,kind:5.23});
 }
 return m;
}
export const carHazardMesh=(van,taxi)=>carBody(van,false,taxi,true);
export function damagedCarMesh(source,van,level,taxi=false,cargo=false,hatch=false){
 const m=new Mesh(),data=m.data=source.slice(),length=(hatch?CENTER_HATCH_DIMENSIONS:VEHICLE_DIMENSIONS[vehicleType(van,taxi)]).length*.5,force=level/3;
 for(let i=0;i<data.length;i+=VERTEX_FLOATS){
  const x=data[i],y=data[i+1],z=data[i+2],kind=data[i+9];
  const end=Math.max(0,(Math.abs(z)/length-.48)/.52),fold=.5+.5*Math.cos(z*10+x*17);
  const chest=Math.max(0,1-Math.abs(y-.62)*2.65),door=Math.max(0,1-Math.abs(z+.22)*1.18)*chest;
  const paint=kind===5||kind===5.075||kind===5.42||kind===8||kind===5.23;
  if(paint&&y>.35){
   const outer=Math.min(1,Math.abs(x)/.83);
   data[i]=x*(1-force*(door*.10+end*chest*.035)*(.70+fold*.30));
   data[i+1]=y+force*end*(.24*fold+.035)*chest*(1-outer*.52)-door*force*.035;
   data[i+2]=z*(1-force*end*(.06+.025*fold));
   const scorch=1-force*(door*.29+end*(.26+.20*fold));
   for(let c=3;c<=5;c++)data[i+c]*=scorch;
   if(kind===8&&level===3&&y<1.2)data[i+8]*=.27;
  }else if(kind===6&&level>=2){
   const crease=Math.min(1,Math.abs(x*.68+z*.19+.11)*20);
   data[i+1]=y-force*.085;
   for(let c=3;c<=5;c++)data[i+c]=data[i+c]*(.57+.43*crease)+(.055*(1-crease));
  }
  if(cargo&&y>=.96&&z<.36){
   // The fire appliance has taller shutters and trim than the ordinary van.
   // Warp each overlaid piece with its backing panel so they buckle together.
   const t=Math.max(0,1-Math.abs(y-1.48)*1.47)*Math.max(0,1-Math.abs(z+.89)*.49);
   const fold=.52+.48*Math.cos(z*5.4+y*11.3);
   const punch=t*force*(.7+.3*fold);
   data[i]*=1-punch*.18;data[i+1]-=punch*.095;data[i+2]+=punch*.15*Math.sin(z*4+y*3);
   for(let c=3;c<=5;c++)data[i+c]*=1-.53*punch;
  }
 }
 return m;
}
export function carDamageParticleMesh(kind){
 const m=new Mesh();
 if(kind==='spark'){
  const ink={kind:8,em:2.05};
  m.box(-.022,-.027,-.065,.044,.054,.13,'#ffbc54',ink);
  m.box(-.013,-.018,-.125,.026,.039,.134,'#ff8150',{kind:8,em:1.22});
 }else if(kind==='shard'){
  m.box(-.16,-.030,-.11,.33,.065,.24,'#a1a5ae',{kind:5,em:.13});
  m.box(-.11,.024,-.05,.17,.018,.11,'#404a55',{kind:5.42,em:.13});
 }else{
  const [tile,w,h,ink]=({fire:[60,.83,1.10,'#ffffff'],core:[60,.54,.74,'#fffac3'],
   smoke:[61,1.11,.99,'#ffffff'],blast:[62,1.29,1.16,'#ffffff'],water:[63,.62,.24,'#ffffff'],flare:[62,.62,.57,'#fc4658']})[kind];
  m.quad([-w,h,0],[w,h,0],[w,-h,0],[-w,-h,0],ink,{tile,kind:10,em:1});
 }
 return m;
}
// Round the transitions between flat panels with consistent shared edge normals.
function coachPanel(m,center,size,radius,c,opts={},detail=2){
 const half=size.map(v=>v*.5),r=half.map((v,i)=>Math.min(v,radius[i]??radius[0])),core=half.map((v,i)=>v-r[i]);
 const grid=half.map((h,i)=>[...Array.from({length:detail+1},(_,j)=>-h+r[i]*j/detail),
  ...Array.from({length:detail+1},(_,j)=>core[i]+r[i]*j/detail)].filter((v,j,a)=>!j||v-a[j-1]>1e-6));
 for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
  const u=(axis+1)%3,v=(axis+2)%3,A=grid[u],B=grid[v];
  const vertices=A.map(a=>B.map(b=>{
   const p=[];p[axis]=sign*half[axis];p[u]=a;p[v]=b;
   const foot=p.map((k,i)=>autoClamp(k,-core[i],core[i]));
   const delta=unit(...p.map((k,i)=>(k-foot[i])/r[i]));
   return [center.map((k,i)=>k+foot[i]+delta[i]*r[i]),unit(...delta.map((k,i)=>k/r[i]))];
  }));
  for(let i=0;i<A.length-1;i++)for(let j=0;j<B.length-1;j++){
   const a=vertices[i][j],b=vertices[i+1][j],d=vertices[i][j+1],e=vertices[i+1][j+1];
   const face=sign<0?[a,d,e,b]:[a,b,e,d];
   m.quad(...face.map(n=>n[0]),c,{...opts,normals:face.map(n=>n[1])});
  }
 }
}
// Loft measured-width coach sections. Unlike a cuboid with trim, the shell
// has a crowned roof, rounded shoulders and quarter panels that taper at both ends.
function responseCoach(m,medical,close,color,coat,openRear=false){
 const keys=medical?[
  [-2.60,.75,1.24,1.96],[-2.55,.88,1.17,2.08],[-2.40,.943,1.14,2.178],
  [-1.98,.960,1.11,2.23],[-.63,.953,1.11,2.25],[.46,.937,1.14,2.22],
  [.82,.883,1.20,2.13],[1.03,.750,1.32,1.94],
 ]:[
  [-2.61,.78,1.12,1.99],[-2.55,.900,1.04,2.09],[-2.34,.972,1.005,2.157],
  [-1.92,.981,1.005,2.188],[-.8,.98,1.005,2.187],[.09,.958,1.024,2.164],
  [.29,.905,1.07,2.104],[.38,.781,1.18,1.982],
 ];
 const profile=autoCurve(keys),start=keys[0][0],end=keys.at(-1)[0];
 const span=sampleGrid(start,end,close?24:9,keys.map(a=>a[0])),ring=sampleGrid(0,2*Math.PI,close?40:24,[Math.PI/2,Math.PI,Math.PI*1.5]);
 const point=(z,t)=>{
  const [width,bottom,roof]=profile(z),c=Math.cos(t),s=Math.sin(t);
  const side=Math.sign(c)*Math.abs(c)**.38,top=Math.sign(s)*Math.abs(s)**.56;
  return [width*side*(1-.045*Math.max(0,top)**3),(roof+bottom)*.5+(roof-bottom)*.5*top,z];
 };
 autoPatch(m,span,ring,point,()=>({...coat,c:color}));
 for(const [z,sign] of [[start,-1],[end,1]]){
  if(openRear&&sign===-1)continue;
  const [,bottom,roof]=profile(z),center=(roof+bottom)*.5;
  autoPatch(m,[0,.42,.72,1],ring,(q,t)=>{
   const v=point(z,t);
   return [v[0]*q,center+(v[1]-center)*q,z+sign*.040*(1-q*q)];
  },()=>({...coat,c:color}),-sign);
 }
}
function rearChevrons(m,z,y,w,h){
 const bands=8;
 for(let i=0;i<bands;i++){
  const a=i/bands*w,b=(i+1)/bands*w,middle=w*.5;
  const line=(x,dy)=>[x-middle,y+Math.min(.16,Math.abs(x-middle)*.32)+dy,z];
  m.quad(line(a,0),line(b,0),line(b,h),line(a,h),i%2?'#ffe189':'#bd2935',{em:.46,kind:5.12,normals:[[0,0,-1]]});
 }
}
export function emergencyVehicleMesh(role,close=true,exitDoor=false){
 const openRear=exitDoor===true;
 const fire=role==='fire',medical=role==='ambulance',riot=role==='riot',van=fire||medical||riot,m=carMesh(van,close);
 const data=m.data,detail=close?4:2;
 if(riot&&openRear){
  // Remove the underlying van's closed back above the tail step.
  let out=0;
  for(let i=0;i<data.length;i+=STRIDE*6){
   let z=-Infinity,y=-Infinity;
   for(let k=0;k<6;k++){z=Math.max(z,data[i+k*STRIDE+2]);y=Math.max(y,data[i+k*STRIDE+1])}
   if(z<-2.30&&y>.68&&data[i+12]<-.45)continue;
   for(let k=0;k<STRIDE*6;k++)data[out++]=data[i+k];
  }
  data.length=out;
 }
 for(let i=0;i<data.length;i+=VERTEX_FLOATS)if(data[i+9]===5){
  const y=data[i+1],f=(data[i+3]+data[i+4]+data[i+5])/3;
  const color=fire?[.84,.16,.145]:medical?[.96,.96,.91]:riot?(y<.83?[.17,.25,.39]:[.35,.46,.63]):y<.705?[.14,.19,.25]:[.98,1,1.01];
  for(let j=0;j<3;j++)data[i+3+j]=f*color[j];
 }
 const metal={kind:5.23,em:.13},paint={kind:5,em:.13},trim={kind:5.42,em:.11};
 if(fire){
  responseCoach(m,false,close,'#b3232b',paint);
  coachPanel(m,[0,2.157,-1.18],[1.34,.087,2.35],[.105,.041,.19],'#a6b0b5',metal,detail);
  coachPanel(m,[0,.54,2.39],[1.67,.22,.25],[.21,.10,.095],'#29343d',trim,detail);
  coachPanel(m,[0,.757,2.42],[1.10,.235,.09],[.13,.084,.042],'#24313e',trim,detail);
  for(let k=0;k<4;k++)coachPanel(m,[0,.69+k*.045,2.477],[.89,.016,.024],[.008,.007,.010],'#98a6ad',metal);
  coachPanel(m,[0,.47,-2.66],[.54,.105,.047],[.033,.029,.023],'#c9cebf',metal);
  rearChevrons(m,-2.686,.54,.67,.17);
  for(const side of [-1,1]){
   for(const z of [-1.82,-.60]){
    coachPanel(m,[side*.967,1.54,z],[.074,.755,1.042],[.034,.09,.10],'#929da2',metal,detail);
    for(let j=0;j<10;j++)m.box(side*1.007-.003,1.229+j*.066,z-.428,.008,.012,.856,'#505d64',metal);
    m.box(side*.998-.009,1.184,z-.11,.018,.035,.22,'#d1d8db',metal);
   }
   coachPanel(m,[side*.968,1.014,-1.12],[.046,.107,2.57],[.021,.043,.13],'#f2d7a2',{em:.47});
   coachPanel(m,[side*.67,2.23,-1.13],[.082,.08,2.38],[.037,.037,.09],'#b8c4c9',metal);
   for(const y of [1.12,1.36])oval(m,side*.70,y,-2.57,.10,.051,.032,y<1.2?'#fa8742':'#d13338',{rows:4,sides:10,kind:8,em:.58});
  }
  for(let k=0;k<8;k++)coachPanel(m,[0,2.253,-2.16+k*.292],[1.31,.047,.060],[.024,.021,.025],'#a7afb5',metal,1);
  coachPanel(m,[0,.46,-2.62],[1.67,.18,.25],[.13,.075,.11],'#bec4c7',metal,detail);
  coachPanel(m,[0,1.57,-2.660],[.98,.79,.094],[.10,.09,.043],'#394a55',metal,detail);
  coachPanel(m,[0,1.57,-2.709],[.86,.69,.052],[.08,.066,.024],'#7c8b93',metal,detail);
  for(let k=0;k<8;k++)m.box(-.35,1.297+k*.071,-2.739,.70,.011,.012,'#394550',metal);
  coachPanel(m,[0,1.29,-2.75],[.185,.042,.025],[.017,.019,.011],'#d5dfdf',metal);
  for(const side of [-1,1]){
   coachPanel(m,[side*.57,1.64,-2.676],[.046,.65,.071],[.021,.053,.031],'#b9b2a3',metal);
   coachPanel(m,[side*.62,2.010,-2.656],[.205,.084,.072],[.035,.031,.032],'#b82632',{em:.32,kind:8});
  }
 }
 if(medical){
  responseCoach(m,true,close,'#f2f1e7',paint);
  coachPanel(m,[0,1.85,-2.652],[1.39,.36,.087],[.13,.094,.036],'#314654',{kind:5.12,em:.13},detail);
  coachPanel(m,[0,1.84,-2.705],[.047,.43,.053],[.02,.04,.024],'#e5e5d8',paint);
  coachPanel(m,[0,1.30,-2.634],[.22,.072,.061],[.031,.023,.026],'#d6d8d2',metal);
  for(const side of [-1,1])coachPanel(m,[side*.705,.765,-2.65],[.195,.16,.085],[.054,.05,.037],'#cc3137',{kind:8,em:.58});
  for(const side of [-1,1]){
   coachPanel(m,[side*.91,1.042,-.47],[.051,.11,2.94],[.024,.041,.17],'#dd353e',{kind:5,em:.25});
   coachPanel(m,[side*.944,1.685,-1.71],[.057,.43,.71],[.02,.076,.081],'#283e4b',{kind:5.12,em:.11});
   coachPanel(m,[side*.952,1.51,-.65],[.043,.37,.39],[.016,.037,.037],'#e9f0ed',paint);
   m.box(side*.978-.003,1.358,-.689,.007,.29,.074,'#447b96',{em:.22});
   m.box(side*.98-.003,1.465,-.807,.007,.072,.32,'#447b96',{em:.22});
  }
  coachPanel(m,[0,1.05,-2.57],[1.56,.12,.08],[.07,.048,.036],'#d93240',{em:.38});
 }
 if(riot){
  responseCoach(m,true,close,'#344b6d',paint,openRear);
  if(openRear){
   // Rear compartment stays dark; the two door leaves open outward.
   m.box(-.74,.70,-2.04,1.48,1.27,.10,'#101a29',trim);
   m.box(-.76,.68,-2.77,1.52,.08,.62,'#8496aa',metal);
   for(const side of [-1,1]){
    const x=side*.78-.043;
    m.box(x,.75,-3.42,.086,1.19,.82,'#344b6d',paint);
    m.box(x-.004,1.36,-3.27,.094,.41,.47,'#9badbd',trim);
   }
  }
  for(const side of [-1,1]){
   coachPanel(m,[side*.957,1.234,-.94],[.056,.11,2.99],[.023,.04,.094],'#b2c7d8',metal,2);
   coachPanel(m,[side*.937,1.694,-1.03],[.075,.49,1.38],[.036,.062,.094],'#1a2b45',trim,2);
   for(let j=0;j<9;j++)m.box(side*.974-.007,1.46,-1.67+j*.158,.014,.46,.025,'#9da9bb',metal);
  }
  if(typeof exitDoor==='number'&&exitDoor){
   const side=exitDoor;
   m.box(side*.962-.026,.65,-1.8,.065,1.13,1.42,'#132135',trim);
   m.box(side*1.12-.055,.65,-2.38,.11,1.13,1.03,'#466184',paint);
   m.box(side*1.12-.064,1.36,-2.27,.13,.32,.70,'#9badbd',metal);
   m.box(side*1.06-.15,.62,-1.8,.30,.07,1.42,'#a0b2c4',metal);
  }
  coachPanel(m,[0,.55,-2.625],[1.66,.14,.19],[.086,.051,.080],'#253447',trim,2);
 }
 const [top,front]=fire?[1.945,.53]:medical||riot?[2.236,.06]:[1.374,-.04];
 coachPanel(m,[0,top+.074,front],[fire?1.20:1.06,.15,.263],[.095,.069,.088],'#2c3e4a',trim,detail);
 coachPanel(m,[0,top+.112,front],[fire?1.12:1.00,.118,.228],[.085,.055,.081],fire?'#8c242a':'#9c2a30',{em:.30,kind:5.12},detail);
 if(role==='police'){
  for(const side of [-1,1]){
   coachPanel(m,[side*.896,.730,-.07],[.033,.055,1.05],[.014,.026,.10],'#c8d7dd',metal);
   oval(m,side*.925,.661,.36,.020,.072,.065,'#a6acb1',{sides:12,rows:5,kind:5.23,em:.12});
   oval(m,side*.938,.661,.36,.008,.044,.043,'#bec2b4',{sides:10,rows:4,kind:5.23,em:.16});
  }
  coachPanel(m,[0,.629,2.257],[.92,.14,.08],[.115,.06,.035],'#202c37',trim);
  coachPanel(m,[0,.549,2.286],[.37,.093,.046],[.025,.023,.02],'#dbe4e2',metal);
  coachPanel(m,[0,.472,-2.28],[.44,.126,.078],[.038,.029,.035],'#dfe8e8',metal);
 }
 return m;
}
export function emergencyBeaconMesh(role){
 const m=new Mesh(),fire=role==='fire',medical=role==='ambulance'||role==='riot',y=fire?2.092:medical?2.383:1.521,z=fire?.53:medical?.06:-.04;
 for(const s of [-1,1])oval(m,s*.39,y,z,.143,.064,.109,'#ff3547',{rows:4,sides:12,kind:8,em:2.6});
 if(fire||medical)for(const s of [-1,1])oval(m,s*.70,fire?2.15:2.04,fire?-2.53:-2.33,.108,.060,.090,'#fa3d47',{rows:4,sides:10,kind:8,em:2.35});
 return m;
}
export function roadBarricadeMesh(){
 const m=new Mesh(),metal={kind:5.23,em:.12};
 for(const x of [-1.01,1.01]){
  m.box(x-.18,.003,-.234,.36,.084,.468,'#373e47',metal);
  m.box(x-.04,.084,-.055,.08,.77,.11,'#9da7a9',metal);
 }
 for(const y of [.45,.73]){
  m.box(-1.23,y,-.082,2.46,.137,.164,'#d8d8cb',{em:.29});
  for(const sign of [-1,1])for(let j=0;j<7;j++){
   const x=-1.205+j*.35,z=sign*.083;
   m.quad([x+.083,y+.131,z],[x+.243,y+.131,z],[x+.161,y+.005,z],[x+.001,y+.005,z],'#e94e39',{em:.64});
  }
 }
 for(const x of [-1.03,1.03])oval(m,x,.96,0,.094,.085,.080,'#ff9250',{em:1.16,kind:8,rows:4,sides:8});
 return m;
}
const UNIFORMS={
 police:{...LOOKS[1],top:'#263852',trim:'#415a73',pants:'#263449',shoe:'#242932',cut:'suit',build:1.04,hairline:'short'},
 riot:{...LOOKS[1],top:'#17253d',trim:'#556e87',pants:'#202a3b',shoe:'#1f2632',cut:'coat',build:1.09,hairline:'short'},
 fire:{...LOOKS[5],top:'#b66335',trim:'#7f4734',fiber:54,pants:'#925135',shoe:'#373138',cut:'coat',build:1.08,hairline:'short'},
 ambulance:{...LOOKS[4],top:'#c5d6d2',trim:'#54898e',pants:'#365368',shoe:'#38434b',cut:'coat',build:.96,hairline:'tail'},
};
export function emergencyCrewMesh(role,close=true){
 const l=UNIFORMS[role],fire=role==='fire',medical=role==='ambulance',m=pedestrianMesh(close?true:'mid',medical?4:1,l);
 const sides=close?26:16,rows=close?8:5;
 const gear=(x,y,z,rx,ry,rz,c,ink={})=>oval(m,x,y,z,rx,ry,rz,c,{sides,rows,kind:.31,em:.14,...ink});
 const weave={kind:.31,tile:close?54:0,em:.19,detail:close},helmet=fire?'#e3b950':'#25394f';
 if(!medical){
  const visor=fire?'#52616b':'#242e3c';
  tailored(m,[
   [1.587,fire?.132:.111,.108,0,-.008],[1.621,fire?.141:.121,.124,0,-.009],
   [1.65,fire?.135:.126,.125,0,-.006],[1.683,fire?.125:.113,.112,0,-.013],
   [1.716,fire?.100:.082,.092,0,-.019],[fire?1.754:1.728,.049,.055,0,-.015],
   [fire?1.765:1.737,.003,.007,0,-.015],
  ],sides,helmet,{kind:5.23,em:.18,detail:close});
  gear(0,fire?1.616:1.627,.084,fire?.132:.109,.017,fire?.137:.103,visor,{kind:5.12});
  if(fire){
   gear(0,1.668,.131,.114,.037,.032,'#687e89',{kind:5.12,em:.24});
   gear(0,1.717,.07,.034,.025,.049,'#f5d37d',{kind:5.23});
   for(const side of [-1,1]){
    gear(side*.119,1.544,-.023,.035,.080,.063,'#7a4850');
    ribbon(m,[side*.104,1.578,.066],[side*.063,1.417,.076],.010,'#594950',{kind:.31});
   }
  }else gear(0,1.674,.113,.028,.024,.015,'#c3b38b',{kind:5.23});
 }
 const stripe=fire?'#e4d579':medical?'#57989c':'#6f8aa2';
 // These bands use the body part IDs so they bend with sleeves and knees.
 for(const y of (fire?[.946,1.104]:medical?[1.050]:[1.128])){
  const rx=(y>.98?.207:.183)*l.build,rz=y>.98?.150:.137;
  tailored(m,[[y,rx,rz],[y+.027,rx+.006,rz+.002]],close?20:12,stripe,{...weave,detail:false,em:fire?.42:.18});
 }
 for(const side of [-1,1]){
  if(fire||medical){
   tailored(m,[[.877,.060,.055,side*.242*l.build,.016],[.905,.063,.058,side*.245*l.build,.015]],
    close?14:10,stripe,{...weave,kind:.38,detail:false});
   if(fire)tailored(m,[[.315,.076,.080,side*.110*l.build,-.017],[.343,.077,.089,side*.111*l.build,-.013]],
    close?14:10,stripe,{...weave,kind:.403,detail:false});
  }
  if(close){
   ribbon(m,[side*.165*l.build,1.246,.069],[side*.194*l.build,1.16,.115],.012,'#9eabb4',{kind:.31});
   ribbon(m,[side*.037,1.091,.154],[side*.130*l.build,1.075,.131],.011,l.trim,{kind:.31});
  }
 }
 gear(.092,1.157,.141,.028,.030,.010,fire?'#58545b':medical?'#3d8791':'#b5ac8b',{kind:5.23,sides:10,rows:5});
 if(role==='riot'){
  gear(0,1.556,.094,.103,.056,.055,'#8499ac',{kind:5.12,em:.30});
  for(const side of [-1,1]){
   gear(side*.105,1.168,.117,.060,.118,.061,'#283747');
   gear(side*.111,.464,.061,.069,.086,.072,'#283747');
  }
 }
 if(fire){
  gear(0,1.083,-.180,.140,.200,.082,'#56535a');
  gear(0,1.065,-.257,.078,.213,.081,'#a6967b',{kind:5.23});
  gear(0,1.269,-.251,.046,.045,.043,'#4a4f5a',{kind:5.42});
  for(const side of [-1,1])ribbon(m,[side*.121,1.280,.074],[side*.135,.948,.119],.027,'#52434a',{kind:.31});
 }else if(medical){
  ribbon(m,[-.127,1.268,.084],[.154,.944,.127],.023,'#536a72',{kind:.31});
  gear(.186,.920,.054,.075,.112,.075,'#4c6e7b');
  ribbon(m,[.147,.970,.116],[.220,.959,.116],.009,'#abbfbf',{kind:.31});
 }else{
  gear(-.141,1.184,.108,.034,.071,.024,'#2b343d');
  ribbon(m,[-.145,1.239,.123],[-.154,1.307,.105],.009,'#202932',{kind:.31});
  tailored(m,[[.805,.203*l.build,.133],[.850,.206*l.build,.140]],close?18:12,'#212936',{...weave,detail:false});
 }
 return m;
}
export function stretcherMesh(){
 const m=new Mesh(),alloy={kind:5.23,em:.20};
 coachPanel(m,[0,.713,0],[.57,.18,1.60],[.084,.076,.13],'#607e88',{em:.19},2);
 coachPanel(m,[0,.769,0],[.52,.12,1.53],[.075,.051,.15],'#4c8991',{em:.20},2);
 coachPanel(m,[0,.817,.504],[.47,.106,.41],[.083,.046,.102],'#d2dcd8',{em:.23},2);
 for(const s of [-1,1]){
  coachPanel(m,[s*.314,.77,0],[.064,.064,1.69],[.030,.028,.032],'#c1cbd0',alloy);
  coachPanel(m,[s*.292,.617,0],[.069,.076,1.38],[.031,.033,.042],'#bdc8c9',alloy);
  for(const z of [-.50,.50]){
   coachPanel(m,[s*.25,.38,z],[.073,.51,.073],[.029,.029,.033],'#b2bfc3',alloy);
   oval(m,s*.278,.111,z,.045,.108,.104,'#28313c',{sides:14,rows:6,kind:5.42,em:.14});
   oval(m,s*.312,.11,z,.014,.052,.053,'#a4b2ba',{sides:10,rows:4,kind:5.23,em:.15});
  }
 }
 for(const z of [-.78,.78])coachPanel(m,[0,.72,z],[.64,.074,.072],[.033,.035,.034],'#c1cbd0',alloy);
 return m;
}
export function fireNozzleMesh(){
 const m=new Mesh(),metal={kind:5.23,em:.16};
 coachPanel(m,[0,0,0],[.13,.105,.36],[.060,.049,.082],'#333743',metal,2);
 coachPanel(m,[0,0,.18],[.19,.17,.09],[.045,.049,.033],'#a4adb1',metal,2);
 coachPanel(m,[0,0,.23],[.109,.095,.034],[.043,.041,.016],'#303e4f',metal,2);
 coachPanel(m,[0,-.075,-.038],[.065,.17,.087],[.026,.027,.026],'#424950',metal,2);
 coachPanel(m,[0,0,-.27],[.11,.101,.29],[.046,.040,.039],'#913b3a',metal,2);
 return m;
}
export function lampMesh(c){
 const m=new Mesh();m.box(-.17,-.10,-.07,.34,.20,.14,c,{em:1.95});return m;
}
export function contactMesh(car=false){
 const m=new Mesh(),x=car?1.35:.53,z=car?2.58:.57;
 m.quad([-x,0,z],[x,0,z],[x,0,-z],[-x,0,-z],'#ffffff',{kind:7});
 return m;
}
