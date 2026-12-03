export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export const towards=(v,t,j)=>v+clamp(t-v,-j,j);
export const angle=h=>Math.atan2(Math.sin(h),Math.cos(h));
export const mix=(a,b,t)=>a+(b-a)*t;
export const deg=Math.PI/180;
export const percent=v=>Math.round(v*100)+'%';
export const formatTime=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
export function seeded(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
export function complete(s,title,raw,details){
 if(s.phase!=='running')return;
 const saved=Math.round(clamp(raw,0,100));
 s.phase='done';s.result={success:true,title,score:saved,grade:saved>=93?'S':saved>=80?'A':saved>=63?'B':'C',details,time:s.time};
}
export function fail(s,title,details=[]){
 if(s.phase!=='running')return;
 s.phase='done';s.result={success:false,title,score:0,grade:'–',details,time:s.time};
}
export function notice(s,message,tone='info'){
 s.notice=message;s.noticeTone=tone;s.noticeUntil=s.time+2.8;
}
export function status(s,statusLine,progress,meters){
 return {statusLine,progress:clamp(progress,0,1),meters};
}
