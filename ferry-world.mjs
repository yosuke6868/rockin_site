export const HARBOUR_THEMES={
 blue:{
  top:'#071331',mid:'#263968',rim:'#a7798c',light:'#b7edff',haze:'#8099e5',water:'#0d3551',deep:'#061927',
  land:'#243b50',edge:'#5e7f89',glass:['ice','teal','gold','rose'],signal:'#7df3eb',sun:'#fff1dc',
 },
 rose:{
  top:'#111833',mid:'#4b3b69',rim:'#bd7f83',light:'#ffd4bd',haze:'#c191ce',water:'#263d62',deep:'#111c32',
  land:'#33485d',edge:'#7c8294',glass:['rose','gold','ice','teal'],signal:'#a7f0ed',sun:'#fff3d3',
 },
 amber:{
  top:'#0b1830',mid:'#374960',rim:'#b07857',light:'#ffdbad',haze:'#ba8369',water:'#183b4e',deep:'#071e2b',
  land:'#304253',edge:'#778489',glass:['amber','brick','teal','gold'],signal:'#ffd18a',sun:'#ffdfb7',
 },
};
export function seeded(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
const inQuay=(x,z,q,edge=0)=>x>=q.x+edge&&x<=q.x+q.w-edge&&z>=q.z+edge&&z<=q.z+q.l-edge;

export function buildHarbour(route){
 const rand=seeded(({odaiba:4365,yokohama:5555,keihin:95063})[route.id]??1001);
 const theme=HARBOUR_THEMES[route.theme],objects=[],lights=[],cranes=[],ships=[];
 const put=(o)=>{objects.push(o);return o};
 function addBlock(x,z,w,h,d,style,palette,detail=true){
  const seed=Math.floor(rand()*400);
  return put({kind:'block',x,z,w,h,d,style,palette,seed,detail});
 }
 for(const [i,q] of route.quays.entries()){
  if(q.kind==='terminal'){
   const x=q.x+q.w*.51,z=q.z+q.l*.55;
   put({kind:'station',x,z,w:q.w*.72,d:Math.min(95,q.l*.58),h:13,palette:'teal',seed:i});
   for(let j=0;j<5;j++){
    const east=route.dock.h< -1?false:true;
    const x=east?q.x+6:q.x+q.w*(.19+j*.145),z=east?q.z+42+j*48:q.z+7;
    lights.push({x,z,h:6.3,color:'#caffed',type:'lamp',r:1.2});
   }
   continue;
  }
  const outer=q.x<0&&q.x+q.w<160, inner=outer?q.x+q.w:q.x;
  const farNorth=q.z>900;
  if(!farNorth)for(let z=q.z+20;z<q.z+q.l-18;z+=38){
   const x=inner+(outer?-4.5:4.5),color=route.theme==='amber'?'#ffbd78':i%2?'#a7e6fa':'#ffe0ac';
   lights.push({x,z,h:4.8,color,type:'lamp',r:.93});
  }
  if(q.kind==='industrial'){
   for(let z=q.z+48;z<q.z+q.l-27;z+=82+rand()*13){
    const x=inner+(outer?-1:1)*(38+rand()*94),y=8+rand()*14;
    if(!route.scenes.some(m=>Math.hypot(m.x-x,m.z-z)<65))addBlock(x,z,30+rand()*42,y,32+rand()*34,'warehouse',theme.glass[i%4]);
    if(rand()<.58&&!farNorth){
     const c={kind:'crane',x:inner+(outer?-22:23),z:z+13,w:35+rand()*25,h:35+rand()*44,side:outer?1:-1,seed:i};
     if(!route.scenes.some(m=>Math.hypot(m.x-c.x,m.z-c.z)<60)){put(c);cranes.push(c)}
    }
   }
   continue;
  }
  const rows=q.kind==='promenade'?2:3;
  for(let row=0;row<rows;row++){
   for(let z=q.z+31;z<q.z+q.l-22;z+=39+rand()*46){
    const x=farNorth?q.x+34+rand()*(q.w-68):inner+(outer?-1:1)*(31+row*57+rand()*25);
    const near=row===0,tall=farNorth||row>0||q.kind==='city'&&rand()<.44;
    const h=tall?29+Math.pow(rand(),.78)*(farNorth?138:125):9+rand()*32;
    if(!inQuay(x,z,q,19)||route.scenes.some(m=>Math.hypot(m.x-x,m.z-z)<Math.max(42,m.w*.65)))continue;
    const w=22+rand()*37,d=25+rand()*33;
    if(objects.some(o=>o.kind==='block'&&Math.abs(o.x-x)<(o.w+w)*.5+3&&Math.abs(o.z-z)<(o.d+d)*.5+3))continue;
    addBlock(x,z,w,h,d,h<22?'residential':h>91&&rand()<.69?'glass':near?'office':'tower',theme.glass[Math.floor(rand()*4)]);
   }
  }
 }
 const [west,east,worldStart,worldEnd]=route.bounds;
 for(let i=0;i<28;i++){
  const side=i%2?1:-1,x=side*(310+rand()*1360),z=worldEnd+125+rand()*980;
  const w=49+rand()*82,h=(route.theme==='amber'?39:63)+rand()*170,d=38+rand()*91;
  addBlock(x,z,w,h,d,'office',theme.glass[i%4],false);
 }
 // Behind the playable shore, continue the skyline in every direction so
 // turning to line up a berth doesn't expose the edge of the route.
 for(let i=0;i<32;i++){
  const side=i%2?1:-1;
  const x=side>0?east+200+rand()*700:west-200-rand()*650;
  const z=worldStart-500+rand()*(worldEnd-worldStart+1050);
  const h=route.theme==='amber'?16+rand()*71:48+rand()*151;
  addBlock(x,z,42+rand()*63,h,56+rand()*85,'office',theme.glass[i%4],false);
 }
 const refColors=route.theme==='amber'?['#ffd098','#ffc28a','#acdce3']:route.theme==='rose'?['#edaef1','#ffceae','#9bd4f0']:['#a6dfff','#ffdb9d','#9ceee8'];
 for(const [i,q] of route.quays.entries()){
  if(q.kind==='terminal'||q.z>900)continue;
  const left=q.x<0&&q.x+q.w<160,x=left?q.x+q.w+.15:q.x-.15;
  for(let z=q.z+36;z<q.z+q.l-27;z+=58+rand()*34){
   const h=17+rand()*(q.kind==='industrial'?30:59);
   lights.push({x,z,h,color:refColors[Math.floor(rand()*refColors.length)],type:'city',r:.66});
  }
 }
 for(const m of route.scenes){
  put({...m,seed:Math.floor(rand()*60),side:m.x<0?1:-1,palette:route.theme==='rose'?'rose':route.theme==='amber'?'amber':'ice'});
  lights.push({x:m.x,z:m.z,h:m.h*.75,color:m.kind==='wheel'?'#efa2fc':m.kind==='crane'?'#ffaf72':'#a7efff',type:'accent',r:2.25});
 }
 // Scenic traffic follows clear lanes well out of the marked channel.
 for(let i=0;i<4;i++){
  const lane=route.id==='keihin'&&i%2===1?186:(i%2?192:-185);
  ships.push({lane,from:-470+i*227,course:i%2?1:-1,speed:2.2+rand()*2.45,scale:.75+rand()*.66,seed:i});
 }
 const bridge=route.bridge;
 for(let x=bridge.west+15;x<bridge.east;x+=28){
  lights.push({x,z:bridge.z,h:bridge.y+.9,color:route.theme==='amber'?'#ffcb90':'#9ceaff',type:'bridge',r:.65});
 }
 for(const [i,[x,z,r]] of route.gate.entries()){
  const before=i===0?[route.start.x,route.start.z]:route.gate[i-1];
  const dx=x-before[0],dz=z-before[1],len=Math.hypot(dx,dz)||1;
  put({kind:'gate',x,z,w:r*.84,h:2.6,d:3,rx:dz/len,rz:-dx/len,gate:i});
 }
 return {objects,lights,cranes,ships,theme};
}
