import {carPose,CAR_BREAK_HITS,ELECTION_STAND,phaseOf} from './shibuya-walk-world.mjs';

const TRACKS={
 truck:{url:'/shibuya/walk-voice-truck-ja.mp3',radius:25,level:.83,rest:1.65},
 election:{url:'/shibuya/walk-voice-election-ja.mp3',radius:15,level:.72,rest:4.2},
};
const CROSSINGS=[[-11.55,-10.4],[11.56,10.5],[11.35,-10.25],[-11.36,10.36]];
export function streetMix(player,source,radius,level=1){
 const x=source.x-player.x,z=source.z-player.z,d=Math.hypot(x,z);
 const f=Math.max(0,1-d/radius);
 return {gain:level*f*f,pan:Math.max(-.88,Math.min(.88,(x*Math.cos(player.yaw)-z*Math.sin(player.yaw))/Math.max(2,d)))};
}
export function streetSources(s,p){
 const truck=s.cars.find(c=>c.promo&&c.damage?.hits!==CAR_BREAK_HITS);
 const crossing=phaseOf(s).walk?CROSSINGS.map(([x,z])=>streetMix(p,{x,z},8.0,.18)).sort((a,b)=>b.gain-a.gain)[0]:null;
 return {truck:truck?streetMix(p,carPose(truck),TRACKS.truck.radius,TRACKS.truck.level):null,
  election:streetMix(p,ELECTION_STAND,TRACKS.election.radius,TRACKS.election.level),crossing};
}
export function createStreetSpeakers(ctx,fetchAudio=globalThis.fetch){
 const voices=Object.fromEntries(Object.entries(TRACKS).map(([id,track])=>{
  const gain=ctx.createGain(),filter=ctx.createBiquadFilter(),pan=ctx.createStereoPanner?.();
  gain.gain.value=0;filter.type='highpass';filter.frequency.value=id==='truck'?135:210;
  filter.connect(gain);if(pan)gain.connect(pan).connect(ctx.destination);else gain.connect(ctx.destination);
  return [id,{...track,gain,pan,filter,job:null,source:null,clip:null}];
 }));
 const chirpGain=ctx.createGain(),chirpPan=ctx.createStereoPanner?.();
 chirpGain.gain.value=0;
 if(chirpPan)chirpGain.connect(chirpPan).connect(ctx.destination);else chirpGain.connect(ctx.destination);
 let lastChirp=-Infinity;
 function load(v){
  v.clip??=Promise.resolve().then(()=>fetchAudio(v.url)).then(r=>{
   if(!r.ok)throw new Error('Street audio '+r.status);
   return r.arrayBuffer();
  }).then(data=>ctx.decodeAudioData(data)).then(audio=>{
   const loop=ctx.createBuffer(1,audio.length+Math.round(v.rest*audio.sampleRate),audio.sampleRate);
   loop.copyToChannel(audio.getChannelData(0),0);
   return loop;
  }).catch(error=>{v.clip=null;throw error});
  return v.clip;
 }
 function play(s,p,enabled){
  const mix=enabled?streetSources(s,p):{},now=ctx.currentTime;
  let prominent=0;
  for(const [id,v] of Object.entries(voices)){
   const local=mix[id],level=local?.gain??0,inRange=level>.001;
   v.gain.gain.setTargetAtTime(inRange?level:0,now,.07);
   if(!inRange){
    v.job=null;
    if(v.source){const source=v.source;v.source=null;source.stop(now+(enabled?.16:0))}
    continue;
   }
   v.pan?.pan.setTargetAtTime(local.pan,now,.10);
   if(v.source)prominent=Math.max(prominent,level);
   if(v.job||now<(v.retryAt??0))continue;
   const ticket={};v.job=ticket;
   load(v).then(clip=>{
    if(v.job!==ticket)return;
    const source=ctx.createBufferSource();source.buffer=clip;source.loop=true;source.connect(v.filter);
    source.onended=()=>source.disconnect();v.source=source;source.start();
   }).catch(()=>{if(v.job===ticket){v.job=null;v.retryAt=ctx.currentTime+6}});
  }
  const chirp=mix.crossing;
  chirpGain.gain.setTargetAtTime(chirp?.gain??0,now,.045);
  if(chirp?.gain>.004&&now-lastChirp>1.6){
   lastChirp=now;chirpPan?.pan.setTargetAtTime(chirp.pan,now,.1);
   for(const [delay,hz] of [[0,1830],[.19,1550]]){
    const o=ctx.createOscillator(),env=ctx.createGain(),t=now+delay;
    o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*.89,t+.14);
    env.gain.setValueAtTime(.001,t);env.gain.exponentialRampToValueAtTime(.47,t+.022);
    env.gain.exponentialRampToValueAtTime(.001,t+.15);
    o.connect(env).connect(chirpGain);o.start(t);o.stop(t+.15);
   }
  }
  return Math.min(1,prominent*1.95);
 }
 play.preload=()=>Promise.allSettled(Object.values(voices).map(load));
 return play;
}
