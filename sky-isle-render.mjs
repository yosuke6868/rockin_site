import { ALL_STARS, GOAL, LAND, SPRING, STARS, WATER, surfaceAt, contains, solids, clamp } from './sky-isle-model.mjs';

const TAU = Math.PI * 2;
const colorCache = new Map();
function rgb(hex) {
  if (!colorCache.has(hex)) {
    const n = parseInt(hex, 16);
    colorCache.set(hex, [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]);
  }
  return colorCache.get(hex);
}
const shade = (c, n) => c.map(v => Math.min(1, n * v));
const lerp = (a, b, n) => a + (b - a) * n;
const A = (x, y, z) => [x, y, z];
const cross = (a, b) => A(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]);
const sub = (a, b) => A(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const norm = a => {
  const len = Math.hypot(...a) || 1;
  return a.map(x => x / len);
};
function tri(out, a, b, c, color, material = 0) {
  for (const v of [a, b, c]) out.push(v[0], v[1], v[2], color[0], color[1], color[2], material);
}
function quad(out, a, b, c, d, color) {
  tri(out, a, b, c, color);
  tri(out, a, c, d, color);
}
function ring(x, y, z, rx, rz, n, angle = 0) {
  return Array.from({ length: n }, (_, i) => {
    const t = angle + i * TAU / n;
    return A(x + Math.cos(t) * rx, y, z + Math.sin(t) * rz);
  });
}
function loft(out, low, high, hex, top = true) {
  const col = rgb(hex);
  for (let i = 0; i < low.length; i++) {
    const j = (i + 1) % low.length;
    const edge = sub(low[j], low[i]);
    const length = Math.hypot(edge[0], edge[2]) || 1;
    const light = .82 + (-edge[2] * .13 + edge[0] * .09) / length;
    quad(out, low[i], low[j], high[j], high[i], shade(col, light));
  }
  if (top) for (let i = 1; i < high.length - 1; i++) tri(out, high[0], high[i], high[i + 1], col);
}
function cylinder(out, x, y, z, rx, rz, h, color, n = 10, taper = 1) {
  loft(out, ring(x, y, z, rx, rz, n), ring(x, y + h, z, rx * taper, rz * taper, n), color);
}
function ellipsoid(out, x, y, z, rx, ry, rz, hex, n = 8, slices = 4, transform = v => v) {
  const col = rgb(hex);
  const rows = Array.from({ length: slices + 1 }, (_, i) => {
    const phi = Math.PI * i / slices;
    return ring(x, y + Math.cos(phi) * ry, z, rx * Math.sin(phi), rz * Math.sin(phi), n).map(transform);
  });
  for (let i = 0; i < slices; i++) for (let j = 0; j < n; j++) {
    const k = (j + 1) % n, t = (j + .5) * TAU / n;
    const c = shade(col, .84 + .16 * Math.cos((i + .5) * Math.PI / slices) - .11 * Math.cos(t) + .06 * Math.sin(t));
    if (i === 0) tri(out, rows[i][j], rows[i + 1][j], rows[i + 1][k], c);
    else if (i === slices - 1) tri(out, rows[i][j], rows[i + 1][j], rows[i][k], c);
    else quad(out, rows[i][j], rows[i + 1][j], rows[i + 1][k], rows[i][k], c);
  }
}
function box(out, x, y, z, w, h, d, hex) {
  const layer = y => [A(x-w/2,y,z-d/2), A(x+w/2,y,z-d/2), A(x+w/2,y,z+d/2), A(x-w/2,y,z+d/2)];
  loft(out, layer(y), layer(y+h), hex);
}
function disc(out, x, y, z, rx, rz, hex, n = 14) {
  const rim = ring(x, y, z, rx, rz, n), c = rgb(hex);
  for (let i = 1; i < rim.length - 1; i++) tri(out, rim[0], rim[i], rim[i + 1], c);
}
function footprint(p, y, scale = 1) {
  const u = p.w / 2, v = p.d / 2, c = p.cut;
  return [[-u+c,-v],[u-c,-v],[u,-v+c],[u,v-c],[u-c,v],[-u+c,v],[-u,v-c],[-u,-v+c]]
    .map(([x,z]) => A(p.x + x * scale, y, p.z + z * scale));
}
function terrain(out, p) {
  const lily = p.id.startsWith('lily');
  const cliffColors = lily ? ['75668b','8e7191','a087a3'] : ['b57254','c48457','b77452'];
  const rock = footprint(p, p.top - .42, 1.015);
  const base = footprint(p, p.bottom, .78);
  const seam = footprint(p, p.top * .53 + p.bottom * .47, .98);
  for (let i = 0; i < 8; i++) {
    const n = (i + 1) % 8;
    seam[i][1] += Math.sin(i * 11.9) * .22;
    quad(out, base[i], base[n], seam[n], seam[i], shade(rgb(cliffColors[i % 3]), .78 + (i % 4) * .047));
    tri(out, seam[i], seam[n], rock[n], rgb(cliffColors[(i + 1) % 3]));
    tri(out, seam[i], rock[n], rock[i], rgb(cliffColors[i % 3]));
  }
  const top = footprint(p, p.top);
  loft(out, rock, top, lily ? '74c790' : '79bd51', false);
  for (let i = 0; i < top.length; i++)
    tri(out, A(p.x, p.top, p.z), top[i], top[(i+1)%8], rgb((lily
      ? ['a0d69a','92cf91','96d09a','9bd798']
      : ['a4d86a','a5da70','9bd165','9bcf64'])[i % 4]));
}
function path(out, points, width, y) {
  for (let i = 1; i < points.length; i++) {
    const [sx, sz] = points[i - 1], [ex, ez] = points[i];
    const length = Math.hypot(ex - sx, ez - sz);
    const dx = -(ez - sz) * width / length, dz = (ex - sx) * width / length;
    quad(out, A(sx+dx,y,sz+dz), A(sx-dx,y,sz-dz), A(ex-dx,y,ez-dz), A(ex+dx,y,ez+dz), rgb('ebd995'));
    disc(out, ex, y + .001, ez, width, width, 'ebd995', 10);
  }
}
function pine(out, x, y, z, size) {
  disc(out, x + size * .22, y + .015, z + size * .18, size * .49, size * .35, '78b451', 10);
  cylinder(out, x, y, z, size * .11, size * .11, size * .57, 'a36c48', 6, .75);
  for (let i = 0; i < 3; i++) {
    const w = size * (.53 - i * .09);
    cylinder(out, x, y + size * (.31 + i * .32), z, w, w, size * .72, ['348e65','4fa86b','69ba6d'][i], 7, .12);
  }
}
function flower(out, x, y, z, scale, hex) {
  cylinder(out, x, y, z, .027 * scale, .027 * scale, .27 * scale, '539a49', 4);
  for (let i = 0; i < 5; i++) {
    const t = i * TAU / 5;
    disc(out, x + .094 * scale * Math.cos(t), y + .29 * scale, z + .094 * scale * Math.sin(t), .083 * scale, .083 * scale, hex, 6);
  }
  disc(out, x, y + .304 * scale, z, .065 * scale, .065 * scale, 'ffd26c', 7);
}
function sign(out, x, z, color) {
  box(out, x, 0, z, .14, .8, .14, '915740');
  box(out, x, .6, z, .87, .5, .11, 'b5774d');
  quad(out, A(x-.34,.67,z+.062), A(x+.34,.67,z+.062), A(x+.34,1.03,z+.062), A(x-.34,1.03,z+.062), rgb(color));
  quad(out, A(x-.24,.81,z+.066), A(x+.03,.81,z+.066), A(x+.03,.885,z+.066), A(x-.24,.885,z+.066), rgb('70533d'));
  tri(out, A(x+.01,.735,z+.067), A(x+.23,.847,z+.067), A(x+.01,.959,z+.067), rgb('70533d'));
}
function cloud(out, x, y, z, s) {
  ellipsoid(out, x, y, z, s*1.62, s*.57, s*.71, 'f6fffe', 9, 4);
  ellipsoid(out, x-s*.18, y+s*.37, z-s*.13, s*.83, s*.64, s*.72, 'ffffff', 9, 4);
  ellipsoid(out, x+s*.83, y+s*.12, z-s*.1, s*.73, s*.58, s*.61, 'fcffff', 8, 4);
}
function createIsland() {
  const mesh = [];
  const sea = 205, a = A(-sea,WATER,-sea), b = A(sea,WATER,-sea), c = A(sea,WATER,sea), d = A(-sea,WATER,sea);
  tri(mesh,a,b,c,rgb('62c8da'),1);
  tri(mesh,a,c,d,rgb('62c8da'),1);
  for (const plot of LAND) terrain(mesh, plot);
  for (const [x,z,w,d] of [[-55,-57,21,14],[45,-68,19,12],[71,27,22,14],[-49,31,21,11],[-7,-76,12,8]]) {
    terrain(mesh, {x,z,w,d,cut:3,top:0,bottom:-2.2,id:'horizon'});
    ellipsoid(mesh,x,0,z,w*.35,Math.min(7,w*.33),d*.35,'79bb99',9,3);
  }
  for (const [x,y,z,s] of [[-30,11,-37,4.6],[12,16,-51,5.7],[29,11,-31,4.3],[-42,18,10,5.2],[39,19,23,6],[-15,20,37,4.7],[48,12,-10,4.5],[-53,10,-23,3.5]])
    cloud(mesh,x,y,z,s);
  path(mesh, [[0,9],[0,5],[0,2.3],[1.2,-.1],[3,-2.7]], .71, .021);
  path(mesh, [[0,5],[-3,5.05],[-6.4,6.4],[-9.15,6.35]], .53, .024);
  path(mesh, [[3,-2.7],[4.4,-4.7],[6.7,-5.7]], .45, .026);
  path(mesh, [[1.5,.8],[4.3,2.1],[6.7,4.35],[8,4.55]], .52, .023);
  path(mesh, [[-3.35,4.7],[-5.2,2.9],[-7.25,1.1]], .54, .025);
  for (const [x,y,z,s] of [[-9.5,0,3.6,1.75],[-11.4,0,4.3,1.55],[-10.2,0,8.35,1.32],[-6.3,0,8.5,1.5],[4,0,8.45,1.55],[5.55,0,6.95,1.1],[-11.2,0,-2.1,1.5],[-6.25,1.3,-3.15,1.1],[-9.75,2.6,-7.05,1.12],[-4.4,3.95,-9.8,.96],[10.8,4.25,-11,1.14],[23.6,2.07,-.8,1.35],[20.8,2.07,1.45,.8]])
    pine(mesh,x,y,z,s);
  let seed = 45677;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (const [x, y, z, spread, count] of [[-9.2,0,6.3,2.3,22], [3.7,0,7,1.2,8], [-3.8,0,1.3,1.2,8],[6.3,0,-3.1,.9,7],[9.45,4.25,-9.75,1.5,9],[22,2.07,-.3,1.5,8]]) {
    for (let i = 0; i < count; i++) {
      const t = random() * TAU, r = (.25 + .75 * random()) * spread;
      const fx = x + r * Math.cos(t), fz = z + r * Math.sin(t);
      if (Math.abs((surfaceAt(fx, fz)?.top ?? -99) - y) < .01)
        flower(mesh, fx, y, fz, .62 + random() * .75, ['fff3cb','ffc3cb','ffe47e','ddc7f5'][i % 4]);
    }
  }
  for (const p of LAND) for (let i = 0; i < 6; i++) {
    const x = p.x + (.5-random()) * p.w * .85, z = p.z + (.5-random()) * p.d * .85;
    if (surfaceAt(x,z)?.id === p.id)
      ellipsoid(mesh, x,p.top+.025,z,.12+random()*.19,.09+random()*.08,.16+random()*.14,'c5c491',5,3);
  }
  sign(mesh, 7.5, 3.5, 'fff0b5');
  // Mill house and a fixed door. The rotor goes into the dynamic buffer.
  cylinder(mesh, -2.8,5.3,-14.8,1.33,1.23,2.27,'f2dcad',8,.76);
  cylinder(mesh, -2.8,7.56,-14.8,1.30,1.25,1.15,'b95950',8,.02);
  box(mesh,-2.8,5.32,-13.79,.60,.86,.18,'784f42');
  box(mesh,-2.8,6.65,-13.76,.45,.5,.17,'2e7781');
  cylinder(mesh,GOAL.x,.026,GOAL.z,1.24,1.24,.13,'e7b662',12,.98);
  disc(mesh,GOAL.x,.162,GOAL.z,1.03,1.03,'cae6ac');
  cylinder(mesh,SPRING.x,0,SPRING.z,.55,.55,.27,'eed39b',10,.69);
  ellipsoid(mesh,SPRING.x,.27,SPRING.z,1.04,.41,1.04,'e87755',12,5);
  for (let i=0;i<6;i++) {
    const t=i*TAU/6;
    ellipsoid(mesh,SPRING.x+Math.cos(t)*.62,.52,SPRING.z+Math.sin(t)*.62,.165,.065,.16,'fff0cc',6,3);
  }
  return new Float32Array(mesh);
}

function crystal(out, x, y, z, size, tint, t) {
  const center = n => A(x, y + size*n, z);
  const middle = ring(x,y,z,size*.49,size*.49,5,t);
  for (let i=0;i<5;i++) {
    const j = (i+1)%5;
    tri(out, center(1), middle[i], middle[j], shade(rgb(tint), 1.02 + .21 * Math.sin(i + t)));
    tri(out, center(-.82), middle[j], middle[i], shade(rgb(tint), .75 + .19 * Math.sin(i + t)));
  }
}
function sparkle(out, x,y,z,s,hex) {
  const c = rgb(hex);
  for (const a of [0, Math.PI/2]) {
    const h = A(x+s*Math.cos(a),y,z+s*Math.sin(a)), k = A(x-s*Math.cos(a),y,z-s*Math.sin(a));
    tri(out,A(x,y+s*1.5,z),h,A(x,y,z),c);
    tri(out,A(x,y+s*1.5,z),k,A(x,y,z),c);
    tri(out,A(x,y-s*1.5,z),h,k,c);
  }
}
function mill(out, t) {
  const x=-2.8,y=7.23,z=-13.33;
  for (let i=0;i<4;i++) {
    const a=t*.68 + i*Math.PI/2;
    const p=(r,n,d=0) => A(x+Math.cos(a)*r-Math.sin(a)*n,y+Math.sin(a)*r+Math.cos(a)*n,z+d);
    quad(out,p(.07,-.07),p(1.85,-.07),p(1.85,.07),p(.07,.07),rgb('8e6050'));
    quad(out,p(.55,.07,.016),p(1.82,.07,.016),p(1.72,.47,.016),p(.62,.36,.016),rgb(i%2?'ffdfa4':'fff2cc'));
    for (let j=0;j<3;j++) {
      const r=.68+j*.35;
      quad(out,p(r,.08,.031),p(r+.028,.08,.031),p(r+.028,.34+j*.032,.031),p(r,.34+j*.032,.031),rgb('cf9973'));
    }
  }
  ellipsoid(out,x,y,z+.04,.21,.21,.14,'ac604a',8,3);
}
function hero(out,s,t) {
  const floor=surfaceAt(s.x,s.z,s.y+.035);
  if (floor && s.y-floor.top < 5) {
    const r=clamp(.43 - (s.y-floor.top)*.045,.19,.43);
    disc(out,s.x,floor.top+.042,s.z,r,r*.75,'73a758',12);
  }
  const speed=Math.hypot(s.vx,s.vz), run=s.grounded?clamp(speed/5,0,1):.22;
  const swing=Math.sin(s.stride)*run, bob=s.grounded?Math.abs(swing)*.074+Math.sin(t*4)*.014:0;
  const cs=Math.cos(s.heading), sn=Math.sin(s.heading), stretch=s.grounded?0:.05;
  const map=([x,y,z])=> A(s.x+x*cs+z*sn,s.y+y+bob,s.z-x*sn+z*cs);
  const piece=(x,y,z,rx,ry,rz,hex,n=8,rows=4)=>ellipsoid(out,x,y,z,rx,ry,rz,hex,n,rows,map);
  for (const hand of [-1,1]) {
    piece(hand*.159,.125 + Math.max(0,swing*hand)*.10,swing*hand*.22+.06,.115,.12,.18,'c76947',7,3);
    piece(hand*.283,.56,-swing*hand*.14,.106,.16,.103,'fff4da',7,3);
  }
  piece(0,.49,.012,.265,.347+stretch,.23,'359f9e');
  piece(0,.69,.015,.275,.106,.241,'ea8651',8,3);
  piece(.18,.65,-.20-run*.07,.115,.076,.15,'d55f41',6,3);
  piece(0,.985,0,.315,.29,.282,'fff4da',10,5);
  for (const ear of [-1,1]) {
    piece(ear*.186,1.31,-.06,.113,.227,.088,'fff4da',7,4);
    piece(ear*.192,1.32,.012,.052,.143,.025,'efa68a',6,3);
    piece(ear*.126,1.002,.249,.052,.065,.044,'294855',7,3);
    piece(ear*.128,1.026,.282,.016,.02,.013,'fffcef',5,2);
  }
  piece(0,.925,.277,.056,.033,.035,'d5896f',7,3);
  piece(0,.49,-.222,.172,.192,.095,'b05f46',8,4);
  piece(0,.53,-.29,.118,.11,.04,'e49d5d',7,3);
}
function dynamicScene(mesh, state, t, effects, reduce) {
  mill(mesh,t);
  const lit=state.stars===ALL_STARS;
  crystal(mesh,GOAL.x,.95,GOAL.z,.63,lit?'ffe36d':'a2c2bb',t*1.45);
  if (lit) {
    for (let i=0;i<6;i++) {
      const a=(reduce?0:t)*1.65 + i*TAU/6;
      sparkle(mesh,GOAL.x+Math.cos(a)*1.08,.93+(i%2)*.28,GOAL.z+Math.sin(a)*1.08,.113,'fff3a4');
    }
  }
  for (let i=0;i<STARS.length;i++) {
    if (state.stars & (1<<i)) continue;
    const {x,y,z}=STARS[i], bob=reduce?0:Math.sin(t*3.1+i)*.135;
    crystal(mesh,x,y+bob,z,.54,'ffcb50',t*2.3+i);
    sparkle(mesh,x+.47,y+.25+bob,z,.092,'fff5c1');
  }
  if (!reduce) for (const fx of effects)
    sparkle(mesh,fx.x,fx.y,fx.z,fx.age*.15,fx.color);
  hero(mesh,state,t);
}

const vs = `
precision mediump float;
attribute vec3 aPoint;
attribute vec3 aColor;
attribute float aMaterial;
uniform vec3 uEye;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uForward;
uniform vec2 uScale;
varying vec3 vColor;
varying vec3 vWorld;
varying float vDepth;
varying float vMaterial;
void main() {
  vec3 d = aPoint - uEye;
  float z = dot(d, uForward);
  gl_Position = vec4(dot(d,uRight)*uScale.x, dot(d,uUp)*uScale.y, z*1.001-0.20, z);
  vColor = aColor;
  vWorld = aPoint;
  vMaterial = aMaterial;
  vDepth = z;
}`;
const fs = `
precision mediump float;
uniform float uTime;
varying vec3 vColor;
varying vec3 vWorld;
varying float vDepth;
varying float vMaterial;
void main() {
  vec3 c = vColor;
  if (vMaterial > .5) {
    vec2 p = vWorld.xz;
    float wave = sin(p.x*.82+p.y*.56+uTime*.85);
    float crossWave = sin(p.y*1.85-p.x*.42-uTime*.9+wave*.85);
    float shimmer = smoothstep(.91, .998, wave*.61+crossWave*.39);
    float shallows = 1.-smoothstep(.77, 1.24, length((p-vec2(-1.,0.))/vec2(17.,13.)));
    c = mix(vec3(.31,.72,.85), vec3(.42,.85,.80), shallows);
    c += wave*.016 + crossWave*.02 + shimmer*.145;
  }
  float fog = smoothstep(20., 99., vDepth);
  gl_FragColor = vec4(mix(c, vec3(.70,.90,.96), fog*.93),1.);
}`;

function program(gl) {
  const p=gl.createProgram();
  for (const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(p,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}

function createWebGLRenderer(canvas, compact) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: !compact, depth: true, powerPreference: 'low-power' });
  if (!gl) return null;
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0,0,0,0);
  const p=program(gl);
  gl.useProgram(p);
  const attributes=['aPoint','aColor','aMaterial'].map(name => gl.getAttribLocation(p,name));
  for (const pos of attributes) gl.enableVertexAttribArray(pos);
  const uniforms=Object.fromEntries(['uEye','uRight','uUp','uForward','uScale','uTime'].map(name=>[name,gl.getUniformLocation(p,name)]));
  const world=createIsland();
  const fixed=gl.createBuffer(), moving=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,fixed);
  gl.bufferData(gl.ARRAY_BUFFER,world,gl.STATIC_DRAW);
  const dyn=[];
  const dynData=new Float32Array(7*18000);
  gl.bindBuffer(gl.ARRAY_BUFFER,moving);
  gl.bufferData(gl.ARRAY_BUFFER,dynData.byteLength,gl.DYNAMIC_DRAW);
  let aspect=1;
  const resize = () => {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (!w || !h) return;
    const scale=Math.min(devicePixelRatio || 1, compact ? 1.32 : 1.65, Math.sqrt((compact?600000:1600000)/(w*h)));
    canvas.width=Math.round(w*scale);
    canvas.height=Math.round(h*scale);
    gl.viewport(0,0,canvas.width,canvas.height);
    aspect=w/h;
  };
  resize();
  function draw(buffer, count, data) {
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    if (data) gl.bufferSubData(gl.ARRAY_BUFFER,0,data);
    gl.vertexAttribPointer(attributes[0],3,gl.FLOAT,false,28,0);
    gl.vertexAttribPointer(attributes[1],3,gl.FLOAT,false,28,12);
    gl.vertexAttribPointer(attributes[2],1,gl.FLOAT,false,28,24);
    gl.drawArrays(gl.TRIANGLES,0,count);
  }
  return { resize, fps: 60, draw(s, camera, t, effects, reduce) {
    const {eye,target}=camera;
    const forward=norm(sub(target,eye)), right=norm(cross(forward,A(0,1,0))), up=cross(right,forward);
    const f=aspect<.85 ? 1.44 : 1.72;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3fv(uniforms.uEye,eye);
    gl.uniform3fv(uniforms.uRight,right);
    gl.uniform3fv(uniforms.uUp,up);
    gl.uniform3fv(uniforms.uForward,forward);
    gl.uniform2f(uniforms.uScale,f/aspect,f);
    gl.uniform1f(uniforms.uTime, reduce ? 0 : t);
    draw(fixed,world.length/7);
    dyn.length=0;
    dynamicScene(dyn,s,reduce?0:t,effects,reduce);
    dynData.set(dyn);
    draw(moving,dyn.length/7,dynData.subarray(0,dyn.length));
  }};
}

export function followCamera(s, yaw, tilt, focus, narrow) {
  const pitch=clamp(tilt,.3,.97);
  const d=narrow?9.9:8.75, height=Math.sin(pitch)*d;
  const cx=Math.sin(yaw), cz=Math.cos(yaw), horizontal=Math.cos(pitch)*d;
  const target=A(focus.x-cx*1.05,focus.y+(narrow?1.76:1.57),focus.z-cz*1.05);
  const desired=A(focus.x+cx*horizontal,focus.y+height,focus.z+cz*horizontal);
  // Follow range stops before cliffs or the windmill wall.
  let limit=1;
  for(let n=.12;n<=1.01;n+=.065) {
    const x=lerp(target[0],desired[0],n), y=lerp(target[1],desired[1],n), z=lerp(target[2],desired[2],n);
    if (solids.some(p=>y<p.top+.22 && y>p.bottom-.12 && contains(p,x,z,.28))) {
      limit=Math.max(.22,n-.086);
      break;
    }
  }
  const eye=target.map((x,i)=>lerp(x,desired[i],limit));
  eye[1]=Math.max(.55,eye[1]);
  return {eye,target};
}

// WebGL is the primary path. The same low-poly scene can be depth-rasterized at
// lower resolution if the driver or browser has disabled WebGL entirely.
function createSoftwareRenderer(canvas) {
  const ctx=canvas.getContext('2d');
  if (!ctx) return null;
  const world=createIsland(), dyn=[];
  let image, pixels, depth, w=0, h=0, aspect, lastWidth=0, lastHeight=0;
  const resize=()=>{
    const width=canvas.clientWidth, height=canvas.clientHeight;
    if (!width || !height || (lastWidth===width && lastHeight===height)) return;
    lastWidth=width; lastHeight=height;
    aspect=width/height;
    const scale=Math.min(.96, Math.sqrt(165000/(width*height)));
    canvas.width=w=Math.max(1,Math.floor(width*scale)); canvas.height=h=Math.max(1,Math.floor(height*scale));
    image=ctx.createImageData(w,h);
    pixels=new Uint32Array(image.data.buffer);
    depth=new Float32Array(w*h);
  };
  resize();
  function triangle(a,b,c,packed) {
    const ax=a[0], ay=a[1], bx=b[0], by=b[1], cx=c[0], cy=c[1];
    const xmin=Math.max(0,Math.floor(Math.min(ax,bx,cx))), xmax=Math.min(w-1,Math.ceil(Math.max(ax,bx,cx)));
    const ymin=Math.max(0,Math.floor(Math.min(ay,by,cy))), ymax=Math.min(h-1,Math.ceil(Math.max(ay,by,cy)));
    if (xmax<xmin||ymax<ymin) return;
    const area=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
    if (Math.abs(area)<.26) return;
    const dx1=(by-cy)/area, dx2=(cy-ay)/area;
    const dy1=(cx-bx)/area, dy2=(ax-cx)/area;
    const oz=a[2]-c[2], pz=b[2]-c[2];
    const row1=(xmin+.5-cx)*dx1+(ymin+.5-cy)*dy1;
    const row2=(xmin+.5-cx)*dx2+(ymin+.5-cy)*dy2;
    for(let y=ymin;y<=ymax;y++) {
      let u=row1+(y-ymin)*dy1, v=row2+(y-ymin)*dy2, at=y*w+xmin;
      for(let x=xmin;x<=xmax;x++,at++,u+=dx1,v+=dx2) {
        if (u>=0&&v>=0&&u+v<=1) {
          const z=c[2]+u*oz+v*pz;
          if (z>depth[at]) { depth[at]=z; pixels[at]=packed; }
        }
      }
    }
  }
  const pos=[A(0,0,0),A(0,0,0),A(0,0,0)];
  const projected=[A(0,0,0),A(0,0,0),A(0,0,0),A(0,0,0)];
  const near=.16;
  return {resize,fps:30,draw(s,camera,t,effects,reduce){
    if (!image) return;
    const {eye,target}=camera, f=norm(sub(target,eye)), r=norm(cross(f,A(0,1,0))), u=cross(r,f);
    const scale=h*.5*(aspect<.85?1.44:1.72);
    pixels.fill(0); depth.fill(0);
    // Paint the ocean one scan line at a time. Geometry then depth-tests in front of the water.
    const seaRGB = [101,194,213];
    for(let y=0;y<h;y++) {
      const offset=(h*.5-y-.5)/scale;
      const dy=f[1]+offset*u[1];
      if (dy>=0) continue;
      const z=(WATER-eye[1])/dy;
      if (z<near||z>180) continue;
      const ripple=reduce?0:Math.round(Math.sin(y*.48-z*.18+t*2.1)*4);
      const mist=clamp((z-22)/74,0,1);
      const red=seaRGB[0]+mist*79+ripple, green=seaRGB[1]+mist*37+ripple, blue=seaRGB[2]+mist*32+ripple;
      pixels.fill(0xff000000|((blue|0)<<16)|((green|0)<<8)|(red|0),y*w,(y+1)*w);
      depth.fill(1/z,y*w,(y+1)*w);
    }
    const drawMesh=(mesh,begin)=>{
      for(let i=begin;i<mesh.length;i+=21) {
        let visible=0;
        for(let j=0;j<3;j++) {
          const k=i+j*7, px=mesh[k]-eye[0], py=mesh[k+1]-eye[1], pz=mesh[k+2]-eye[2], ver=pos[j];
          ver[0]=r[0]*px+r[1]*py+r[2]*pz;
          ver[1]=u[0]*px+u[1]*py+u[2]*pz;
          ver[2]=f[0]*px+f[1]*py+f[2]*pz;
          if(ver[2]>=near) visible++;
        }
        if(!visible) continue;
        const dist=(pos[0][2]+pos[1][2]+pos[2][2])/3, fog=clamp((dist-20)/79,0,1)*.93;
        const red=lerp(mesh[i+3],.70,fog)*255, green=lerp(mesh[i+4],.90,fog)*255, blue=lerp(mesh[i+5],.96,fog)*255;
        const packed=0xff000000|((blue|0)<<16)|((green|0)<<8)|(red|0);
        let count=0;
        for(let j=0;j<3;j++) {
          const a=pos[j], b=pos[(j+1)%3];
          if(a[2]>=near) {
            const v=projected[count++];
            v[0]=w*.5+scale*a[0]/a[2]; v[1]=h*.5-scale*a[1]/a[2]; v[2]=1/a[2];
          }
          if((a[2]>=near)!==(b[2]>=near)) {
            const m=(near-a[2])/(b[2]-a[2]), v=projected[count++];
            v[0]=w*.5+scale*lerp(a[0],b[0],m)/near; v[1]=h*.5-scale*lerp(a[1],b[1],m)/near; v[2]=1/near;
          }
        }
        triangle(projected[0],projected[1],projected[2],packed);
        if(count===4) triangle(projected[0],projected[2],projected[3],packed);
      }
    };
    drawMesh(world,42);
    dyn.length=0;
    dynamicScene(dyn,s,reduce?0:t,effects,reduce);
    drawMesh(dyn,0);
    ctx.putImageData(image,0,0);
  }};
}

export function createRenderer(canvas,compact) {
  return createWebGLRenderer(canvas,compact) || createSoftwareRenderer(canvas);
}
