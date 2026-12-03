import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {EDITION_MS,ShibuyaBroadcast,shibuyaBroadcastResponse} from '../shibuya-broadcast-api.mjs';
import {createWalkEditions} from '../shibuya-walk-editions.mjs';
import {billboardCue,BILLBOARD_PERIOD} from '../shibuya-walk-billboard.mjs';

const ad='好きな街で働こう。シブワーク。';
const news='駅前の写真展では、この街の夜を写した作品が並んでいます。';
function fixture(run){
 const db=new DatabaseSync(':memory:'),tasks=[];
 const ctx={storage:{sql:{exec(query,...args){
  const statement=db.prepare(query);
  return query.startsWith('SELECT')?{toArray:()=>statement.all(...args)}:statement.run(...args);
 }},transactionSync(fn){db.exec('BEGIN');try{fn();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}},waitUntil:p=>tasks.push(p)};
 const env={SHIBUYA_BROADCAST_AI:'on',AI:{run}};
 const create=()=>new ShibuyaBroadcast(ctx,env);
 return {create,tasks};
}

test('one edition is coalesced and cached across overlapping visits and object eviction',async t=>{
 t.mock.timers.enable({apis:['Date'],now:EDITION_MS*100});
 let calls=0,release;
 const {create}=fixture((model,body)=>{
  calls++;assert.match(model,/llama/);assert.equal(body.max_tokens,160);
  assert.match(body.messages[0].content,/架空/);
  return new Promise(resolve=>{release=resolve});
 });
 const gate=create(),a=gate.fetch(),b=gate.fetch();
 await Promise.resolve();
 release({response:JSON.stringify({ad,news})});
 const expected={source:'ai',expires:EDITION_MS*101,ad,news};
 assert.deepEqual(await (await a).json(),expected);
 assert.deepEqual(await (await b).json(),expected);
 assert.deepEqual(await (await create().fetch()).json(),expected);
 assert.equal(calls,1);
});

test('invalid generation burns the slot and Cloudflare quota failure pauses the whole day',async t=>{
 t.mock.timers.enable({apis:['Date'],now:EDITION_MS*120});
 let calls=0;
 const {create}=fixture(async()=>{
  calls++;
  if(calls===1)return {response:{ad:'<script>',news}};
  if(calls===2)throw Object.assign(new Error('Account limited'),{code:3036});
  return {response:{ad,news}};
 });
 const reply=async gate=>(await (await gate.fetch()).json()).source;
 assert.equal(await reply(create()),'local');assert.equal(await reply(create()),'local');
 assert.equal(calls,1);
 t.mock.timers.setTime(EDITION_MS*121);
 assert.equal(await reply(create()),'local');
 t.mock.timers.setTime(EDITION_MS*125);
 assert.equal(await reply(create()),'local');assert.equal(calls,2);
 t.mock.timers.setTime(EDITION_MS*132);
 assert.equal(await reply(create()),'ai');assert.equal(calls,3);
});

test('disabled or unavailable binding falls back, rejecting writes and cross-site browser requests',async()=>{
 const endpoint='https://walk.example/api/shibuya/broadcast';
 assert.equal((await shibuyaBroadcastResponse(new Request(endpoint,{method:'POST'}),{})).status,405);
 assert.equal((await shibuyaBroadcastResponse(new Request(endpoint,{headers:{'Sec-Fetch-Site':'cross-site'}}),{})).status,403);
 const response=await shibuyaBroadcastResponse(new Request(endpoint),{});
 assert.equal(response.headers.get('Cache-Control'),'no-store');
 assert.deepEqual(await response.json(),{source:'local'});
});

function browser({support=true}={}){
 let calls=0;const audio=[];
 class Utterance{constructor(text){this.text=text}}
 const synth={getVoices:()=>support?[{lang:'ja-JP',localService:true}]:[{lang:'ja-JP',localService:false}],
  speak:u=>audio.push(u),cancel:()=>audio.push('cancel')};
 const player=createWalkEditions({now:()=>1000,synth,Utterance,
  fetchEdition:async()=>{calls++;return Response.json({ad,news,source:'ai',expires:2000})}});
 return {player,calls:()=>calls,audio};
}
test('original in-progress ad is unchanged, new AI slots speak once, and closure bulletins are original',async()=>{
 const {player,calls,audio}=browser();
 assert.equal(calls(),0);
 assert.equal(player.resolve(billboardCue(2.1),true).edition,undefined);
 await Promise.all([player.load(),player.load()]);assert.equal(calls(),1);
 assert.equal(player.resolve(billboardCue(6.5),true).edition,undefined);
 const bulletin=player.resolve(billboardCue(24.4),true);
 assert.equal(bulletin.caption,news);
 assert.equal(player.play(bulletin,true),true);
 player.play(bulletin,true);
 assert.equal(audio.length,1);assert.equal(audio[0].lang,'ja-JP');assert.equal(audio[0].text,news);
 player.play(bulletin,false);
 assert.equal(audio[1],'cancel');assert.equal(player.resolve(billboardCue(25),true).edition,undefined);
 assert.equal(player.resolve(billboardCue(24.4+BILLBOARD_PERIOD,true),true).voiceTrack,'closed');
 const cue=player.resolve(billboardCue(6.5+BILLBOARD_PERIOD*2),true);
 assert.equal(cue.spoken,ad);assert.equal(player.play(cue,true),true);
 audio.at(-1).onerror();
 assert.equal(player.resolve(billboardCue(7+BILLBOARD_PERIOD*2),true).edition,undefined);
});
test('subtitle-only still uses scripts without a local Japanese voice; sound falls back to recorded Japanese',async()=>{
 const {player}=browser({support:false});
 await player.load();
 assert.equal(player.resolve(billboardCue(24.4),false).caption,news);
 assert.equal(player.resolve(billboardCue(24.45),true).edition,undefined);
 assert.equal(player.resolve(billboardCue(24.45),true).boardText,news);
 assert.equal(player.resolve(billboardCue(24.4+BILLBOARD_PERIOD,true),false).boardText,billboardCue(24.4,true).boardText);
 assert.equal(player.resolve(billboardCue(24.4+BILLBOARD_PERIOD),true).voiceTrack,'news');
});
