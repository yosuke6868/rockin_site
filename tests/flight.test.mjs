import {test} from 'node:test';
import assert from 'node:assert/strict';
import {start,advance,RW,D,localizer,gradeTouch,KT} from '../flight-sim.mjs';
function run(f,duration,control=()=>({})){
 for(let i=0;i<duration*30&&!f.result;i++)advance(f,1/30,control(f));
 return f;
}
test('takeoff roll can rotate, transition to climb, and clear the runway',()=>{
 const f=start('takeoff'); f.thrust=1;
 run(f,55,f=>({pitch:f.speed>62?1:0}));
 assert.equal(f.liftOff,true);assert.equal(f.takeoffDone,true);assert.ok(f.y>130);assert.equal(f.result,null);
});
test('bank, climb, unpowered deceleration and gear/flaps feed the model',()=>{
 const f=start('night'),hdg=f.heading,alt=f.y,s=f.speed;
 run(f,8,()=>({pitch:.72,roll:.58}));
 assert.ok(f.y>alt+22);assert.ok(f.heading>hdg+.12);assert.ok(f.bank>10*D);
 f.thrust=0;f.gear=true;f.flap=2;run(f,8);
 assert.ok(f.speed<s-8);
});
test('approach aid lines up, flares, touches down, and stops with a report',()=>{
 const f=start('landing');assert.ok(localizer(f).distance>4000);
 run(f,125);
 assert.equal(f.result?.kind,'landed',JSON.stringify(f.result??{z:f.z,y:f.y,x:f.x}));
 assert.ok(f.result.score>=87,JSON.stringify(f.result));assert.ok(Math.abs(f.result.x)<7);
 assert.ok(f.result.z>=RW.near&&f.result.z<RW.far);
});
test('manual touchdown and brake are scored without approach assistance',()=>{
 const f={...start('landing'),z:RW.aim-54,x:0,y:2.8,vy:-1.55,speed:67,thrust:0,assist:false,approach:false};
 run(f,23,()=>({brake:true}));
 assert.equal(f.result?.kind,'landed');
 assert.ok(f.result.score>=85,JSON.stringify(f.result));
});
test('a runway touchdown without deployed gear does not count',()=>{
 const f={...start('landing'),z:-420,x:0,y:.7,gear:false,approach:false};
 run(f,2);
 assert.equal(f.result?.kind,'miss');
 assert.match(f.result.reason,/脚/);
 assert.equal(gradeTouch({x:0,z:RW.aim,sink:1,bank:0,heading:0,speed:65}).rank,'S');
});

test('tour speed covers over 5.6 km in 30 s without changing runway-mode starts',()=>{
 const f=start('night'),x=f.x,z=f.z;
 assert.ok(f.speed*KT>=375 && f.speed*KT<390);
 run(f,30);
 assert.ok(Math.hypot(f.x-x,f.z-z)>5600);
 assert.equal(f.result,null);assert.equal(f.stall,false);
 const before=f.speed;f.gear=true;advance(f,.03);
 assert.ok(f.speed<before && f.speed>before-1,'drag slows the aircraft without snapping speeds');
 assert.equal(start('takeoff').speed,0);
 assert.equal(start('landing').speed,70);
});
