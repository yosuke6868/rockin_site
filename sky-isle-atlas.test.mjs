import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LAND,STARS,SPRING,GOAL,createRun} from './sky-isle-model.mjs';
const source=readFileSync(new URL('./sky-isle.mjs',import.meta.url),'utf8');
const start=source.indexOf('const destinationList=');
const end=source.indexOf('function updateWaypoint');
const api=new Function('LAND','STARS','SPRING','GOAL',source.slice(start,end)+';return {destinationList,atlasPoint,destinationDone,compass,guidance,mapMarkup}') (LAND,STARS,SPRING,GOAL);
test('atlas represents all model destinations and land plots',()=>{
 const s=createRun(); assert.equal(api.destinationList.length,8);
 for(const d of api.destinationList){const [x,y]=api.atlasPoint(d.x,d.z);assert.ok(x>0&&x<420&&y>0&&y<320);}
 for(const p of LAND){const [x,y]=api.atlasPoint(p.x,p.z);assert.ok(x>0&&x<420&&y>0&&y<320);}
 const svg=api.mapMarkup(s,null);assert.equal((svg.match(/<polygon/g)||[]).length,LAND.length);assert.ok(svg.includes('N ↑'));assert.ok(!svg.includes('NaN'));
});
test('all 64 collection masks and targets render and completed markers are accurate',()=>{
 for(let mask=0;mask<64;mask++){const s={...createRun(),stars:mask};
 for(const d of api.destinationList){assert.equal(api.destinationDone(d,s),d.index!==undefined&&Boolean(mask&(1<<d.index)));const svg=api.mapMarkup(s,d.id);assert.equal((svg.match(/✓/g)||[]).length,mask.toString(2).replace(/0/g,'').length);assert.equal((svg.match(/stroke-dasharray="3 2"/g)||[]).length,1);}}
});
test('compass directions and horizontal distance',()=>{
 for(const [dx,dz,name] of [[0,-1,'北'],[1,-1,'北東'],[1,0,'東'],[1,1,'南東'],[0,1,'南'],[-1,1,'南西'],[-1,0,'西'],[-1,-1,'北西'],[0,0,'近く']])assert.equal(api.compass(dx,dz),name);
 assert.match(api.guidance({x:0,z:0},{x:3,z:4,label:'目的地'}),/南東.*5 m/);
});
