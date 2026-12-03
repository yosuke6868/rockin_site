// Daily programming uses the same URL for every visitor. No audio API or account.
export function createWalkEditions({
 fetchEdition=globalThis.fetch, synth=globalThis.speechSynthesis,
 Utterance=globalThis.SpeechSynthesisUtterance, now=Date.now,
}={}){
 let edition=null,requestedUntil=0,pending=null,landing=null,active=null,jp=null;
 function refreshVoice(){
  jp=Utterance&&synth?.getVoices?.().find(v=>/^ja(?:[-_]|$)/i.test(v.lang)&&v.localService);
 }
 synth?.addEventListener?.('voiceschanged',refreshVoice);
 refreshVoice();
 function load(){
  if(pending||now()<requestedUntil)return pending;
  refreshVoice();
  requestedUntil=now()+120000;
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),5600);
  pending=Promise.resolve().then(()=>fetchEdition('/api/shibuya/broadcast',{signal:ctl.signal}))
   .then(r=>r.ok?r.json():null)
   .then(r=>{
    if(r?.source!=='ai'||!Number.isSafeInteger(r.expires)||r.expires<=now()||
       typeof r.ad!=='string'||typeof r.news!=='string'||r.ad.length>23||r.news.length>56||
       !r.ad||!r.news)return;
    edition=r;requestedUntil=r.expires;
   }).catch(()=>{}).finally(()=>{clearTimeout(timer);pending=null});
  return pending;
 }
 function resolve(cue,sound){
  const key=cue.cycle+'/'+cue.program;
  if(key!==landing?.key){
   const text=cue.eventNews??(edition?.expires>now()&&(cue.program==='ad'||cue.program==='news')&&cue.voiceTrack!=='closed'?edition[cue.program]:null);
   // Latch which script the slot will use so a fetch cannot cut off a recording.
   const chosen=Boolean(text&&(!sound||jp)&&(!sound||cue.offset<cue.start+1));
   landing={key,text:chosen?text:null,boardText:cue.program==='news'?text:null,failed:false,attempted:false};
  }
  if(cue.eventNews){
   // Report the scene we actually staged. A fixed recording about a different
   // story would contradict the screen, so on unsupported devices use text only.
   const voiced=Boolean(landing.text&&!landing.failed&&(!sound||jp));
   return {...cue,boardText:cue.eventNews,caption:cue.eventNews,label:'架空放送 · 街の速報',
    voiceTrack:null,edition:voiced?landing:null,spoken:voiced?cue.eventNews:null};
  }
  if(sound&&!jp&&landing.text)landing.failed=true;
  // The screen still gets the actual story on devices without a Japanese voice.
  // Captions remain tied to playback, which may use the original recorded bulletin.
  const boardText=cue.voiceTrack!=='closed'&&landing.boardText||cue.boardText;
  if(cue.voiceTrack==='closed'||!landing.text||landing.failed)
   return boardText===cue.boardText?cue:{...cue,boardText};
  const text=landing.text;
  return {...cue,boardText,edition:landing,caption:text,spoken:cue.spoken?text:null,
          label:cue.program==='ad'?'AI原稿 · シブワーク':'AI原稿 · 架空の街ニュース'};
 }
 function stop(){
  if(!active)return;
  active=null;
  try{synth.cancel()}catch{}
 }
 // Returns true when the selected episode owns this narration slot.
 function play(cue,enabled,street=0){
  if(!enabled||!cue.spoken||!cue.edition||cue.edition.failed){
   if(!enabled&&active)active.failed=true;
   stop();return false;
  }
  const item=cue.edition;
  if(active&&active!==item)stop();
  if(item.attempted)return !item.failed;
  if(!jp||cue.offset>cue.start+1.5){item.failed=true;return false}
  item.attempted=true;
  try{
   const utterance=new Utterance(cue.spoken);
   utterance.voice=jp;utterance.lang='ja-JP';
   utterance.rate=cue.program==='ad'?1.25:1.08;
   utterance.volume=.85*(1-.49*street);
   utterance.onend=()=>{if(active===item)active=null};
   utterance.onerror=()=>{if(active===item){active=null;item.failed=true}};
   active=item;synth.speak(utterance);
   return !item.failed;
  }catch{active=null;item.failed=true;return false}
 }
 return {load,resolve,play};
}
