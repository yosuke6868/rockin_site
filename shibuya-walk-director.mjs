import {eventVenue,validStreetPlan,localStreetPlan,startStreetEvent} from './shibuya-walk-events.mjs';

export const DIRECTOR_FIRST=18,DIRECTOR_GAP=78;
export function createStreetDirector({fetchScene=globalThis.fetch,isActive=()=>true}={}){
 let next=DIRECTOR_FIRST,waiting=null,order=null;
 function tick(world,player,light,transit){
  if(!isActive()||player.custody||world.streetEvent)return;
  if(order){
   const {plan,venue,source}=order;order=null;
   // If the player crossed into another district while the model was deciding,
   // apply the scene to the new nearby venue rather than staging it offscreen.
   const here=eventVenue(player);
   startStreetEvent(world,plan,here===venue?venue:here,source);
   next=world.time+DIRECTOR_GAP;
   return;
  }
  if(world.time<next||waiting||world.incidents?.length>2)return;
  const venue=eventVenue(player),previous=world.lastStreetEvent??null;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5300);
  waiting=Promise.resolve().then(()=>fetchScene('/api/shibuya/director',{
   method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,
   body:JSON.stringify({venue,previous,light,transit}),
  })).then(r=>r.ok?r.json():null).catch(()=>null).then(result=>{
   const ai=result?.source==='ai'&&validStreetPlan(result,venue,previous);
   order={plan:ai?result:localStreetPlan(venue,previous),venue,source:ai?'ai':'local'};
  }).finally(()=>{clearTimeout(timer);waiting=null});
 }
 return {tick};
}
