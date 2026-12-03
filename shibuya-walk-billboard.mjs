// Fictional ad, with an original melody and procedural Japanese vocals.
// No downloaded audio, third-party speech service or autoplay on page load.
export const BILLBOARD_BUILDING='q';
export const BILLBOARD_AUDIO_SECONDS=4.45;
export const BILLBOARD_PERIOD=38;
const START_AT=2.0,PI=Math.PI,TAU=PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const weather='渋谷さんぽの天気予報です。このあとの街は晴れ。夜は少し冷えるので、上着があると安心です。';
const news='渋谷さんぽニュースです。スクランブル交差点では、多くの人が行き交っています。歩行者は、青信号までお待ちください。';
const trafficAlert='渋谷さんぽニュースです。事故のため、一部の車線が通行止めです。地図の赤い印で、通行止めの場所をご確認ください。';
export function billboardCue(time,closed=false){
 const cycle=Math.floor((time-START_AT)/BILLBOARD_PERIOD);
 const offset=time-START_AT-cycle*BILLBOARD_PERIOD;
 if(offset<9.0)return {
  cycle,offset,frame:offset<1.65?1:offset<4.45?2:3,audible:offset<BILLBOARD_AUDIO_SECONDS,
  program:'ad',start:4.43,voiceTrack:'ad',label:'CM · シブワーク',caption:'転職なら、シブワーク♪ 新しい仕事、見つけよう。',
  spoken:offset>=4.43?'転職なら、シブワーク。新しい仕事、見つけよう。':null,
 };
 if(offset>=10.1&&offset<20.4)return {
  cycle,offset,frame:4,audible:false,program:'weather',start:10.1,voiceTrack:'weather',label:'架空放送 · 天気予報',caption:weather,spoken:weather,
 };
 if(offset>=22.3&&offset<34.8)return {
  cycle,offset,frame:5,audible:false,program:'news',start:22.3,voiceTrack:closed?'closed':'news',label:'架空放送 · 街のニュース',caption:closed?trafficAlert:news,spoken:closed?trafficAlert:news,
 };
 return {cycle,offset,frame:0,audible:false,program:null,label:'',caption:'',spoken:null};
}
export const broadcastMix=Object.freeze({gain:.59,pan:0});

// Prefer an installed Japanese voice. Never select a voice from another language.
export function createBroadcastVoice(synth,Utterance){
 let current=null,played='',failed='';
 const chosen=()=>(synth?.getVoices?.()??[]).find(v=>/^ja(?:[-_]|$)/i.test(v.lang));
 function stop(){
  if(current&&synth){current=null;synth.cancel()}
 }
 function say(text,id){
  const voice=chosen();
  if(!Utterance||!voice)return false;
  stop();
  const u=new Utterance(text);u.lang='ja-JP';u.rate=1.02;u.pitch=1.03;u.volume=.83;u.voice=voice;
  current=u;
  u.onend=()=>{if(current===u)current=null};
  u.onerror=()=>{if(current===u){current=null;failed=id}};
  try{synth.speak(u);return true}catch{current=null;return false}
 }
 return {
  prime(){return say('渋谷さんぽ放送局です。','station')},
  sync(cue,enabled){
   if(!enabled||!cue.spoken){stop();played='';return false}
   const id=cue.cycle+'-'+cue.voiceTrack;
   if(failed===id)return false;
   if(played===id)return true;
   if(say(cue.spoken,id)){played=id;return true}
   return false;
  },
 };
}
const FORMANTS={
 a:[770,1260,2670],e:[470,1850,2780],i:[315,2260,3070],
 o:[500,890,2630],u:[355,1220,2450],N:[280,1140,2320],
};
const MORA=[
 ['t','e',63,.29],['','N',65,.19],['sh','o',68,.36],['k','u',66,.22],
 ['n','a',65,.28],['r','a',63,.45],['','',0,.14],
 ['sh','i',68,.28],['b','u',70,.28],['w','a',73,.70],['k','u',68,.44],
];
const hz=note=>440*2**((note-69)/12);
const fade=(t,a,b,d)=>Math.min(1,t/a,(d-t)/b);
export function billboardJingle(rate=22050){
 const samples=new Float32Array(Math.ceil(rate*BILLBOARD_AUDIO_SECONDS));
 let rand=962304;
 const rng=()=>{rand=(Math.imul(rand,1664525)+1013904223)>>>0;return rand/2147483648-1};
 const add=(at,seconds,fn)=>{
  const off=Math.round(at*rate),n=Math.min(samples.length-off,Math.floor(seconds*rate));
  for(let j=0;j<n;j++)samples[off+j]+=fn(j/rate);
 };
 // Soft mallet arpeggio and a warm two-chord cadence underneath the vocal.
 for(const [at,n,level] of [[.02,51,.087],[.095,58,.076],[.16,63,.063],[.265,67,.063],
  [.90,55,.066],[1.28,58,.056],[1.90,51,.058],[2.33,63,.068],[2.74,67,.069],
  [3.03,70,.066],[3.64,63,.071],[3.67,68,.066],[3.70,73,.073]]){
  const w=TAU*hz(n);
  add(at,.68,t=>level*Math.max(0,fade(t,.012,.18,.68))*Math.exp(-4.7*t)*
   (.72*Math.sin(w*t)+.21*Math.sin(2*w*t)+.07*Math.sin(3.98*w*t)));
 }
 let at=.285,phase=0;
 for(const [onset,vowel,n,duration] of MORA){
  if(!vowel){at+=duration;continue}
  const f=hz(n),fm=FORMANTS[vowel],fric=onset==='sh';
  const head=fric?.071:onset==='t'||onset==='k'?.045:onset==='r'?.034:.048;
  const nasal=onset==='n'||vowel==='N',partial=[];
  let amplitude=0,noise=0;
  for(let k=1;k*f<3850&&k*f<rate*.44;k++){
   const h=k*f,resonance=(j,b)=>Math.exp(-.5*((h-fm[j])/b)**2);
   const a=(.14+(nasal?2.2:4)*resonance(0,nasal?90:118)+1.9*resonance(1,160)+.82*resonance(2,220))/(k**.86);
   partial.push(a);amplitude+=a;
  }
  add(at,duration,t=>{
   const vibrato=.0035*Math.sin(t*TAU*5.7),scoop=-.023*Math.exp(-t*33);
   phase=(phase+TAU*f*(1+vibrato+scoop)/rate)%TAU;
   let vocal=0;
   for(let k=0;k<partial.length;k++)vocal+=partial[k]*Math.sin(phase*(k+1)-.19*k);
   const r=rng(),hiss=r-noise*.67;noise=r;
   const bite=t<head?Math.sin(PI*t/head)*hiss*(fric?.076:onset==='t'||onset==='k'?.066:.027):0;
   const swell=clamp((t-(fric?head*.66:head*.18))/.052,0,1)*Math.max(0,fade(t,.022,.057,duration));
   const hum=nasal&&t<head?.036*Math.sin(phase):0;
   return .42*swell*vocal/(amplitude||1)+bite+hum;
  });
  at+=duration;
 }
 return samples;
}
// A small, device-independent Japanese backup. The kana timings are
// hand-authored, so a browser without a Japanese system voice still speaks.
const VOICE_MORA={
 ad:'te N sho ku na ra | shi bu wa a ku | a ta ra shi i shi go to | mi tsu ke yo o',
 weather:'shi bu ya sa N po no | te N ki yo ho o de su | ko no a to no ma chi wa ha re | yo ru wa su ko shi hi e ru no de | u wa gi ga a ru to a N shi N de su',
 news:'shi bu ya sa N po nyu u su de su | su ku ra N bu ru ko o sa te N de wa | o o ku no hi to ga i ki ka tte i ma su | ho ko o sha wa | a o shi N go o ma de o ma chi ku da sa i',
 closed:'shi bu ya sa N po nyu u su de su | ji ko no ta me | i chi bu no sha se N ga tsu u ko o do me de su | chi zu no a ka i shi ru shi de | ba sho o go ka ku ni N ku da sa i',
};
export function broadcastVoicePcm(track,rate=22050){
 const words=VOICE_MORA[track]?.split(' ')??[],parts=words.map((m,i)=>{
  const d=m==='|'?.21:m==='N'?.12:m.length>2?.172:.147;
  return {m,d,n:Math.ceil(d*rate),pitch:172+13*Math.sin(i*.71)+5*Math.cos(i*1.4)};
 });
 const audio=new Float32Array(parts.reduce((n,w)=>n+w.n,0));
 let cursor=0,random=3472,phase=0,old=0;
 for(const {m,d,n,pitch} of parts){
  if(m==='|'){cursor+=n;continue}
  const v=m.at(-1),on=m.slice(0,-1),fm=FORMANTS[v],nasal=v==='N'||on==='n'||on==='m';
  const sibilant=/[shfz]|^ch|^ts/.test(on),head=sibilant?.048:on?.033:.01;
  const weights=[];let total=0;
  for(let k=1;k*pitch<3900&&k*pitch<.44*rate;k++){
   const tone=pitch*k,res=(j,b)=>Math.exp(-.5*((tone-fm[j])/b)**2);
   const w=(.15+(nasal?2.9:3.7)*res(0,120)+2.1*res(1,158)+.96*res(2,221))/k**.80;
   weights.push(w);total+=w;
  }
  for(let j=0;j<n;j++){
   const t=j/rate,voice=clamp((t-head*.67)/.027,0,1)*Math.max(0,fade(t,.016,.036,d));
   phase=(phase+TAU*pitch*(1-.043*t/d)/rate)%TAU;
   let harmonics=0;
   for(let k=0;k<weights.length;k++)harmonics+=weights[k]*Math.sin((k+1)*phase-.15*k);
   random=(Math.imul(random,1664525)+1013904223)>>>0;
   const next=random/2147483648-1,noise=next-old*.69;old=next;
   const consonant=t<head&&on?Math.sin(PI*t/head)*(sibilant?.105:nasal?.012:.060)*noise:0;
   audio[cursor+j]=.49*voice*harmonics/(total||1)+consonant;
  }
  cursor+=n;
 }
 return audio;
}
export function createBroadcastFallback(ctx){
 const voice=ctx.createGain(),buffers=new Map();voice.gain.value=.73;voice.connect(ctx.destination);
 let active=null,id=null;
 function stop(){
  if(active){try{active.stop()}catch{}active=null}
 }
 return (cue,enabled)=>{
  if(!enabled||!cue.spoken){stop();id=null;return}
  const key=cue.cycle+'-'+cue.voiceTrack;
  if(id===key)return;
  stop();id=key;
  if(!buffers.has(cue.voiceTrack)){
   const rate=22050,pcm=broadcastVoicePcm(cue.voiceTrack,rate);
   if(!pcm.length)return;
   const buffer=ctx.createBuffer(1,pcm.length,rate);buffer.getChannelData(0).set(pcm);
   buffers.set(cue.voiceTrack,buffer);
  }
  const buffer=buffers.get(cue.voiceTrack),offset=cue.offset-cue.start;
  if(offset>=buffer.duration)return;
  const source=ctx.createBufferSource();source.buffer=buffer;source.connect(voice);
  source.onended=()=>{if(active===source)active=null;source.disconnect()};
  source.start(ctx.currentTime,Math.max(0,offset));active=source;
 };
}
export function createBillboardSpeaker(ctx,destination=ctx.destination){
 const rate=22050,pcm=billboardJingle(rate),clip=ctx.createBuffer(1,pcm.length,rate);
 clip.getChannelData(0).set(pcm);
 const volume=ctx.createGain(),panner=ctx.createStereoPanner?.();
 volume.gain.value=0;
 if(panner)volume.connect(panner).connect(destination);else volume.connect(destination);
 let current=null,played=-Infinity;
 function stop(){
  if(current){try{current.stop()}catch{}current=null}
 }
 return (cue,mix,active)=>{
  const now=ctx.currentTime,audible=active&&mix.gain>.002&&cue.audible;
  volume.gain.setTargetAtTime(audible?mix.gain:0,now,.07);
  panner?.pan.setTargetAtTime(mix.pan,now,.12);
  if(!audible){
   if(!active||!cue.audible){stop();played=-Infinity}
   else if(current){stop();played=-Infinity}
   return;
  }
  if(played===cue.cycle)return;
  stop();
  const source=ctx.createBufferSource();
  source.buffer=clip;source.connect(volume);
  source.onended=()=>{if(current===source)current=null;source.disconnect()};
  source.start(now,cue.offset);current=source;played=cue.cycle;
 };
}
