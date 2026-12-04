// The level is shared by rendering and fixed-step collision. Coordinates are x / y (up) / z.
export const STEP = 1 / 120;
export const SPAWN = { x: 0, z: 8.4 };
export const WATER = -0.72;
export const GOAL = { x: 3, z: -2.7 };
export const SPRING = { x: 6.7, z: -5.7, radius: 1.04 };
export const LAND = [
  { id: 'meadow', x: -2, z: 1, w: 22, d: 20, top: 0, cut: 2.6, bottom: -2.1 },
  { id: 'hill', x: -7, z: -2.1, w: 6.5, d: 5, top: 1.3, cut: 0.9, bottom: -0.2 },
  { id: 'ridge', x: -8.25, z: -6, w: 5.3, d: 5.2, top: 2.6, cut: 0.85, bottom: -0.5 },
  { id: 'arch', x: -5.5, z: -10.15, w: 5.7, d: 4.45, top: 3.95, cut: 0.8, bottom: -2.2 },
  { id: 'mill', x: -2.6, z: -13.55, w: 6.1, d: 5.1, top: 5.3, cut: 1, bottom: 0.45 },
  { id: 'spring-ledge', x: 9.5, z: -9.9, w: 5, d: 4.9, top: 4.25, cut: 1, bottom: 2.75 },
  { id: 'lily-1', x: 12.2, z: 4.4, w: 4, d: 4.1, top: 0.55, cut: 0.75, bottom: -1.45 },
  { id: 'lily-2', x: 16.9, z: 2.35, w: 3.6, d: 3.75, top: 1.25, cut: 0.8, bottom: -1.65 },
  { id: 'lily-3', x: 22.15, z: 0.55, w: 5.8, d: 5.8, top: 2.07, cut: 1.05, bottom: -1.7 },
];
export const BLOCKERS = [
  { id: 'mill-house', x: -2.8, z: -14.8, w: 2.4, d: 2.2, cut: .27, bottom: 5.3, top: 8.7 },
];
export const STARS = [
  { x: 0, y: 0.98, z: 2.3, name: '草原のかけら' },
  { x: -9.15, y: 0.97, z: 6.35, name: '花畑のかけら' },
  { x: -8.3, y: 3.56, z: -6.3, name: '岩山のかけら' },
  { x: -2.9, y: 6.26, z: -12.1, name: '風車のかけら' },
  { x: 22.5, y: 3.03, z: 0.3, name: '小島のかけら' },
  { x: 9.65, y: 5.21, z: -9.95, name: '空中テラスのかけら' },
];
export const ALL_STARS = (1 << STARS.length) - 1;
export const solids = [...LAND, ...BLOCKERS];
const RADIUS = .3;
const HEIGHT = 1.12;
const GRAVITY = 26;
const BASE_SPEED = 8.1;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const approach = (value, goal, step) => value + clamp(goal - value, -step, step);
export const angleDelta = (target, current) => Math.atan2(Math.sin(target - current), Math.cos(target - current));

export function contains(plot, x, z, margin = 0) {
  const dx = Math.abs(x - plot.x), dz = Math.abs(z - plot.z);
  return dx <= plot.w / 2 + margin && dz <= plot.d / 2 + margin &&
    dx + dz <= (plot.w + plot.d) / 2 - plot.cut + margin * Math.SQRT2;
}

export function surfaceAt(x, z, below = Infinity) {
  let surface = null;
  for (const plot of solids)
    if (plot.top <= below && (!surface || plot.top > surface.top) && contains(plot, x, z, .13)) surface = plot;
  return surface;
}

export function createRun() {
  const state = { stars: 0, falls: 0, seconds: 0, complete: false, events: [] };
  placeAtStart(state);
  return state;
}
function placeAtStart(s) {
  Object.assign(s, { ...SPAWN, y: 0, vx: 0, vy: 0, vz: 0, heading: Math.PI, grounded: true,
    coyote: 0.11, buffered: 0, springLock: 0, springing: false, stride: 0 });
}

function sideBlocked(s, x, z, y) {
  return solids.some(plot => y < plot.top - .035 && y + HEIGHT > plot.bottom + .035 &&
    contains(plot, x, z, RADIUS) && !contains(plot, s.x, s.z, RADIUS));
}

export function tick(s, control = {}, dt = STEP) {
  if (s.complete) return;
  s.seconds += dt;
  const forward = control.forward || 0, strafe = control.strafe || 0, yaw = control.yaw || 0;
  const power = Math.min(1, Math.hypot(forward, strafe));
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const m = power ? BASE_SPEED * (control.run ? 1.20 : 1) * power / Math.hypot(forward, strafe) : 0;
  const targetX = (strafe * cs - forward * sn) * m, targetZ = (-strafe * sn - forward * cs) * m;
  const rate = s.grounded ? (power ? 41 : 120) : (power ? 30 : 45);
  s.vx = approach(s.vx, targetX, dt * rate);
  s.vz = approach(s.vz, targetZ, dt * rate);
  if (power > .05) s.heading += angleDelta(Math.atan2(targetX, targetZ), s.heading) * Math.min(dt * 16, 1);
  s.stride += Math.hypot(s.vx, s.vz) * dt * 6;
  s.buffered = control.jumpPressed ? .13 : Math.max(0, s.buffered - dt);
  s.coyote = s.grounded ? .11 : Math.max(0, s.coyote - dt);
  s.springLock = Math.max(0, s.springLock - dt);
  const onSpring = s.grounded && Math.hypot(s.x - SPRING.x, s.z - SPRING.z) < SPRING.radius &&
    Math.abs(s.y) < .1 && s.springLock === 0;
  if (onSpring || (s.buffered > 0 && s.coyote > 0)) {
    s.vy = onSpring ? 17.2 : 11.85;
    s.springing = onSpring;
    s.grounded = false;
    s.coyote = s.buffered = 0;
    s.events.push({ type: onSpring ? 'spring' : 'jump' });
    if (onSpring) s.springLock = .45;
  }
  if (!s.grounded && s.vy > 4.3 && !control.jumpHeld && !s.springing) s.vy = approach(s.vy, 4.3, 47 * dt);
  s.vy -= GRAVITY * dt;
  const y0 = s.y;
  let nextY = y0 + s.vy * dt;
  const testY = Math.max(y0, nextY);
  const x = s.x + s.vx * dt, z = s.z + s.vz * dt;
  if (!sideBlocked(s, x, s.z, testY)) s.x = x;
  else s.vx = 0;
  if (!sideBlocked(s, s.x, z, testY)) s.z = z;
  else s.vz = 0;

  const wasGrounded = s.grounded;
  s.grounded = false;
  if (s.vy > 0) {
    for (const plot of solids) {
      if (y0 + HEIGHT <= plot.bottom + .025 && nextY + HEIGHT >= plot.bottom &&
          contains(plot, s.x, s.z, RADIUS)) {
        nextY = Math.min(nextY, plot.bottom - HEIGHT);
        s.vy = 0;
      }
    }
  } else {
    const floor = surfaceAt(s.x, s.z, y0 + .055);
    if (floor && nextY <= floor.top) {
      if (!wasGrounded && s.vy < -5.2) s.events.push({ type: 'land' });
      nextY = floor.top;
      s.grounded = true;
      s.vy = 0;
      s.springing = false;
    }
  }
  s.y = nextY;
  if (s.y < WATER - .27) {
    s.events.push({ type: 'fall', x: s.x, z: s.z });
    ++s.falls;
    placeAtStart(s);
    return;
  }
  for (let i = 0; i < STARS.length; i++) {
    const star = STARS[i];
    if (!(s.stars & (1 << i)) && Math.hypot(s.x - star.x, s.z - star.z) < .88 &&
        Math.abs(s.y + .7 - star.y) < .8) {
      s.stars |= 1 << i;
      s.events.push({ type: 'star', i });
    }
  }
  if (s.stars === ALL_STARS && s.grounded && Math.abs(s.y) < .08 &&
      Math.hypot(s.x - GOAL.x, s.z - GOAL.z) < 1.26) {
    s.complete = true;
    s.events.push({ type: 'win' });
  }
}
