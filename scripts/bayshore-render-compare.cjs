// Compare two local Worker versions with the same Chromium and inputs.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const [before, after] = process.argv.slice(2);
if (!before || !after) {
 console.error('Usage: node scripts/bayshore-render-compare.cjs <before origin> <after origin>');
 process.exit(2);
}
const origins={before:new URL(before),after:new URL(after)};
const desktop={viewport:{width:1440,height:900},deviceScaleFactor:1};
const mobile={viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true};

async function withDrive(browser,variant,profile,run,controlled=false) {
 const context=await browser.newContext({...profile,reducedMotion:'reduce'});
 try {
  const page=await context.newPage(),errors=[],origin=origins[variant];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin.origin?r.continue():r.abort());
  await page.addInitScript(controlled=>{
   const clock=performance.now.bind(performance),nativeRAF=window.requestAnimationFrame.bind(window);
   const queued=new Map();
   let now=100,nextId=0,count=0,inside=false,start,recording;
   if(controlled){
    performance.now=()=>now;
    // Fixed visibility only for deterministic input/physics/visual checks.
    window.IntersectionObserver=class {observe(){}};
    window.cancelAnimationFrame=id=>queued.delete(id);
   }
   const proto=CanvasRenderingContext2D.prototype,transform=proto.setTransform;
   proto.setTransform=function(...args){
    if(inside&&this.canvas.id==='dash')start=clock();
    return transform.apply(this,args);
   };
   window.requestAnimationFrame=cb=>{
    const callback=time=>{
     inside=true;start=undefined;
     try{cb(time)}
     finally{
      inside=false;
      if(start!==undefined){
       count++;
       if(recording){const end=clock();recording.push([end,end-start])}
      }
     }
    };
    if(!controlled)return nativeRAF(callback);
    queued.set(++nextId,callback);return nextId;
   };
   window.driveProbe={
    count:()=>count,
    step(n=1,interval=1000/60,until){
     for(let i=0;i<n;i++){
      now+=interval;
      const batch=[...queued.values()];queued.clear();
      for(const cb of batch)cb(now);
      if(until&&document.querySelector(until)&&!document.querySelector(until).hidden)break;
     }
    },
    start:()=>{recording=[]},
    stop:()=>{const result=recording;recording=undefined;return result},
   };
  },controlled);
  assert.equal((await page.goto(new URL('/bayshore',origin).href)).status(),200);
  await page.locator('#dash').scrollIntoViewIfNeeded();
  if(controlled)await step(page);
  else await page.waitForFunction(()=>driveProbe.count()>0);
  assert.equal(await page.locator('#pause').textContent(),'再開');
  const result=await run(page);
  assert.deepEqual(errors,[]);
  return result;
 } finally {await context.close()}
}
const step=(page,n=1,interval=1000/60,until)=>page.evaluate(([n,ms,until])=>driveProbe.step(n,ms,until),[n,interval,until]);
const count=page=>page.evaluate(()=>driveProbe.count());
const state=page=>page.evaluate(()=>({
 pos:Number(document.querySelector('#progress').getAttribute('aria-valuenow')),
 speed:Number(document.querySelector('#speed').textContent),
 lane:[...document.querySelectorAll('#laneDots i')].findIndex(e=>e.classList.contains('lit')),
 gas:document.querySelector('#gas').dataset.active==='true',
 brake:document.querySelector('#brake').dataset.active==='true',
 road:document.querySelector('#roadStatus').textContent,
}));

async function scene(page,{spawn,course,start,pa=false,reverse=false,look=false},controlled){
 const prior=await count(page);
 if(spawn){
  if(await page.locator('#legacyPicker').isHidden())await page.locator('#driveLegacy').click();
  if(spawn==='canyon'||spawn==='rainbow'){
   await page.locator('#spawn').selectOption('junction');
   await page.locator('#course').selectOption('inner');
  }else if(await page.locator('#course').inputValue()!=='bay'){
   await page.locator('#spawn').selectOption('junction');
   await page.locator('#course').selectOption('bay');
  }
  await page.locator('#spawn').selectOption(spawn);
 }else{
  await page.locator('#networkCourse').selectOption(course);
  await page.locator('#networkDirection').selectOption(reverse?'r':'f');
  if(pa)await page.locator('#paChoice').check();
  if(start)await page.locator('#networkStart').selectOption({label:start});
  await page.locator('#driveNetwork').click();
 }
 if(look)await page.locator('#portLook').click();
 await page.locator('#dash').scrollIntoViewIfNeeded();
 if(controlled)await step(page);
 else await page.waitForFunction(n=>driveProbe.count()>n,prior);
 assert.ok(await count(page)>prior,'scene must render');
}
const scenes={
 canyon:{spawn:'canyon'},
 tunnel:{spawn:'tunnel'},
 rainbow:{spawn:'rainbow'},
 bridge:{course:'bay-west',start:'横浜ベイブリッジ'},
 tsubasa:{course:'bay-west',start:'鶴見つばさ橋'},
 minato:{course:'yokohane',start:'みなとみらい'},
 panorama:{course:'yokohane',start:'みなとみらい',look:true},
 paEntry:{course:'bay-west',start:'大黒PA入口の手前',pa:true},
 paLot:{course:'bay-west',start:'大黒PA・駐車場',pa:true},
 paExit:{course:'bay-west',start:'大黒PA出口',pa:true,reverse:true},
 ohashi:{course:'ohashi-n',start:'大橋ループ入口'},
};

async function comparePixels(page,before,after){
 if(before===after)return {changed:0,noticeable:0,mean:0};
 return page.evaluate(async urls=>{
  const pixels=async url=>{
   const img=new Image();img.src=url;await img.decode();
   const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
   const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
   return ctx.getImageData(0,0,img.width,img.height);
  };
  const [a,b]=await Promise.all(urls.map(pixels));
  if(a.width!==b.width||a.height!==b.height)throw new Error('Canvas dimensions differ');
  let changed=0,noticeable=0,sum=0;
  for(let i=0;i<a.data.length;i+=4){
   let delta=0;
   for(let k=0;k<4;k++)delta=Math.max(delta,Math.abs(a.data[i+k]-b.data[i+k]));
   changed+=delta>0;noticeable+=delta>16;sum+=delta;
  }
  const size=a.width*a.height;
  return {changed:100*changed/size,noticeable:100*noticeable/size,mean:sum/size};
 },[before,after]);
}

async function visual(browser){
 for(const [name,profile] of Object.entries({desktop,mobile})){
  const run=(variant,reference)=>withDrive(browser,variant,profile,async page=>{
   const images={},rows=[];
   for(const [id,options] of Object.entries(scenes)){
    await scene(page,options,true);
    images[id]=await page.locator('#dash').evaluate(canvas=>canvas.toDataURL());
    if(reference){
     const pixels=await comparePixels(page,reference[id],images[id]);
     assert.ok(pixels.noticeable<=.1&&pixels.mean<=.15,name+' '+id+' '+JSON.stringify(pixels));
     rows.push(pixels);
    }
   }
   if(reference)console.log('Visual match',name,rows.length,'views | pixel-identical',rows.filter(r=>r.changed===0).length,'| worst changed',Math.max(...rows.map(r=>r.changed)).toFixed(3)+'% | >16/255',Math.max(...rows.map(r=>r.noticeable)).toFixed(3)+'%');
   return images;
  },true);
  await run('after',await run('before'));
 }
}

async function keyboard(browser,variant){
 return withDrive(browser,variant,desktop,async page=>{
  await scene(page,{spawn:'bridge'},true);
  await page.locator('#pause').click();
  await page.locator('#cruise').click();
  const initial=await state(page),frames=await count(page);
  await page.keyboard.down('ArrowUp');await page.keyboard.press('ArrowLeft');
  assert.deepEqual([ (await state(page)).gas,(await state(page)).lane ],[true,0]);
  await step(page,90);
  const accelerated=await state(page),draws=await count(page)-frames;
  assert.ok(accelerated.pos>initial.pos&&accelerated.speed>initial.speed+4);
  assert.equal(draws,variant==='after'?90:30);
  await page.keyboard.up('ArrowUp');await page.keyboard.down('ArrowDown');await step(page,59);
  const braking=await state(page);
  assert.ok(braking.brake&&!braking.gas&&braking.speed<accelerated.speed-8);
  await page.keyboard.up('ArrowDown');await page.locator('#pause').click();
  const stopped=await state(page);await step(page,120);
  assert.deepEqual(await state(page),stopped);
  return {initial,accelerated,braking,stopped};
 },true);
}

async function touch(browser){
 await withDrive(browser,'after',mobile,async page=>{
  await scene(page,{spawn:'bridge'},true);
  await page.locator('#pause').click();await page.locator('#cruise').click();
  await page.locator('#gas').scrollIntoViewIfNeeded();
  const initial=await state(page);
  const cdp=await page.context().newCDPSession(page);
  const point=async(id,identifier)=>{
   const b=await page.locator('#'+id).boundingBox();
   return {x:b.x+b.width/2,y:b.y+b.height/2,id:identifier};
  };
  const gas=await point('gas',1),left=await point('laneLeft',2);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gas]});
  assert.equal((await state(page)).gas,true);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gas,left]});
  assert.deepEqual([(await state(page)).gas,(await state(page)).lane],[true,0]);
  await step(page,75);
  assert.ok((await state(page)).speed>initial.speed+3);
  assert.equal(await page.evaluate(()=>getSelection().toString()),'');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  assert.equal((await state(page)).gas,false);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[gas]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  assert.equal((await state(page)).gas,false);
 },true);
 console.log('Touch regression: hold throttle + steer with a second finger, no text selection, release and cancellation');
}

async function daikoku(browser,variant){
 return withDrive(browser,variant,mobile,async page=>{
  // Select the detour without restarting an active run, not just spawning in the lot.
  await scene(page,scenes.bridge,true);
  await page.locator('#pause').click();await step(page);await step(page,1,110);
  const entry=await state(page);
  await page.locator('#paTurn').click();
  assert.equal((await state(page)).pos,entry.pos);
  assert.equal(await page.locator('#paTurn').getAttribute('aria-pressed'),'true');
  await step(page,220,750,'#paLeave');
  assert.ok(await page.locator('#paLeave').isVisible(),'car parks after taking the ramp');
  const parked=await state(page);
  assert.equal(parked.speed,0);assert.match(parked.road,/大黒PA/);
  assert.ok(await page.locator('#gas').isDisabled());
  await step(page,10,750);
  assert.deepEqual(await state(page),parked);
  await page.locator('#paLeave').click();
  assert.equal((await state(page)).pos,parked.pos);
  assert.equal(await page.locator('#paLeave').isVisible(),false);
  await step(page,115,750);
  const merged=await state(page);
  const merge=await page.evaluate(async()=>{
   const sim=await import('/bayshore-sim.mjs');
   return sim.route(sim.networkPath('bay-west',false,true)).parking.merge;
  });
  assert.ok(merged.pos>merge&&merged.speed>0);
  assert.doesNotMatch(merged.road,/駐車場|出口/);
  return {entry,parked,merged};
 },true);
}

async function hud(browser){
 await withDrive(browser,'after',mobile,async page=>{
  const toggle=page.locator('#fpsToggle'),readout=page.locator('#fpsReadout');
  assert.ok(await readout.isHidden());
  await toggle.click();
  assert.equal(await readout.textContent(),'一時停止中');
  await page.locator('#pause').click();
  await page.waitForFunction(()=>/FPS.*P95/.test(document.querySelector('#fpsReadout').textContent));
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await page.waitForFunction(()=>document.querySelector('#fpsReadout').textContent.includes('計測停止'));
  const frozen=await count(page);
  await page.waitForTimeout(300);
  assert.equal(await count(page),frozen);
  await page.locator('#dash').scrollIntoViewIfNeeded();
  await page.waitForFunction(()=>/FPS.*P95/.test(document.querySelector('#fpsReadout').textContent));
  await page.locator('#pause').click();
  assert.equal(await readout.textContent(),'一時停止中');
  await toggle.click();assert.ok(await readout.isHidden());
 });
 console.log('FPS HUD: toggle, pause, no offscreen renders, fresh sample on return');
}

async function benchmark(browser,variant,profile,scenario,round){
 return withDrive(browser,variant,profile,async page=>{
  await scene(page,scenes[scenario],false);
  await page.locator('#pause').click();
  await page.locator('#dash').scrollIntoViewIfNeeded();
  const {samples,canvas}=await page.evaluate(async()=>{
   const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
   await wait(1600);driveProbe.start();await wait(5000);
   const samples=driveProbe.stop(),cv=document.querySelector('#dash');
   return {samples,canvas:cv.width+'x'+cv.height};
  });
  assert.ok(samples.length>=2,'Expected completed Canvas frames');
  assert.ok(!(await page.locator('#pause').isDisabled()),'Expected continuous driving across sample');
  const gaps=samples.slice(1).map(([t],i)=>t-samples[i][0]).sort((a,b)=>a-b);
  const elapsed=samples.at(-1)[0]-samples[0][0],n=v=>Number(v.toFixed(2));
  return {round,scenario,variant,canvas,draws:samples.length,seconds:n(elapsed/1000),fps:n(gaps.length*1000/elapsed),
   p95GapMs:n(gaps[Math.ceil(gaps.length*.95)-1]),drawMeanMs:n(samples.reduce((sum,[,ms])=>sum+ms,0)/samples.length)};
 });
}

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE||undefined});
 try{
  console.log('Headless Chromium',browser.version(),'| Canvas completion cadence, not device or GPU presentation FPS');
  await visual(browser);
  assert.deepEqual(await keyboard(browser,'after'),await keyboard(browser,'before'));
  console.log('Keyboard/physics: identical speed, distance, lane and pause with equal callback timestamps');
  await touch(browser);
  assert.deepEqual(await daikoku(browser,'after'),await daikoku(browser,'before'));
  console.log('Daikoku: start the detour in motion, park/stay put, resume and pass the merge on the same run');
  await hud(browser);
  if(process.env.VISUAL_ONLY==='1')return;
  const rows=[];
  for(const [i,order] of [['before','after'],['after','before']].entries()){
   for(const [scenario,profile] of [['canyon',desktop],['bridge',desktop],['minato',mobile],['paEntry',mobile]]){
    for(const variant of order)rows.push(await benchmark(browser,variant,profile,scenario,i+1));
   }
  }
  console.table(rows);
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
