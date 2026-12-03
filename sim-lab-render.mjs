import {painter,W,H} from './sim-lab-paint.mjs';
import {busScene,pushbackScene,balloonScene,snowScene,craneScene} from './sim-lab-draw-drive.mjs';
import {lockScene,tramScene,bagsScene,scopeScene,greenhouseScene} from './sim-lab-draw-rooms.mjs';
const visuals={bus:busScene,pushback:pushbackScene,balloon:balloonScene,snow:snowScene,crane:craneScene,lock:lockScene,tram:tramScene,bags:bagsScene,scope:scopeScene,greenhouse:greenhouseScene};
export function studioRenderer(canvas){
 const ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)return null;
 const p=painter(ctx);
 return run=>{
  if(!canvas.width||!canvas.height)return;
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  visuals[run.id](p,run);
 };
}
