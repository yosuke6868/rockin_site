import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DISTRICT,atCenterPilot,canStand,newTraffic,newWalker,stepTraffic,stepWalkTraffic,positionOn,pedestrianRig,carPose,swingFocus,CENTER_HATCH_DIMENSIONS} from '../shibuya-walk-world.mjs';
import {centerPilotFacade,urbanFacadePlan,centerHatchMesh,centerPedestrianMesh,carMesh,pedestrianMesh,damagedCarMesh,VERTEX_FLOATS} from '../shibuya-walk-mesh.mjs';

test('exactly three authored fronts in the 30 metre pilot, with bounded local models',()=>{
 const fronts=DISTRICT.buildings.flatMap(b=>urbanFacadePlan(b).filter(f=>centerPilotFacade(b,f)));
 assert.equal(fronts.length,3);
 assert.ok(fronts.every(f=>f.road==='center'&&f.x>=-112&&f.x<=-82));
 for(const lod of [false,'mid',true]){
  for(const [i,j] of [[1,3],[2,4]]){
   const data=centerPedestrianMesh(lod,i).data;
   assert.notDeepEqual(data,pedestrianMesh(lod,j).data);
   assert.ok(data.length/VERTEX_FLOATS<15500&&data.every(Number.isFinite));
  }
 }
 const car=centerHatchMesh(true),shade=car.data;
 assert.notDeepEqual(shade,carMesh().data);
 let count=0,maxZ=-Infinity,minZ=Infinity;
 for(let i=0;i<shade.length;i+=VERTEX_FLOATS)if(shade[i+9]===5.075){minZ=Math.min(minZ,shade[i+2]);maxZ=Math.max(maxZ,shade[i+2]);count++}
 assert.ok(count>400&&Math.abs(maxZ-minZ-CENTER_HATCH_DIMENSIONS.length)<.15);
 const dent=damagedCarMesh(shade,false,3,false,false,true);
 assert.notDeepEqual(dent.data,shade);
});

test('two pilot pedestrians walk open pavements, and the parked hatchback has stationary contact',()=>{
 const s=newTraffic();
 const group=s.people.filter(a=>a.centerLook);
 assert.equal(group.length,2);
 for(const o of group)for(let t=0;t<o.path.length;t+=.5){
  const p=positionOn(o.path,t);
  assert.ok(atCenterPilot(p)&&canStand(p.x,p.z,.37));
 }
 const a=pedestrianRig(group[0],0,true,0,{walkingDistance:1,gaitBlend:1});
 const b=pedestrianRig(group[1],0,true,0,{walkingDistance:1,gaitBlend:1});
 assert.notDeepEqual(a.arms,b.arms);
 const car=s.cars.find(c=>c.centerHatch),site=carPose(car);
 const p=newWalker({x:site.x,z:site.z-2.1,yaw:0,pitch:0});
 assert.equal(swingFocus(p,s)?.actor,car);
 for(let i=0;i<32;i++){
  const event=stepWalkTraffic(p,s,0,1,.05);
  assert.equal(event.impact,null);
 }
 assert.deepEqual(carPose(car),site);
 assert.ok(site.z-p.z>=CENTER_HATCH_DIMENSIONS.width/2+.28);
 assert.ok(site.z-p.z<CENTER_HATCH_DIMENSIONS.width/2+.32);
 for(const o of group)assert.equal(s.street.bodies.get(o)?.kind,'person');
 assert.equal(s.street.bodies.get(car)?.kind,'vehicle');
 stepTraffic(s,.02,p);
});

test('local material is WebP, sized for mobile and wired through the Worker',()=>{
 const read=name=>readFileSync(new URL('../'+name,import.meta.url));
 const tex=read('shibuya-media/center-pilot.webp');
 assert.equal(tex.toString('ascii',8,12),'WEBP');
 assert.ok(tex.length<90_000);
 assert.match(read('worker.js').toString(),/'\/shibuya\/center-pilot\.webp':\[centerPilot,'image\/webp'\]/);
});
