import {Mesh} from './shibuya-walk-mesh.mjs';
const dark='#253349',wood='#9e714a',metal='#a4c0d7',white='#eaf3fc',pink='#f680c0',
 blue='#5ca2d9',yellow='#f7cd62',orange='#ff9f51',green='#73d9a0';
const pole=(b,x,z,y,h,c=metal)=>b(x,y,z,.069,h,.069,c);
const board=(b,c,x=0,z=0)=>{
 pole(b,x-.29,z,0,1.25);pole(b,x+.24,z,0,1.25);
 b(x-.38,.65,z-.065,.72,.53,.13,c);
 b(x-.32,.91,z-.075,.60,.08,.021,white);
};
const table=(b,c=wood)=>{
 for(const x of [-.65,.56])for(const z of [-.28,.21])b(x,0,z,.08,.75,.08,dark);
 b(-.74,.73,-.34,1.48,.12,.68,c);
};
const speaker=b=>{
 b(-.31,0,-.24,.62,.82,.48,dark);
 for(const y of [.19,.52])b(-.18,y,-.255,.36,.24,.03,'#59718d');
};
const crate=(b,x,z,y=.0,c=wood)=>b(x,y,z,.43,.31,.4,c);
const shapes={
 tripod:b=>{for(const [x,z] of [[-.29,0],[.23,0],[0,.25]])pole(b,x,z,0,1.18);b(-.24,1.13,-.18,.48,.22,.3,dark);b(-.10,1.18,.09,.20,.15,.15,metal)},
 mat:b=>{b(-2,0,-.53,4,.025,1.56,'#35628a');b(-2,.03,.97,4,.013,.05,pink)},
 speaker,amp:speaker,
 case:b=>{b(-.56,.03,-.24,1.12,.12,.48,dark);b(-.37,.155,-.18,.74,.033,.36,'#5b3f68')},
 'magic-table':b=>{table(b,'#704ab0');b(-.52,.28,-.37,1.05,.53,.06,'#6a397c');b(-.16,.85,-.08,.32,.22,.3,dark);b(-.25,.85,-.15,.5,.045,.44,dark)},
 'market-table':b=>{table(b);for(const [x,c] of [[-.50,yellow],[-.04,blue],[.40,pink]])b(x,.85,-.13,.27,.14,.28,c)},
 rack:b=>{for(const x of [-.43,.37])pole(b,x,0,0,1.46);b(-.48,1.37,0,.98,.07,.07,metal);for(const [x,c] of [[-.4,green],[-.13,blue],[.14,pink]])b(x,.72,-.058,.21,.58,.17,c)},
 'food-cart':b=>{b(-.76,.10,-.39,1.52,.78,.78,'#ffbf79');b(-.85,.83,-.46,1.7,.10,.92,wood);for(const x of [-.68,.61])pole(b,x,.31,.9,.8);b(-.89,1.66,-.44,1.78,.16,.87,'#e07353');for(const x of [-.4,0,.40])b(x,.94,-.14,.19,.17,.21,white);for(const x of [-.56,.42])b(x,0,-.42,.18,.22,.87,dark)},
 donation:b=>{pole(b,0,0,0,1.2);b(-.34,.69,-.12,.68,.51,.25,white);b(-.29,.88,-.13,.58,.09,.035,pink);b(-.22,0,-.33,.44,.37,.42,wood)},
 'guide-sign':b=>board(b,blue), 'festival-sign':b=>board(b,'#e2738b'), 'taxi-sign':b=>board(b,yellow),
 'balloon-rack':b=>{for(const [x,y,c] of [[-.5,1.7,pink],[-.05,2.14,yellow],[.37,1.88,blue],[.65,2.37,green]]){pole(b,x,0,.3,y-.3);b(x-.19,y,-.16,.38,.38,.32,c);b(x-.13,y+.38,-.12,.26,.09,.24,c)}b(-.5,0,-.24,1.23,.32,.49,'#684f7f')},
 bucket:b=>{b(-.31,0,-.29,.62,.38,.58,blue);b(-.28,.375,-.26,.56,.023,.52,'#c1f0fc');pole(b,.63,0,0,.55)},
 'cleanup-kit':b=>{b(-.39,0,-.38,.78,.7,.74,green);b(-.43,.69,-.42,.86,.11,.82,dark);pole(b,.52,-.12,0,1.32,wood);b(.4,.05,-.22,.23,.19,.25,yellow)},
 'parcel-cart':b=>{b(-.66,.12,-.31,1.32,.12,.62,metal);for(const x of [-.54,.4])b(x,0,-.35,.16,.17,.7,dark);for(const x of [-.56,.52])pole(b,x,.24,.22,.69);b(-.57,.85,.24,1.16,.07,.07,metal);crate(b,-.47,-.2,.24);crate(b,.05,-.17,.24,'#ce965d');crate(b,-.31,-.12,.55)},
 cones:b=>{for(const [x,z] of [[-1.05,-.42],[.05,.19],[1.1,-.27]]){b(x-.18,0,z-.18,.36,.06,.36,dark);b(x-.12,.06,z-.12,.24,.17,.24,orange);b(x-.074,.23,z-.075,.15,.12,.15,white);b(x-.037,.35,z-.038,.075,.14,.075,orange)}},
 'work-light':b=>{pole(b,0,0,0,1.4);b(-.19,1.30,-.10,.38,.24,.20,yellow,1.1)},
 wallet:b=>{b(-.13,.03,-.075,.26,.063,.15,yellow,.30);b(-.12,.093,-.065,.24,.011,.04,dark)},
 umbrella:b=>{pole(b,0,0,0,2.16);b(-.78,1.94,-.78,1.56,.10,1.56,blue);b(-.57,2.04,-.57,1.14,.13,1.14,'#487aa7');b(-.31,2.17,-.31,.62,.08,.62,'#739dd4')},
 rail:b=>{pole(b,0,-.62,0,.88);pole(b,0,1.3,0,.88);b(-.039,.57,-.61,.078,.12,1.96,yellow)}
};
export function streetPropsMesh(kind){
 const mesh=new Mesh();
 shapes[kind]?.((x,y,z,w,h,d,color,em=.24)=>mesh.box(x,y,z,w,h,d,color,{em}));
 return mesh;
}
