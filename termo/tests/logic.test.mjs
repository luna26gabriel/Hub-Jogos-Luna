import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

test('termo-logic carrega e expõe TERMO_CONFIG', () => {
  const L = loadLogic();
  assert.deepEqual(L.TERMO_CONFIG, { wordLength: 5, maxAttempts: 6, epoch: '2026-01-01', ads: { enabled: false, maxPerGame: 1, rowsPerAd: 1 } });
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
  const cfg = { ...L.TERMO_CONFIG, ads: { ...L.TERMO_CONFIG.ads, enabled: true } };
  const lostState = { ...L.newGameState(0), status: 'lost', guesses: Array(6).fill('termo') };
  test('publicidade desligada: sem anúncio recompensado', () => {
    assert.equal(L.TERMO_CONFIG.ads.enabled, false);
    assert.equal(L.canWatchAd(lostState, L.TERMO_CONFIG), false);
  });
  test('com publicidade ligada a recompensa continua funcionando', () => {
    const on = { ...L.TERMO_CONFIG, ads: { ...L.TERMO_CONFIG.ads, enabled: true } };
    assert.equal(L.canWatchAd(lostState, on), true);
  });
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
    const c = { ...cfg, ads: { enabled: true, maxPerGame: 2, rowsPerAd: 2 } };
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

test('recordResult: vitórias, sequência, derrota, buraco', () => {
  let s = L.recordResult(L.emptyStats(), 10, 3);
  assert.deepEqual(s, { played: 1, wins: 1, currentStreak: 1, maxStreak: 1, lastWinDay: 10, lastPlayedDay: 10, distribution: { '3': 1 } });
  s = L.recordResult(s, 11, 7);   assert.equal(s.currentStreak, 2); assert.equal(s.distribution['7'], 1);
  assert.equal(L.recordResult(s, 11, 2), s);              // idempotente no mesmo dia
  s = L.recordResult(s, 13, null); assert.equal(s.currentStreak, 0); assert.equal(s.maxStreak, 2); assert.equal(s.played, 3);
  s = L.recordResult(s, 14, 4);   s = L.recordResult(s, 16, 4); assert.equal(s.currentStreak, 1);
  assert.equal(L.displayedStreak(s, 17), 1); assert.equal(L.displayedStreak(s, 18), 0);
});
test('recordResult não altera a entrada', () => {
  const s0 = L.emptyStats();
  const s1 = L.recordResult(s0, 1, 2);
  assert.deepEqual(s0, L.emptyStats());
  assert.notEqual(s1.distribution, s0.distribution);
});
test('syncStats: perder → anúncio → ganhar conta 1 jogo e 1 vitória', () => {
  let state = { ...L.newGameState(5), status: 'lost', guesses: Array(6).fill('termo') };
  let r = L.syncStats(state, L.emptyStats());
  assert.equal(r.stats.played, 1); assert.equal(r.stats.wins, 0);
  r = L.syncStats({ ...r.state, status: 'playing', adRetriesUsed: 1 }, r.stats);
  assert.equal(r.stats.played, 0);
  r = L.syncStats({ ...r.state, status: 'won', guesses: Array(7).fill('termo') }, r.stats);
  assert.equal(r.stats.played, 1); assert.equal(r.stats.wins, 1); assert.equal(r.stats.distribution['7'], 1);
  assert.equal(L.syncStats(r.state, r.stats).stats, r.stats);
});
test('syncStats não muda partida em andamento', () => {
  const state = L.newGameState(2); const stats = L.emptyStats();
  const r = L.syncStats(state, stats);
  assert.equal(r.state, state); assert.equal(r.stats, stats);
});
test('storage corrompido, ausente ou que lança erro', () => {
  const bad = { getItem: () => '{oops', setItem() {} };
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepEqual(L.loadStats(bad), L.emptyStats());
  assert.deepEqual(L.loadState(boom, 3), L.newGameState(3));
  assert.doesNotThrow(() => L.saveStats(boom, L.emptyStats()));
  assert.deepEqual(L.loadStats(null), L.emptyStats());
  assert.deepEqual(L.loadState(undefined, 3), L.newGameState(3));
  assert.doesNotThrow(() => L.saveState(null, L.newGameState(3)));
});
test('load valida formato dos dados', () => {
  const mk = v => ({ getItem: () => JSON.stringify(v), setItem() {} });
  assert.deepEqual(L.loadStats(mk([1])), L.emptyStats());
  assert.deepEqual(L.loadStats(mk({ played: 4, distribution: 5 })), { ...L.emptyStats(), played: 4 });
  assert.deepEqual(L.loadState(mk({ day: 3, guesses: 'x', status: 'playing' }), 3), L.newGameState(3));
  assert.deepEqual(L.loadState(mk({ day: 3, guesses: [], status: 'weird' }), 3), L.newGameState(3));
  assert.deepEqual(L.loadState(mk(null), 3), L.newGameState(3));
});
test('loadState restaura hoje e descarta ontem', () => {
  const mem = {}; const st = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  const s = { ...L.newGameState(3), guesses: ['termo'] };
  L.saveState(st, s);
  assert.deepEqual(L.loadState(st, 3), s);
  assert.deepEqual(L.loadState(st, 4), L.newGameState(4));
  L.saveStats(st, L.recordResult(L.emptyStats(), 3, 2));
  assert.equal(L.loadStats(st).wins, 1);
  assert.ok('luna-termo:state' in mem && 'luna-termo:stats' in mem);
});

test('dictionaryFor: a grafia da resposta vence a forma mais frequente', () => {
  const L = loadLogic();
  const cfg = L.TERMO_CONFIG;
  const plain = L.buildDictionary(['louca', 'louça']);
  assert.equal(L.submitGuess(L.newGameState(0), 'louca', plain, 'louça', cfg).state.guesses[0], 'louca');
  const dict = L.dictionaryFor(['louca', 'louça'], 'louça');
  const r = L.submitGuess(L.newGameState(0), 'louca', dict, 'louça', cfg);
  assert.deepEqual(r.state.guesses, ['louça']);
  assert.equal(r.state.status, 'won');
  assert.equal(L.dictionaryFor(['louca'], 'louça').get('louca'), 'louça');
});

test('acertar na última linha permitida resulta em won, não lost', () => {
  const L = loadLogic();
  const cfg = L.TERMO_CONFIG;
  const dict = L.buildDictionary(['termo', 'mundo', 'livro', 'nunca', 'tempo', 'coisa', 'saúde']);
  let s = L.newGameState(0);
  for (const w of ['termo', 'mundo', 'livro', 'nunca', 'tempo']) s = L.submitGuess(s, w, dict, 'saúde', cfg).state;
  assert.equal(s.status, 'playing');
  s = L.submitGuess(s, 'saude', dict, 'saúde', cfg).state;
  assert.equal(s.status, 'won');
  assert.equal(s.guesses.length, 6);
});

test('historyEntry: vitória, derrota e singular', () => {
  const L = loadLogic();
  const state = { ...L.newGameState(355), guesses: ['termo', 'mundo', 'livro', 'nunca'], status: 'won' };
  assert.deepEqual(L.historyEntry(state), { id: 'dia-355', level: 'Padrão', result: 'Venceu', detail: '4 tentativas' });
  assert.deepEqual(L.historyEntry({ ...state, guesses: ['termo'] }), { id: 'dia-355', level: 'Padrão', result: 'Venceu', detail: '1 tentativa' });
  assert.deepEqual(L.historyEntry({ ...state, status: 'lost' }), { id: 'dia-355', level: 'Padrão', result: 'Perdeu', detail: '4 tentativas' });
});

test('recordRows: sem partidas e com estatística', () => {
  const L = loadLogic();
  assert.deepEqual(L.recordRows(L.emptyStats(), 10), [
    ['Vitórias', '—'], ['Sequência atual', '0'], ['Maior sequência', '0'], ['Melhor resultado', '—']
  ]);
  const stats = { ...L.emptyStats(), played: 20, wins: 12, currentStreak: 4, maxStreak: 7, lastWinDay: 10, distribution: { 5: 8, 3: 4 } };
  assert.deepEqual(L.recordRows(stats, 11), [
    ['Vitórias', '12 de 20'], ['Sequência atual', '4'], ['Maior sequência', '7'], ['Melhor resultado', '3 tentativas']
  ]);
  assert.deepEqual(L.recordRows(stats, 12)[1], ['Sequência atual', '0']);
  assert.deepEqual(L.recordRows({ ...stats, distribution: { 1: 1 } }, 11)[3], ['Melhor resultado', '1 tentativa']);
});
