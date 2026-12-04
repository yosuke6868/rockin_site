import {STAGES, STORAGE_KEY, move, outcome, restore, bindBoardSwipe} from './phase-lock.mjs';

const byId = suffix => document.getElementById('phase-' + suffix);
const picker = byId('stages');
const stageButtons = [];
const play = document.querySelector('.pl-play');
const controlButtons = Array.from(play.querySelectorAll('[data-action]'));
const grids = [byId('grid-a'), byId('grid-b')];
const coords = [byId('coord-a'), byId('coord-b')];
const mapText = [byId('map-a'), byId('map-b')];
const symbols = {'+': '＋', '-': '−'};
const descriptions = {'#': '壁', '.': '床', '+': '＋ゲート', '-': '−ゲート', 'S': '開始'};
let saved;
try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch {}
const archive = {selected: 'mirror', stages: {}};
for (const spec of STAGES) {
  const record = saved?.stages?.[spec.id];
  const best = record?.best;
  archive.stages[spec.id] = {
    moves: restore(spec, record?.moves).moves,
    best: Number.isInteger(best) && best >= spec.par && best <= spec.budget ? best : null,
  };
}
let stage;
let moves;
let history;
let cells;
let linkLights;
const clearSwipe = bindBoardSwipe(byId('boards'), byId('swipe'), playAction);

const state = () => history.at(-1);
function persist() {
  archive.selected = stage.id;
  archive.stages[stage.id].moves = moves;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(archive)); } catch {}
}

function drawBoards() {
  cells = grids.map((grid, side) => {
    grid.style.setProperty('--cols', stage.width);
    const tiles = Array.from(stage.layouts[side], tile => {
      const cell = document.createElement('div');
      cell.className = 'pl-cell';
      cell.dataset.tile = tile;
      if (tile === '+' || tile === '-') cell.dataset.door = '';
      if (/^[1-9]$/.test(tile)) cell.dataset.pad = '';
      if (tile === 'S' || 'pad' in cell.dataset || 'door' in cell.dataset) {
        const symbol = document.createElement('span');
        symbol.className = 'pl-symbol';
        symbol.textContent = symbols[tile] ?? tile;
        cell.append(symbol);
      }
      return cell;
    });
    grid.replaceChildren(...tiles);
    mapText[side].textContent = stage.maps[side].map((row, i) =>
      (i + 1) + '行 ' + Array.from(row, tile => descriptions[tile] ?? ('リンク' + tile)).join('、')
    ).join('\n');
    return tiles;
  });
  linkLights = Array.from({length: stage.links}, (_, index) => {
    const li = document.createElement('li');
    li.textContent = index + 1;
    return li;
  });
  byId('links').replaceChildren(...linkLights);
}

function render(note) {
  const run = state();
  const result = outcome(stage, run);
  const left = stage.budget - run.turns;
  const gate = run.phase === 0 ? '+' : '-';
  stageButtons.forEach((button, i) => {
    const spec = STAGES[i];
    button.setAttribute('aria-pressed', String(spec === stage));
    const best = archive.stages[spec.id].best;
    button.querySelector('small').textContent = best === null ? spec.difficulty : '✓ ' + best + '手';
  });
  play.dataset.phase = run.phase;
  byId('signal').textContent = stage.phased ? '入れるゲート ' + symbols[gate] : 'ゲートなし';
  for (const [side, position] of [run.a, run.b].entries()) {
    for (const [index, cell] of cells[side].entries()) {
      const tile = cell.dataset.tile;
      cell.toggleAttribute('data-probe', index === position);
      if ('door' in cell.dataset) cell.toggleAttribute('data-open', tile === gate);
      if ('pad' in cell.dataset) {
        cell.toggleAttribute('data-target', Number(tile) === run.link + 1);
        cell.toggleAttribute('data-done', Number(tile) <= run.link);
      }
    }
    coords[side].textContent = Math.floor(position / stage.width) + 1 + '行 ' +
      (position % stage.width + 1) + '列';
  }
  linkLights.forEach((li, index) => {
    li.toggleAttribute('data-done', index < run.link);
    li.toggleAttribute('data-current', index === run.link);
    li.setAttribute('aria-label', 'リンク' + (index + 1) +
      (index < run.link ? ' 接続済み' : index === run.link ? ' 現在の目標' : ' 未接続'));
  });
  byId('left').textContent = left;
  byId('gauge').toggleAttribute('data-low', left <= 5);
  const charge = byId('charge');
  charge.max = stage.budget;
  charge.value = left;

  const best = archive.stages[stage.id].best;
  byId('best').textContent = best === null ? '—' : best + ' 手' + (best === stage.par ? ' / 最短' : '');
  const pulse = byId('pulse');
  const pulseStock = byId('pulse-stock');
  pulse.hidden = !stage.phased;
  pulseStock.hidden = run.pulsesLeft === undefined;
  pulseStock.textContent = pulseStock.hidden ? '' : '残り ' + run.pulsesLeft + ' 回';
  pulse.toggleAttribute('data-exhausted', run.pulsesLeft === 0);
  for (const button of controlButtons) button.disabled = result !== 'playing';
  pulse.disabled ||= run.pulsesLeft === 0;
  byId('undo').disabled = !run.turns;
  byId('reset').disabled = !run.turns;
  byId('next').hidden = result !== 'clear' || stage === STAGES.at(-1);
  const status = byId('status');
  status.dataset.kind = result;
  const message = result === 'clear'
    ? stage.name + '、解除。' + run.turns + '手でクリア！' +
      (run.turns === stage.par ? ' 最短記録達成。' : '')
    : result === 'out'
      ? '手数切れ。1手戻すか、やり直して再挑戦。'
      : note ?? ('次の目標はリンク ' + (run.link + 1) + '。');
  if (status.textContent !== message) status.textContent = message;
}

function selectStage(spec) {
  clearSwipe();
  stage = spec;
  ({history, moves} = restore(stage, archive.stages[stage.id].moves));
  const url = new URL(location.href);
  if (stage === STAGES[0]) url.searchParams.delete('stage');
  else url.searchParams.set('stage', stage.id);
  window.history.replaceState(null, '', url);
  byId('index').textContent = 'SECTOR 0' + (STAGES.indexOf(stage) + 1);
  byId('title').textContent = stage.name;
  byId('brief').textContent = stage.brief;
  drawBoards();
  persist();
  render();
}

function playAction(dir) {
  clearSwipe();
  const previous = state();
  if (outcome(stage, previous) !== 'playing') return;
  const next = move(stage, previous, dir);
  if (next === previous) {
    if (dir !== 4) render('両機とも進めない。手数は消費していません。');
    else if (previous.pulsesLeft === 0) render('パルスを使い切った。移動で位相を切り替えよう。');
    return;
  }
  history.push(next);
  moves += dir;
  if (outcome(stage, next) === 'clear') {
    const record = archive.stages[stage.id];
    record.best = Math.min(record.best ?? Infinity, next.turns);
  }
  persist();
  render(next.link > previous.link
    ? 'リンク ' + next.link + ' 成立。次は ' + (next.link + 1) + '。'
    : undefined);
}

function undo() {
  clearSwipe();
  if (history.length <= 1) return;
  history.pop();
  moves = moves.slice(0, -1);
  persist();
  render('1手戻した。次はリンク ' + (state().link + 1) + '。');
}

for (const spec of STAGES) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pl-stage';
  const name = document.createElement('strong');
  name.textContent = spec.name;
  button.append(name, document.createElement('small'));
  button.addEventListener('click', () => selectStage(spec));
  stageButtons.push(button);
  picker.append(button);
}
for (const button of controlButtons) button.addEventListener('click', () => playAction(Number(button.dataset.action)));
byId('undo').addEventListener('click', undo);
byId('reset').addEventListener('click', () => {
  if (state().turns && !window.confirm('この区画を最初からやり直しますか？ 自己ベストは残ります。')) return;
  archive.stages[stage.id].moves = '';
  selectStage(stage);
  byId('boards').focus();
});
byId('next').addEventListener('click', () => {
  const next = STAGES[STAGES.indexOf(stage) + 1];
  if (next) {
    selectStage(next);
    byId('boards').focus();
  }
});

const keys = new Map([
  ['arrowup', 0], ['w', 0], ['arrowright', 1], ['d', 1],
  ['arrowdown', 2], ['s', 2], ['arrowleft', 3], ['a', 3], [' ', 4],
]);
window.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey ||
      event.target.closest?.('input,textarea,select,[contenteditable],#siteHeader')) return;
  const key = event.key.toLowerCase();
  if (key === ' ' && (event.target.closest?.('button,summary,a') || !stage.phased)) return;
  if (!keys.has(key) && key !== 'z') return;
  event.preventDefault();
  if (event.repeat) return;
  if (key === 'z') undo();
  else playAction(keys.get(key));
});

const requested = new URLSearchParams(location.search).get('stage');
selectStage(STAGES.find(spec => spec.id === requested) ??
  STAGES.find(spec => spec.id === saved?.selected) ?? STAGES[0]);
