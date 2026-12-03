import {eventVenue,validStreetPlan,localStreetPlan,startStreetEvent,unseenStreetEvents,STREET_EVENT_TYPES} from './shibuya-walk-events.mjs';

export const DIRECTOR_FIRST=18,DIRECTOR_GAP=78;
export function createStreetDirector({fetchScene=globalThis.fetch,isActive=()=>true}={}){
 let next=DIRECTOR_FIRST,waiting=null,order=null;
 const seen=[];
 function tick(world,player,light,transit){
  if(!isActive()||player.custody||world.streetEvent)return;
  if(order){
   const {plan,venue,source}=order;order=null;
   // If the player crossed into another district while the model was deciding,
   // apply the scene to the new nearby venue rather than staging it offscreen.
   const here=eventVenue(player);
   if(startStreetEvent(world,plan,here===venue?venue:here,source))seen.push(plan.event);
   next=world.time+DIRECTOR_GAP;
   return;
  }
  if(world.time<next||waiting||world.incidents?.length>2)return;
  const venue=eventVenue(player),previous=world.lastStreetEvent??null;
  if(seen.length>=STREET_EVENT_TYPES.length)seen.length=0;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5300);
  waiting=Promise.resolve().then(()=>fetchScene('/api/shibuya/director',{
   method:'POST',headers:{'Content-Type':'application/json'},signal:controller.signal,
   body:JSON.stringify(seen.length?{venue,previous,light,transit,seen}:{venue,previous,light,transit}),
  })).then(r=>r.ok?r.json():null).catch(()=>null).then(result=>{
   const ai=result?.source==='ai'&&validStreetPlan(result,venue,previous)&&unseenStreetEvents(seen,previous).includes(result.event);
   order={plan:ai?result:localStreetPlan(venue,previous,seen),venue,source:ai?'ai':'local'};
  }).finally(()=>{clearTimeout(timer);waiting=null});
 }
 return {tick};
}
