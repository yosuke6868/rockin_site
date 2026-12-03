const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=new URL(process.env.SITE_URL||'http://127.0.0.1:8788');

test('mobile scene shows opt-in AI scripts, matching Japanese audio and keeps original controls',async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  const errors=[];let requests=0;
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   window.tts=[];
   Object.defineProperty(window,"SpeechSynthesisUtterance",{value:class {constructor(text){this.text=text}}});
   Object.defineProperty(window,'speechSynthesis',{value:{
    getVoices:()=>[{lang:'ja-JP',localService:true}],
    speak:utterance=>window.tts.push({text:utterance.text,lang:utterance.lang}),
    cancel:()=>window.tts.push('cancel'),
   }});
  });
  const ad='好きな街で働こう。シブワーク。', news='駅前の写真展では、この街の夜を写した作品が並んでいます。';
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!==base.origin)return route.abort();
   if(url.pathname==='/api/shibuya/broadcast'){
    requests++;
    return route.fulfill({json:{source:'ai',expires:Date.now()+300000,ad,news}});
   }
   // Keep the real UI, world and sound orchestration, with painting stubbed to
   // make driving the program clock reproducible on CPU-only test machines.
   if(url.pathname==='/shibuya-walk-render.mjs')
    return route.fulfill({contentType:'text/javascript',body:'export const createWalkRenderer=()=> (_p,_s,_l,_m,cue)=>{globalThis.drawnBroadcast=cue};'});
   if(url.pathname==='/shibuya-walk-billboard.mjs'&&!url.search)
    return route.fulfill({contentType:'text/javascript',body:`
     export * from './shibuya-walk-billboard.mjs?original';
     import {billboardCue as original} from './shibuya-walk-billboard.mjs?original';
     export const billboardCue=(_time,closed)=>original(globalThis.testBroadcastTime??0,closed);
    `});
   return route.continue();
  });
  assert.equal((await page.goto(new URL('/shibuya/walk',base).href)).status(),200);
  await page.waitForFunction(()=>document.querySelector('#rendererTag').textContent==='WebGL');
  assert.equal(await page.locator('#npcTalk').count(),0);
  assert.equal(requests,0);
  const edition=page.waitForResponse(r=>r.url().endsWith('/api/shibuya/broadcast'));
  await page.locator('#sound').tap();
  await edition;
  await page.waitForFunction(()=>document.querySelector('#sound').getAttribute('aria-pressed')==='true');
  await page.locator('#captionToggle').evaluate(el=>el.click());
  await page.evaluate(()=>{window.testBroadcastTime=6.5});
  await page.waitForFunction(text=>window.tts.some(u=>u?.text===text),ad,{timeout:6000});
  await page.evaluate(()=>{window.testBroadcastTime=24.4});
  await page.waitForFunction(text=>window.tts.some(u=>u?.text===text),news,{timeout:6000});
  const played=await page.evaluate(()=>window.tts);
  assert.ok(played.some(u=>u?.text===ad&&u.lang==='ja-JP'),JSON.stringify(played));
  assert.ok(played.some(u=>u?.text===news&&u.lang==='ja-JP'),JSON.stringify(played));
  assert.equal(await page.locator('#broadcastWords').textContent(),news);
  assert.equal(requests,1);
  assert.equal(await page.evaluate(()=>globalThis.drawnBroadcast.boardText),news);
  await page.locator('#sound').tap();
  await page.locator('#mapToggle').tap();
  assert.equal(await page.locator('#mapToggle').getAttribute('aria-pressed'),'true');
  await page.locator('#hold').tap();
  assert.equal(await page.locator('#hold').getAttribute('aria-pressed'),'true');
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
});


test('the street screen fetches and shows the news with both sound and captions off',async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const story='渋谷の路地裏でランタン展示が始まりました。';
  let requests=0;
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!==base.origin)return route.abort();
   if(url.pathname==='/api/shibuya/broadcast'){
    requests++;
    return route.fulfill({json:{source:'ai',expires:Date.now()+300000,ad:'転職するならシブワーク。',news:story}});
   }
   if(url.pathname==='/shibuya-walk-render.mjs')
    return route.fulfill({contentType:'text/javascript',body:'export const createWalkRenderer=()=> (_p,_s,_l,_m,cue)=>{globalThis.drawnBroadcast=cue};'});
   if(url.pathname==='/shibuya-walk-billboard.mjs'&&!url.search)
    return route.fulfill({contentType:'text/javascript',body:`
     export * from './shibuya-walk-billboard.mjs?original';
     import {billboardCue as original} from './shibuya-walk-billboard.mjs?original';
     export const billboardCue=(_time,closed)=>original(globalThis.testBroadcastTime??0,closed);
    `});
   return route.continue();
  });
  await page.goto(new URL('/shibuya/walk',base).href);
  await page.waitForFunction(()=>Boolean(globalThis.drawnBroadcast));
  assert.equal(requests,0);
  const result=page.waitForResponse(r=>r.url().endsWith('/api/shibuya/broadcast'));
  await page.evaluate(()=>{globalThis.testBroadcastTime=14});
  await (await result).json();
  await page.evaluate(()=>{globalThis.testBroadcastTime=25});
  await page.waitForFunction(expected=>globalThis.drawnBroadcast?.boardText===expected,story);
  assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('#captionToggle').isChecked(),false);
  assert.equal(await page.locator('#broadcastCaption').isVisible(),false);
  assert.equal(requests,1);
 }finally{await browser.close()}
});

test('WebGL and Canvas update the news texture once for a changed story',async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage();
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin!==base.origin)return route.abort();
   if(u.pathname==='/news-test-shell')return route.fulfill({contentType:'text/html',body:'<!doctype html><title>News display test</title>'});
   return route.continue();
  });
  await page.goto(new URL('/news-test-shell',base).href);
  const result=await page.evaluate(async()=>{
   const [{createWalkRenderer},{createSoftwareRenderer},{newTraffic,newWalker},{billboardCue},{newsScreenLines}]=await Promise.all([
    import('/shibuya-walk-render.mjs'),import('/shibuya-walk-software.mjs'),import('/shibuya-walk-world.mjs'),
    import('/shibuya-walk-billboard.mjs'),import('/shibuya-walk-mesh.mjs'),
   ]);
   const story='駅前に灯るランタンを、散歩の途中でお楽しみください。';
   const cue={...billboardCue(25),boardText:story},player=newWalker({x:-25,z:-25,yaw:0}),world=newTraffic();
   const lines=newsScreenLines(story),seen=[];
   const fill=CanvasRenderingContext2D.prototype.fillText;
   CanvasRenderingContext2D.prototype.fillText=function(line,...args){if(lines.includes(line))seen.push(line);return fill.call(this,line,...args)};
   const canvas=()=>Object.assign(document.createElement('canvas'),{width:160,height:140});
   const web=canvas(),context=web.getContext('webgl'), uploads=[];
   if(context){
    const upload=context.texSubImage2D;
    context.texSubImage2D=function(...args){uploads.push([args[2],args[3],args.at(-1).width]);return upload.apply(this,args)};
   }
   const gpu=createWalkRenderer(web),soft=createSoftwareRenderer(canvas());
   const run=draw=>{
    if(!draw)return null;
    seen.length=0;
    draw(player,world,1,false,cue);
    draw(player,world,1,false,cue);
    return seen.join('');
   };
   return {web:run(gpu),software:run(soft),story,uploads,gpuError:context?.getError()};
  });
  assert.equal(result.web,result.story);
  assert.equal(result.software,result.story);
  assert.deepEqual(result.uploads,[[0,1280,256]]);
  assert.equal(result.gpuError,0);
 }finally{await browser.close()}
});
