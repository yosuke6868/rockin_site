import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES, FILE_LIMIT, ending, evaluateReport, fileReport, newGame, restoreGame, reviewFile } from '../beppan-case.mjs';

test('each briefing has two distinct clues and one valid conclusion', () => {
  assert.equal(CASES.length, 3);
  for (const [index, chapter] of CASES.entries()) {
    assert.equal(new Set(chapter.files.map(file => file.id)).size, 4);
    assert.equal(new Set(chapter.options.map(option => option.id)).size, 3);
    assert.equal(chapter.evidence.length, FILE_LIMIT);
    assert.equal(new Set(chapter.evidence).size, FILE_LIMIT);
    assert.ok(chapter.evidence.every(id => chapter.files.some(file => file.id === id)));
    for (const option of chapter.options) {
      assert.equal(evaluateReport(index, { choice: option.id, reviewed: chapter.evidence }),
        option.id === chapter.answer ? 'verified' : 'miss');
    }
  }
});

test('a chapter only allows two different documents and one valid submitted choice', () => {
  const clean = newGame();
  assert.equal(fileReport(clean, 'icehouse'), clean);
  assert.equal(reviewFile(clean, 'missing'), clean);
  const first = reviewFile(clean, 'porter');
  assert.equal(reviewFile(first, 'porter'), first);
  const ready = reviewFile(first, 'label');
  assert.equal(reviewFile(ready, 'menu'), ready);
  assert.equal(fileReport(ready, 'unknown'), ready);
  const sent = fileReport(ready, 'icehouse');
  assert.deepEqual(sent.reviewed, []);
  assert.equal(sent.reports.length, 1);
  assert.equal(fileReport(sent, 'icehouse'), sent);
  assert.deepEqual(clean, { version: 1, reports: [], reviewed: [] });
});

test('ending reflects both correct guesses and evidence, with no branch dead end', () => {
  const play = (chooseFiles, chooseOption) => CASES.reduce((game, chapter) => {
    const ready = chooseFiles(chapter).reduce(reviewFile, game);
    return fileReport(ready, chooseOption(chapter));
  }, newGame());
  const correct = chapter => chapter.answer;
  const solid = chapter => chapter.evidence;
  const irrelevant = chapter => chapter.files.map(file => file.id).filter(id => !chapter.evidence.includes(id));
  const incorrect = chapter => chapter.options.find(option => option.id !== chapter.answer).id;
  const full = play(solid, correct);
  assert.equal(ending(newGame()), null);
  assert.deepEqual([ending(full).rank, ending(full).score, ending(full).confirmed], ['S', 6, 3]);
  const guesses = ending(play(irrelevant, correct));
  assert.deepEqual([guesses.rank, guesses.score, guesses.confirmed], ['A', 3, 0]);
  const wrong = ending(play(solid, incorrect));
  assert.deepEqual([wrong.rank, wrong.score, wrong.confirmed], ['B', 0, 0]);
  assert.equal(reviewFile(full, 'letter'), full);
  assert.equal(fileReport(full, 'second'), full);
  assert.deepEqual(restoreGame(JSON.stringify(full)), full);
});

test('saved progress resumes in the correct chapter and rejects malformed saves', () => {
  const sent = fileReport(CASES[0].evidence.reduce(reviewFile, newGame()), CASES[0].answer);
  const midway = reviewFile(sent, 'call');
  assert.deepEqual(restoreGame(JSON.stringify(midway)), midway);
  const bad = [null, '{}', '{bad', JSON.stringify({ ...midway, version: 99 }),
    JSON.stringify({ ...midway, reviewed: ['call', 'call'] }),
    JSON.stringify({ ...midway, reviewed: ['label'] }),
    JSON.stringify({ ...midway, reports: [{ choice: 'icehouse', reviewed: ['porter'] }] }),
    JSON.stringify({ ...midway, reports: [null] })];
  for (const raw of bad) assert.equal(restoreGame(raw), null);
});
