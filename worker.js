import { DurableObject } from 'cloudflare:workers';
import html from './index.html';
import fps from './fps.html';
import rush from './rush.html';
import burst from './burst.html';
import css from './style.css';
import js from './app.js';
import pinball from './pinball.html';
import pinballJs from './pinball.js';
class ArchivedObject extends DurableObject { fetch(){return new Response(null,{status:410});} }
export class Aquarium extends ArchivedObject {}
export class ShibuyaNpcBudget extends ArchivedObject {}
export class CutieVotes extends ArchivedObject { webSocketMessage(socket){socket.close(1001,'Archived');} }
export default {fetch(request){
 const url=new URL(request.url);
 if(!['GET','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
 if(url.pathname==='/shibuya/walk'||url.pathname==='/shibuya/walk/')return Response.redirect('https://web-playground.sakana-lab.workers.dev/shibuya/walk/'+url.search,302);
 const routes={'/fps':[fps,'text/html'],'/fps/':[fps,'text/html'],'/rush':[rush,'text/html'],'/rush/':[rush,'text/html'],'/burst':[burst,'text/html'],'/burst/':[burst,'text/html'],'/pinball':[pinball,'text/html'],'/pinball/':[pinball,'text/html'],'/pinball.js':[pinballJs,'text/javascript'],'/':[html,'text/html'],'/index.html':[html,'text/html'],'/style.css':[css,'text/css'],'/app.js':[js,'text/javascript'],'/api/status':[JSON.stringify({ok:true,site:'kaiwai-lab'}),'application/json']};
 const entry=Object.hasOwn(routes,url.pathname)?routes[url.pathname]:null;
 return new Response(request.method==='HEAD'?null:entry?.[0]??'Not found',{status:entry?200:404,headers:{'Content-Type':(entry?.[1]??'text/plain')+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}};
