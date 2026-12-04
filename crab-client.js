import { CURRENTS, DIRECTIONS, STAGES, campaignProgress, readRouteRecords, saveRouteRecord, neighbor, pointsNeeded, readBests, saveBest, shortestHome, startRun, step } from './crab-maze.mjs';

const byId = id => document.getElementById(id);
const main = byId('crab-main');
const board = byId('crab-board');
const picker = byId('stage-picker');
const status = byId('crab-status');
const result = byId('crab-result');
const resultAction = byId('result-action');
const undoButton = byId('crab-undo');
const resetButton = byId('crab-reset');
const moveButtons = [...document.querySelectorAll('[data-move]')];
const currentMarks = { up: '↑', left: '←', down: '↓', right: '→' };
const keys = { ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down', ArrowRight: 'right' };
const svgNS = 'http://www.w3.org/2000/svg';

let storage;
try { storage = window.localStorage; } catch { /* storage is unavailable */ }
let bests = readBests(storage);
let routes = readRouteRecords(storage);
let stageIndex;
let stage;
let run;
let previousBest;
let history;
let cells;
let action = '';

function sprite(id, className) {
  const svg = document.createElementNS(svgNS, 'svg');
  const use = document.createElementNS(svgNS, 'use');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', '#' + id + '-sprite');
  svg.append(use);
  return svg;
}

const stageButtons = STAGES.map((entry, index) => {
  const button = document.createElement('button');
  const heading = document.createElement('span');
  const number = document.createElement('span');
  const record = document.createElement('small');
  heading.className = 'stage-chip-heading';
  number.className = 'stage-chip-number';
  record.className = 'stage-chip-record';
  record.setAttribute('aria-hidden', 'true');
  button.type = 'button';
  button.className = 'stage-chip';
  if (entry.expert) button.classList.add('stage-chip--expert');
  number.textContent = String(index + 1).padStart(2, '0');
  number.setAttribute('aria-hidden', 'true');
  heading.append(number, entry.label);
  button.append(heading, record);
  button.addEventListener('click', () => {
    if (stageIndex !== index) selectStage(index);
  });
  return button;
});
picker.replaceChildren(...[false,true].map(expert => {
  const group = document.createElement('section');
  const heading = document.createElement('h3');
  const grid = document.createElement('div');
  group.className = 'expedition-chapter';
  group.dataset.expertChapter = String(expert);
  heading.textContent = expert ? '02 / 深淵の海域' : '01 / 基本の海域';
  grid.className = 'expedition-stages';
  grid.append(...stageButtons.filter((_, i) => Boolean(STAGES[i].expert) === expert));
  group.append(heading, grid);
  return group;
}));

function renderStageRecords() {
  const p = campaignProgress(bests);
  byId('expedition-cleared').textContent = p.cleared + ' / ' + STAGES.length;
  byId('expedition-perfect').textContent = p.perfect + ' / ' + STAGES.length;
  byId('expedition-score').textContent = p.score + ' / ' + p.maximum;
  const meter = byId('expedition-meter');
  meter.max = STAGES.length; meter.value = p.cleared;
  meter.setAttribute('aria-label', '海域クリア数 ' + p.cleared + ' / ' + STAGES.length);
  stageButtons.forEach((button, index) => {
    const entry = STAGES[index];
    const score = bests[entry.id];
    const cleared = Number.isInteger(score) && score >= entry.target && score <= entry.maximum;
    const perfect = cleared && score === entry.maximum;
    button.dataset.record = perfect ? 'perfect' : cleared ? 'clear' : 'new';
    button.lastElementChild.textContent = perfect ? '★ ' + score + '点' : cleared ? '✓ ' + score + '点' : '未クリア';
    const name = entry.expert ? entry.label + 'チャレンジ ' + entry.name : '第' + (index + 1) + 'ステージ ' + entry.name;
    const progress = perfect ? '最高得点達成 ' + score + '点' : cleared ? 'クリア済み、自己ベスト ' + score + '点' : '未クリア';
    button.setAttribute('aria-label', name + '、' + progress);
  });
}

function selectStage(index) {
  stageIndex = index;
  stage = STAGES[index];
  run = startRun(stage);
  history = [];
  previousBest = bests[stage.id];
  action = stage.target + '点以上集めて帰ろう。' + stage.note;
  main.dataset.expert = String(Boolean(stage.expert));
  undoButton.hidden = Boolean(stage.expert);
  byId('crab-distance-row').hidden = Boolean(stage.expert);
  byId('stage-number').textContent = 'STAGE ' + String(index + 1).padStart(2, '0') + ' / ' + String(STAGES.length).padStart(2, '0');
  byId('stage-title').textContent = stage.name;
  byId('stage-level').textContent = stage.level;
  const url = new URL(window.location.href);
  if (index !== 0) url.searchParams.set('stage', stage.slug);
  else url.searchParams.delete('stage');
  if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url);
  stageButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  board.style.setProperty('--columns', stage.width);
  cells = stage.tiles.map((tile, cellIndex) => {
    const node = document.createElement('div');
    const shell = Number(tile);
    const warp = stage.warps[cellIndex] >= 0;
    const current = CURRENTS[tile];
    const kind = ({ '#': 'reef', S: 'start', G: 'goal' })[tile]
      || (warp ? tile : current ? 'current' : shell ? 'shell' : 'sand');
    node.className = 'crab-cell';
    node.dataset.kind = kind;
    node.dataset.cell = cellIndex;
    node.setAttribute('aria-hidden', 'true');

    let pickup;
    if (shell) {
      const icon = sprite('shell', 'shell-icon');
      const value = document.createElement('b');
      value.className = 'shell-value';
      value.textContent = shell;
      pickup = [icon, value];
      node.dataset.value = shell >= 5 ? 'rare' : 'common';
    }
    if (kind === 'reef') node.append(sprite('reef', 'reef-icon'));
    if (kind === 'goal') node.append(sprite('home', 'goal-icon'), sprite('lock', 'goal-lock'));
    if (warp || current) {
      const marker = document.createElement('span');
      marker.className = warp ? 'warp-mark warp-' + tile : 'current-mark';
      marker.textContent = warp ? tile.toUpperCase() : currentMarks[current];
      node.append(marker);
    }
    return { node, pickup };
  });
  board.replaceChildren(...cells.map(({ node }) => node));
  renderStageRecords();
  render();
}

const crabSprite = sprite('crab', 'current-crab');
const rockSprite = sprite('rock', 'current-rock');

function render() {
  const visited = new Set(history.flatMap(snapshot => [snapshot.at, snapshot.via]));
  const legal = new Set(run.status === 'playing' ? Object.keys(DIRECTIONS).flatMap(direction =>
    step(stage, run, direction) !== run ? [neighbor(stage, run.at, direction)] : []) : []);

  cells.forEach(({ node, pickup }, i) => {
    node.classList.toggle('visited', visited.has(i));
    node.classList.toggle('legal', legal.has(i));
    node.dataset.crab = String(run.at === i);
    node.dataset.rock = String(run.rock === i);
    if (pickup) {
      const collected = (run.mask & stage.shellBits[i]) !== 0;
      if (collected) pickup.forEach(item => item.remove());
      else if (!node.contains(pickup[0])) node.append(...pickup);
    }
  });
  cells[run.at].node.append(crabSprite);
  if (run.rock >= 0) cells[run.rock].node.append(rockSprite);
  else rockSprite.remove();

  const needed = pointsNeeded(stage, run);
  cells[stage.goal].node.dataset.locked = String(needed > 0);
  const distance = stage.expert ? null : shortestHome(stage, run);
  const warning = run.status === 'tide' || (run.status === 'playing'
    && (stage.expert ? run.left <= 5 : distance >= run.left));
  const meter = byId('crab-meter');
  meter.dataset.warning = String(warning);
  meter.style.setProperty('--tide-left', (100 * run.left / stage.budget) + '%');
  byId('crab-score').textContent = run.score;
  byId('crab-target').textContent = stage.target;
  byId('crab-left').textContent = run.left;
  byId('crab-distance').textContent = Number.isFinite(distance) ? distance + ' 歩' : '道なし';
  byId('crab-best').textContent = bests[stage.id] ?? '—';
  const route = routes[stage.id];
  byId('crab-best-steps').textContent = route && route.score === bests[stage.id] ? route.steps + ' 歩' : '—';

  let message = action;
  if (run.status === 'playing' && !stage.expert) {
    if (distance > run.left) message += ' 残りの歩数では巣穴に届かない。一歩戻してみよう。';
    else if (distance === run.left) message += ' 巣穴までの歩数がぎりぎりだよ。';
  }
  status.dataset.warning = String(warning);
  status.textContent = message;
  moveButtons.forEach(button => { button.disabled = run.status !== 'playing'; });
  undoButton.disabled = stage.expert || !history.length || run.status === 'clear';
  renderResult();
}

function nextRegularStage() {
  return run.status === 'clear' && Boolean(STAGES[stageIndex + 1]);
}

function renderResult() {
  result.hidden = run.status === 'playing';
  if (result.hidden) return;
  const cleared = run.status === 'clear';
  const personalBest = cleared && run.score > (previousBest ?? -1);
  const perfect = cleared && run.score === stage.maximum;
  byId('result-kind').textContent = perfect ? 'PERFECT ROUTE' : personalBest ? 'NEW BEST' : cleared ? 'SAFE AT HOME' : 'HIGH TIDE';
  byId('result-title').textContent = cleared ? '巣穴に帰れた！' : '潮が満ちてきた！';
  byId('result-detail').textContent = cleared
    ? '持ち帰ったエネルギー ' + run.score + ' ／ この迷路の最高 ' + stage.maximum + ' ・使用 ' + (stage.budget - run.left) + ' 歩'
    : pointsNeeded(stage, run) > 0
      ? '帰るには' + stage.target + '点必要。今回の記録は残らないよ。'
      : '巣穴に着かなかったので記録には残らないよ。';
  resultAction.textContent = nextRegularStage() ? (STAGES[stageIndex + 1].expert ? '次の深淵へ' : '次の迷路へ') : 'もう一度';
}

function move(direction) {
  if (run.status !== 'playing') return;
  const old = run;
  const next = step(stage, old, direction);
  if (next === old) {
    const entry = neighbor(stage, old.at, direction);
    if (entry === stage.goal && pointsNeeded(stage, old)) {
      action = '巣穴はまだ閉まっている。あと' + pointsNeeded(stage, old) + '点集めよう。';
    } else if (CURRENTS[stage.tiles[entry]]) {
      action = '一方通行の潮。' + currentMarks[CURRENTS[stage.tiles[entry]]] + 'の向きに進むときだけ入れる。';
    } else {
      action = entry === old.rock && old.rock >= 0 ? 'その方向には岩を押せない。' : 'そこは通れない。';
    }
    render();
    return;
  }
  const usedMoveButton = moveButtons.includes(document.activeElement);
  history.push(old);
  run = next;
  if (run.status === 'clear') {
    bests = saveBest(storage, bests, stage, run);
    routes = saveRouteRecord(storage, routes, stage, run, bests[stage.id]);
    renderStageRecords();
  }

  if (run.status === 'clear') action = '帰還！ エネルギーを ' + run.score + ' 持ち帰った。';
  else if (run.status === 'tide') action = stage.expert ? '満潮。最初からもう一度挑戦できるよ。' : '満潮。もう一度挑戦するか、一歩戻せるよ。';
  else if (run.via >= 0) action = 'ワープ ' + stage.tiles[run.via].toUpperCase() + '！ 同じ印のマスへ移動。';
  else if (run.pushed) action = '岩を1マス押した。';
  else if (run.score > old.score) {
    action = 'エネルギー +' + (run.score - old.score) + '！';
    if (pointsNeeded(stage, old) && !pointsNeeded(stage, run)) action += ' 必要点に到達。巣穴が開いた！';
  }
  else action = '残り ' + run.left + ' 歩。';
  render();
  if (run.via >= 0) {
    for (const i of [run.via, run.at]) {
      cells[i].node.animate?.([{ boxShadow: 'inset 0 0 0 18px #fff9c8' },
        { boxShadow: 'inset 0 0 0 0 #fff9c800' }], {
        duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 400,
      });
    }
  }
  if (run.status !== 'playing' && usedMoveButton) {
    resultAction.focus({ preventScroll: true });
  }
}

moveButtons.forEach(button => button.addEventListener('click', () => move(button.dataset.move)));
board.addEventListener('click', event => {
  const cell = event.target.closest('.crab-cell');
  if (!cell) return;
  const entry = Number(cell.dataset.cell);
  const direction = Object.keys(DIRECTIONS).find(dir => neighbor(stage, run.at, dir) === entry);
  if (direction) move(direction);
});
document.addEventListener('keydown', event => {
  const direction = Object.hasOwn(keys, event.key) ? keys[event.key] : null;
  if (!direction || event.altKey || event.metaKey || event.ctrlKey
      || event.target.closest('input,textarea,select,[contenteditable],#siteHeader')) return;
  if (event.target !== document.body && event.target !== board && !moveButtons.includes(event.target)) return;
  if (run.status !== 'playing') return;
  event.preventDefault();
  move(direction);
});
undoButton.addEventListener('click', () => {
  if (stage.expert || !history.length || run.status === 'clear') return;
  run = history.pop();
  action = '一歩戻した。';
  render();
});
resetButton.addEventListener('click', () => selectStage(stageIndex));
resultAction.addEventListener('click', () => {
  selectStage(nextRegularStage() ? stageIndex + 1 : stageIndex);
  board.focus({ preventScroll: true });
});

const requestedStage = new URLSearchParams(window.location.search).get('stage');
selectStage(Math.max(0, STAGES.findIndex(entry => entry.slug === requestedStage)));
