// A stylized world in scene coordinates, independent of rendering or wall-clock time.
export const WIDTH = 1120, HEIGHT = 680;
export const POND = {x:567, y:481, rx:235, ry:66};
export const SPECIES = {
  elephant: {label:'ゾウ', english:'ELEPHANT', color:'#ced0c5', note:'大きな耳と長い鼻が目印。群れで水辺をゆっくり歩く。'},
  giraffe: {label:'キリン', english:'GIRAFFE', color:'#e9ab59', note:'長い首が目印。水辺の向こうで、背の高い木のそばを歩く。'},
  zebra: {label:'シマウマ', english:'ZEBRA', color:'#e9e1c6', note:'縞の模様が目印。水辺の手前を群れで行き来する。'},
  lion: {label:'ライオン', english:'LION', color:'#d2894d', note:'草の影では姿が見えにくい。休んでいる個体を探してみよう。'},
};

const GROUPS = [
  ['elephant', 376, 550, 1.1, 12, [[442,558,4],[472,560,7,'drink'],[418,584,3],[364,552,5]]],
  ['elephant', 339, 565, .72, 13, [[385,571,3],[432,569,6,'drink'],[382,587,4],[332,568,4]]],
  ['elephant', 309, 540, .89, 11, [[340,553,4],[388,556,5],[350,579,3],[304,542,4]]],
  ['giraffe', 797, 423, .91, 14, [[830,416,5],[871,432,4],[825,453,5],[782,426,3]]],
  ['giraffe', 852, 419, .72, 15, [[904,425,5],[871,461,4],[823,440,5],[851,418,5]]],
  ['zebra', 699, 568, .9, 22, [[659,557,6,'drink'],[601,578,3],[643,600,4],[702,568,3]]],
  ['zebra', 752, 575, 1.03, 21, [[700,558,5,'drink'],[669,585,3],[719,610,4],[767,575,2]]],
  ['zebra', 792, 598, .91, 20, [[756,577,3],[719,557,5,'drink'],[775,609,3],[808,598,4]]],
  ['zebra', 845, 574, .83, 22, [[813,555,4],[775,552,5,'drink'],[832,598,3],[874,576,4]]],
  ['zebra', 908, 569, .94, 21, [[869,545,3],[831,553,5],[892,601,4],[921,571,2]]],
  ['lion', 218, 615, .9, 16, [[255,603,15],[304,624,7],[259,632,9],[211,613,12]]],
  ['lion', 268, 632, .7, 18, [[317,618,10],[281,650,6],[248,627,12],[268,630,12]]],
];

export function seeded(seed) {
  return () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
}

export function createSavanna(seed = 51504) {
  const rnd = seeded(seed);
  const animals = GROUPS.map(([kind,x,y,size,speed,route], index) => ({
    id:index+1, kind, x, y, size, speed, route,
    next:0, state:'rest', waiting:index===0?1.4:.65+rnd()*5,
    facing:index===0||kind==='elephant'||kind==='lion'?1:-1,
    stride:rnd()*Math.PI*2, variant:index,
  }));
  return {time:0, animals};
}

export function advance(world, seconds) {
  const dt = Math.min(1, Math.max(0, Number.isFinite(seconds)?seconds:0));
  if (!dt) return;
  world.time += dt;
  for (const a of world.animals) {
    if (a.waiting>0) {
      a.waiting=Math.max(0,a.waiting-dt);
      continue;
    }
    const [x,y,hold,pose] = a.route[a.next];
    const dx=x-a.x,dy=y-a.y;
    const distance=Math.hypot(dx,dy);
    const move=a.speed*dt;
    if (Math.abs(dx)>.5) a.facing=dx<0?-1:1;
    if (distance<=move) {
      a.x=x;a.y=y;a.waiting=hold;
      a.state=pose||'rest';a.next=(a.next+1)%a.route.length;
    } else {
      a.x+=dx*move/distance;a.y+=dy*move/distance;
      a.stride=(a.stride+dt*(a.kind==='zebra'?8.4:6.2))%(2*Math.PI);
      a.state='walk';
    }
  }
}

export function describe(a) {
  if (a.state==='drink') return '水を飲んでいる';
  if (a.state==='walk') return 'ゆっくり移動中';
  return a.kind==='lion'?'草のそばで休んでいる':'足を止めている';
}

export function pickAnimal(animals,x,y) {
  return [...animals].sort((a,b)=>b.y-a.y).find(a=>{
    const height=(a.kind==='giraffe'?139:a.kind==='elephant'?83:65)*a.size;
    const width=(a.kind==='giraffe'?43:65)*a.size;
    return Math.abs(x-a.x)<width&&y>a.y-height-5&&y<a.y+9;
  })||null;
}

// Camera coordinates and field-log validation are kept independent of the DOM.
export function cameraView(width,height,mode,animal) {
  const w=Math.max(1,width),h=Math.max(1,height);
  const fit=Math.min(w/WIDTH,h/HEIGHT),cover=Math.max(w/WIDTH,h/HEIGHT);
  const focused=mode==='follow'&&animal;
  const zoom=focused?2.35:mode==='pond'?1.65:1;
  const scale=zoom===1?fit:Math.max(cover,fit*zoom);
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
  const cx=focused?animal.x:mode==='pond'?POND.x:WIDTH/2;
  const cy=focused?animal.y-(animal.kind==='giraffe'?65:32)*animal.size:mode==='pond'?POND.y-25:HEIGHT/2;
  return {scale,x:width>=WIDTH*scale?(width-WIDTH*scale)/2:clamp(width/2-cx*scale,width-WIDTH*scale,0),
    y:height>=HEIGHT*scale?(height-HEIGHT*scale)/2:clamp(height/2-cy*scale,height-HEIGHT*scale,0)};
}
export function worldPoint(view,x,y) {
  return {x:(x-view.x)/view.scale,y:(y-view.y)/view.scale};
}
export const FIELD_GOALS=[
  ['elephant','drink','ゾウの水飲み'],['zebra','drink','シマウマの水飲み'],
  ['giraffe','walk','キリンの移動'],['lion','rest','ライオンの休息'],
  ['elephant','walk','ゾウの移動'],['zebra','walk','シマウマの移動'],
  ['giraffe','rest','キリンの休息'],['lion','walk','ライオンの移動']
];
export function fieldKey(kind,state,light) {
  return Object.hasOwn(SPECIES,kind)&&['drink','walk','rest'].includes(state)&&['day','dusk','night'].includes(light)
    && !(state==='drink'&&(kind==='lion'||kind==='giraffe'))?kind+':'+state+':'+light:null;
}
export function readFieldLog(value) {
  if(!Array.isArray(value))return [];
  return [...new Set(value.filter(x=>typeof x==='string'&&fieldKey(...x.split(':'))===x))];
}
export function fieldProgress(entries) {
  const keys=readFieldLog(entries);
  return FIELD_GOALS.map(([kind,state,label])=>({label,done:keys.some(key=>key.startsWith(kind+':'+state+':'))}));
}

export const FIELD_MAP_TOP=300;
export const FIELD_STATES={walk:'移動',drink:'水飲み',rest:'休息'};
export function fieldClock(seconds){
  const t=Math.max(0,Math.floor(Number.isFinite(seconds)?seconds:0));
  return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
}
export function fieldSnapshot(world,previous={},events=[]){
  const counts={walk:0,drink:0,rest:0}, states={}, changes=[];
  for(const a of world.animals){
    counts[a.state]++;states[a.id]=a.state;
    if(Object.hasOwn(previous,a.id)&&previous[a.id]!==a.state)changes.push({id:a.id,kind:a.kind,state:a.state,time:world.time});
  }
  return {counts,states,events:[...changes.reverse(),...events].slice(0,8)};
}
export function fieldCameraRect(view,width,height){
  const a=worldPoint(view,0,0),b=worldPoint(view,width,height);
  const left=Math.max(0,Math.min(WIDTH,a.x)),right=Math.max(0,Math.min(WIDTH,b.x));
  const top=Math.max(FIELD_MAP_TOP,Math.min(HEIGHT,a.y)),bottom=Math.max(FIELD_MAP_TOP,Math.min(HEIGHT,b.y));
  return {x:left,y:top-FIELD_MAP_TOP,width:Math.max(0,right-left),height:Math.max(0,bottom-top)};
}
