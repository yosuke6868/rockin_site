import {SHUTO_ATLAS} from './shuto-atlas.mjs';
import {daikokuAvailable,PA_AISLE,PA_APPROACH,PA_DEPARTURE,paCurve,paPoint} from './yokohama-scene.mjs';

const ABC='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const definitions=new Map(SHUTO_ATLAS.map(r=>[r[0],r]));
const parts=new Map(), courses=new Map();
const pointKey=p=>p.join(',');
const unit=6371008.8*Math.PI/180, anchorLat=35.65276;
const lonUnit=unit*Math.cos(anchorLat*Math.PI/180);
const xy=([lon,lat])=>[(lon-139.688)*lonUnit,(lat-35.65047)*unit];
const lonLat=([x,y])=>[139.688+x/lonUnit,35.65047+y/unit];
export const OHASHI_CENTER=[139.688,35.65047];

function decode(s){
 const pt=[];let x=139500000,y=35600000,num=0,shift=0,lon=true;
 for(const c of s){
  const b=ABC.indexOf(c);
  num|=(b&31)<<shift;
  if(b&32){shift+=5;continue}
  const d=num&1?-(num+1)/2:num/2;
  if(lon)x+=d;else{y+=d;pt.push([x/1e6,y/1e6])}
  lon=!lon;num=shift=0;
 }
 return pt;
}
const forwardNames={
 c1:['外回り','内回り'],c2:['外回り · 大井 → 葛西','内回り · 葛西 → 大井'],
};
const tour=(id,code,title,start,end)=>({id,code,title,area:'tour',start,end});
export const NETWORK_ENTRIES=[
 tour('ohashi-n','3 → C2','大橋JCT・新宿方面','用賀','西新宿JCT'),
 tour('ohashi-s','3 → C2','大橋JCT・大井方面','用賀','大井JCT'),
 tour('ohashi-city-n','3 → C2','大橋JCT・渋谷側から新宿へ','谷町JCT','西新宿JCT'),
 tour('ohashi-city-s','3 → C2','大橋JCT・渋谷側から大井へ','谷町JCT','大井JCT'),
 tour('yokohama-port','K7 → K5 → B','横浜青葉からベイブリッジへ','横浜青葉JCT','並木'),
 tour('bay-all','B','湾岸線を縦断','並木','高谷JCT'),
 tour('haneda-yokohama','1 → K1','都心から横羽線で横浜へ','浜崎橋JCT','石川町JCT'),
 tour('saitama-all','5 → S5 → S2','池袋線からさいたま新都心へ','竹橋JCT','さいたま見沼'),
 ...SHUTO_ATLAS.map(([id,code,title,area,start,end])=>({id,code,title,area,start,end})),
];
export const NETWORK_MAINLINES=NETWORK_ENTRIES.filter(r=>r.area!=='tour');
export const networkEntry=id=>NETWORK_ENTRIES.find(e=>e.id===id);
export function directionLabels(id){
 const e=networkEntry(id);
 return forwardNames[id]??[e.start+' → '+e.end,e.end+' → '+e.start];
}
function base(id){
 if(parts.has(id))return parts.get(id);
 const [,code,,,start,end,kind,encoded,stops,ranges]=definitions.get(id);
 const coords=decode(encoded);
 const value={code,kind,coords,stops:[[0,start],...stops,[coords.length-1,end]],ranges};
 parts.set(id,value);return value;
}

function piece(id,{from=0,to,flip=false}={}){
 return trim(base(id),from,to,flip);
}
function trim(line,from=0,to,flip=false){
 const end=to??line.coords.length-1;
 const out={
  code:line.code,kind:line.kind,coords:line.coords.slice(from,end+1),
  stops:line.stops.filter(([i])=>i>=from&&i<=end).map(([i,name])=>[i-from,name]),
  ranges:line.ranges.filter(([a,b])=>b>from&&a<end).map(([a,b,...meta])=>[Math.max(0,a-from),Math.min(end,b)-from,...meta]),
 };
 return flip?reverse(out):out;
}

function reverse(p){
 const k=p.coords.length-1;
 const {grade,...rest}=p;
 return {...rest,
  coords:p.coords.slice().reverse(),
  stops:p.stops.map(([i,s])=>[k-i,s]).reverse(),
  ranges:p.ranges.map(([a,b,...meta])=>[k-b,k-a,...meta]),
  grade:grade?[grade[1],grade[0],k-grade[3],k-grade[2],grade[4],k-grade[5]]:undefined,
 };
}
const at=(line,name)=>line.stops.find(([,s])=>s===name)?.[0];
const normalize=([x,y])=>{const h=Math.hypot(x,y)||1;return [x/h,y/h]};
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1]];
function nearby(coords,index,direction,metres){
 let left=metres;
 for(let k=index+direction;k>=0&&k<coords.length;k+=direction){
  left-=Math.hypot(...minus(xy(coords[k]),xy(coords[k-direction])));
  if(left<=0)return k;
 }
 return direction<0?0:coords.length-1;
}
const addScaled=(p,v,d)=>[p[0]+v[0]*d,p[1]+v[1]*d];
function connector(a,da,b,db){
 const gap=Math.hypot(...minus(b,a));
 const u=addScaled(a,da,gap*.45),v=addScaled(b,db,-gap*.40);
 const count=Math.max(10,Math.ceil(gap/6));
 return Array.from({length:count+1},(_,i)=>{
  const t=i/count,r=1-t;
  return [0,1].map(j=>r**3*a[j]+3*r*r*t*u[j]+3*r*t*t*v[j]+t**3*b[j]);
 });
}

// MLIT provides one 2D crossing node, not the stacked connectors. Build an
// approximate two-turn oval with tangent transitions at the actual mainlines.
// Reference: shutoko.jp/-/media/pdf/responsive/customer/use/safety/tunnel/safety_yamate.pdf
function ohashi(id){
 const citySide=id.includes('-city-'),south=id.endsWith('-s');
 const top=base('shibuya'),bottom=base('c2');
 const topCross=at(top,'大橋JCT'),bottomCross=at(bottom,'大橋JCT');
 const split=nearby(top.coords,topCross,citySide?-1:1,195);
 const merge=nearby(bottom.coords,bottomCross,south?-1:1,365);
 const entry=piece('shibuya',citySide?{to:split}:{from:split,flip:true});
 const finish=piece('c2',south?{to:merge,flip:true}:{from:merge,to:at(bottom,'西新宿JCT')});
 const begin=entry.coords.at(-1),end=finish.coords[0],a=xy(begin),b=xy(end);
 const va=normalize(minus(a,xy(entry.coords.at(-2)))),vb=normalize(minus(xy(finish.coords[1]),b));
 const angle=-.40,ca=Math.cos(angle),sa=Math.sin(angle),intervals=192;
 const oval=Array.from({length:intervals+1},(_,i)=>{
  const t=1.42-i/intervals*4*Math.PI,x=71*Math.cos(t),y=49*Math.sin(t);
  return [x*ca-y*sa,x*sa+y*ca];
 });
 const aDrive=normalize(minus(oval[1],oval[0])),bDrive=normalize(minus(oval.at(-1),oval.at(-2)));
 const lead=connector(a,va,oval[0],aDrive),exit=connector(oval.at(-1),bDrive,b,vb);
 const startTurn=lead.length-1,lap2=startTurn+intervals/2,endTurn=startTurn+intervals;
 const chain=[...lead,...oval.slice(1),...exit.slice(1)].map(lonLat);
 chain[0]=begin;chain[chain.length-1]=end;
 const ramp={
  code:'JCT',kind:'spiral',coords:chain,
  stops:[[startTurn,'大橋JCT・ループ入口'],[lap2,'大橋JCT・2周目'],[endTurn,'大橋JCT・合流へ']],
  ranges:[],grade:[22,-48,startTurn,endTurn,OHASHI_CENTER,lap2],
 };
 return [entry,ramp,finish];
}
function path(id){
 if(definitions.has(id))return [piece(id)];
 if(id.startsWith('ohashi-'))return ohashi(id);
 switch(id){
  case 'bay-all':return [piece('bay-west'),piece('bay-east')];
  case 'haneda-yokohama':return [piece('haneda'),piece('yokohane')];
  case 'saitama-all':return [piece('ikebukuro'),piece('omiya'),piece('shintoshin')];
  case 'yokohama-port':return [
   piece('k7-northwest',{flip:true}),piece('k7-north',{flip:true}),piece('daikoku',{flip:true}),
   piece('bay-west',{to:at(base('bay-west'),'大黒JCT'),flip:true}),
  ];
 }
 throw new RangeError('Unknown Shuto course '+id);
}
function insertDaikoku(legs){
 const hits=legs.flatMap((p,i)=>p.stops.filter(([,name])=>name==='大黒JCT').map(([index])=>({i,index})));
 const first=hits[0],last=hits.at(-1);
 const approach=legs[first.i],depart=legs[last.i];
 const enter=nearby(approach.coords,first.index,-1,265),exit=nearby(depart.coords,last.index,1,420);
 const before=trim(approach,0,enter),after=trim(depart,exit);
 const a=before.coords.at(-1),b=after.coords[0];
 const side=p=>p.code==='K5'?'k5':p.coords.at(-1)[0]<139.678971?'bridge':'tokyo';
 const inSide=side(before);
 const outSide=after.code==='K5'?'k5':b[0]<139.678971?'bridge':'tokyo';
 const entry=PA_APPROACH[inSide].map(paPoint),aisle=PA_AISLE.map(paPoint),tail=PA_DEPARTURE[outSide].map(paPoint);
 const points=[a,...entry,...aisle,...tail,b];
 const {out,indices}=paCurve(points.map(xy),xy(before.coords.at(-2)),xy(after.coords[1]));
 const coords=out.map(lonLat);
 coords[0]=a;coords[coords.length-1]=b;
 const lot=indices[1+entry.length],stop=indices[2+entry.length],leave=indices[entry.length+aisle.length];
 const detour={
  code:'PA',kind:'parkramp',coords,
  stops:[[0,'大黒PA入口'],[lot,'大黒PA・駐車場'],[leave,'大黒PA出口'],[coords.length-1,'大黒JCT・本線合流']],
  ranges:[[lot,leave,'parking','大黒PA',3.2]],
  parking:[lot,stop,leave],
 };
 return [...legs.slice(0,first.i),before,detour,after,...legs.slice(last.i+1)];
}
export function networkSpec(id,reversed=false){
 const key=id+':'+(reversed?'r':'f');
 if(courses.has(key))return courses.get(key);
 const viaPA=id.endsWith('+pa'),entryId=viaPA?id.slice(0,-3):id;
 const e=networkEntry(entryId);
 if(!e||(viaPA&&!daikokuAvailable(entryId)))return null;
 let legs=path(entryId);
 if(reversed)legs=legs.reverse().map(reverse);
 if(viaPA)legs=insertDaikoku(legs);
 const coords=[],stops=new Map(),cuts=[],grades=[];
 let parking=null;
 for(const p of legs){
  const first=coords.length?coords.length-1:0;
  if(coords.length&&pointKey(coords.at(-1))!==pointKey(p.coords[0]))throw new Error('Disconnected Shuto course '+id);
  coords.push(...(coords.length?p.coords.slice(1):p.coords));
  const end=coords.length-1;
  for(const [i,name] of p.stops)stops.set(first+i,name);
  const borders=[...new Set([0,p.coords.length-1,...p.stops.map(([i])=>i),...p.ranges.flatMap(([a,b])=>[a,b])])].sort((a,b)=>a-b);
  for(let i=0;i<borders.length-1;i++){
   const [a,b]=borders.slice(i,i+2),range=p.ranges.find(([u,v])=>a>=u&&b<=v);
   cuts.push({a:first+a,b:first+b,code:p.code,kind:range?.[2]??p.kind,landmark:range?.[3],alt:range?.[4]??(p.kind==='tunnel'?-13:8)});
  }
  if(p.parking){
   const [lot,stop,leave]=p.parking;
   parking={entry:first,lot:first+lot,stop:first+stop,leave:first+leave,merge:end};
  }
  if(p.grade){
   const [atStart,atEnd,a,b,center,lap2]=p.grade;
   grades.push({start:first,end,turnFrom:first+a,turnTo:first+b,lap2:first+lap2,atStart,atEnd,center});
  }
 }
 stops.set(0,reversed?e.end:e.start);stops.set(coords.length-1,reversed?e.start:e.end);
 const result={...e,id:'net-'+key,coords,stops,cuts,grades,parking,reversed,entryId};
 courses.set(key,result);return result;
}

export function mainlineCoords(id){return base(id).coords}
