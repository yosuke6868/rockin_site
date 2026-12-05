import {STAGES, STORAGE_KEY, move, outcome, restore, bindBoardSwipe, PLAN_LIMIT, projectPlan} from './phase-lock.mjs';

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
let review=null, queue=[];
const arrows=['↑','→','↓','←','±'], names=['上','右','下','左','パルス'];
const clearSwipe=bindBoardSwipe(byId('boards'),byId('swipe'),requestAction);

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
  const reviewing=review!==null;
  const run=reviewing?history[review]:state();
  const planning=!reviewing&&byId('plan').checked&&outcome(stage,run)==='playing';
  const forecast=planning?projectPlan(stage,run,queue):null;
  const projected=forecast&&queue.length?forecast.end:null;
  const inputRun=projected??run;
  play.toggleAttribute('data-planning',planning);
  const result=outcome(stage,run);
  const left = stage.budget - run.turns;
  const gate = run.phase === 0 ? '+' : '-';
  stageButtons.forEach((button, i) => {
    const spec = STAGES[i];
    button.setAttribute('aria-pressed', String(spec === stage));
    const best = archive.stages[spec.id].best;
    button.querySelector('small').textContent = best === null ? spec.difficulty : '✓ ' + best + '手';
  });
  const cleared=STAGES.filter(s=>archive.stages[s.id].best!==null).length;
  const perfect=STAGES.filter(s=>archive.stages[s.id].best===s.par).length;
  byId('campaign').textContent=cleared+'/'+STAGES.length+' 区画解除 · 最短 '+perfect;
  byId('campaign-meter').max=STAGES.length;byId('campaign-meter').value=cleared;
  play.dataset.phase=run.phase;play.toggleAttribute('data-review',reviewing);
  byId('signal').textContent = stage.phased ? '入れるゲート ' + symbols[gate] : 'ゲートなし';
  for (const [side, position] of [run.a, run.b].entries()) {
    for (const [index, cell] of cells[side].entries()) {
      const tile = cell.dataset.tile;
      cell.toggleAttribute('data-probe',index===position);
      cell.toggleAttribute('data-preview',!!projected&&(side?projected.b:projected.a)===index&&index!==position);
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

  pulseStock.hidden = inputRun.pulsesLeft === undefined;
  pulseStock.textContent = pulseStock.hidden ? '' : (planning?'予定残り ':'残り ') + inputRun.pulsesLeft + ' 回';
  pulse.toggleAttribute('data-exhausted', inputRun.pulsesLeft === 0);
  for(const button of controlButtons){
    button.disabled=reviewing||outcome(stage,inputRun)!=='playing'||(planning&&queue.length>=PLAN_LIMIT);
    button.toggleAttribute('data-proposed',planning&&queue.length>0&&Number(button.dataset.action)===queue.at(-1));
  }
  pulse.disabled ||= inputRun.pulsesLeft === 0;
  byId('undo').disabled=reviewing||!run.turns||queue.length>0;
  byId('reset').disabled=reviewing||!run.turns||queue.length>0;
  byId('next').hidden=reviewing||result!=='clear'||stage===STAGES.at(-1);
  byId('plan').disabled=reviewing||result!=='playing';
  byId('planner').hidden=!planning;
  byId('plan-count').hidden=!planning;
  byId('plan-count').textContent=queue.length+'/'+PLAN_LIMIT+' 手';
  byId('commit').disabled=!projected;
  byId('commit').textContent=queue.length?queue.length+'手をまとめて確定':'まとめて確定';
  byId('plan-drop').disabled=byId('plan-clear').disabled=!projected;
  const preview=byId('preview');
  preview.hidden=!planning;
  preview.textContent=projected?'点線：'+queue.length+'手先の位置。実線・ゲート・残り手数は現在の状態です。':'方向を選ぶと最大12手先まで試走できます。';
  byId('plan-links').textContent=inputRun.link+'/'+stage.links;
  byId('plan-left').textContent=stage.budget-inputRun.turns;
  byId('plan-phase').textContent=stage.phased?(inputRun.phase?'−':'＋'):'—';
  const plannedOutcome=outcome(stage,inputRun);
  byId('plan-result').textContent=plannedOutcome==='clear'?'解除予定':plannedOutcome==='out'?'手数切れ予定':queue.length>=PLAN_LIMIT?'上限に到達':'未確定';
  const position=p=> (Math.floor(p/stage.width)+1)+','+(p%stage.width+1);
  byId('plan-steps').replaceChildren(...(forecast?.snapshots??[]).map((s,i)=>{
    const li=document.createElement('li'), mark=document.createElement('strong'), detail=document.createElement('span');
    const previous=i?forecast.snapshots[i-1]:run;
    mark.textContent=(i+1)+' '+arrows[queue[i]];
    detail.textContent=names[queue[i]]+' · A '+position(s.a)+' / B '+position(s.b)+(stage.phased?' · '+(s.phase?'−':'＋'):'')+(s.link>previous.link?' · L'+s.link+'成立':'');
    li.toggleAttribute('data-link',s.link>previous.link);li.append(mark,detail);return li;
  }));
  const slider=byId('history');slider.max=state().turns;slider.value=run.turns;slider.disabled=!state().turns||queue.length>0;
  byId('review-label').textContent=reviewing?'回想 '+run.turns+'/'+state().turns+'手':'現在 '+run.turns+'手';
  byId('history-end').textContent=state().turns+'手';
  byId('live').hidden=byId('branch').hidden=!reviewing;
  const milestones=history.filter((s,i)=>i>0&&s.link>history[i-1].link).map(s=>'L'+s.link+'：'+s.turns+'手');
  byId('milestones').textContent=milestones.length?milestones.join('　'):'接続記録なし';
  const first=Math.max(0,run.turns-12);
  byId('action-log').textContent=run.turns?(first+1)+'–'+run.turns+'手：'+Array.from(moves.slice(first,run.turns),d=>arrows[Number(d)]).join(' '):'操作記録なし';
  const status = byId('status');
  status.dataset.kind = result;
  const message = reviewing ? run.turns+'手目を表示中。現在の進行は保持されています。' : result === 'clear'
    ? stage.name + '、解除。' + run.turns + '手でクリア！' +
      (run.turns === stage.par ? ' 最短記録達成。' : '')
    : result === 'out'
      ? '手数切れ。1手戻すか、やり直して再挑戦。'
      : note ?? ('次の目標はリンク ' + (run.link + 1) + '。');
  if (status.textContent !== message) status.textContent = message;
}

function selectStage(spec) {
  clearSwipe();review=null;queue=[];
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

function requestAction(dir){
  if(review!==null||outcome(stage,state())!=='playing')return;
  if(byId('plan').checked){
    if(queue.length>=PLAN_LIMIT){render('試走は最大'+PLAN_LIMIT+'手です。');return}
    const candidate=[...queue,dir];
    if(!projectPlan(stage,state(),candidate)){render('この手は試走に追加できません。現在の作戦は保持しました。');return}
    queue=candidate;render();return;
  }
  playAction(dir);
}
function playAction(dir){
  if(review!==null)return;
  queue=[];clearSwipe();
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
  if(review!==null||history.length<=1)return;
  if(queue.length)return;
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
  button.addEventListener('click', () => {if(spec===stage)return;if(queue.length&&!window.confirm('未確定の試走を破棄して区画を変更しますか？'))return;selectStage(spec)});
  stageButtons.push(button);
  picker.append(button);
}
for(const button of controlButtons)button.addEventListener('click',()=>requestAction(Number(button.dataset.action)));
byId('plan').addEventListener('change',()=>{queue=[];clearSwipe();render()});
byId('plan-drop').addEventListener('click',()=>{queue=queue.slice(0,-1);render('試走の末尾を削除しました。')});
byId('plan-clear').addEventListener('click',()=>{queue=[];render('試走を破棄しました。')});
byId('commit').addEventListener('click',()=>{
  if(review!==null||!byId('plan').checked||!queue.length)return;
  const forecast=projectPlan(stage,state(),queue);
  if(!forecast)return;
  clearSwipe();
  const count=queue.length;
  history.push(...forecast.snapshots);
  moves+=queue.join('');
  queue=[];
  if(outcome(stage,state())==='clear'){
    const record=archive.stages[stage.id];
    record.best=Math.min(record.best??Infinity,state().turns);
  }
  persist();render(count+'手を確定しました。');
});
byId('history').addEventListener('input',()=>{
 const i=Number(byId('history').value);if(queue.length||!Number.isInteger(i)||i<0||i>state().turns)return;
 clearSwipe();review=i===state().turns?null:i;render();
});
byId('live').addEventListener('click',()=>{review=null;render();byId('history').focus()});
byId('branch').addEventListener('click',()=>{
 if(review===null||!window.confirm('この手から分岐しますか？ 以降の操作記録は消えます。自己ベストは残ります。'))return;
 history=history.slice(0,review+1);moves=moves.slice(0,review);review=null;queue=[];persist();render('分岐しました。');byId('boards').focus();
});
byId('undo').addEventListener('click', undo);
byId('reset').addEventListener('click', () => {
  if(queue.length)return;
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
  else requestAction(keys.get(key));
});

const requested = new URLSearchParams(location.search).get('stage');
selectStage(STAGES.find(spec => spec.id === requested) ??
  STAGES.find(spec => spec.id === saved?.selected) ?? STAGES[0]);
