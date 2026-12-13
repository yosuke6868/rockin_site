import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BILLBOARD_AUDIO_SECONDS,BILLBOARD_PERIOD,billboardCue,broadcastMix,billboardJingle,createBillboardSpeaker,createBroadcastNarrator,broadcastTracks} from '../shibuya-walk-billboard.mjs';
import {billboardMesh,billboardPosition,newsScreenLines,paintNewsTile,NEWS_TILE_RECT,emergencyVehicleMesh,emergencyCrewMesh,VERTEX_FLOATS as V} from '../shibuya-walk-mesh.mjs';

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
 const legacyRules=JSON.parse(read('tests/fixtures/legacy-worker-module-rules.json'));
 assert.ok(legacyRules.some(r=>r.type==='Text'&&r.globs.includes('**/shibuya-walk-billboard.mjs')));
 for(const name of ['render','software']){
  const renderer=read('shibuya-walk-'+name+'.mjs');
  assert.match(renderer,/cue=billboardCue\(s\.time\)/);
  assert.match(renderer,/ads\[cue.frame\]/);
  assert.match(renderer,/paintNewsTile\(.+,newsBody\)/);
 }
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
 const assetRoot=new URL('../',import.meta.url),worker=readFileSync(new URL('worker.js',assetRoot),'utf8');
 for(const [track,path] of Object.entries(broadcastTracks)){
  const bytes=readFileSync(new URL('shibuya-media/'+path.split('/').at(-1),assetRoot));
  assert.ok(bytes.length>20000);
  assert.equal(bytes.toString('ascii',0,3),'ID3');
  assert.ok(worker.includes(path)&&worker.includes('audio/mpeg'),track);
 }
});

const flush=()=>new Promise(resolve=>setImmediate(resolve));
function narrationFixture(getAudio){
 const calls=[],sources=[];
 const audio={
  currentTime:12,destination:{},
  createGain:()=>({connect(){},gain:{value:0}}),
  createBufferSource(){
   const source={connect(){},disconnect(){},start:(...x)=>calls.push(['start',source.buffer.id,...x]),stop:()=>calls.push(['stop',source.buffer.id])};
   sources.push(source);return source;
  },
  decodeAudioData:async data=>({id:data,duration:9.6}),
 };
 const load=async url=>{
  calls.push(['fetch',url]);
  await getAudio?.(url);
  return {ok:true,arrayBuffer:async()=>url};
 };
 return {calls,sources,narrate:createBroadcastNarrator(audio,load)};
}

test('news starts from the built-in Japanese audio without browser voices, is reused and mutes immediately',async()=>{
 const {calls,narrate}=narrationFixture(),news=billboardCue(24.31);
 narrate(news,false);
 await flush();
 assert.deepEqual(calls,[]);
 narrate(news,true);
 await flush();
 assert.deepEqual(calls,[['fetch',broadcastTracks.news],['start',broadcastTracks.news,12,0]]);
 narrate(billboardCue(26,true),true); // Do not interrupt a sentence if a lane closes.
 await flush();
 assert.equal(calls.length,2);
 narrate(news,false);
 assert.deepEqual(calls.at(-1),['stop',broadcastTracks.news]);
 narrate(billboardCue(24.31+BILLBOARD_PERIOD),true);
 await flush();
 assert.equal(calls.filter(x=>x[0]==='fetch').length,1);
 assert.equal(calls.filter(x=>x[0]==='start').length,2);
});

test('an audio download finishing after mute or a program change cannot play a stale clip',async()=>{
 const blockers={};
 const {calls,narrate}=narrationFixture(url=>new Promise(resolve=>{blockers[url]=resolve}));
 narrate(billboardCue(13),true);
 await flush();
 narrate(billboardCue(26,true),true);
 await flush();
 blockers[broadcastTracks.weather]();
 await flush();
 assert.ok(!calls.some(x=>x[0]==='start'));
 narrate(billboardCue(26,true),false);
 blockers[broadcastTracks.closed]();
 await flush();
 assert.ok(!calls.some(x=>x[0]==='start'));
});

test('scene announcements are removed and broadcast captions are off by default',()=>{
 const root=new URL('../',import.meta.url);
 const html=readFileSync(new URL('shibuya-walk.html',root),'utf8');
 const client=readFileSync(new URL('shibuya-walk-client.js',root),'utf8');
 assert.doesNotMatch(html+client,/incidentBoard|personReaction|救急隊が患者を搬送中|患者を収容中/);
 assert.match(html,/<input id="captionToggle" type="checkbox">/);
 assert.match(html,/id="broadcastCaption"[^>]+hidden/);
 assert.match(client,/caption\.hidden=!captions/);
 assert.doesNotMatch(client+readFileSync(new URL('shibuya-walk-billboard.mjs',root),'utf8'),/speechSynthesis|broadcastVoicePcm/);
});

test('the news tile displays the complete supplied story, with a separate on-screen title',()=>{
 const story='駅前の写真展で、夜の交差点を写した写真が並んでいます。散歩の途中にご覧ください。';
 const rendered=[],transforms=[];
 const ctx={save(){},restore(){},fillRect(){},translate:(...a)=>transforms.push(a),scale:(...a)=>transforms.push(a),
  fillText:(text,...args)=>rendered.push({text,args})};
 paintNewsTile({getContext:()=>ctx},story);
 assert.deepEqual(transforms[0],[NEWS_TILE_RECT.x,NEWS_TILE_RECT.y]);
 const expected=newsScreenLines(story);
 assert.deepEqual(rendered.slice(2,-1).map(x=>x.text),expected);
 assert.equal(expected.join(''),story);
 assert.ok(expected.every(s=>s.length<=14&&!/^[、。]/u.test(s)));
 assert.equal(rendered[0].text,'街のニュース');
 assert.match(rendered.at(-1).text,/架空放送/);
 assert.equal(newsScreenLines('渋谷'.repeat(28)).join('').length,56);
 const closed=billboardCue(25,true);
 assert.match(closed.boardText,/通行止め/);
 assert.notEqual(closed.boardText,billboardCue(25).boardText);
});
