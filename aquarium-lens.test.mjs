import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./aquarium-client.js',import.meta.url),'utf8');
const markup=readFileSync(new URL('./aquarium.html',import.meta.url),'utf8');
let passed=0;function check(value,label){if(!value)throw Error(label);passed++}
const math=source.split('// CAMERA_MATH_START')[1].split('// CAMERA_MATH_END')[0];
const {lensCamera,lensWorld,lensStep,lensSummary}=new Function(math+';return {lensCamera,lensWorld,lensStep,lensSummary}')();
for(const [w,h] of [[320,250],[390,600],[1024,480],[1920,1080]])for(const z of [1,1.8,2.5])for(const target of [undefined,{x:0,y:0},{x:w,y:h},{x:w*.7,y:h*.3},{x:w*.5,y:h*.5}]){
 const c=lensCamera(w,h,z,target),a=lensWorld(c,0,0),b=lensWorld(c,w,h);
 check(a.x>=-1e-8&&a.y>=-1e-8&&b.x<=w+1e-8&&b.y<=h+1e-8,'bounds');
 const q={x:w*.4,y:h*.6},r=lensWorld(c,q.x*z+c.x,q.y*z+c.y);
 check(Math.abs(q.x-r.x)<1e-8&&Math.abs(q.y-r.y)<1e-8,'hit inverse');
 if(z===1)check(c.x===0&&c.y===0,'overview');
 if(target?.x===w*.5&&target?.y===h*.5)check(Math.abs(c.x+target.x*z-w/2)<1e-8,'center');
}
check(lensCamera(320,250,99).z===1,'invalid zoom');
check(lensStep(true,.06)===0&&lensStep(false,.06)===.06,'pause');
const stats=lensSummary([{species:'a',adult:true},{species:'a'},{species:'b',adult:true}],f=>f.adult?'おとな':'稚魚');
check(stats.species===2&&stats.adults===2,'summary');
check(lensSummary([],()=>0).species===0,'empty');
const tick=source.slice(source.indexOf('function tick(timestamp)'),source.indexOf('\nrequestAnimationFrame(tick);\ncanvas.addEventListener'));
const runtime=new Function('lensCamera','lensStep',`
let lensPaused=false,lensZoom=2.5,lensFocus='f',lensHasFrame=false,paintedCamera,canvasVisible=true,previewVisible=true,panel='fish',lastFrame=0,animationTime=0,reduced=false,W=390,H=300,scene='day',food=[{x:200,y:100,life:6}],positions=new Map([['f',{x:180,y:130,dir:1,phase:0}]]),ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})}),canvas={},document={hidden:false};
const requestAnimationFrame=()=>{},background=()=>{},tankDecor=()=>[],DECOR=[],drawDecor=()=>{},species=()=>({speed:1}),growth=()=>1,tankFish=()=>[{id:'f',species:'a'}],drawFish=()=>{},$=()=>({width:390,height:300,getContext:()=>ctx});
`+tick+`;return {tick,read:()=>({animationTime,x:positions.get('f').x,y:positions.get('f').y,food:food[0].life,camera:paintedCamera,hasFrame:lensHasFrame}),pause:v=>lensPaused=v,edit:()=>panel='decorate',hide:()=>document.hidden=true};`)(lensCamera,lensStep);
runtime.tick(100);let before=runtime.read();
check(before.hasFrame&&before.camera.z===2.5,'draw zoom');
runtime.pause(true);runtime.tick(150);let frozen=runtime.read();
check(before.animationTime===frozen.animationTime&&before.x===frozen.x&&before.y===frozen.y&&before.food===frozen.food,'freeze all');
runtime.pause(false);runtime.tick(200);let resumed=runtime.read();
check(resumed.animationTime>frozen.animationTime&&resumed.food<frozen.food,'resume');
runtime.edit();runtime.tick(250);check(runtime.read().camera.z===1,'editor overview');
runtime.hide();let last=runtime.read();runtime.tick(350);check(runtime.read().animationTime===last.animationTime,'hidden');
for(const id of ['lensTarget','lensPause','lensPhoto','lensMode','lensName','lensDescription','lensSpeciesCount','lensAdultCount'])check(markup.split('id="'+id+'"').length===2,'unique '+id);
check(source.includes('lensWorld(paintedCamera,event.clientX-r.left,event.clientY-r.top)'),'click inverse integrated');
check(source.includes("mode=next;visit=null;resetLens()")&&source.includes("mode='visit';resetLens()"),'tank changes reset');
check(/^setupLens\(\)\s*;\s*setupResidentRoster\(\)\s*;\s*updateControls\(\)\s*;\s*await sync\(\)/m.test(source),'lens and roster setup before initial sync');
check(source.includes("setInterval(sync,8000)")&&source.includes("setInterval(updateControls,1000)"),'sync cadence');
console.log(passed+' checks passed');
