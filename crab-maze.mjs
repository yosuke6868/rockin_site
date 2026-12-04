// # reef, S start, G home, digits energy, matching a–c warp pairs, O movable rock, and arrows one-way currents.
const stages = [
  { id: 'sunny-inlet', label: '入江', name: 'ひだまりの入江', level: 'やさしい', target: 10, budget: 28,
    note: '巣穴に帰れる歩数を残しつつ、貝を拾おう。', rows: [
    'S..2#.....4',
    '.##.#.###..',
    '....3...#..',
    '#.#.###.#.#',
    '6.#...#...G',
    '..#.#.#.#..',
    '#...#.2.#.#',
    '3.#.###....',
    '....4...#5.',
  ] },
  { id: 'coral-channel', label: 'サンゴ', name: 'サンゴの水路', level: 'ふつう', target: 17, budget: 28,
    note: 'Aの渦を踏むと、もう一方のAへ。', rows: [
    'S...#..7.a.',
    '.##...#.##.',
    '2.a.#.#....',
    '##.##.#.##.',
    '.....4..#3.',
    '.###.##...#',
    '.#9..#..#..',
    '.#####.##.G',
    '2......5...',
  ] },
  { id: 'moon-reef', label: '岩礁', name: '月あかりの岩礁', level: 'むずかしい', target: 23, budget: 22,
    note: '茶色の岩を押して、貝への抜け道を作ろう。', rows: [
    '3.#...#..a6',
    '.#..#...#..',
    '...##.#b##.',
    'S#8...#4.#.',
    '.#.##.##...',
    '...a.2...#G',
    '#.###O####.',
    '7...#.....8',
    '.#....#b...',
  ] },
  { id: 'abyss-crossroads', slug: 'abyss', label: '鬼むず', name: '深淵の潮回廊', level: '鬼むず', expert: true, target: 49, budget: 42,
    note: '道は何度も分かれて合流する。高得点の貝に寄るか、渦で近道するか。途中の巻き戻しはできない。', rows: [
    'bcS..8<6.<...',
    '.###.#.#.#3#.',
    '.a...#.5a..#.',
    '##2#.#O#.#.#.',
    '..9....b.#...',
    '.#.#######.#.',
    '.............',
    '.#.#G#.#.###.',
    '...#v....4>.5',
    '.#.#8#1#c#.#.',
    '.....#...7...',
  ] },
  {"id":"tidal-switchback","slug":"switchback","label":"逆流","name":"逆流の分岐迷宮","level":"鬼むず","expert":true,"target":39,"budget":36,"note":"潮の向きとワープを組み合わせ、必要点を集めて帰ろう。","rows":["S..5#...a..","##v.#.##.#7","4...#..>...","a##...#.#.#","..6.#.#.b..",".#.#9...##.","...#.#.c..3",".##..#.#.#.","b..8...#c.G"]},
  {"id":"rock-vault","slug":"vault","label":"岩牢","name":"岩牢の三重潮路","level":"鬼むず","expert":true,"target":42,"budget":36,"note":"岩を押して入口を開き、三組のワープを使ってすべての貝を集めよう。","rows":["S..#..7.a..","##O#.#.##.5","4..>...#...","a#.#.#.#.#.","..6..#..b..",".#.#9...##.","...#.#.c..3",".##..#.#.#.","b..8...#c.G"]},
];

export const DIRECTIONS = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] };
export const CURRENTS = { '^': 'up', '<': 'left', 'v': 'down', '>': 'right' };
export const BEST_KEY = 'mentor-desk-crab-best-v1';

export function neighbor(stage, from, direction) {
  const delta = Object.hasOwn(DIRECTIONS, direction) ? DIRECTIONS[direction] : null;
  if (!delta) return -1;
  const [dx, dy] = delta;
  const x = from % stage.width + dx;
  const y = Math.floor(from / stage.width) + dy;
  if (x < 0 || x >= stage.width || y < 0 || y >= stage.rows.length) return -1;
  const index = y * stage.width + x;
  return stage.tiles[index] === '#' ? -1 : index;
}

function advance(stage, at, rock, direction) {
  const entry = neighbor(stage, at, direction);
  if (entry < 0) return null;
  const current = CURRENTS[stage.tiles[entry]];
  if (current && current !== direction) return null;
  if (entry === rock) {
    const pushed = neighbor(stage, rock, direction);
    if (pushed < 0 || !'.S'.includes(stage.tiles[pushed])) return null;
    return { at: entry, rock: pushed, via: -1, pushed: true };
  }
  const via = stage.warps[entry] >= 0 ? entry : -1;
  return { at: via >= 0 ? stage.warps[via] : entry, rock, via, pushed: false };
}

const positionId = (stage, at, rock) => (rock + 1) * stage.tiles.length + at;

function buildRouting(stage) {
  // Warps, currents and pushes make movement directed.
  // Track the crab and rock positions together.
  const rockStops = stage.initialRock < 0 ? [-1] : stage.tiles.flatMap((tile, index) =>
    '.S'.includes(tile) ? [index] : []);
  const size = (rockStops.at(-1) + 2) * stage.tiles.length;
  const forward = Array(size);
  const reverse = Array(size);
  const toGoal = new Int16Array(size).fill(-1);
  const queue = [];
  for (const rock of rockStops) {
    const id = positionId(stage, stage.goal, rock);
    toGoal[id] = 0;
    queue.push(id);
    stage.tiles.forEach((tile, at) => {
      if (tile === '#' || at === rock || at === stage.goal) return;
      const from = positionId(stage, at, rock);
      forward[from] = Object.keys(DIRECTIONS).flatMap(direction => {
        const move = advance(stage, at, rock, direction);
        if (!move) return [];
        const to = positionId(stage, move.at, move.rock);
        (reverse[to] ??= []).push(from);
        return [to];
      });
    });
  }
  for (let i = 0; i < queue.length; i++) {
    const to = queue[i];
    for (const from of reverse[to] ?? []) {
      if (toGoal[from] !== -1) continue;
      toGoal[from] = toGoal[to] + 1;
      queue.push(from);
    }
  }
  return { forward, toGoal };
}

// This is walking distance only. It does not assume the score gate is open.
export function shortestHome(stage, run) {
  const distance = stage.toGoal[positionId(stage, run.at, run.rock)];
  return distance >= 0 ? distance : Infinity;
}

function maxEnergy(stage, forward) {
  // Exact bounded search. The first visit to each position/rock/collection
  // state uses the fewest steps, so later visits cannot improve its score.
  const scores = new Uint8Array(1 << stage.shells.length);
  for (let mask = 0; mask < scores.length; mask++) {
    scores[mask] = stage.shells.reduce((sum, shell, i) => sum + (mask & (1 << i) ? shell.value : 0), 0);
  }
  const stride = forward.length;
  let frontier = [positionId(stage, stage.start, stage.initialRock)];
  const seen = new Uint32Array(Math.ceil(stride * scores.length / 32));
  const markNew = key => {
    const word = Math.floor(key / 32);
    const bit = 1 << (key % 32);
    if (seen[word] & bit) return false;
    seen[word] |= bit;
    return true;
  };
  markNew(frontier[0]);
  let best = 0;
  for (let used = 0; used <= stage.budget && frontier.length; used++) {
    const next = [];
    for (const key of frontier) {
      const id = key % stride;
      const mask = Math.floor(key / stride);
      const at = id % stage.tiles.length;
      if (at === stage.goal) {
        best = Math.max(best, scores[mask]);
        continue;
      }
      const distance = stage.toGoal[id];
      if (distance < 0 || used + distance > stage.budget) continue;
      for (const to of forward[id] ?? []) {
        const tile = to % stage.tiles.length;
        if (tile === stage.goal && scores[mask] < stage.target) continue;
        const collected = mask | stage.shellBits[tile];
        const candidate = collected * stride + to;
        if (markNew(candidate)) next.push(candidate);
      }
    }
    frontier = next;
  }
  return best;
}

export const STAGES = stages.map(spec => {
  const width = spec.rows[0].length;
  const tiles = spec.rows.join('').split('');
  const initialRock = tiles.indexOf('O');
  if (initialRock !== -1) tiles[initialRock] = '.';
  const start = tiles.indexOf('S');
  const goal = tiles.indexOf('G');
  const shellBits = Array(tiles.length).fill(0);
  const shells = [];
  tiles.forEach((tile, index) => {
    const value = Number(tile);
    if (!value) return;
    shellBits[index] = 1 << shells.length;
    shells.push({ index, value });
  });
  const warps = tiles.map((tile, index) => /[abc]/.test(tile)
    ? tiles.findIndex((other, target) => other === tile && target !== index)
    : -1);
  const stage = { slug: spec.id, ...spec, width, tiles, start, goal, shells, shellBits, warps, initialRock };
  const routing = buildRouting(stage);
  stage.toGoal = routing.toGoal;
  stage.maximum = maxEnergy(stage, routing.forward);
  return stage;
});

export function startRun(stage) {
  return { at: stage.start, rock: stage.initialRock, left: stage.budget, score: 0, mask: 0, via: -1, pushed: false, status: 'playing' };
}

export function pointsNeeded(stage, run) {
  return Math.max(0, stage.target - run.score);
}

export function step(stage, run, direction) {
  if (run.status !== 'playing') return run;
  const move = advance(stage, run.at, run.rock, direction);
  if (!move || (move.at === stage.goal && pointsNeeded(stage, run))) return run;
  const left = run.left - 1;
  const bit = stage.shellBits[move.at];
  const score = run.score + (bit && !(run.mask & bit) ? Number(stage.tiles[move.at]) : 0);
  const status = move.at === stage.goal ? 'clear' : left === 0 ? 'tide' : 'playing';
  return { ...move, left, score, mask: run.mask | bit, status };
}

export function readBests(storage) {
  try {
    const raw = JSON.parse(storage.getItem(BEST_KEY));
    // Leave original Abyss records intact, but don't count them on the redesigned map.
    return Object.fromEntries([...STAGES, { id: 'abyss', maximum: 45 }].flatMap(stage => {
      const score = raw?.[stage.id];
      return Number.isInteger(score) && score >= 0 && score <= stage.maximum ? [[stage.id, score]] : [];
    }));
  } catch {
    return {};
  }
}

export function saveBest(storage, bests, stage, run) {
  if (run.status !== 'clear' || pointsNeeded(stage, run) || run.score <= (bests[stage.id] ?? -1)) return bests;
  const next = { ...bests, [stage.id]: run.score };
  try { storage?.setItem(BEST_KEY, JSON.stringify(next)); } catch { /* private mode or storage unavailable */ }
  return next;
}

export const ROUTE_KEY = 'mentor-desk-crab-route-v1';
function validRoute(stage, r) {
  return r && Number.isInteger(r.score) && r.score >= stage.target && r.score <= stage.maximum &&
    Number.isInteger(r.steps) && r.steps >= 1 && r.steps <= stage.budget;
}
export function readRouteRecords(storage) {
  try {
    const raw = JSON.parse(storage.getItem(ROUTE_KEY));
    return Object.fromEntries(STAGES.flatMap(s => validRoute(s, raw?.[s.id]) ? [[s.id, raw[s.id]]] : []));
  } catch { return {}; }
}
export function saveRouteRecord(storage, records, stage, run, bestScore) {
  const candidate = { score: run.score, steps: stage.budget - run.left };
  if (run.status !== 'clear' || run.score !== bestScore || !validRoute(stage, candidate)) return records;
  const old = records[stage.id];
  if (old && (old.score > candidate.score || (old.score === candidate.score && old.steps <= candidate.steps))) return records;
  const next = { ...records, [stage.id]: candidate };
  try { storage?.setItem(ROUTE_KEY, JSON.stringify(next)); } catch {}
  return next;
}
export function campaignProgress(bests) {
  return STAGES.reduce((p, s) => {
    p.maximum += s.maximum;
    const score = bests[s.id];
    if (Number.isInteger(score) && score >= s.target && score <= s.maximum) {
      p.cleared++; p.score += score;
      if (score === s.maximum) p.perfect++;
    }
    return p;
  }, {cleared:0,perfect:0,score:0,maximum:0});
}
