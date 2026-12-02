import bayshore from './bayshore.html';
import bayshoreCSS from './bayshore.css';
import bayshoreJS from './bayshore-client.js';
import bayshoreSim from './bayshore-sim.mjs';
import flight from './flight.html';
import flightCSS from './flight.css';
import flightJS from './flight-client.js';
import flightSim from './flight-sim.mjs';
import flightWorld from './flight-world.mjs';
import train from './train.html';
import trainCSS from './train.css';
import trainJS from './train-client.js';
import trainSim from './train-sim.mjs';
import shibuya from './shibuya.html';
import shibuyaCSS from './shibuya.css';
import shibuyaJS from './shibuya-client.js';
import shibuyaSim from './shibuya-sim.mjs';
import savanna from './savanna.html';
import savannaCSS from './savanna.css';
import savannaJS from './savanna-client.js';
import savannaSim from './savanna-sim.mjs';
import aquarium from './aquarium.html';
import aquariumCSS from './aquarium.css';
import aquariumJS from './aquarium-client.js';
import * as aquariumCatalog from './aquarium-data.js';
const aquariumData=Object.entries(aquariumCatalog).map(([key,value])=>'export const '+key+'='+JSON.stringify(value)+';').join('\n');
export { Aquarium } from './aquarium-store.js';
// Deployment retry: publish the shared CUTIE voting feature (2026-12-02).
export { CutieVotes } from './cutie-votes.js';
import home from './index.html';
import experienceCSS from './experience.css';
import observationJS from './observation-client.js';
import homeBayshore from './home-media/bayshore.webp';
import homeAquarium from './home-media/aquarium.webp';
import sharedHeader from './header.html';
import game from './game.html';
import lexicon from './lexicon.html';
import lab from './lab.html';
import travel from './travel.html';
import fortune from './fortune.html';
import cutie from './cutie.html';
import dashboard from './coaching.html';

const homePreviews = {
  '/home-media/bayshore.webp': homeBayshore,
  '/home-media/aquarium.webp': homeAquarium,
};

const APP_ID = '6010149';
const REPO = 'https://api.github.com/repos/yosuke6868/mentor-desk-data';
const BOARD = '/contents/mentor-desk-v1.json';
const utf8 = new TextEncoder();
let cachedToken;

function der(tag, bytes) {
  const length = [];
  for (let n = bytes.length; n; n = Math.floor(n / 256)) length.unshift(n % 256);
  const prefix = bytes.length < 128 ? [bytes.length] : [128 + length.length, ...length];
  return Uint8Array.from([tag, ...prefix, ...bytes]);
}
function keyBytes(pem) {
  const raw = Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt(0));
  if (!pem.includes('BEGIN RSA PRIVATE KEY')) return raw;
  const rsaIdentifier = [48,13,6,9,42,134,72,134,247,13,1,1,1,5,0];
  return der(48, [2,1,0, ...rsaIdentifier, ...der(4, raw)]);
}
function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
}
function headers(token) {
  return {Authorization:'Bearer '+token, Accept:'application/vnd.github+json', 'User-Agent':'mentor-desk-sync'};
}
async function installationToken(pem) {
  const now = Math.floor(Date.now()/1000);
  if (cachedToken && cachedToken.until > now+90) return cachedToken.value;
  const encode = value => base64url(utf8.encode(JSON.stringify(value)));
  const payload = encode({alg:'RS256',typ:'JWT'})+'.'+encode({iat:now-60, exp:now+540, iss:APP_ID});
  const key = await crypto.subtle.importKey('pkcs8',keyBytes(pem),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,utf8.encode(payload));
  const auth = headers(payload+'.'+base64url(new Uint8Array(signature)));
  const installation = await fetch(REPO+'/installation',{headers:auth});
  if (!installation.ok) throw Error('installation');
  const {id} = await installation.json();
  const response = await fetch('https://api.github.com/app/installations/'+id+'/access_tokens',{
    method:'POST',headers:auth,body:JSON.stringify({repositories:['mentor-desk-data'],permissions:{contents:'write'}})
  });
  if (!response.ok) throw Error('token');
  const token = await response.json();
  cachedToken = {value:token.token,until:Date.parse(token.expires_at)/1000};
  return cachedToken.value;
}
function json(value,status=200) {
  return Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
}
const boardFields = {tasks:['title','goal','due','state'],logs:['date','fact','note','next']};
function validBoard(content) {
  try {
    if (typeof content !== 'string' || content.length > 1266668) return false;
    const bytes = Uint8Array.from(atob(content), c => c.charCodeAt(0));
    if (bytes.length > 950000) return false;
    const board = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    if (board?.format !== 1) return false;
    for (const [group, fields] of Object.entries(boardFields)) {
      if (!Array.isArray(board[group])) return false;
      const ids = new Set();
      for (const row of board[group]) {
        if (typeof row?.id !== 'string' || !row.id || ids.has(row.id)) return false;
        ids.add(row.id);
        for (const field of fields) {
          const version = row.versions?.[field];
          if (typeof row[field] !== 'string' || !Array.isArray(version) ||
              !Number.isSafeInteger(version[0]) || version[0] < 0 || typeof version[1] !== 'string') return false;
        }
      }
    }
    return true;
  } catch { return false; }
}
export default {
  async fetch(request,env) {
    const url = new URL(request.url);
    if (url.pathname==='/experience.css' && request.method==='GET') {
      return new Response(experienceCSS,{headers:{'Content-Type':'text/css; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }
    if (url.pathname==='/observation.js' && request.method==='GET') {
      return new Response(observationJS,{headers:{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }
    if (Object.hasOwn(homePreviews,url.pathname) && ['GET','HEAD'].includes(request.method)) {
      return new Response(request.method==='HEAD'?null:homePreviews[url.pathname],{
        headers:{'Content-Type':'image/webp','Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}
      });
    }
    if (['/bayshore','/bayshore/','/bayshore.html'].includes(url.pathname) && request.method==='GET') {
      return new Response(bayshore.replace('<!-- SHARED_HEADER -->',sharedHeader),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY'}});
    }
    const bayshoreAssets={'/bayshore.css':[bayshoreCSS,'text/css'],'/bayshore.js':[bayshoreJS,'text/javascript'],'/bayshore-sim.mjs':[bayshoreSim,'text/javascript']};
    if(Object.hasOwn(bayshoreAssets,url.pathname) && request.method==='GET'){
      const [asset,type]=bayshoreAssets[url.pathname];
      return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }
    if (['/flight','/flight/','/flight.html'].includes(url.pathname) && request.method==='GET') {
      return new Response(flight.replace('<!-- SHARED_HEADER -->',sharedHeader),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY'}});
    }
    const flightAssets={'/flight.css':[flightCSS,'text/css'],'/flight.js':[flightJS,'text/javascript'],'/flight-sim.mjs':[flightSim,'text/javascript'],'/flight-world.mjs':[flightWorld,'text/javascript']};
    if(Object.hasOwn(flightAssets,url.pathname) && request.method==='GET'){
      const [asset,type]=flightAssets[url.pathname];
      return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }
    if (['/train','/train/','/train.html'].includes(url.pathname) && request.method==='GET') {
      return new Response(train.replace('<!-- SHARED_HEADER -->',sharedHeader),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY'}});
    }
    const trainAssets={'/train.css':[trainCSS,'text/css'],'/train.js':[trainJS,'text/javascript'],'/train-sim.mjs':[trainSim,'text/javascript']};
    if(Object.hasOwn(trainAssets,url.pathname) && request.method==='GET'){
      const [asset,type]=trainAssets[url.pathname];
      return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }
    if (['/shibuya','/shibuya/','/shibuya.html'].includes(url.pathname) && request.method==='GET') {
      return new Response(shibuya.replace('<!-- SHARED_HEADER -->',sharedHeader),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY'}});
    }
    const shibuyaAssets={'/shibuya.css':[shibuyaCSS,'text/css'],'/shibuya.js':[shibuyaJS,'text/javascript'],'/shibuya-sim.mjs':[shibuyaSim,'text/javascript']};
    if(Object.hasOwn(shibuyaAssets,url.pathname) && request.method==='GET'){
      const [asset,type]=shibuyaAssets[url.pathname];
      return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }
    if (['/savanna','/savanna/','/savanna.html'].includes(url.pathname) && request.method==='GET') {
      return new Response(savanna.replace('<!-- SHARED_HEADER -->',sharedHeader),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY'}});
    }
    const savannaAssets={'/savanna.css':[savannaCSS,'text/css'],'/savanna.js':[savannaJS,'text/javascript'],'/savanna-sim.mjs':[savannaSim,'text/javascript']};
    if (Object.hasOwn(savannaAssets,url.pathname) && request.method==='GET') {
      const [asset,type]=savannaAssets[url.pathname];
      return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }
    if (['/aquarium','/aquarium/','/aquarium.html'].includes(url.pathname) && request.method==='GET') {
      return new Response(aquarium.replace('<!-- SHARED_HEADER -->',sharedHeader),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY'}});
    }
    const aquariumAssets={'/aquarium.css':[aquariumCSS,'text/css'],'/aquarium.js':[aquariumJS,'text/javascript'],'/aquarium-data.js':[aquariumData,'text/javascript']};
    if(aquariumAssets[url.pathname] && request.method==='GET')return new Response(aquariumAssets[url.pathname][0],{headers:{'Content-Type':aquariumAssets[url.pathname][1]+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    if(url.pathname==='/api/aquarium' || url.pathname==='/api/aquarium/catalog'){
      if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed'},405);
      if(request.method==='POST' && (url.pathname!=='/api/aquarium' || request.headers.get('Origin')!==url.origin || request.headers.get('Content-Type')!=='application/json'))return json({error:'Origin required'},403);
      if(Number(request.headers.get('Content-Length'))>16000)return json({error:'Too large'},413);
      if(!env.AQUARIUM)return json({error:'水族館の公開準備中です'},503);
      return env.AQUARIUM.get(env.AQUARIUM.idFromName('sakana-ocean-v1')).fetch(request);
    }

    if (['/','/index.html','/coaching','/coaching/','/coaching.html','/game','/game/','/game.html','/lexicon','/lexicon/','/lexicon.html','/lab','/lab/','/lab.html','/travel','/travel/','/travel.html','/fortune','/fortune/','/fortune.html','/cutie','/cutie/','/cutie.html'].includes(url.pathname) && request.method==='GET') {
      const page=['/','/index.html'].includes(url.pathname)?home:url.pathname.startsWith('/game')?game:url.pathname.startsWith('/lexicon')?lexicon:url.pathname.startsWith('/lab')?lab:url.pathname.startsWith('/travel')?travel:url.pathname.startsWith('/fortune')?fortune:url.pathname.startsWith('/cutie')?cutie:dashboard;
      return new Response(page.replace('<!-- SHARED_HEADER -->',sharedHeader).replace('<html lang="ja">', '<html lang="ja" data-sync-enabled>'),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY'}});
    }
    if (['/api/cutie-votes','/api/cutie-votes/live'].includes(url.pathname)) {
      if(request.method!=='GET')return json({error:'Method not allowed'},405);
      if((url.pathname.endsWith('/live') || request.headers.has('Upgrade')) && (url.pathname!=='/api/cutie-votes/live' || request.headers.get('Upgrade')?.toLowerCase()!=='websocket' || request.headers.get('Origin')!==url.origin))return json({error:'WebSocket origin required'},403);
      if(!env.CUTIE_VOTES)return json({error:'Voting unavailable'},503);
      try {return await env.CUTIE_VOTES.get(env.CUTIE_VOTES.idFromName('cutie-public-v1')).fetch(request)}
      catch {return json({error:'Voting unavailable'},503)}
    }
    const metaPath = '/api/board';
    const filePath = metaPath+BOARD;
    if (![metaPath,filePath].includes(url.pathname)) return json({},404);
    const write = request.method==='PUT';
    if (request.method!=='GET' && !(write && url.pathname===filePath)) return json({},405);
    if (write && (request.headers.get('Origin')!==url.origin || request.headers.get('Content-Type')!=='application/json')) return json({},403);
    try {
      const token = await installationToken(env.GITHUB_APP_PRIVATE_KEY);
      const auth = headers(token);
      const info = await fetch(REPO,{headers:auth});
      if (!info.ok) return json({},info.status);
      const meta = await info.json();
      if (meta.private!==true) return json({error:'Private repository required'},403);
      if (url.pathname===metaPath) return json({private:true,default_branch:meta.default_branch});
      const options = {method:request.method,headers:auth};
      if (write) {
        const body = await request.json();
        if (!validBoard(body?.content) || (body.sha!==undefined && (typeof body.sha!=='string' || !/^[a-f0-9]{40}$/.test(body.sha)))) return json({},400);
        options.body=JSON.stringify({message:'Sync coaching board',content:body.content,sha:body.sha,branch:meta.default_branch});
      }
      const result = await fetch(REPO+BOARD,options);
      if (!result.ok || write) return json({},result.status);
      const {sha,content,encoding} = await result.json();
      return json({sha,content,encoding});
    } catch {
      return json({error:'Sync unavailable'},502);
    }
  }
};


