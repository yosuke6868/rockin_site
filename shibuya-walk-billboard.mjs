// Fictional ad, with an original melody and procedural Japanese vocals.
// No downloaded audio, third-party speech service or autoplay on page load.
export const BILLBOARD_BUILDING='q';
export const BILLBOARD_AUDIO_SECONDS=4.45;
export const BILLBOARD_PERIOD=24;
const START_AT=2.0,PI=Math.PI,TAU=PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function billboardCue(time){
 const cycle=Math.floor((time-START_AT)/BILLBOARD_PERIOD);
 const offset=time-START_AT-cycle*BILLBOARD_PERIOD;
 const frame=offset<1.65?1:offset<4.45?2:offset<6.60?3:0;
 return {cycle,offset,frame,audible:offset<BILLBOARD_AUDIO_SECONDS};
}
export function billboardMix(x,z,yaw,board){
 const dx=board.x-x,dz=board.z-z,d=Math.hypot(dx,dz,board.y-1.68);
 const falloff=clamp(1-(d-12)/58,0,1),front=z<board.z+2?1:.31;
 return {
  gain:.66*falloff**1.65*front,
  pan:clamp((dx*Math.cos(yaw)-dz*Math.sin(yaw))/(Math.hypot(dx,dz)||1),-.84,.84),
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
