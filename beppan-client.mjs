import {
  CASES, FILE_LIMIT, SAVE_KEY, ending, evaluateReport, fileReport, newGame, restoreGame, reviewFile,
} from './beppan-case.mjs';

const el = id => document.getElementById('bb-' + id);
const add = (parent, tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
};
const resultTitles = { verified: '根拠を確認', unverified: '結論は一致・根拠不足', miss: '判断を修正' };

let saved = null;
try { saved = restoreGame(localStorage.getItem(SAVE_KEY)); } catch {}
let game = saved ?? newGame();
let viewedReport = null;

function save(next) {
  game = next;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(game)); } catch {}
}

function focusView(id) {
  el(id).focus();
}

function renderStages(index) {
  el('stages').replaceChildren();
  for (let i = 0; i < CASES.length; i++) {
    const item = add(el('stages'), 'li', i < index ? 'bb-done' : '', '0' + (i + 1));
    item.setAttribute('aria-label', '第' + (i + 1) + '章' + (i < index ? ' 完了' : ''));
    if (i === index) item.setAttribute('aria-current', 'step');
  }
}

function updateReport() {
  const complete = game.reviewed.length === FILE_LIMIT;
  el('submit').disabled = !complete || !el('options').querySelector(':checked');
  el('report-help').textContent = complete ? '結論を一つ選ぶ。送信後は変更できない。' : '2つの資料を確認すると、報告できる。';
}

function renderFiles(index, opened) {
  const { files } = CASES[index];
  const remaining = FILE_LIMIT - game.reviewed.length;
  el('budget').textContent = '残り ' + remaining + ' 件';
  el('files').replaceChildren();
  for (const [i, file] of files.entries()) {
    const read = game.reviewed.includes(file.id);
    const card = add(el('files'), 'article', 'bb-file' + (read ? ' bb-file--open' : ''));
    const meta = add(card, 'p', 'bb-mono bb-file-type', CASES[index].code + ' / 0' + (i + 1) + ' ／ ' + file.type);
    meta.setAttribute('aria-hidden', 'true');
    const title = add(card, 'h4', '', file.title);
    if (read) {
      add(card, 'p', 'bb-file-body', file.body);
      add(card, 'p', 'bb-file-state', '✓ 確認済み');
      if (opened === file.id) {
        title.tabIndex = -1;
        title.focus();
      }
    } else {
      add(card, 'p', 'bb-file-preview', file.preview);
      const button = add(card, 'button', 'bb-file-button', remaining ? '開く ↗' : '未確認');
      button.type = 'button';
      button.setAttribute('aria-label', file.title + (remaining ? 'を開く' : 'は未確認'));
      button.disabled = !remaining;
      button.addEventListener('click', () => {
        const next = reviewFile(game, file.id);
        if (next === game) return;
        save(next);
        renderFiles(index, file.id);
        updateReport();
      });
    }
  }
}

function renderOptions(options) {
  for (const old of el('options').querySelectorAll('label')) old.remove();
  for (const [index, option] of options.entries()) {
    const label = add(el('options'), 'label', 'bb-choice');
    const input = add(label, 'input');
    input.type = 'radio';
    input.name = 'bb-choice';
    input.value = option.id;
    add(label, 'span', 'bb-mono bb-choice-key', 'ABC'[index]);
    const copy = add(label, 'span', 'bb-choice-copy');
    add(copy, 'strong', '', option.label);
    add(copy, 'small', '', option.detail);
  }
  updateReport();
}

function showChapter(index) {
  const entry = CASES[index];
  renderStages(index);
  el('brief').dataset.chapter = String(index + 1);
  el('chapter-meta').textContent = 'FILE 0' + (index + 1) + ' / ' + entry.time + ' / ' + entry.place;
  el('chapter-title').textContent = entry.title;
  el('briefing').textContent = entry.briefing;
  el('voice').textContent = entry.voice;
  el('instruction').textContent = entry.instruction;
  el('outcome').hidden = true;
  el('ending').hidden = true;
  el('brief').hidden = false;
  el('workspace').hidden = false;
  renderFiles(index);
  renderOptions(entry.options);
  focusView('chapter-title');
}

function showReport(index) {
  const entry = CASES[index];
  const result = evaluateReport(index, game.reports[index]);
  viewedReport = index;
  el('workspace').hidden = true;
  el('outcome').hidden = false;
  el('outcome').dataset.result = result;
  el('outcome-title').textContent = resultTitles[result];
  el('outcome-copy').textContent = result === 'miss' ? entry.recovered : entry.confirmed;
  el('outcome-proof').textContent = entry.proof;
  el('next').textContent = index + 1 === CASES.length ? '最終報告を見る →' : '次の章へ →';
  focusView('outcome-title');
}

function showEnding() {
  const result = ending(game);
  if (!result) return;
  renderStages(CASES.length);
  el('brief').hidden = true;
  el('workspace').hidden = true;
  el('outcome').hidden = true;
  el('ending').hidden = false;
  el('ending-title').textContent = result.title;
  el('ending-rank').textContent = 'RANK ' + result.rank;
  el('ending-score').textContent = '得点 ' + result.score + ' / ' + (CASES.length * 2) + '　根拠確認 ' + result.confirmed + ' / ' + CASES.length;
  el('ending-copy').textContent = result.text;
  el('ending-log').replaceChildren();
  for (const [index, report] of game.reports.entries()) {
    const entry = CASES[index];
    const row = add(el('ending-log'), 'li', '', '');
    const details = add(row, 'details');
    const summary = add(details, 'summary');
    add(summary, 'strong', '', entry.title);
    add(summary, 'span', '', resultTitles[evaluateReport(index, report)]);
    add(details, 'p', '', 'あなたの報告 — ' + entry.options.find(option => option.id === report.choice).label);
    add(details, 'p', '', entry.proof);
  }
  focusView('ending-title');
}

function enter() {
  el('cover').hidden = true;
  el('game').hidden = false;
  if (ending(game)) showEnding();
  else showChapter(game.reports.length);
}

if (ending(game)) el('start').firstChild.textContent = '最終報告を読む ';
else if (game.reports.length || game.reviewed.length) el('start').firstChild.textContent = '調査を再開する ';
el('start').disabled = false;
el('start').addEventListener('click', enter);
el('options').addEventListener('change', updateReport);
el('form').addEventListener('submit', event => {
  event.preventDefault();
  const choice = el('options').querySelector(':checked')?.value;
  const next = fileReport(game, choice);
  if (next === game) return;
  save(next);
  showReport(game.reports.length - 1);
});
el('next').addEventListener('click', () => {
  if (viewedReport === null) return;
  viewedReport = null;
  if (ending(game)) showEnding();
  else showChapter(game.reports.length);
});
el('restart').addEventListener('click', () => {
  el('dialog').returnValue = '';
  el('dialog').showModal();
});
el('dialog').addEventListener('close', () => {
  if (el('dialog').returnValue !== 'restart') return;
  save(newGame());
  viewedReport = null;
  showChapter(0);
});
