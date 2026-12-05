// Pure rules shared by the browser and the offline shortest-path tests.
// Map: # wall, . floor, S start, +/− phase gates (+ and - in source), 1–9 links.
export const ACTIONS = ['up', 'right', 'down', 'left', 'pulse'];
const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];

export function compileStage(spec) {
  const height = spec.maps[0].length;
  const width = spec.maps[0][0].length;
  const layouts = spec.maps.map(rows => rows.join(''));
  const size = width * height;
  const starts = layouts.map(map => map.indexOf('S'));
  const links = Array.from({length: spec.links}, (_, i) => layouts.map(map => map.indexOf(String(i + 1))));
  const phased = layouts.some(map => /[+-]/.test(map));
  const movements = layouts.map((map, side) =>
    Array.from({length: 2}, (_, phase) => Array.from({length: size}, (_, cell) =>
      DX.map((dx, dir) => {
        const x = cell % width + (side === 0 ? dx : -dx);
        const y = Math.floor(cell / width) + DY[dir];
        if (x < 0 || x >= width || y < 0 || y >= height) return cell;
        const next = y * width + x;
        const tile = map[next];
        return tile === '#' || tile === (phase === 0 ? '-' : '+') ? cell : next;
      })
    )));
  return {...spec, width, height, size, layouts, starts, targets: links, phased, movements};
}

export function startRun(stage) {
  const run = {a: stage.starts[0], b: stage.starts[1], phase: 0, link: 0, turns: 0};
  if (Number.isInteger(stage.pulseLimit)) run.pulsesLeft = stage.pulseLimit;
  return run;
}

export function outcome(stage, run) {
  if (run.link === stage.links) return 'clear';
  return run.turns >= stage.budget ? 'out' : 'playing';
}

export function transition(stage, run, dir) {
  if (run.link === stage.links || !Number.isInteger(dir) || dir < 0 || dir >= ACTIONS.length) return run;
  let {a, b, phase, link, turns} = run;
  if (dir === 4) {
    if (!stage.phased || run.pulsesLeft === 0) return run;
  } else {
    a = stage.movements[0][phase][a][dir];
    b = stage.movements[1][phase][b][dir];
    if (a === run.a && b === run.b) return run;
  }
  if (a === stage.targets[link][0] && b === stage.targets[link][1]) link++;
  const next = {a, b, phase: stage.phased ? 1 - phase : 0, link, turns: turns + 1};
  if (run.pulsesLeft !== undefined) next.pulsesLeft = run.pulsesLeft - Number(dir === 4);
  return next;
}

export function move(stage, run, dir) {
  return outcome(stage, run) === 'playing' ? transition(stage, run, dir) : run;
}

export const STORAGE_KEY = 'mentor-desk-phase-lock-v1';

export function restore(stage, encoded) {
  const history = [startRun(stage)];
  if (typeof encoded !== 'string' || encoded.length > stage.budget || /[^0-4]/.test(encoded)) {
    return {history, moves: ''};
  }
  for (const dir of encoded) {
    const next = move(stage, history.at(-1), Number(dir));
    if (next === history.at(-1)) return {history: [startRun(stage)], moves: ''};
    history.push(next);
  }
  return {history, moves: encoded};
}

export const STAGES = [
  {
    id: 'mirror', name: '鏡像訓練', difficulty: '導入', links: 1, budget: 14, par: 8,
    brief: '左右反転に慣れよう。壁に片方だけを当てると、2機の位置関係をずらせる。',
    maps: [
      ['.....', '.#1.S', '.#..#', '..#..', '.#..#'],
      ['.....', '#S#.#', '##...', '##1.#', '....#'],
    ],
  },
  {
    id: 'cross', name: '位相交差', difficulty: '高難度', links: 3, budget: 39, par: 34,
    brief: '手を打つたびにゲートが入れ替わる。動かずに切り替える「パルス」も1手。',
    maps: [
      ['..-3..', '-.2.S.', '..#...', '#..+.#', '.##..#', '.+...1'],
      ['1.#..#', '#.-..#', '#+.#..', '.#3+S-', '.#....', '...##2'],
    ],
  },
  {
    id: 'zero', name: '零号封鎖区', difficulty: '極悪', links: 4, budget: 79, par: 77,
    brief: '解答に対する余裕は2手。4組のリンクを順に成立させて、封鎖を解除しろ。',
    maps: [
      ['#......', '.###.#.', '...1-2-', '4..+#..', '.#..##-', '#..S+..', '..+.3.#'],
      ['-+.13##', '-.#####', '.####+.', '-..#...', '#......', '###....', '4S.+2.#'],
    ],
  },
  {
    id: 'singularity', name: '特異点封鎖区', difficulty: '最高難度', links: 4, budget: 73, par: 72, pulseLimit: 1,
    brief: 'パルスは全区画で1回だけ。各リンクを急ぎすぎると、後半に必要な1回を失う。',
    maps: [
      ['#......', '.###.#.', '...1-2-', '4..+#..', '.#..##+', '#..S+..', '..+.3.#'],
      ['-+.13##', '-.#####', '.####+.', '-..#.#.', '#......', '#+#....', '4S.+2.-'],
    ],
  },
].map(compileStage);

// Touch input is opt-in so the boards never trap normal page scrolling by default.
export function swipeDirection(dx, dy) {
  const x = Math.abs(dx), y = Math.abs(dy);
  if (Math.max(x, y) < 24 || Math.max(x, y) < Math.min(x, y) * 1.35) return null;
  return x > y ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
}

export function bindBoardSwipe(board, toggle, onMove, root = window) {
  let gesture = null;
  const clear = () => { gesture = null; };
  const sync = () => {
    clear();
    board.toggleAttribute('data-swipe', toggle.checked);
  };
  const passive = {passive: true};
  toggle.addEventListener('change', sync);
  root.addEventListener('touchstart', event => {
    if (event.touches.length !== 1) clear();
  }, {capture: true, passive: true});
  board.addEventListener('touchstart', event => {
    clear();
    if (!toggle.checked || event.touches.length !== 1) return;
    const touch = event.changedTouches[0];
    if (touch) gesture = {id: touch.identifier, x: touch.clientX, y: touch.clientY};
  }, passive);
  board.addEventListener('touchend', event => {
    const start = gesture;
    clear();
    if (!start || !toggle.checked || event.touches.length !== 0) return;
    const end = Array.from(event.changedTouches).find(touch => touch.identifier === start.id);
    if (!end) return;
    const direction = swipeDirection(end.clientX - start.x, end.clientY - start.y);
    if (direction !== null) onMove(direction);
  }, passive);
  board.addEventListener('touchcancel', clear, passive);
  sync();
  return clear;
}

// Draft moves are simulated without changing the live run or its saved history.
export const PLAN_LIMIT = 12;
export function projectPlan(stage, run, actions) {
  if (!Array.isArray(actions) || actions.length > PLAN_LIMIT) return null;
  const snapshots = [];
  let current = run;
  for (const action of actions) {
    const next = move(stage, current, action);
    if (next === current) return null;
    snapshots.push(next);
    current = next;
  }
  return {snapshots, end:current};
}
