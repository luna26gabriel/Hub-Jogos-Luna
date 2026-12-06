import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

test('termo-logic carrega e expõe TERMO_CONFIG', () => {
  const L = loadLogic();
  assert.deepEqual(L.TERMO_CONFIG, { wordLength: 5, maxAttempts: 6, epoch: '2026-01-01', ads: { maxPerGame: 1, rowsPerAd: 1 } });
});

test('valores do termo-logic são do realm do teste', () => {
  const L = loadLogic();
  assert.equal(Object.getPrototypeOf(L.TERMO_CONFIG), Object.prototype);
});

const L = loadLogic();
test('normalize', () => { assert.equal(L.normalize('AÇÃO'), 'acao'); });
test('buildDictionary: primeira forma vence', () => {
  const d = L.buildDictionary(['série', 'serie', 'termo']);
  assert.equal(d.get('serie'), 'série'); assert.equal(d.get('termo'), 'termo');
});
test('scoreGuess básico e acentos', () => {
  assert.deepEqual(L.scoreGuess('termo', 'termo'), Array(5).fill('correct'));
  assert.deepEqual(L.scoreGuess('saude', 'saúde'), Array(5).fill('correct'));
});
test('scoreGuess letras repetidas', () => {
  assert.deepEqual(L.scoreGuess('terra', 'termo'), ['correct', 'correct', 'correct', 'absent', 'absent']);
  assert.deepEqual(L.scoreGuess('arara', 'barco'), ['present', 'present', 'absent', 'absent', 'absent']);
});
test('keyboardStates prioriza correct', () => {
  const k = L.keyboardStates(['arara', 'barco'], 'barco');
  assert.equal(k.a, 'correct'); assert.equal(k.b, 'correct');
});
test('dayIndex', () => {
  assert.equal(L.dayIndex(new Date(2026, 0, 1, 23, 59), '2026-01-01'), 0);
  assert.equal(L.dayIndex(new Date(2026, 0, 2, 0, 1), '2026-01-01'), 1);
  assert.equal(L.dayIndex(new Date(2026, 2, 10, 12), '2026-01-01'), 68);
});
test('answerForDay cicla', () => {
  assert.equal(L.answerForDay(['a', 'b', 'c'], 4), 'b');
  assert.equal(L.answerForDay(['a', 'b', 'c'], -1), 'c');
});
