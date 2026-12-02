export const PHASES = [
  {id:'walk', duration:15, label:'歩行者 青', detail:'全方向から、人々が渡ります。'},
  {id:'clear',duration:6,label:'歩行者 点滅',detail:'渡っている人を待ちます。新たには横断しません。'},
  {id:'ns',duration:12,label:'南北の車 青',detail:'南北に車が流れます。'},
  {id:'ns-amber',duration:3,label:'南北の車 黄',detail:'交差点に入った車だけが通過します。'},
  {id:'ns-stop',duration:2,label:'全方向 赤',detail:'信号を切り替えるまでの短い静けさ。'},
  {id:'ew',duration:12,label:'東西の車 青',detail:'東西に車が流れます。'},
  {id:'ew-amber',duration:3,label:'東西の車 黄',detail:'交差点に入った車だけが通過します。'},
  {id:'ew-stop',duration:2,label:'全方向 赤',detail:'まもなくみんなで渡ります。'},
];
export const CYCLE = PHASES.reduce((n,p)=>n+p.duration,0);
export const CROSSINGS = [
  [[-148,-111],[148,-111]], [[-148,111],[148,111]],
  [[-116,-147],[-116,147]], [[116,-147],[116,147]],
  [[-145,-145],[145,145]], [[145,-145],[-145,145]],
];
export const EVENTS = [
  {id:'rain', name:'通り雨', detail:'ぽつぽつと雨。横断歩道に傘が咲きました。', duration:21},
  {id:'screen', name:'街頭ビジョンの特別上映', detail:'街頭ビジョンで、渋谷の夜景を彩る光のショーが始まりました。', duration:15},
  {id:'rush', name:'駅から人の波', detail:'電車が着いたみたい。角の歩道が急ににぎわいます。', duration:17},
  {id:'music', name:'角の小さなライブ', detail:'広場の片隅で、ギターの音に何人かが立ち止まりました。', duration:19},
  {id:'crash', name:'交差点先で接触事故', detail:'軽い接触事故で一車線が規制中。赤色灯をつけた救急車が現場に向かっています。', duration:19},
  {id:'quake', name:'街を揺らす地震', detail:'揺れを受け、信号は全方向赤。人と車はいったん止まり、信号の途中から再開します。', duration:9},
  {id:'wind', name:'ビル風', detail:'落ち葉が舞って、足もとを横切りました。', duration:13},
];
export const PERSONS = ['帰り道の学生','買い物帰りの人','駅に向かう人','夜の散歩をする人','友だちと待ち合わせする人','仕事帰りの人','観光客（カメラ）','観光客（旅行バッグ）'];
const COATS=['#efada7','#b3dbcb','#7baed8','#e5d9b6','#f39db1','#9aa4e7','#eee7d3','#58bdad','#e4af81','#7896ba','#526582','#d3a2e7','#435e7a','#eb8990','#f2c75e','#455271'];
const CARS=['#a6c7dd','#f5dba4','#8798b8','#dc978d','#a8dad2','#e3e1d8','#74809c','#faf0d9'];
export const LANES=[
  {axis:'ns',dir:1,x:-82},{axis:'ns',dir:1,x:-35},{axis:'ns',dir:-1,x:35},{axis:'ns',dir:-1,x:82},
  {axis:'ew',dir:1,y:82},{axis:'ew',dir:1,y:35},{axis:'ew',dir:-1,y:-35},{axis:'ew',dir:-1,y:-82},
];
const WAIT=-164, CLEAR=164;
export const MAX_PEDESTRIANS=380;
export const INCIDENT_POSITION=290;
// Outer, outgoing lanes. Any queue created by the incident starts beyond the crossing.
const INCIDENT_LANES=[4,0,7,3];
const SEED_CROWD_PER_ROUTE=12;
const MAX_QUEUE=22;
const lerp=(a,b,p)=>a+(b-a)*p;
export function phaseAt(t){
  let n=((t%CYCLE)+CYCLE)%CYCLE;
  for(const phase of PHASES){if(n<phase.duration)return {...phase,left:phase.duration-n};n-=phase.duration}
  return {...PHASES[0],left:PHASES[0].duration};
}
export function seeded(seed) {
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}

export function createCity(random=Math.random){
  const range=(a,b)=>lerp(a,b,random()), choose=xs=>xs[Math.floor(random()*xs.length)];
  const city={time:0,signalTime:0,humans:[],cars:[],walked:0,vehicles:0,density:1,event:null,history:[],phase:phaseAt(0),eventIndex:Math.floor(random()*EVENTS.length)};
  let uid=0,humanIn=0,cityCarIn=0,eventAt=range(27,48);
  const pairs=Array.from({length:12},(_,i)=>[i>>1,!!(i%2)]);
  const lastEnter=Array(12).fill(0);
  function spawnHuman(immediate=false, preferred){
    const [route,reverse]=preferred||choose(pairs), [a,b]=CROSSINGS[route],start=reverse?b:a,end=reverse?a:b;
    const offset=range(-16,16),vx=end[0]-start[0],vy=end[1]-start[1],length=Math.hypot(vx,vy);
    const dx=-vy/length*offset,dy=vx/length*offset;
    const from=[start[0]+dx,start[1]+dy],to=[end[0]+dx,end[1]+dy];
    const used=new Set(city.humans.filter(p=>p.route===route&&p.reverse===reverse&&['wait','approach'].includes(p.state)).map(p=>p.queue));
    let slot=0;while(used.has(slot))slot++;
    if(slot>=MAX_QUEUE)return;
    const corner=[Math.sign(start[0]),Math.sign(start[1])], tail=[Math.sign(end[0]), Math.sign(end[1])];
    const entry=[corner[0]*(Math.max(145,Math.abs(from[0]))+range(38,132)),corner[1]*(Math.max(145,Math.abs(from[1]))+range(25,106))];
    const exit=[tail[0]*(Math.max(142,Math.abs(to[0]))+range(35,123)),tail[1]*(Math.max(142,Math.abs(to[1]))+range(21,100))];
    const p={id:++uid,route,reverse,from,to,entry,exit,x:entry[0],y:entry[1],speed:range(94,124),size:range(.83,1.2),sway:range(0,8),coat:choose(COATS),skin:choose(['#e9c4a8','#f4cebc','#c99d80','#a67662']),bag:random()<.28,role:choose(PERSONS),state:immediate?'wait':'approach',progress:0,ready:city.time+range(.02,.6)+slot*.17,queue:slot,umbrella:random()<.83};
    if(immediate)[p.x,p.y]=halt(p);
    city.humans.push(p);
  }
  function spawnCar(lane,position){
    if(city.cars.some(c=>c.lane===lane&&Math.abs(c.position-position)<58))return;
    const kind=choose(['car','car','car','car','taxi','taxi','van','bus']);
    const coat=kind==='taxi'?choose(['#fae294','#8fd1b6','#e6eef8']):kind==='bus'?choose(['#80c0ad','#c0dce9','#a4c7d1']):choose(CARS);
    city.cars.push({id:++uid,lane,position,speed:0,target:range(174,207),kind,coat,size:range(.92,1.12),committed:false});
  }
  function move(p,a,b,dt){
    const dist=Math.max(1,Math.hypot(b[0]-a[0],b[1]-a[1]));
    p.progress=Math.min(1,p.progress+dt*p.speed/dist);
    p.x=lerp(a[0],b[0],p.progress);p.y=lerp(a[1],b[1],p.progress);
    return p.progress>=1;
  }
  function halt(p){
    const [x,y]=p.from,row=Math.floor(p.queue/5),col=p.queue%5,base=p.route%3;
    return [Math.sign(x)*(Math.max(Math.abs(x),138)+5+row*6+col*5+base*3),Math.sign(y)*(Math.max(Math.abs(y),138)+5+row*7+(4-col)*5+((base+1)%3)*3)];
  }
  for(const pair of pairs)for(let i=0;i<SEED_CROWD_PER_ROUTE;i++)spawnHuman(true,pair);
  for(let i=0;i<LANES.length;i++)for(let row=0;row<5;row++)spawnCar(i,-175-row*63-Math.floor(range(0,6)));
  function incidentLane(){
    // Choose a clear section so the staged crash never overlaps a moving vehicle.
    return INCIDENT_LANES.find(lane=>!city.cars.some(c=>c.lane===lane&&c.position>WAIT&&c.position<INCIDENT_POSITION+36));
  }
  city.trigger=id=>{
    if(city.event)return city.event;
    const wanted=id?EVENTS.find(event=>event.id===id):EVENTS[city.eventIndex++%EVENTS.length];
    if(!wanted)return null;
    const lane=wanted.id==='crash'?incidentLane():undefined;
    if(wanted.id==='crash'&&lane===undefined)return null;
    city.event={...wanted,start:city.time,end:city.time+wanted.duration,...(lane===undefined?{}:{lane,position:INCIDENT_POSITION})};
    if(wanted.id==='quake')city.phase={id:'quake',label:'地震・全方向 赤',detail:'安全確認のため、人も車も停止中。',left:wanted.duration};
    city.history.unshift(city.event);
    city.history=city.history.slice(0,5);
    eventAt=city.event.end+range(28,55);
    return city.event;
  };
  city.step=dt=>{
    if(!Number.isFinite(dt)||dt<=0)return;
    // A short step keeps motion and signal boundaries consistent at any UI speed.
    if(dt>.051){while(dt>.05){city.step(.05);dt-=.05}if(dt>0)city.step(dt);return}
    const quakeEnd=city.event?.id==='quake'?city.event.end:0;
    const before=city.time;
    city.time+=dt;
    if(city.event&&city.time>=city.event.end)city.event=null;
    if(!city.event&&city.time>=eventAt){
      if(!city.trigger())eventAt=city.time+2;
    }
    if(city.event?.id==='quake'){
      city.phase={id:'quake',label:'地震・全方向 赤',detail:'安全確認のため、人も車も停止中。',left:city.event.end-city.time};
      return;
    }
    const advance=quakeEnd>before?Math.max(0,city.time-quakeEnd):dt;
    if(!advance)return;
    dt=advance;
    city.signalTime+=dt;
    city.phase=phaseAt(city.signalTime);
    const {id,left}=city.phase;
    if(city.time>=humanIn){
      const surge=city.event?.id==='rush';
      if(city.humans.length<MAX_PEDESTRIANS){
        spawnHuman(false);
        if(city.humans.length<MAX_PEDESTRIANS&&(surge||city.density>1.25))spawnHuman(false);
      }
      humanIn=city.time+range(.07,.15)/(city.density*(surge?1.5:1));
    }
    if(city.time>=cityCarIn){spawnCar(Math.floor(random()*LANES.length),-550);cityCarIn=city.time+range(.18,.44)}
    for(const p of city.humans){
      if(p.state==='approach'&&move(p,p.entry,halt(p),dt)){p.state='wait';p.progress=0;p.ready=city.time+range(.1,.4)}
      else if(p.state==='wait'&&id==='walk'&&left>1.2&&city.time>=p.ready&&city.time-lastEnter[p.route*2+Number(p.reverse)]>.12&&!(city.event?.id==='music'&&p.from[0]>0&&p.from[1]>0&&p.id%3===0)){
        p.state='enter';p.progress=0;p.depart=[p.x,p.y];lastEnter[p.route*2+Number(p.reverse)]=city.time;
      }else if(p.state==='enter'&&move(p,p.depart,p.from,dt)){p.state='cross';p.progress=0}
      else if(p.state==='cross'&&move(p,p.from,p.to,dt)){p.state='exit';p.progress=0;city.walked++}
      else if(p.state==='exit'&&move(p,p.to,p.exit,dt)){p.state='gone'}
    }
    city.humans=city.humans.filter(p=>p.state!=='gone');
    for(let lane=0;lane<LANES.length;lane++){
      const row=city.cars.filter(c=>c.lane===lane).sort((a,b)=>b.position-a.position);
      row.forEach((c,i)=>{
        const blocked=city.event?.id==='crash'&&city.event.lane===lane;
        const green=id===LANES[lane].axis&&left>2.1&&!blocked;
        const obstacle=i?row[i-1].position-58:Infinity;
        let limit=Math.min(obstacle,c.committed||green?Infinity:WAIT);
        const throttle=Math.max(0,Math.min(c.target,(limit-c.position)*3.5));
        c.speed=Math.max(0,Math.min(c.speed+dt*213,throttle));
        c.position=Math.min(Math.max(c.position,limit),c.position+c.speed*dt);
        if(c.position>WAIT+.1)c.committed=true;
        if(!c.cleared&&c.position>=CLEAR){c.cleared=true;city.vehicles++}
      });
    }
    city.cars=city.cars.filter(c=>c.position<550);
  };
  return city;
}
