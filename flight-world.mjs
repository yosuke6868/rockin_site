// Fictional geography inspired by Tokyo Bay. Coordinates and distances are in metres.
export const WORLD={minX:-40000,maxX:40000,minZ:-33000,maxZ:48000};
export const TOURS=[
 {id:'center',name:'東京湾から都心',tag:'都心',target:'tokyo',x:-630,z:1180,y:650,bearing:23},
 {id:'waterfront',name:'臨海副都心・湾岸',tag:'臨海',target:'bay',x:3710,z:580,y:445,bearing:-16},
 {id:'west',name:'新宿・西側の街並み',tag:'新宿',target:'shinjuku',x:-7210,z:9550,y:680,bearing:23},
 {id:'south',name:'横浜・みなとみらい',tag:'横浜',target:'yokohama',x:-9530,z:-10500,y:610,bearing:-59},
 {id:'east',name:'千葉港・工業夜景',tag:'千葉港',target:'chiba',x:15400,z:2790,y:490,bearing:40},
 {id:'river',name:'北の川沿い・高架橋',tag:'河川',target:'river',x:1760,z:22700,y:610,bearing:29},
 {id:'hills',name:'多摩丘陵・西の街',tag:'多摩',target:'hills',x:-22940,z:11100,y:720,bearing:-32},
 {id:'strait',name:'湾口・南の入り江',tag:'湾口',target:'strait',x:-6810,z:-17350,y:550,bearing:-35},
 {id:'sumida',name:'隅田川方面・スカイツリー',tag:'下町',target:'sky',x:2600,z:6500,y:470,bearing:23},
 {id:'harbour',name:'横浜港・観覧車の夜景',tag:'横浜港',target:'wheel',x:-9300,z:-9970,y:370,bearing:-69},
];
export const LAND=[
 {tone:'#14232e',p:[[-40000,-32400],[-24500,-32100],[-20900,-27800],[-20700,-23850],[-18150,-21700],[-16500,-19500],[-16100,-19000],[-14400,-15400],[-15800,-11800],[-13300,-10500],[-13350,-8520],[-11200,-7680],[-11100,-6630],[-12100,-5560],[-9800,-4120],[-9350,-1370],[-8120,-440],[-8800,978],[-7400,1850],[-6650,2360],[-5880,2250],[-4920,2770],[-3780,3180],[-2630,3260],[-2020,3780],[-1120,3660],[-190,4070],[810,4050],[2110,4530],[2630,4330],[3030,4680],[3410,5300],[4450,5160],[5110,5640],[6330,5840],[8090,6660],[10200,7680],[12200,9420],[14300,12600],[17700,17300],[19300,26100],[24300,33300],[30350,44500],[39300,48000],[-40000,48000]]},
 {tone:'#202d3b',p:[[-1540,-1080],[727,-1080],[1020,-750],[1200,-410],[1090,1250],[1060,2390],[420,2890],[-780,2850],[-1000,2720],[-1610,1860],[-1600,450]]},
 {tone:'#1b2a38',p:[[1610,2740],[3170,2780],[3360,3050],[3630,3130],[3730,3740],[3490,4240],[1990,4030],[1730,3870],[1410,3370]]},
 {tone:'#192a36',p:[[4660,2430],[6260,2550],[6290,2750],[6550,2800],[6680,3460],[6540,3730],[5620,4070],[5120,3950],[5120,3750],[4340,3620]]},
 {tone:'#192a36',p:[[6600,4310],[7670,4460],[8190,4710],[8260,4890],[8540,5130],[8520,5720],[7190,5930],[6930,5740],[6540,5280]]},
 {tone:'#182833',p:[[15700,1970],[17400,2490],[18700,2870],[20400,3610],[22500,3930],[25800,5550],[29600,7390],[32600,8700],[37600,11600],[40100,13200],[40100,28700],[34300,26800],[22500,20800],[17900,15200],[16600,11100],[14700,8870],[13800,6260],[14740,4380],[15230,4190]]},
 {tone:'#182c37',p:[[-12020,-9910],[-10310,-9940],[-9460,-9130],[-9640,-8410],[-10880,-8230],[-11340,-8610],[-11840,-8590],[-12540,-9400]]},
 {tone:'#203543',p:[[-15720,-17520],[-13160,-17360],[-11380,-15750],[-12510,-14280],[-14380,-15120],[-16600,-15920]]},
 {tone:'#253644',p:[[19600,2220],[22100,2530],[23200,3280],[22450,3850],[21120,3630],[19500,3030]]},
];
export const WATERWAYS=[
 [[-5530,32500],[-2700,30540],[550,29580],[3400,27960],[7200,25490],[9600,22350],[12600,19780],[15150,18800],[15700,18050],[12150,19150],[8960,21750],[6700,24750],[2980,27180],[200,28840],[-2920,29920],[-5810,31900]],
];
export const DISTRICTS=[
 {id:'core',name:'丸の内・都心',x:1550,z:7550,rx:5350,rz:5700,height:234,step:226,accent:'gold'},
 {id:'west',name:'新宿',x:-5600,z:13500,rx:5800,rz:6300,height:290,step:266,accent:'ice'},
 {id:'north',name:'北側の市街地',x:5700,z:17800,rx:11100,rz:12000,height:142,step:410,accent:'amber'},
 {id:'coast',name:'臨海副都心',x:4070,z:3940,rx:5200,rz:1700,height:175,step:182,accent:'teal'},
 {id:'south',name:'横浜',x:-13250,z:-8660,rx:8900,rz:10200,height:236,step:252,accent:'rose'},
 {id:'east',name:'千葉の海岸',x:19900,z:8050,rx:6600,rz:11000,height:173,step:330,accent:'amber'},
 {id:'suburb',name:'西側の市街地',x:-15480,z:12900,rx:11200,rz:15000,height:115,step:422,accent:'amber'},
 {id:'river-north',name:'北の河川沿い',x:8500,z:29200,rx:8900,rz:6400,height:155,step:353,accent:'ice'},
 {id:'hills',name:'多摩丘陵',x:-27300,z:16100,rx:8100,rz:11400,height:119,step:410,accent:'amber'},
 {id:'strait',name:'南の港と入り江',x:-14400,z:-16300,rx:7200,rz:7700,height:145,step:345,accent:'rose'},
 {id:'chiba-port',name:'千葉港湾地区',x:23100,z:4850,rx:6150,rz:2700,height:132,step:275,accent:'teal'},
];
export const LANDMARKS=[
 {id:'tokyo',kind:'orange',x:1080,z:5360,h:365,w:102,c:'#ffad69',name:'東京タワー'},
 {id:'sky',kind:'blue',x:4230,z:9025,h:610,w:80,c:'#a7e2ff',name:'スカイツリー'},
 {id:'shinjuku',kind:'twin',x:-5600,z:13350,h:400,w:150,c:'#c0c9ff',name:'新宿の高層ビル群'},
 {id:'yokohama',kind:'spire',x:-13750,z:-7810,h:400,w:131,c:'#ffdfb7',name:'横浜のスカイライン'},
 {id:'wheel',kind:'wheel',x:-12150,z:-8535,h:184,w:150,c:'#ffb0de',name:'港の観覧車'},
 {id:'chiba',kind:'stacks',x:18360,z:6220,h:260,w:225,c:'#ffc478',name:'千葉港の工業灯'},
 {id:'hills',kind:'blue',x:-26000,z:15370,h:390,w:106,c:'#a7e2ff',name:'多摩丘陵の電波塔'},
 {id:'strait',kind:'beacon',x:-10160,z:-13100,h:160,w:67,c:'#b2ffdf',name:'湾口の白灯台'},
];
export const BRIDGES=[
 {id:'bay',a:[1280,4510],b:[3150,3520],name:'湾岸の橋',c:'#87edff',height:151},
 {a:[-11600,-8750],b:[-9780,-8470],name:'横浜のベイブリッジ',c:'#ffc38d',height:164},
 {a:[5595,3920],b:[7040,4800],name:'海上連絡橋',c:'#ad9aff',height:125},
 {id:'river',a:[3980,26600],b:[5490,27460],name:'北の河川高架橋',c:'#d3afff',height:128},
 {a:[19450,2920],b:[21150,4660],name:'千葉港の連絡橋',c:'#f7d79a',height:138},
];
export function tourTarget(tour){
 const id=(TOURS.find(t=>t.id===tour)??TOURS[0]).target;
 const mark=LANDMARKS.find(m=>m.id===id);
 if(mark)return mark;
 const span=BRIDGES.find(b=>b.id===id);
 return {x:(span.a[0]+span.b[0])/2,z:(span.a[1]+span.b[1])/2,name:span.name};
}
export const HARBOURS=[
 {x:5130,z:3030,heading:1},{x:5490,z:2980,heading:1},{x:5850,z:2940,heading:1},{x:-11240,z:-9320,heading:-1},{x:-10810,z:-9260,heading:-1},{x:17450,z:4050,heading:-1},{x:17890,z:4220,heading:-1},{x:20460,z:2800,heading:-1},{x:21130,z:2870,heading:-1},{x:-13340,z:-15960,heading:-1},
];
export const TIDES=[{x:7900,z:6950,bearing:2.35,size:85},{x:4900,z:-5130,bearing:.7,size:104},{x:-10800,z:-4580,bearing:1.55,size:110},{x:15180,z:5250,bearing:-.35,size:92},{x:3420,z:350,bearing:.90,size:120},{x:-3900,z:-7980,bearing:2.3,size:160},{x:9900,z:-3270,bearing:1.24,size:174},{x:-6180,z:-16700,bearing:5.7,size:122},{x:17600,z:1530,bearing:1.14,size:133}];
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
export function landAt(x,z){
 if(z>18000&&z<32600&&x>-5900&&x<15800&&WATERWAYS.some(p=>contains(x,z,p)))return -1;
 return LAND.findIndex(l=>contains(x,z,l.p));
}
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
 for(const p of WATERWAYS)for(let i=0;i<p.length;i++)path(p[i],p[(i+1)%p.length],'#a5c9ef',7,true);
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
