const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.SITE_URL||'http://127.0.0.1:8788');

test('mocked AI choices from old and new scenes become mobile events and news',async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE});
 try{
  for(const type of ['fire','theft','live','market','rain']){
   const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
   try{
    const requests=[],errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
     const url=new URL(route.request().url());
     if(url.origin!==base.origin)return route.abort();
     if(url.pathname==='/api/shibuya/director'){
      requests.push(route.request().postDataJSON());
      return route.fulfill({json:{source:'ai',event:type,pace:'quick'}});
     }
     if(url.pathname==='/shibuya-walk-director.mjs'){
      const response=await route.fetch();
      return route.fulfill({response,body:(await response.text()).replace('DIRECTOR_FIRST=18','DIRECTOR_FIRST=.3')});
     }
     if(url.pathname==='/shibuya-walk-render.mjs'){
      return route.fulfill({contentType:'text/javascript',body:`
       import {streetEventActors,streetEventParticles} from './shibuya-walk-events.mjs';
       export const createWalkRenderer=()=> (_p,w,_l,_m,cue)=>{
        const e=w.streetEvent;
        globalThis.sceneProof=e?{
         type:e.type,source:e.source,phase:e.phase,
         people:streetEventActors(w).map(a=>a.role),
         particles:streetEventParticles(w).map(a=>a.type),
         crowd:w.people.filter(a=>a.watch).length,boardText:cue.boardText,
        }:null;
       };
      `});
     }
     if(url.pathname==='/shibuya-walk-billboard.mjs'&&!url.search){
      return route.fulfill({contentType:'text/javascript',body:`
       export * from './shibuya-walk-billboard.mjs?original';
       import {billboardCue as original} from './shibuya-walk-billboard.mjs?original';
       export const billboardCue=(time,closed)=>original(globalThis.testBroadcastTime??time,closed);
      `});
     }
     return route.continue();
    });
    assert.equal((await page.goto(new URL('/shibuya/walk',base).href)).status(),200);
    await page.waitForFunction(type=>{
     const e=globalThis.sceneProof;
     return e?.source==='ai'&&e.type===type&&(type==='fire'?e.particles.includes('smoke'):
      type==='theft'?e.people.includes('police'):type==='rain'?e.particles.includes('water'):e.phase==='playing'&&e.crowd>=2);
    },type,{timeout:10000});
    await page.evaluate(()=>{globalThis.testBroadcastTime=25});
    const label={fire:'煙',theft:'ひったくり',live:'路上ライブ',market:'フリーマーケット',rain:'雨宿り'}[type];
    await page.waitForFunction(text=>globalThis.sceneProof?.boardText?.includes(text),label,{timeout:10000});
    assert.equal(requests.length,1);
    assert.equal(requests[0].venue,'station');
    assert.equal(requests[0].previous,null);
    assert.equal(await page.locator('#broadcastCaption').isVisible(),false);
    await page.locator('#mapToggle').tap();
    assert.equal(await page.locator('#streetMap').isVisible(),true);
    assert.deepEqual(errors,[]);
   }finally{await page.close()}
  }
 }finally{await browser.close()}
});

test('all 20 scenes render in WebGL and Canvas, including a pursuit whose start is behind the camera',async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();
  await page.route(new URL('/event-test-shell',base).href,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Scene renderer regression</title>'}));
  await page.goto(new URL('/event-test-shell',base).href);
  const out=await page.evaluate(async()=>{
   const [{newWalker,newTraffic},{startStreetEvent,advanceStreetEvent,STREET_EVENT_TYPES,streetEventActors},{createWalkRenderer},{createSoftwareRenderer}]=await Promise.all([
    import('/shibuya-walk-world.mjs'),import('/shibuya-walk-events.mjs'),import('/shibuya-walk-render.mjs'),import('/shibuya-walk-software.mjs')
   ]);
   const make=()=>Object.assign(document.createElement('canvas'),{width:140,height:120});
   const web=make(),soft=make(),g=web.getContext('webgl',{preserveDrawingBuffer:true});
   const gpu=createWalkRenderer(web),cpu=createSoftwareRenderer(soft),pixels=new Uint8Array(140*120*4);
   const hash=bytes=>bytes.reduce((n,v)=>(Math.imul(n,31)+v)|0,0);
   const cases={};let pursuit;
   for(const type of STREET_EVENT_TYPES){
    const w=newTraffic(),e=startStreetEvent(w,{event:type,pace:'quick'},'station');
    w.time=type==='fire'?.85:type==='theft'?7.5:4;
    advanceStreetEvent(w);
    const p=type==='theft'?newWalker({x:35,z:-26,yaw:Math.PI/2}):newWalker({x:e.x,z:e.z-8,yaw:0});
    if(type==='theft'){
     const officer=streetEventActors(w).find(actor=>actor.role==='police');
     pursuit={anchorBehind:p.x-e.x,officerAhead:officer.x-p.x};
    }
    const draw=()=>{
     gpu(p,w,1,true);cpu(p,w,1,true);
     g.readPixels(0,0,140,120,g.RGBA,g.UNSIGNED_BYTE,pixels);
     return [hash(pixels),hash(soft.getContext('2d').getImageData(0,0,140,120).data)];
    };
    const before=draw();
    w.streetEvent=null;
    const after=draw();
    cases[type]=before.every((value,i)=>value!==after[i]);
   }
   return {cases,pursuit,error:g.getError()};
  });
  assert.equal(out.error,0);
  assert.ok(out.pursuit.anchorBehind>6&&out.pursuit.officerAhead>0);
  assert.equal(Object.keys(out.cases).length,20);
  assert.deepEqual(Object.entries(out.cases).filter(([,shown])=>!shown),[]);
 }finally{await browser.close()}
});

test('stopped riot van visibly opens and dispatches twenty officers in both renderers',async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();
  await page.route(new URL('/riot-test-shell',base).href,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Riot squad</title>'}));
  await page.goto(new URL('/riot-test-shell',base).href);
  const result=await page.evaluate(async()=>{
   const [{newWalker,newTraffic,stepTraffic,emergencyVehicles,emergencyCrewPoses,riotDoorsOpen},{createWalkRenderer},{createSoftwareRenderer}]=await Promise.all([
    import('/shibuya-walk-world.mjs'),import('/shibuya-walk-render.mjs'),import('/shibuya-walk-software.mjs')
   ]);
   const make=()=>Object.assign(document.createElement('canvas'),{width:180,height:140});
   const web=make(),soft=make(),g=web.getContext('webgl',{preserveDrawingBuffer:true});
   const gpu=createWalkRenderer(web),cpu=createSoftwareRenderer(soft),pixels=new Uint8Array(180*140*4);
   const hash=bytes=>bytes.reduce((n,v)=>(Math.imul(n,31)+v)|0,0);
   const world=newTraffic(),player=newWalker({x:25,z:-24,yaw:0});
   world.cars=[];world.people=[];world.wanted={x:25,z:-24,score:5,until:35,deployed:0};
   let count=0,doorChange=null;
   for(let i=0;i<560;i++){
    stepTraffic(world,1/30,player);
    const van=emergencyVehicles(world).find(a=>a.role==='riot');
    if(!van)continue;
    count=Math.max(count,emergencyCrewPoses(van,world.time).filter(o=>!o.exiting).length);
    if(doorChange||!riotDoorsOpen(van))continue;
    const old=van.actor.parked,parkedAt=world.time-(van.routeTime-6.1);
    const camera=newWalker({x:van.x-Math.sin(van.yaw)*6,z:van.z-Math.cos(van.yaw)*6,yaw:van.yaw});
    const draw=()=>{
     gpu(camera,world,1,false);cpu(camera,world,1,false);
     g.readPixels(0,0,180,140,g.RGBA,g.UNSIGNED_BYTE,pixels);
     return [hash(pixels),hash(soft.getContext('2d').getImageData(0,0,180,140).data)];
    };
    van.actor.parked={x:van.x,z:van.z,at:world.time};
    const closed=draw();
    van.actor.parked={x:van.x,z:van.z,at:parkedAt};
    const open=draw();
    van.actor.parked=old;
    doorChange=closed.map((value,index)=>value!==open[index]);
   }
   return {count,doorChange,error:g.getError()};
  });
  assert.equal(result.count,20);
  assert.deepEqual(result.doorChange,[true,true]);
  assert.equal(result.error,0);
 }finally{await browser.close()}
});

test('medic comes out on the sidewalk side of an ambulance parked beside a wall in both renderers',async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();
  await page.route(new URL('/medic-test-shell',base).href,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Medic visibility</title>'}));
  await page.goto(new URL('/medic-test-shell',base).href);
  const result=await page.evaluate(async()=>{
   const [{newWalker,newTraffic,stepTraffic,emergencyVehicles,emergencyCrewPose},{createWalkRenderer},{createSoftwareRenderer}]=await Promise.all([
    import('/shibuya-walk-world.mjs'),import('/shibuya-walk-render.mjs'),import('/shibuya-walk-software.mjs')
   ]);
   const canvas=()=>Object.assign(document.createElement('canvas'),{width:180,height:140});
   const web=canvas(),soft=canvas(),g=web.getContext('webgl',{preserveDrawingBuffer:true});
   const gpu=createWalkRenderer(web),cpu=createSoftwareRenderer(soft),pixels=new Uint8Array(180*140*4);
   const hash=bytes=>bytes.reduce((n,v)=>(Math.imul(n,31)+v)|0,0);
   const world=newTraffic(),camera=newWalker({x:43,z:-31,yaw:0});
   world.cars=[];world.people=[];world.time=4;
   const ambulance={role:'ambulance',axis:'ns',van:true,crew:{crewRole:'ambulance',scale:1},parked:{x:46.6,z:-25,at:0}};
   const police={role:'police',axis:'ns',crew:{crewRole:'police',scale:1}};
   world.incidents=[{x:52,z:-25,at:0,yaw:0,sign:1,offset:-5.6,axis:'ns',kind:'medical',teams:{ambulance,police}}];
   stepTraffic(world,1/30);
   const van=emergencyVehicles(world).find(a=>a.role==='ambulance'),medic=emergencyCrewPose(van,world.time);
   const draw=()=>{
    gpu(camera,world,0,false);cpu(camera,world,0,false);
    g.readPixels(0,0,180,140,g.RGBA,g.UNSIGNED_BYTE,pixels);
    return [hash(pixels),hash(soft.getContext('2d').getImageData(0,0,180,140).data)];
   };
   const visible=draw();ambulance.crew.streetHidden=true;const hidden=draw();
   return {side:Math.sign(medic.x-van.x),drawn:visible.map((v,i)=>v!==hidden[i]),error:g.getError()};
  });
  assert.deepEqual(result,{side:-1,drawn:[true,true],error:0});
 }finally{await browser.close()}
});

test('a moving stretcher and its actual medic are drawn together in both renderers',async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();
  await page.route(new URL('/stretcher-test-shell',base).href,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Stretcher team</title>'}));
  await page.goto(new URL('/stretcher-test-shell',base).href);
  const result=await page.evaluate(async()=>{
   const [{newWalker,newTraffic,stepTraffic,beginSwing,resolveSwing,stretcherHandlePose},{createWalkRenderer},{createSoftwareRenderer}]=await Promise.all([
    import('/shibuya-walk-world.mjs'),import('/shibuya-walk-render.mjs'),import('/shibuya-walk-software.mjs')
   ]);
   const canvas=()=>Object.assign(document.createElement('canvas'),{width:180,height:140});
   const web=canvas(),soft=canvas(),g=web.getContext('webgl',{preserveDrawingBuffer:true});
   const gpu=createWalkRenderer(web),cpu=createSoftwareRenderer(soft),pixels=new Uint8Array(180*140*4);
   const hash=bytes=>bytes.reduce((n,v)=>(Math.imul(n,31)+v)|0,0);
   const world=newTraffic(),player=newWalker({x:25,z:-24,yaw:0});
   world.cars=[];world.people=[{path:{length:8,list:[{x:25,z:-23.1,a:25,b:-15.1,d:8,start:0,yaw:0}]},p:0,speed:0,layer:0,scale:1}];
   beginSwing(player,world.time);
   for(let i=0;i<3;i++)stepTraffic(world,1/30);
   const hit=resolveSwing(player,world),incident=world.incidents[0],medic=incident.teams.ambulance.crew;
   for(let i=0;i<500;i++){
    const old=incident.rescue.cart&&{...incident.rescue.cart};
    stepTraffic(world,1/30);
    const cart=incident.rescue.cart;
    if(!old||Math.hypot(cart.x-old.x,cart.z-old.z)<1e-4)continue;
    const h=stretcherHandlePose(cart),sn=Math.sin(h.yaw),cs=Math.cos(h.yaw);
    const px=cart.x+cs*5.5-sn*2,pz=cart.z-sn*5.5-cs*2;
    const camera=newWalker({x:px,z:pz,yaw:Math.atan2(cart.x-px,cart.z-pz)});
    const draw=()=>{
     gpu(camera,world,1,false);cpu(camera,world,1,false);
     g.readPixels(0,0,180,140,g.RGBA,g.UNSIGNED_BYTE,pixels);
     return [hash(pixels),hash(soft.getContext('2d').getImageData(0,0,180,140).data)];
    };
    const shown=draw();medic.streetHidden=true;const hidden=draw();
    return {hit,distance:Math.hypot(medic.streetPose.x-h.x,medic.streetPose.z-h.z),
     drawn:shown.map((v,j)=>v!==hidden[j]),error:g.getError()};
   }
   return null;
  });
  assert.ok(result);
  assert.equal(result.hit,'hit');assert.ok(result.distance<.55);
  assert.deepEqual(result.drawn,[true,true]);assert.equal(result.error,0);
 }finally{await browser.close()}
});

test('the rendered magician can be hit on a touch-sized viewport in both renderers',async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await page.route(new URL('/cast-test-shell',base).href,r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Street cast</title>'}));
  await page.goto(new URL('/cast-test-shell',base).href);
  const result=await page.evaluate(async()=>{
   const [{newWalker,newTraffic,stepTraffic,stepWalkTraffic,beginSwing,resolveSwing},{startStreetEvent,advanceStreetEvent,streetEventActors},{createWalkRenderer},{createSoftwareRenderer}]=await Promise.all([
    import('/shibuya-walk-world.mjs'),import('/shibuya-walk-events.mjs'),import('/shibuya-walk-render.mjs'),import('/shibuya-walk-software.mjs')
   ]);
   const canvas=()=>Object.assign(document.createElement('canvas'),{width:220,height:176});
   const web=canvas(),soft=canvas(),g=web.getContext('webgl',{preserveDrawingBuffer:true});
   const gpu=createWalkRenderer(web),cpu=createSoftwareRenderer(soft),pixels=new Uint8Array(220*176*4);
   const world=newTraffic();
   world.cars=[];world.people=[];
   startStreetEvent(world,{event:'magic',pace:'quick'},'station');
   for(let i=0;i<32;i++){stepTraffic(world,.05);advanceStreetEvent(world)}
   const actor=streetEventActors(world).find(a=>a.role==='reveal');
   const player=newWalker({x:actor.x,z:actor.z+1.5,yaw:Math.PI,pitch:0});
   for(let i=0;i<22;i++)stepWalkTraffic(player,world,0,1,.05);
   const clearance=player.z-actor.z;
   beginSwing(player,world.time);stepTraffic(world,.054,player);
   const hit=resolveSwing(player,world);
   for(let i=0;i<9;i++)stepTraffic(world,.05,player);
   const camera=newWalker({x:actor.x+2.8,z:actor.z+4,yaw:Math.atan2(-2.8,-4)});
   const hash=bytes=>bytes.reduce((n,v)=>(Math.imul(n,31)+v)|0,0);
   const draw=()=>{
    gpu(camera,world,1,false);cpu(camera,world,1,false);
    g.readPixels(0,0,220,176,g.RGBA,g.UNSIGNED_BYTE,pixels);
    return [hash(pixels),hash(soft.getContext('2d').getImageData(0,0,220,176).data)];
   };
   const a=streetEventActors(world).find(a=>a.actor===actor.actor),shown=draw();
   actor.actor.streetHidden=true;
   const hidden=draw();
   return {clearance,hit,tilt:a.rig.tilt,shown:shown.map((x,i)=>x!==hidden[i]),error:g.getError()};
  });
  assert.ok(result.clearance>=.60&&result.clearance<.68);
  assert.equal(result.hit,'hit');assert.ok(result.tilt<-.8);
  assert.deepEqual(result.shown,[true,true]);assert.equal(result.error,0);
 }finally{await browser.close()}
});
