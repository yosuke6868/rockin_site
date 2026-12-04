import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {START,canStand,verticalTan} from '../shibuya-walk-world.mjs';
import {billboardPosition,billboardMesh,VERTEX_FLOATS} from '../shibuya-walk-mesh.mjs';
import {billboardCue} from '../shibuya-walk-billboard.mjs';

test('opening view has a safe viewpoint and a non-blank screen without changing broadcast cues',()=>{
 assert.ok(canStand(START.x,START.z,.42));
 const {x,z}=billboardPosition,dx=x-START.x,dz=z-START.z;
 const angle=Math.abs(Math.atan2(dx,dz)-START.yaw);
 assert.ok(Math.tan(angle) < verticalTan(390/610)*390/610);
 assert.equal(billboardCue(0).program,null);
 assert.equal(billboardCue(3).program,'ad');
 assert.equal(billboardCue(25).program,'news');
 const expected=[15,16,17,18,19,40];
 for(const [frame,tile] of expected.entries()){
  const data=billboardMesh(frame).data;
  assert.equal(data.length,6*VERTEX_FLOATS);
  assert.ok(data.every(Number.isFinite));
  assert.equal(Math.floor(data[6]*8)+8*Math.floor(data[7]*8),tile);
 }
});

test('the campaign is a small same-origin WebP',()=>{
 const url=name=>new URL('../'+name,import.meta.url);
 const tex=readFileSync(url('shibuya-media/cross-campaign.webp'));
 assert.equal(tex.toString('ascii',8,12),'WEBP');assert.ok(tex.length<40_000);
 assert.match(readFileSync(url('worker.js'),'utf8'),/'\/shibuya\/cross-campaign\.webp':\[crossCampaign,'image\/webp'\]/);
});
