import { test, describe } from 'node:test';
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

describe('estado da partida', () => {
  const dict = L.buildDictionary(['saúde', 'termo', 'mundo', 'livro', 'nunca', 'tempo', 'coisa', 'mesmo']);
  const cfg = L.TERMO_CONFIG;
  test('erros de palpite', () => {
    const s = L.newGameState(0);
    assert.equal(L.submitGuess(s, 'abc', dict, 'saúde', cfg).error, 'short');
    assert.equal(L.submitGuess(s, 'xxxxx', dict, 'saúde', cfg).error, 'unknown');
    assert.equal(L.submitGuess(s, 'xxxxx', dict, 'saúde', cfg).state, s);
  });
  test('acento preenchido e vitória', () => {
    const r = L.submitGuess(L.newGameState(0), 'SAUDE', dict, 'saúde', cfg);
    assert.deepEqual(r.state.guesses, ['saúde']); assert.equal(r.state.status, 'won');
    assert.equal(L.submitGuess(r.state, 'termo', dict, 'saúde', cfg).error, 'over');
  });
  test('derrota, anúncio libera 1 linha, depois acabou', () => {
    let s = L.newGameState(0);
    for (const w of ['termo', 'mundo', 'livro', 'nunca', 'tempo', 'coisa']) s = L.submitGuess(s, w, dict, 'saúde', cfg).state;
    assert.equal(s.status, 'lost'); assert.ok(L.canWatchAd(s, cfg));
    s = L.applyAdReward(s, cfg);
    assert.equal(s.status, 'playing'); assert.equal(L.maxRows(s, cfg), 7);
    s = L.submitGuess(s, 'mesmo', dict, 'saúde', cfg).state;
    assert.equal(s.status, 'lost'); assert.ok(!L.canWatchAd(s, cfg));
  });
  test('configurável: 2 anúncios × 2 linhas', () => {
    const c = { ...cfg, ads: { maxPerGame: 2, rowsPerAd: 2 } };
    const s = { ...L.newGameState(0), status: 'lost', adRetriesUsed: 1, guesses: Array(8).fill('termo') };
    assert.ok(L.canWatchAd(s, c)); assert.equal(L.maxRows(L.applyAdReward(s, c), c), 10);
  });
  test('não muta entrada; estado inicial e mensagens', () => {
    const s = L.newGameState(3);
    assert.deepEqual(s, { day: 3, guesses: [], status: 'playing', adRetriesUsed: 0, recorded: false, statsBefore: null });
    const r = L.submitGuess(s, 'termo', dict, 'saúde', cfg);
    assert.deepEqual(s.guesses, []); assert.notEqual(r.state, s);
    assert.deepEqual(L.MESSAGES, { short: 'Só palavras com 5 letras', unknown: 'Palavra não aceita' });
    const w = { ...s, status: 'won' };
    assert.equal(L.applyAdReward(w, cfg), w);
  });
});
