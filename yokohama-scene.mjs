// Positions are approximate WGS84 anchors. PA control points are a schematic
// interpretation of GSI's air photo, not a lane survey or navigation data.
const deg=Math.PI/180;
export const paPoint=([x,y])=>[
 (116391+x/256)*360/(2**17)-180,
 Math.atan(Math.sinh(Math.PI*(1-2*(51710+y/256)/(2**17))))/deg,
];
export const DAIKOKU_CENTER=paPoint([252,415]);
export const DAIKOKU_JCT=[139.678971,35.461755];
export const DAIKOKU_COURSES=['bay-west','bay-all','yokohama-port'];
export const daikokuAvailable=id=>DAIKOKU_COURSES.includes(id);
export const PA_AISLE=[[225,446],[244,424],[259,406],[286,374]];
export const PA_APPROACH={
 bridge:[[56,517],[100,466],[143,445],[197,449]],
 tokyo:[[378,155],[328,186],[267,223],[245,269],[269,325],[249,363],[207,391],[197,432]],
 k5:[[52,192],[88,227],[128,239],[162,269],[179,321],[173,381],[189,427],[207,449]],
};
export const PA_DEPARTURE={
 bridge:[[328,331],[360,308],[397,317],[419,361],[410,411],[372,454],[311,485],[243,489],[178,474],[127,504],[66,557]],
 tokyo:[[323,336],[379,291],[418,239],[428,197],[411,159],[415,128],[457,92]],
 k5:[[323,334],[358,290],[369,249],[344,205],[286,177],[219,154],[145,151],[91,127]],
};

export const YOKOHAMA_SIGHTS=[
 {id:'landmark',name:'横浜ランドマークタワー',ll:[139.63129,35.45499],height:296,width:78,kind:'tower'},
 {id:'wheel',name:'コスモクロック21',ll:[139.63666,35.45537],height:112.5,width:100,kind:'wheel'},
 {id:'sail',name:'ヨコハマ グランド インターコンチネンタル ホテル',ll:[139.63768,35.45755],height:140,width:89,kind:'sail'},
 {id:'brick',name:'横浜赤レンガ倉庫',ll:[139.64275,35.45258],height:19,width:96,kind:'brick'},
 {id:'marine',name:'横浜マリンタワー',ll:[139.64868,35.44388],height:106,width:24,kind:'marine'},
];

const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

// Cubic Hermite through hand-checked waypoints. The first and last edge keep
// the parent road's heading, so switching paths does not create a sharp kink.
export function paCurve(knots,previous,next){
 const pts=[previous,...knots,next],out=[knots[0]],indices=[0];
 for(let i=1;i<pts.length-2;i++){
  const a=pts[i],b=pts[i+1],before=pts[i-1],after=pts[i+2];
  const len=dist(a,b),steps=Math.max(3,Math.ceil(len/4));
  const v=(a,b)=>{const d=dist(a,b)||1;return b.map((p,j)=>(p-a[j])/d)};
  const [u,w]=[v(before,b),v(a,after)];
  if(i===1)u.splice(0,2,...v(previous,a));
  if(i===pts.length-3)w.splice(0,2,...v(b,next));
  const m=len*clamp(Math.min(dist(before,a),dist(b,after))/len+.3,.40,.93);
  for(let j=1;j<=steps;j++){
   const t=j/steps,tt=t*t,ttt=tt*t;
   out.push(t===1?b:a.map((x,k)=>(2*ttt-3*tt+1)*x+(ttt-2*tt+t)*m*u[k]+(-2*ttt+3*tt)*b[k]+(ttt-tt)*m*w[k]));
  }
  indices.push(out.length-1);
 }
 return {out,indices};
}
