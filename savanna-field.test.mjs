import test from 'node:test';
import assert from 'node:assert/strict';
import {cameraView,worldPoint,fieldKey,readFieldLog,fieldProgress,createSavanna,advance} from './savanna-sim.mjs';

test('camera projection and selection inverse agree across orientations',()=>{
  for(const [w,h] of [[320,400],[960,640],[1920,1080],[680,1120]]){
    for(const mode of ['wide','pond','follow']){
      for(const a of createSavanna().animals){
        const v=cameraView(w,h,mode,a),x=a.x*v.scale+v.x,y=a.y*v.scale+v.y;
        const p=worldPoint(v,x,y);
        assert.ok(Math.abs(p.x-a.x)<1e-6&&Math.abs(p.y-a.y)<1e-6);
        if(mode==='follow')assert.ok(x>=0&&x<=w&&y>=0&&y<=h);
      }
    }
  }
});
test('all observation goals are attainable under existing animal routes',()=>{
  const world=createSavanna(),seen=new Set();
  for(let i=0;i<1800;i++){
    advance(world,.1);
    for(const a of world.animals){
      const key=fieldKey(a.kind,a.state,'day');
      if(key)seen.add(key);
    }
  }
  assert.equal(seen.size,10);
  assert.ok(fieldProgress([...seen]).every(g=>g.done));
});
test('invalid, duplicate, and impossible records do not affect progress',()=>{
  assert.deepEqual(readFieldLog(['elephant:drink:day','elephant:drink:day','lion:drink:day','bad','zebra:walk:night']),['elephant:drink:day','zebra:walk:night']);
  assert.deepEqual(readFieldLog(null),[]);
  assert.ok(fieldProgress([]).every(g=>!g.done));
});
