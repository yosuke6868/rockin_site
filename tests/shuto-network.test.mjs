import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NETWORK_ENTRIES,NETWORK_MAINLINES,networkSpec,mainlineCoords} from '../shuto-network.mjs';
import {advance,makeDrive,mapMetres,networkPath,roadHeight,roadPose,route,trackPoint,chooseDaikoku,leaveDaikoku} from '../bayshore-sim.mjs';

const inter=(id,rev=false)=>route(networkPath(id,rev));
const dist=(p,q)=>Math.hypot(p.x-q.x,p.n-q.n);

test('every signed mainline from the atlas is available continuously in both directions',()=>{
 assert.deepEqual(Object.fromEntries(['tokyo','yokohama','saitama','archive'].map(area=>[area,NETWORK_MAINLINES.filter(r=>r.area===area).length])),{tokyo:16,yokohama:8,saitama:3,archive:1});
 for(const entry of NETWORK_ENTRIES){
  const a=inter(entry.id),b=inter(entry.id,true);
  assert.ok(a.network&&b.network&&a.end>1000,entry.id);
  assert.ok(Math.abs(a.end-b.end)<.01,entry.id);
  assert.ok(dist(trackPoint(0,a.id),trackPoint(b.end,b.id))<.01,entry.id);
  assert.ok(dist(trackPoint(a.end,a.id),trackPoint(0,b.id))<.01,entry.id);
  for(const c of [a,b]){
   assert.equal(c.sections[0].from,0);
   assert.equal(c.sections.at(-1).to,c.end);
   for(const [i,section] of c.sections.entries()){
    assert.ok(section.to>section.from,entry.id);
    if(i)assert.equal(section.from,c.sections[i-1].to,entry.id);
   }
   assert.ok(c.starts.length>=1,entry.id);
   const f=makeDrive(c.starts[0].id,undefined,c.id);
   advance(f,.04);
   assert.equal(f.path,c.id);
   assert.ok(f.pos>c.starts[0].from);
  }
 }
});

test('Bayshore connects Kanagawa to Chiba, and the K7 tour crosses Yokohama Bay Bridge',()=>{
 const b=inter('bay-all'),k=inter('yokohama-port');
 assert.ok(b.end>59000&&b.end<66000);
 assert.ok(b.stops.some(({name})=>name==='葛西JCT'));
 assert.deepEqual([b.stops[0].name,b.stops.at(-1).name],['並木','高谷JCT']);
 assert.ok(b.sections.some(({landmark})=>landmark==='鶴見つばさ橋'));
 assert.ok(b.sections.some(({landmark})=>landmark==='多摩川トンネル'));
 assert.deepEqual([...new Set(k.sections.map(x=>x.code))],['K7','K5','B']);
 assert.ok(k.sections.some(({landmark})=>landmark==='横浜北西トンネル'));
 assert.ok(k.sections.some(({landmark})=>landmark==='横浜ベイブリッジ'));
 assert.deepEqual([k.stops[0].name,k.stops.at(-1).name],['横浜青葉JCT','並木']);
 assert.ok(k.starts.some(({name})=>name==='横浜ベイブリッジ'));
});

test('C2 follows the actual shared section of route 5 rather than joining the gap with a straight line',()=>{
 const c2=networkSpec('c2'),five=mainlineCoords('ikebukuro');
 const a=c2.stops.entries().find(([,name])=>name==='熊野町JCT')[0];
 const b=c2.stops.entries().find(([,name])=>name==='板橋JCT')[0];
 const src=five.findIndex(pt=>pt.join()===c2.coords[a].join());
 assert.ok(b-a>=4);
 assert.deepEqual(c2.coords.slice(a,b+1),five.slice(src,src+b-a+1));
});

test('four Ohashi trips have two full turns with a continuous 70 m grade in either direction',()=>{
 for(const id of ['ohashi-n','ohashi-s','ohashi-city-n','ohashi-city-s']){
  for(const rev of [false,true]){
   const c=inter(id,rev),o=c.ohashi,center=mapMetres(o.center),points=c.line.filter(p=>p.d>=o.turnFrom&&p.d<=o.turnTo);
   const start=trackPoint(o.turnFrom,c.id),mid=trackPoint(o.lap2,c.id),end=trackPoint(o.turnTo,c.id);
   assert.ok(dist(start,mid)<.001&&dist(mid,end)<.001);
   let sweep=0;
   for(let i=1;i<points.length;i++){
    let delta=Math.atan2(points[i].n-center.n,points[i].x-center.x)-Math.atan2(points[i-1].n-center.n,points[i-1].x-center.x);
    if(delta>Math.PI)delta-=2*Math.PI;if(delta<-Math.PI)delta+=2*Math.PI;
    sweep+=delta;
   }
   // Planar position repeats after each turn, but altitude does not.
   assert.ok(Math.abs(sweep-(rev?1:-1)*4*Math.PI)<.0001);
   assert.equal(roadHeight(o.end,c.id)-roadHeight(o.start,c.id),rev?70:-70);
   const legs=[o.start,o.turnFrom,o.lap2,o.turnTo,o.end].map(d=>roadHeight(d,c.id));
   for(let i=1;i<legs.length;i++)assert.ok(rev?legs[i]>legs[i-1]:legs[i]<legs[i-1]);
   for(let d=o.start-8;d<o.end+8;d+=8){
    const a=roadPose(d,c.id),b=roadPose(d+8,c.id);
    assert.ok(a.fx*b.fx+a.fn*b.fn>.84,'no instantaneous turn at a joint');
   }
  }
 }
});

test('cruise drives through the spiral and bridges without special input or ending the drive',()=>{
 for(const [id,pick] of [['ohashi-n',x=>x.id==='approach'],['yokohama-port',x=>x.name==='横浜ベイブリッジ']]){
  const c=inter(id),spawn=c.starts.find(pick),drive=makeDrive(spawn.id,undefined,c.id);
  const stop=c.ohashi?.end??c.sections.filter(s=>s.landmark==='横浜ベイブリッジ').at(-1).to;
  for(let i=0;i<18000&&drive.pos<stop&&!drive.done;i++)advance(drive,.04);
  assert.ok(drive.pos>=stop,id);
  assert.equal(drive.crash,null,id);
 }
});

test('Daikoku detour keeps both mainline directions and the K5 connection continuous',()=>{
 for(const id of ['bay-all','bay-west','yokohama-port']){
  for(const rev of [false,true]){
   const a=inter(id,rev),b=route(networkPath(id,rev,true)),p=b.parking;
   assert.ok(p.entry<p.lot&&p.lot<p.stop&&p.stop<p.leave&&p.leave<p.merge);
   assert.ok(p.merge-p.entry>500&&p.merge-p.entry<1550);
   assert.equal(dist(trackPoint(0,a.id),trackPoint(0,b.id)),0);
   assert.ok(dist(trackPoint(a.end,a.id),trackPoint(b.end,b.id))<.001);
   assert.ok(dist(trackPoint(p.entry-25,a.id),trackPoint(p.entry-25,b.id))<.001);
   const spot=trackPoint(p.stop,b.id);
   assert.ok(dist(spot,mapMetres([139.679792,35.461339]))<50);
   assert.ok(b.line.some(x=>x.d===p.merge&&a.line.some(y=>dist(x,y)<.001)));
   assert.equal(roadHeight(p.stop,b.id),3.2);
  }
 }
});

test('Daikoku can be chosen on the road, holds the car parked, and returns to the same trip',()=>{
 for(const id of ['bay-west','yokohama-port']){
  for(const rev of [false,true]){
   const normal=inter(id,rev),detour=route(networkPath(id,rev,true)),p=detour.parking;
   const run=makeDrive(undefined,undefined,normal.id);
   run.pos=p.entry-180;run.cars=[];
   assert.equal(chooseDaikoku(run),true);
   assert.equal(run.pos,p.entry-180);assert.equal(run.path,detour.id);
   assert.equal(chooseDaikoku(run),true);assert.equal(run.path,normal.id);
   assert.equal(chooseDaikoku(run),true);
   for(let i=0;i<3000&&!run.parked&&!run.done;i++)advance(run,.04);
   assert.equal(run.parked,true);
   assert.equal(run.speed,0);assert.equal(run.pos,p.stop);
   assert.equal(chooseDaikoku(run),false);
   advance(run,10,{gas:true});assert.equal(run.pos,p.stop);
   assert.equal(leaveDaikoku(run),true);assert.equal(run.parked,false);
   for(let i=0;i<5000&&run.pos<p.merge+30&&!run.done;i++)advance(run,.04);
   assert.ok(run.pos>=p.merge+30);assert.equal(run.crash,null);assert.equal(run.parked,false);
  }
 }
});
