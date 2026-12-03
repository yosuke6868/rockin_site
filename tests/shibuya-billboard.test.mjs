import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BILLBOARD_AUDIO_SECONDS,BILLBOARD_PERIOD,billboardCue,broadcastMix,billboardJingle,createBillboardSpeaker,createBroadcastVoice,broadcastVoicePcm} from '../shibuya-walk-billboard.mjs';
import {billboardMesh,billboardPosition,emergencyVehicleMesh,emergencyCrewMesh,VERTEX_FLOATS as V} from '../shibuya-walk-mesh.mjs';

test('the large sign has a timed three-frame ad and a longer quiet period',()=>{
 assert.deepEqual([0,2,3.64,3.66,6.44,6.46,11.65].map(t=>billboardCue(t).frame),[0,1,1,2,2,3,0]);
 assert.equal(billboardCue(2+BILLBOARD_AUDIO_SECONDS-.01).audible,true);
 assert.equal(billboardCue(2+BILLBOARD_AUDIO_SECONDS+.01).audible,false);
 const again=billboardCue(2+BILLBOARD_PERIOD+.5);
 assert.equal(again.cycle,1);assert.equal(again.offset,.5);assert.ok(again.audible);
 const signs=[1,2,3].map(i=>billboardMesh(i).data);
 assert.ok(signs.every(d=>d.length===6*V&&d.every(Number.isFinite)));
 assert.ok(signs.every(d=>d[2]<billboardPosition.z));
 assert.deepEqual(signs.map(d=>Math.floor(d[6]*8)),[0,1,2]); // Three different atlas cells.
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 assert.match(read('worker.js'),/'\/shibuya-walk-billboard\.mjs':\[walkBillboard/);
 assert.match(read('wrangler.json'),/shibuya-walk-billboard\.mjs/);
 for(const name of ['render','software'])assert.match(read('shibuya-walk-'+name+'.mjs'),/billboardCue\(s\.time\)\.frame/);
});

test('the voiced jingle is deterministic, bounded and has a map-wide fixed mix',()=>{
 const one=billboardJingle(),two=billboardJingle();
 assert.equal(one.length,Math.ceil(BILLBOARD_AUDIO_SECONDS*22050));
 assert.deepEqual(one,two);
 const rms=Math.sqrt(one.reduce((sum,x)=>sum+x*x,0)/one.length);
 const peak=one.reduce((m,x)=>Math.max(m,Math.abs(x)),0);
 assert.ok(rms>.05&&rms<.25&&peak<.75);
 assert.deepEqual(broadcastMix,{gain:.59,pan:0});
});

test('audio waits for opt-in, starts in the right part of the advert, and mutes or stops cleanly',()=>{
 const calls=[],dest={};
 const wire=()=>({connect(to){return to},disconnect(){}});
 const ctx={
  destination:dest,currentTime:7,
  createBuffer:(_channels,n,rate)=>({duration:n/rate,getChannelData:()=>new Float32Array(n)}),
  createGain:()=>({...wire(),gain:{setTargetAtTime:n=>calls.push(['gain',n])}}),
  createStereoPanner:()=>({...wire(),pan:{setTargetAtTime:n=>calls.push(['pan',n])}}),
  createBufferSource:()=>({...wire(),start:(t,o)=>calls.push(['start',t,o]),stop:()=>calls.push(['stop'])}),
 };
 const run=createBillboardSpeaker(ctx),mix={gain:.25,pan:.43};
 run(billboardCue(2.5),mix,false);
 assert.equal(calls.some(a=>a[0]==='start'),false);
 run(billboardCue(3),mix,true);
 run(billboardCue(3.12),mix,true);
 assert.deepEqual(calls.filter(a=>a[0]==='start'),[['start',7,1]]);
 run(billboardCue(3.5),mix,false);
 assert.deepEqual(calls.at(-1),['stop']);
 run(billboardCue(4),mix,true);
 run(billboardCue(7),mix,true);
 assert.deepEqual(calls.filter(a=>a[0]==='start').at(-1),['start',7,2]);
 assert.deepEqual(calls.at(-1),['stop']);
 run(billboardCue(2+BILLBOARD_PERIOD),{...mix,gain:0},true);
 assert.equal(calls.filter(a=>a[0]==='start').length,2);
});

test('close responders have detailed individualized crew meshes and a lofted fire and medical shell',()=>{
 const normals=(d,pick)=>{
  const ns=new Set();
  for(let at=0;at<d.length;at+=V)if(pick(d,at))ns.add(d.slice(at+10,at+13).map(x=>x.toFixed(3)).join('/'));
  return ns.size;
 };
 for(const k of ['police','fire','ambulance']){
  const near=emergencyCrewMesh(k,true).data,far=emergencyCrewMesh(k,false).data;
  assert.ok(near.length>far.length*1.5&&near.every(Number.isFinite));
  assert.ok(normals(near,(d,i)=>d[i+1]>1.49&&d[i+9]===.34)>70);
  const car=emergencyVehicleMesh(k,true).data;
  if(k!=='police')assert.ok(normals(car,(d,i)=>d[i+1]>1.75&&d[i+2]<-.45&&d[i+9]===5)>120);
 }
 const clothes=['police','fire','ambulance'].map(k=>emergencyCrewMesh(k,true).data.slice(3,6));
 assert.equal(new Set(clothes.map(a=>a.join('/'))).size,3);
});

test('weather and traffic news use Japanese speech and matching fictional subtitles',()=>{
 const weather=billboardCue(13),news=billboardCue(26,true),calm=billboardCue(26,false);
 assert.equal(weather.frame,4);assert.match(weather.spoken,/晴れ/);assert.equal(weather.spoken,weather.caption);
 assert.equal(news.frame,5);assert.match(news.caption,/通行止め/);assert.doesNotMatch(calm.caption,/通行止め/);
 assert.ok([weather,news].every(c=>c.label.includes('架空放送')));
 const screens=[4,5].map(i=>billboardMesh(i).data);
 assert.ok(screens.every(q=>q.length===V*6));
 const spoken=[],ja={lang:'ja-JP',name:'日本語'},en={lang:'en-US',name:'English'};
 const synth={getVoices:()=>[en,ja],speak:u=>spoken.push(u),cancel:()=>spoken.push('cancelled')};
 const control=createBroadcastVoice(synth,class {constructor(text){this.text=text}});
 control.sync(weather,false);assert.equal(spoken.length,0);
 control.sync(weather,true);control.sync(weather,true);
 assert.equal(spoken[0].text,weather.caption);assert.equal(spoken[0].lang,'ja-JP');assert.equal(spoken[0].voice,ja);
 assert.equal(spoken.length,1);
 control.sync(news,true);
 assert.equal(spoken.at(-1).text,news.caption);
 control.sync(news,false);assert.equal(spoken.at(-1),'cancelled');
});
