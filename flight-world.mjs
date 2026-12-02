export const WORLD={minX:-31000,maxX:31000,minZ:-23500,maxZ:40500};
export const TOURS=[
 {id:'center',name:'東京湾から都心',x:790,z:240,y:875,bearing:24},
 {id:'waterfront',name:'臨海副都心・湾岸',x:7850,z:1100,y:680,bearing:-32},
 {id:'west',name:'新宿・西側の街並み',x:-10300,z:7900,y:1050,bearing:14},
 {id:'south',name:'横浜・南側の港',x:-8250,z:-9560,y:980,bearing:-51},
 {id:'east',name:'千葉・東側の海岸',x:14160,z:7150,y:900,bearing:43},
];
export const LAND=[
 {tone:'#14232e',p:[[-30400,-22000],[-16100,-19000],[-14400,-15400],[-15800,-11800],[-13300,-10500],[-13350,-8520],[-11200,-7680],[-11100,-6630],[-12100,-5560],[-9800,-4120],[-9350,-1370],[-8120,-440],[-8800,978],[-7400,1850],[-6650,2360],[-5880,2250],[-4920,2770],[-3780,3180],[-2630,3260],[-2020,3780],[-1120,3660],[-190,4070],[810,4050],[2110,4530],[2630,4330],[3030,4680],[3410,5300],[4450,5160],[5110,5640],[6330,5840],[8090,6660],[10200,7680],[12200,9420],[14300,12600],[17700,17300],[19300,26100],[31000,40200],[-31200,40200]]},
 {tone:'#202d3b',p:[[-1540,-1080],[727,-1080],[1020,-750],[1200,-410],[1090,1250],[1060,2390],[420,2890],[-780,2850],[-1000,2720],[-1610,1860],[-1600,450]]},
 {tone:'#1b2a38',p:[[1610,2740],[3170,2780],[3360,3050],[3630,3130],[3730,3740],[3490,4240],[1990,4030],[1730,3870],[1410,3370]]},
 {tone:'#192a36',p:[[4660,2430],[6260,2550],[6290,2750],[6550,2800],[6680,3460],[6540,3730],[5620,4070],[5120,3950],[5120,3750],[4340,3620]]},
 {tone:'#192a36',p:[[6600,4310],[7670,4460],[8190,4710],[8260,4890],[8540,5130],[8520,5720],[7190,5930],[6930,5740],[6540,5280]]},
 {tone:'#182833',p:[[15700,1970],[17400,2490],[18700,2870],[20400,3610],[22500,3930],[25800,5550],[29600,7390],[32000,8700],[32000,24300],[22500,20800],[17900,15200],[16600,11100],[14700,8870],[13800,6260],[14740,4380],[15230,4190]]},
 {tone:'#182c37',p:[[-12020,-9910],[-10310,-9940],[-9460,-9130],[-9640,-8410],[-10880,-8230],[-11340,-8610],[-11840,-8590],[-12540,-9400]]},
];
export const DISTRICTS=[
 {id:'core',name:'丸の内・都心',x:1550,z:7550,rx:5350,rz:5700,height:234,step:226,accent:'gold'},
 {id:'west',name:'新宿',x:-5600,z:13500,rx:5800,rz:6300,height:290,step:266,accent:'ice'},
 {id:'north',name:'北側の市街地',x:5700,z:17800,rx:11100,rz:12000,height:142,step:410,accent:'amber'},
 {id:'coast',name:'臨海副都心',x:4070,z:3940,rx:5200,rz:1700,height:175,step:182,accent:'teal'},
 {id:'south',name:'横浜',x:-13250,z:-8660,rx:8900,rz:10200,height:236,step:252,accent:'rose'},
 {id:'east',name:'千葉の海岸',x:19900,z:8050,rx:6600,rz:11000,height:173,step:330,accent:'amber'},
 {id:'suburb',name:'西側の市街地',x:-15480,z:12900,rx:11200,rz:15000,height:115,step:422,accent:'amber'},
];
export const LANDMARKS=[
 {id:'tokyo',kind:'orange',x:1080,z:5360,h:365,w:102,c:'#ffad69',name:'東京タワー'},
 {id:'sky',kind:'blue',x:4230,z:9025,h:610,w:80,c:'#a7e2ff',name:'スカイツリー'},
 {id:'shinjuku',kind:'twin',x:-5600,z:13350,h:400,w:150,c:'#c0c9ff',name:'新宿の高層ビル群'},
 {id:'yokohama',kind:'spire',x:-13750,z:-7810,h:400,w:131,c:'#ffdfb7',name:'横浜のスカイライン'},
 {id:'wheel',kind:'wheel',x:-12150,z:-8535,h:184,w:150,c:'#ffb0de',name:'港の観覧車'},
];
export const BRIDGES=[
 {a:[1280,4510],b:[3150,3520],name:'湾岸の橋',c:'#87edff',height:151},
 {a:[-11600,-8750],b:[-9780,-8470],name:'横浜のベイブリッジ',c:'#ffc38d',height:164},
 {a:[5595,3920],b:[7040,4800],name:'海上連絡橋',c:'#ad9aff',height:125},
];
export const HARBOURS=[
 {x:5130,z:3030,heading:1},{x:5490,z:2980,heading:1},{x:5850,z:2940,heading:1},{x:-11240,z:-9320,heading:-1},{x:-10810,z:-9260,heading:-1},{x:17450,z:4050,heading:-1},{x:17890,z:4220,heading:-1},
];
export const TIDES=[{x:7900,z:6950,bearing:2.35,size:85},{x:4900,z:-5130,bearing:.7,size:104},{x:-10800,z:-4580,bearing:1.55,size:110},{x:15180,z:5250,bearing:-.35,size:92},{x:3420,z:350,bearing:.90,size:120},{x:-3900,z:-7980,bearing:2.3,size:160},{x:9900,z:-3270,bearing:1.24,size:174}];
export const AIRPORT_TILE=1;
export const PALETTES={
 gold:['#ffe6ab','#ffd493','#fff2d3','#83daf2','#ffaf86','#f5a9c5'],
 ice:['#c5dbff','#9dbdff','#f6e5ca','#afd8f1','#efb8dc','#adaafa'],
 amber:['#ffd49a','#ffb879','#fde1b6','#c3d6ea','#faf0dc','#dfb997'],
 teal:['#a6efd9','#82ecdf','#c6eaff','#ffe0ad','#a5c8ff','#f6add1'],
 rose:['#ffc2dd','#ffe0b3','#b4d3fc','#ffc8a4','#e5addf','#ffeac5'],
};
export function contains(x,z,pts){
 let b=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){
  const [u,v]=pts[i],[a,c]=pts[j];if((v>z)!==(c>z)&&x<(a-u)*(z-v)/(c-v)+u)b=!b;
 }return b;
}
export function landAt(x,z){return LAND.findIndex(l=>contains(x,z,l.p))}
export function generateWorld(){
 let seed=816616,tiles=new Map(),roads=[],edges=[],count=0,choices=0;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const pick=a=>a[(rand()*a.length)|0];
 function tile(x,z){
  const gx=Math.floor(x/1500),gz=Math.floor(z/1500),k=gx+':'+gz;
  if(!tiles.has(k))tiles.set(k,{x:(gx+.5)*1500,z:(gz+.5)*1500,b:[],points:[],peak:0,colour:'#ffc990'});
  return tiles.get(k);
 }
 const large=[
  [-2290,6170,104,350,118,'gold'],[-1670,6620,112,280,118,'gold'],[1130,6600,124,310,125,'gold'],[1830,6110,124,272,114,'gold'],[2640,6200,149,364,125,'teal'],[3210,6830,115,227,111,'teal'],[1050,8160,145,332,139,'gold'],[3250,8650,130,283,113,'ice'],[3730,8670,160,317,126,'ice'],[-1180,5300,113,279,117,'gold'],[-6320,13500,140,367,150,'ice'],[-6270,14330,148,420,152,'ice'],[-4790,13000,128,350,141,'ice'],[-12610,-7820,127,352,137,'rose'],[18080,7510,118,299,117,'teal'],
 ];
 function box(x,z,w,h,d,style,accent){
  const t=tile(x,z),pal=PALETTES[accent];
  const hue=pick(['#1d293d','#26364b','#2a3c54','#27344c','#20394a','#302f49']);
  t.b.push({x,z,w,h,d,style,tone:hue,roof:pick(['#344663','#445372','#3b5468','#32475c']),glaze:pick(pal),accent,hash:Math.floor(rand()*256)});
  t.peak=Math.max(t.peak,h);t.colour=pal[0];count++;
 }
 for(const [x,z,w,h,d,c] of large)box(x,z,w,h,d,'icon',c);
 const reserved=[...large.map(([x,z])=>({x,z})),...LANDMARKS];
 function point(x,z,c,r=1,key=0){tile(x,z).points.push([x,z,c,r,key]);}
 for(const region of DISTRICTS){
  const {x,z,rx,rz,step,height,accent}=region,pal=PALETTES[accent];
  for(let zz=z-rz;zz<z+rz;zz+=step)for(let xx=x-rx;xx<x+rx;xx+=step){
   const dx=(xx-x)/rx,dz=(zz-z)/rz,q=dx*dx+dz*dz;
   if(q>1.10||rand()<.09||landAt(xx,zz)<0||landAt(xx,zz)===AIRPORT_TILE)continue;
   const n=step<270?2:1, jitter=step*.66;
   for(let j=0;j<n;j++){
    const bx=xx+(rand()-.5)*jitter,bz=zz+(rand()-.5)*jitter,l=landAt(bx,bz);
    if(l<0||l===AIRPORT_TILE||reserved.some(m=>Math.hypot(bx-m.x,bz-m.z)<130))continue;
    const depth=Math.max(0,1-q*.78),r=rand(),w=24+rand()*103;
    const h=9+Math.pow(r,1.8)*height*(.34+depth*.65);
    box(bx,bz,w,h,27+rand()*110,r>.84?'glass':r>.42?'block':'low',accent);
   }
   point(xx,zz,pick(pal),.65+rand()*.71,choices++);
   if(rand()>.36)point(xx+step*.26,zz+step*.29,pick(pal),.5+rand()*.65,choices++);
  }
 }
 for(let i=0;i<18;i++){const x=-1080+rand()*755,z=-846+i*184;box(x,z,57+rand()*87,15+rand()*31,52+rand()*118,'low','teal')}
 box(-810,1150,280,45,179,'glass','teal');box(-530,1270,250,38,160,'glass','ice');
 function path(a,b,c,w,shore=false){
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]); if(len<1)return;
  const entry={a,b,c,w,shore,len};roads.push(entry);
  for(let p=0;p<len;p+=shore?85:108){
   const u=p/len,x=a[0]+u*(b[0]-a[0]),z=a[1]+u*(b[1]-a[1]);
   if(!shore&&landAt(x,z)<0)continue;
   point(x,z,c,shore?1.12:.88,choices++);
   if(shore&&choices%2===0&&p>0&&p<len-50)edges.push([x,z,c,choices]);
  }
 }
 for(const {p} of LAND)for(let i=0;i<p.length;i++)path(p[i],p[(i+1)%p.length],i%2?'#a3eaff':'#ffd3a2',11,true);
 for(const r of DISTRICTS){
  const spacing=r.step*2.5,extent=.85;
  for(let z=r.z-r.rz*extent;z<r.z+r.rz*extent;z+=spacing){
   let a=null;
   for(let x=r.x-r.rx*extent;x<r.x+r.rx*extent;x+=237){
    const inside=landAt(x,z)>=0;
    if(inside&&!a)a=[x,z];
    if(!inside&&a){if(x-a[0]>340)path(a,[x-237,z],'#ffd394',12);a=null}
    else if(inside&&x+237>=r.x+r.rx*extent&&a&&x-a[0]>340)path(a,[x,z],'#ffd394',12);
   }
  }
  for(let x=r.x-r.rx*extent;x<r.x+r.rx*extent;x+=spacing){
   let a=null;
   for(let z=r.z-r.rz*extent;z<r.z+r.rz*extent;z+=250){
    const inside=landAt(x,z)>=0;
    if(inside&&!a)a=[x,z];
    if(!inside&&a){if(z-a[1]>400)path(a,[x,z-250],'#e5b18c',10);a=null}
    else if(inside&&z+250>=r.z+r.rz*extent&&a&&z-a[1]>400)path(a,[x,z],'#e5b18c',10);
   }
  }
 }
 return {tiles:[...tiles.values()],roads,edges,count};
}
