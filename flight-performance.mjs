// Use absolute draw deadlines so one late rAF doesn't start a new cooldown.
export function createDrawClock() {
 const interval=1000/60,early=1.5;
 let next;
 return {
  reset(){next=undefined},
  take(now,force=false){
   if(force||next===undefined){next=now+interval;return true}
   if(now+early<next)return false;
   next+=interval*(1+Math.floor((now+early-next)/interval));
   return true;
  }
 };
}

// Counts completed Canvas renders, not rAF callbacks or presented GPU frames.
export function createFrameMeter(windowMs=2000) {
 let start,previous,cpu=0;
 const gaps=[];
 function reset(){start=previous=undefined;cpu=0;gaps.length=0}
 return {
  reset,
  record(now,drawMs){
   if(start===undefined){start=previous=now;return null}
   gaps.push(now-previous);previous=now;cpu+=drawMs;
   const elapsed=now-start;
   if(elapsed<windowMs)return null;
   gaps.sort((a,b)=>a-b);
   const stats={
    fps:gaps.length*1000/elapsed,
    p95Ms:gaps[Math.ceil(gaps.length*.95)-1],
    drawMs:cpu/gaps.length
   };
   reset();start=previous=now;
   return stats;
  }
 };
}
