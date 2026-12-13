import {retirementResponse} from './shibuya-retirement.mjs';
// Cloudflare preview-build probe. No runtime change.
import religionNotFound from './annex-assets/religion/404.html';
import bayshore from './bayshore.html';
import bayshoreCSS from './bayshore.css';
import bayshoreJS from './bayshore-client.js';
import bayshoreSim from './bayshore-sim.mjs';
import bayshoreMap from './bayshore-map.mjs';
import shutoNetwork from './shuto-network.mjs';
import shutoAtlas from './shuto-atlas.mjs';
import yokohamaScene from './yokohama-scene.mjs';
import yokohamaRender from './yokohama-render.mjs';
import flight from './flight.html';
import flightCSS from './flight.css';
import flightJS from './flight-client.js';
import flightSim from './flight-sim.mjs';
import flightWorld from './flight-world.mjs';
import flightPerformance from './flight-performance.mjs';
import cityFacade from './city-facade.mjs';
import ferry from './ferry.html';
import ferryCSS from './ferry.css';
import ferryJS from './ferry-client.js';
import ferrySim from './ferry-sim.mjs';
import ferryWorld from './ferry-world.mjs';
import ferryRender from './ferry-render.mjs';
import studio from './sim-lab.html';
import studioCSS from './sim-lab.css';
import studioClient from './sim-lab-client.js';
import simulators from './simulators.html';
import vehicleCards from './vehicle-cards.html';
import vehiclesCSS from './vehicles.css';
import studioCatalog from './sim-lab-catalog.mjs';
import studioCommon from './sim-lab-common.mjs';
import studioMotion from './sim-lab-motion.mjs';
import studioOperations from './sim-lab-operations.mjs';
import studioModel from './sim-lab-model.mjs';
import studioPaint from './sim-lab-paint.mjs';
import studioDrive from './sim-lab-draw-drive.mjs';
import studioRooms from './sim-lab-draw-rooms.mjs';
import studioRender from './sim-lab-render.mjs';
import studioPreview from './sim-lab-preview.mjs';
import train from './train.html';
import trainCSS from './train.css';
import trainJS from './train-client.js';
import trainSim from './train-sim.mjs';
import shibuya from './shibuya.html';
import walkPage from './shibuya-walk.html';
import walkCSS from './shibuya-walk.css';
import walkClient from './shibuya-walk-client.js';
import walkInput from './shibuya-walk-input.mjs';
import walkWorld from './shibuya-walk-world.mjs';
import walkEvents from './shibuya-walk-events.mjs';
import streetProps from './shibuya-street-props.mjs';
import {STREET_CATALOG,STREET_EVENT_TYPES} from './shibuya-scene-catalog.mjs';
const streetCatalogSource='export const STREET_CATALOG='+JSON.stringify(STREET_CATALOG)+';export const STREET_EVENT_TYPES='+JSON.stringify(STREET_EVENT_TYPES)+';';
import walkDirector from './shibuya-walk-director.mjs';
import {shibuyaDirectorResponse} from './shibuya-director-api.mjs';
import walkMesh from './shibuya-walk-mesh.mjs';
import walkRender from './shibuya-walk-render.mjs';
import walkSoftware from './shibuya-walk-software.mjs';
import {shibuyaBroadcastResponse} from './shibuya-broadcast-api.mjs';
export {ShibuyaBroadcast as ShibuyaNpcBudget} from './shibuya-broadcast-api.mjs';
import walkEditions from './shibuya-walk-editions.mjs';
import walkBillboard from './shibuya-walk-billboard.mjs';
import walkStreetAudio from './shibuya-walk-street-audio.mjs';
import walkIcon from './shibuya-media/walk-icon.png';
import walkSurfaces from './shibuya-media/street-surfaces.webp';
import centerPilot from './shibuya-media/center-pilot.webp';
import crossCampaign from './shibuya-media/cross-campaign.webp';
import walkVoiceAd from './shibuya-media/walk-voice-ad-ja.mp3';
import walkVoiceWeather from './shibuya-media/walk-voice-weather-ja.mp3';
import walkVoiceNews from './shibuya-media/walk-voice-news-ja.mp3';
import walkVoiceClosed from './shibuya-media/walk-voice-closed-ja.mp3';
import walkVoiceTruck from './shibuya-media/walk-voice-truck-ja.mp3';
import walkVoiceElection from './shibuya-media/walk-voice-election-ja.mp3';
import shibuyaCSS from './shibuya.css';
import shibuyaJS from './shibuya-client.js';
import shibuyaSim from './shibuya-sim.mjs';
import shibuyaDiorama from './shibuya-diorama.mjs';
import stars from './stars.html';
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
import homeCSS from './home.css';
import homeNightArt from './home-media/38f-night.svg';
import catalog from './catalog.html';
import {experienceHomeLinks, experienceJumpLinks, experienceSearchData, experienceSections} from './experience-catalog.mjs';
import experienceCSS from './experience.css';
import observationJS from './observation-client.js';
import homeBayshore from './home-media/bayshore.webp';
import homeShinGodzilla from './home-media/shin-godzilla-cover.webp';
import homeAquarium from './home-media/aquarium.webp';
import sharedHeader from './header.html';
import game from './game.html';
import crab from './crab.html';
import crabCSS from './crab.css';
import crabJS from './crab-client.js';
import crabMaze from './crab-maze.mjs';
import skyIsle from './sky-isle.html';
import skyIsleCSS from './sky-isle.css';
import skyIsleClient from './sky-isle.mjs';
import skyIsleInput from './sky-isle-input.mjs';
import skyIsleModel from './sky-isle-model.mjs';
import skyIsleRender from './sky-isle-render.mjs';
import chaosRoulette from './chaos-roulette.html';
import chaosRouletteCSS from './chaos-roulette.css';
import chaosRouletteJS from './chaos-roulette.mjs';
import phaseLock from './phase-lock.html';
import phaseLockCSS from './phase-lock.css';
import phaseLockClient from './phase-lock-client.js';
import phaseLockRules from './phase-lock.mjs';
import beppan from './beppan.html';
import beppanCSS from './beppan.css';
import beppanClient from './beppan-client.mjs';
import beppanCase from './beppan-case.mjs';
import lab from './lab.html';
import travel from './travel.html';
import fortune from './fortune.html';
import cutie from './cutie.html';
import cutieMagazineCSS from './cutie-magazine.css';
import cutieMagazineJS from './cutie-magazine.js';
import buildCommit from './build-commit.generated.mjs';
import { releaseVersion, versionBadge, homeCommitStamp } from './release-version.mjs';

const floor38Url = 'https://web-playground.sakana-lab.workers.dev/';
const beppanUrl = new URL('beppan/', floor38Url).href;
const kaijuUrl = new URL('kaiju/', floor38Url).href;
const homeTextAssets = {
  '/home.css': [homeCSS, 'text/css'],
  '/home-media/38f-night.svg': [homeNightArt, 'image/svg+xml'],
};

const homePreviews = {
  '/home-media/bayshore.webp': homeBayshore,
  '/home-media/aquarium.webp': homeAquarium,
  '/home-media/shin-godzilla-cover.webp': homeShinGodzilla,
};

const walkAssets = {
  '/shibuya-walk.css':[walkCSS,'text/css'],
  '/shibuya-walk.js':[walkClient,'text/javascript'],
  '/shibuya-walk-input.mjs':[walkInput,'text/javascript'],
  '/shibuya-walk-world.mjs':[walkWorld,'text/javascript'],
  '/shibuya-walk-events.mjs':[walkEvents,'text/javascript'],
  '/shibuya-street-props.mjs':[streetProps,'text/javascript'],
  '/shibuya-scene-catalog.mjs':[streetCatalogSource,'text/javascript'],
  '/shibuya-walk-director.mjs':[walkDirector,'text/javascript'],
  '/shibuya-walk-mesh.mjs':[walkMesh,'text/javascript'],
  '/shibuya-walk-render.mjs':[walkRender,'text/javascript'],
  '/shibuya-walk-software.mjs':[walkSoftware,'text/javascript'],
  '/shibuya-walk-editions.mjs':[walkEditions,'text/javascript'],
  '/shibuya-walk-billboard.mjs':[walkBillboard,'text/javascript'],
 '/shibuya-walk-street-audio.mjs':[walkStreetAudio,'text/javascript'],
};
const walkManifest = {
  id:'/shibuya/walk',name:'渋谷さんぽ',short_name:'渋谷さんぽ',lang:'ja',
  start_url:'/shibuya/walk',scope:'/shibuya/',display:'standalone',
  background_color:'#10182c',theme_color:'#10182c',
  icons:[{src:'/shibuya/walk-icon.png',sizes:'192x192',type:'image/png'}],
};
const walkMedia={
  '/shibuya/walk-icon.png':[walkIcon,'image/png'],
  '/shibuya/street-surfaces.webp':[walkSurfaces,'image/webp'],
  '/shibuya/center-pilot.webp':[centerPilot,'image/webp'],
  '/shibuya/cross-campaign.webp':[crossCampaign,'image/webp'],
  '/shibuya/walk-voice-ad-ja.mp3':[walkVoiceAd,'audio/mpeg'],
  '/shibuya/walk-voice-weather-ja.mp3':[walkVoiceWeather,'audio/mpeg'],
  '/shibuya/walk-voice-news-ja.mp3':[walkVoiceNews,'audio/mpeg'],
  '/shibuya/walk-voice-closed-ja.mp3':[walkVoiceClosed,'audio/mpeg'],
 '/shibuya/walk-voice-truck-ja.mp3':[walkVoiceTruck,'audio/mpeg'],
 '/shibuya/walk-voice-election-ja.mp3':[walkVoiceElection,'audio/mpeg'],
};

const studioAssets = {
  '/sim-lab.css': [studioCSS, 'text/css'],
  '/sim-lab.js': [studioClient, 'text/javascript'],
  '/vehicles.css': [vehiclesCSS, 'text/css'],
  '/sim-lab-catalog.mjs': [studioCatalog, 'text/javascript'],
  '/sim-lab-common.mjs': [studioCommon, 'text/javascript'],
  '/sim-lab-motion.mjs': [studioMotion, 'text/javascript'],
  '/sim-lab-operations.mjs': [studioOperations, 'text/javascript'],
  '/sim-lab-model.mjs': [studioModel, 'text/javascript'],
  '/sim-lab-paint.mjs': [studioPaint, 'text/javascript'],
  '/sim-lab-draw-drive.mjs': [studioDrive, 'text/javascript'],
  '/sim-lab-draw-rooms.mjs': [studioRooms, 'text/javascript'],
  '/sim-lab-render.mjs': [studioRender, 'text/javascript'],
  '/sim-lab-preview.mjs': [studioPreview, 'text/javascript'],
};
const studioRoutes = new Set(['bus','pushback','balloon','snow','crane','lock','tram','bags','scope','greenhouse']);

const ferryAssets = {
  '/ferry.css': [ferryCSS, 'text/css'],
  '/ferry.js': [ferryJS, 'text/javascript'],
  '/ferry-sim.mjs': [ferrySim, 'text/javascript'],
  '/ferry-world.mjs': [ferryWorld, 'text/javascript'],
  '/ferry-render.mjs': [ferryRender, 'text/javascript'],
};

const crabAssets = {
  '/crab.css': [crabCSS, 'text/css'],
  '/crab.js': [crabJS, 'text/javascript'],
  '/crab-maze.mjs': [crabMaze, 'text/javascript'],
};

const skyIsleAssets = {
  '/sky-isle.css': [skyIsleCSS, 'text/css'],
  '/sky-isle.mjs': [skyIsleClient, 'text/javascript'],
  '/sky-isle-input.mjs': [skyIsleInput, 'text/javascript'],
  '/sky-isle-model.mjs': [skyIsleModel, 'text/javascript'],
  '/sky-isle-render.mjs': [skyIsleRender, 'text/javascript'],
};

const chaosRouletteAssets = {
  '/chaos-roulette.css': [chaosRouletteCSS, 'text/css'],
  '/chaos-roulette.mjs': [chaosRouletteJS, 'text/javascript'],
};

const beppanAssets = {
  '/beppan.css': [beppanCSS, 'text/css'],
  '/beppan-client.mjs': [beppanClient, 'text/javascript'],
  '/beppan-case.mjs': [beppanCase, 'text/javascript'],
};

const phaseLockAssets = {
  '/phase-lock.css': [phaseLockCSS, 'text/css'],
  '/phase-lock.js': [phaseLockClient, 'text/javascript'],
  '/phase-lock.mjs': [phaseLockRules, 'text/javascript'],
};

function json(value,status=200) {
  return Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
}

function html(page, env) {
  const version = releaseVersion(buildCommit.sha, env.CF_VERSION_METADATA, buildCommit.committedAt);
  const badge = versionBadge(version);
  const navigation = page === home
    ? sharedHeader.replace('<!-- HOME_COMMIT_TIME -->', () => homeCommitStamp(version))
    : sharedHeader;
  const document = page.replace('<!-- SHARED_HEADER -->', () => navigation).replace('<!-- VEHICLE_CARDS -->', () => vehicleCards)
    .replace('<!-- EXPERIENCE_HOME_LINKS -->', () => experienceHomeLinks)
    .replace('<!-- EXPERIENCE_SEARCH_DATA -->', () => experienceSearchData)
    .replace('<!-- DESK_LIBRARY_DATA -->', () => experienceSearchData)
    .replace('<!-- EXPERIENCE_JUMPS -->', () => experienceJumpLinks)
    .replace('<!-- EXPERIENCE_SECTIONS -->', () => experienceSections);
  // Home has its own site footer. Do not change the existing in-page footers elsewhere.
  const body = page === home
    ? document.replace('<!-- SITE_VERSION -->', () => badge)
    : document.replace(/(?=(?:<\/body>\s*)?<\/html>\s*$)/i, () => `<footer class="site-version-footer" aria-label="公開バージョン">${badge}</footer>\n`);
  return new Response(body,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY'}});
}

function versionResponse(method, env) {
  const headers = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Type':'application/json; charset=utf-8'};
  if (method === 'HEAD') return new Response(null, {headers});
  if (method === 'GET') return Response.json(releaseVersion(buildCommit.sha, env.CF_VERSION_METADATA, buildCommit.committedAt), {headers});
  return Response.json({error:'Method not allowed'}, {status:405,headers:{...headers,Allow:'GET, HEAD'}});
}

export default {
  async fetch(request,env) {
    const url = new URL(request.url);
    const retirement=retirementResponse(request,url);
    if(retirement)return retirement;
    if (['GET','HEAD'].includes(request.method)) {
      // A stable Desk link also lets the local library remember visits to 38F.
      if (url.pathname === '/38f' || url.pathname === '/38f/') return Response.redirect(floor38Url, 302);
      if (['/beppan','/beppan/','/beppan.html'].includes(url.pathname)) return Response.redirect(beppanUrl, 302);
      if (['/kaiju','/kaiju/'].includes(url.pathname)) return Response.redirect(kaijuUrl, 302);
      if (Object.hasOwn(homeTextAssets,url.pathname)) {
        const [asset,type] = homeTextAssets[url.pathname];
        return new Response(request.method==='HEAD'?null:asset,{headers:{
          'Content-Type': type+'; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff',
        }});
      }
    }
    if (request.method==='GET') {
      if (url.pathname==='/catalog'||url.pathname==='/catalog/') return html(catalog,env);
      const route = url.pathname.match(/^\/simulators(?:\/([a-z]+))?\/?$/);
      if (route && !route[1]) return html(simulators,env);
      if (route && (route[1]==='others' || studioRoutes.has(route[1]))) {
        const page=route[1]!=='others'?studio.replace('<section id="collection">','<section id="collection" hidden>').replace('class="paper load-note" hidden','class="paper load-note"'):studio;
        return html(page,env);
      }
      if (Object.hasOwn(studioAssets,url.pathname)) {
        const [asset,type]=studioAssets[url.pathname];
        return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
      }
    }
    if (url.pathname==='/city-facade.mjs' && request.method==='GET') {
      return new Response(cityFacade,{headers:{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }
    if (url.pathname === '/api/shibuya/director') return shibuyaDirectorResponse(request,env);
    if (url.pathname === '/api/shibuya/broadcast') return shibuyaBroadcastResponse(request,env);
    if (url.pathname === '/api/version') return versionResponse(request.method, env);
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
      return html(bayshore,env);
    }
    const bayshoreAssets={'/bayshore.css':[bayshoreCSS,'text/css'],'/bayshore.js':[bayshoreJS,'text/javascript'],'/bayshore-sim.mjs':[bayshoreSim,'text/javascript'],'/bayshore-map.mjs':[bayshoreMap,'text/javascript'],'/shuto-network.mjs':[shutoNetwork,'text/javascript'],'/shuto-atlas.mjs':[shutoAtlas,'text/javascript'],'/yokohama-scene.mjs':[yokohamaScene,'text/javascript'],'/yokohama-render.mjs':[yokohamaRender,'text/javascript']};
    if(Object.hasOwn(bayshoreAssets,url.pathname) && request.method==='GET'){
      const [asset,type]=bayshoreAssets[url.pathname];
      return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }
    if (['/flight','/flight/','/flight.html'].includes(url.pathname) && request.method==='GET') {
      return html(flight,env);
    }
    const flightAssets={'/flight.css':[flightCSS,'text/css'],'/flight.js':[flightJS,'text/javascript'],'/flight-sim.mjs':[flightSim,'text/javascript'],'/flight-world.mjs':[flightWorld,'text/javascript'],'/flight-performance.mjs':[flightPerformance,'text/javascript']};
    if(Object.hasOwn(flightAssets,url.pathname) && request.method==='GET'){
      const [asset,type]=flightAssets[url.pathname];
      return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }
    if (['/ferry','/ferry/','/ferry.html'].includes(url.pathname) && request.method==='GET') {
      return html(ferry,env);
    }
    if (Object.hasOwn(ferryAssets,url.pathname) && request.method==='GET') {
      const [asset,type]=ferryAssets[url.pathname];
      return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }
    if (['/train','/train/','/train.html'].includes(url.pathname) && request.method==='GET') {
      return html(train,env);
    }
    const trainAssets={'/train.css':[trainCSS,'text/css'],'/train.js':[trainJS,'text/javascript'],'/train-sim.mjs':[trainSim,'text/javascript']};
    if(Object.hasOwn(trainAssets,url.pathname) && request.method==='GET'){
      const [asset,type]=trainAssets[url.pathname];
      return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }
    if (request.method==='GET') {
      if (url.pathname==='/shibuya/walk'||url.pathname==='/shibuya/walk/') return html(walkPage,env);
      if (url.pathname==='/shibuya/walk.webmanifest')return Response.json(walkManifest,{headers:{'Content-Type':'application/manifest+json; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
      if (Object.hasOwn(walkMedia,url.pathname)){
        const [asset,type]=walkMedia[url.pathname];
        return new Response(asset,{headers:{'Content-Type':type,'Cache-Control':'public, max-age=3600','X-Content-Type-Options':'nosniff'}});
      }
      if (Object.hasOwn(walkAssets,url.pathname)) {
        const [asset,type]=walkAssets[url.pathname];
        return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
      }
    }
    if (['/shibuya','/shibuya/','/shibuya.html'].includes(url.pathname) && request.method==='GET') {
      return html(shibuya,env);
    }
    const shibuyaAssets={'/shibuya.css':[shibuyaCSS,'text/css'],'/shibuya.js':[shibuyaJS,'text/javascript'],'/shibuya-sim.mjs':[shibuyaSim,'text/javascript'],'/shibuya-diorama.mjs':[shibuyaDiorama,'text/javascript']};
    if(Object.hasOwn(shibuyaAssets,url.pathname) && request.method==='GET'){
      const [asset,type]=shibuyaAssets[url.pathname];
      return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }
    if (['/stars','/stars/','/stars.html'].includes(url.pathname) && request.method==='GET') return html(stars,env);
    if (['/savanna','/savanna/','/savanna.html'].includes(url.pathname) && request.method==='GET') {
      return html(savanna,env);
    }
    const savannaAssets={'/savanna.css':[savannaCSS,'text/css'],'/savanna.js':[savannaJS,'text/javascript'],'/savanna-sim.mjs':[savannaSim,'text/javascript']};
    if (Object.hasOwn(savannaAssets,url.pathname) && request.method==='GET') {
      const [asset,type]=savannaAssets[url.pathname];
      return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }
    if (['/aquarium','/aquarium/','/aquarium.html'].includes(url.pathname) && request.method==='GET') {
      return html(aquarium,env);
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

    if (request.method === 'GET') {
      if (['/sky-isle','/sky-isle/','/sky-isle.html'].includes(url.pathname)) return html(skyIsle,env);
      if (Object.hasOwn(skyIsleAssets,url.pathname)) {
        const [asset,type]=skyIsleAssets[url.pathname];
        return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
      }
    }

    if (['/chaos-roulette','/chaos-roulette/','/chaos-roulette.html'].includes(url.pathname) && request.method==='GET') {
      return html(chaosRoulette,env);
    }
    if (Object.hasOwn(chaosRouletteAssets,url.pathname) && request.method==='GET') {
      const [asset,type]=chaosRouletteAssets[url.pathname];
      return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }

    if (['/phase-lock','/phase-lock/','/phase-lock.html'].includes(url.pathname) && request.method==='GET') {
      return html(phaseLock,env);
    }
    if (Object.hasOwn(phaseLockAssets,url.pathname) && request.method==='GET') {
      const [asset,type]=phaseLockAssets[url.pathname];
      return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }

    if (request.method === 'GET' && ['/beppan/dossier','/beppan/dossier/','/beppan/dossier.html'].includes(url.pathname)) return html(beppan,env);
    if (['GET','HEAD'].includes(request.method) && Object.hasOwn(beppanAssets,url.pathname)) {
      const [asset,type]=beppanAssets[url.pathname];
      return new Response(request.method==='HEAD'?null:asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }

    if (['/crab','/crab/','/crab.html'].includes(url.pathname) && request.method==='GET') {
      return html(crab,env);
    }
    if (Object.hasOwn(crabAssets,url.pathname) && request.method==='GET') {
      const [asset,type]=crabAssets[url.pathname];
      return new Response(asset,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}});
    }
    if (['/','/index.html','/game','/game/','/game.html','/lab','/lab/','/lab.html','/travel','/travel/','/travel.html','/fortune','/fortune/','/fortune.html','/cutie','/cutie/','/cutie.html'].includes(url.pathname) && request.method==='GET') {
      const page=['/','/index.html'].includes(url.pathname)?home:url.pathname.startsWith('/game')?game:url.pathname.startsWith('/lab')?lab:url.pathname.startsWith('/travel')?travel:url.pathname.startsWith('/fortune')?fortune:cutie;
      return html(page,env);
    }
    if (request.method === 'GET' && ['/cutie-magazine.css','/cutie-magazine.js'].includes(url.pathname)) {
      const css = url.pathname.endsWith('.css');
      return new Response(css ? cutieMagazineCSS : cutieMagazineJS, {headers:{
        'Content-Type': css ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8',
        'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff',
      }});
    }
    if (url.pathname === '/api/cutie-posts') {
      if (request.method !== 'GET') return json({error:'Method not allowed'},405);
      if (!env.CUTIE_X_BEARER_TOKEN || !env.CUTIE_VOTES) return json({posts:[]});
      const feed = env.CUTIE_VOTES.get(env.CUTIE_VOTES.idFromName('cutie-hashtag-feed-v1'));
      return feed.fetch(new Request(new URL('/api/cutie-posts',url.origin)));
    }
    if (['/api/cutie-votes','/api/cutie-votes/live'].includes(url.pathname)) {
      if(request.method!=='GET')return json({error:'Method not allowed'},405);
      if((url.pathname.endsWith('/live') || request.headers.has('Upgrade')) && (url.pathname!=='/api/cutie-votes/live' || request.headers.get('Upgrade')?.toLowerCase()!=='websocket' || request.headers.get('Origin')!==url.origin))return json({error:'WebSocket origin required'},403);
      if(!env.CUTIE_VOTES)return json({error:'Voting unavailable'},503);
      try {return await env.CUTIE_VOTES.get(env.CUTIE_VOTES.idFromName('cutie-public-v1')).fetch(request)}
      catch {return json({error:'Voting unavailable'},503)}
    }
    if (url.pathname.startsWith('/religion/') && ['GET','HEAD'].includes(request.method)) {
      return new Response(request.method === 'HEAD' ? null : religionNotFound, {
        status: 404,
        headers: {'Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff'},
      });
    }
    return json({},404);
  }
};


