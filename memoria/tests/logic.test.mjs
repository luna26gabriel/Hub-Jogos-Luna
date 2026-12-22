import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
const cfg = L.MEMORIA_CONFIG;
const fixed = s => ({ ...s, cards: ['A', 'B', 'A', 'B'].map(symbol => ({ symbol, matched: false })) });
const base = (players = 1) => fixed(L.newGame('facil', players, L.mulberry32(1), cfg));

test('config e símbolos', () => {
  assert.deepEqual(L.MEMORIA_CONFIG.levels.dificil, { rows: 4, cols: 6 });
  assert.equal(new Set(L.SYMBOLS).size, 12);
});
test('makeDeck: cada símbolo exatamente 2 vezes, para todo nível', () => {
  for (const { rows, cols } of Object.values(L.MEMORIA_CONFIG.levels)) {
    const deck = L.makeDeck(rows * cols / 2, L.mulberry32(rows * cols));
    assert.equal(deck.length, rows * cols);
    const count = {}; for (const s of deck) count[s] = (count[s] || 0) + 1;
    assert.ok(Object.values(count).every(n => n === 2));
  }
  assert.throws(() => L.makeDeck(13, L.mulberry32(1)));
});
test('shuffle determinístico e sem alterar a entrada', () => {
  const a = [1, 2, 3, 4, 5];
  assert.deepEqual(L.shuffle(a, L.mulberry32(9)), L.shuffle(a, L.mulberry32(9)));
  assert.deepEqual(a, [1, 2, 3, 4, 5]);
});
test('cronômetro começa na primeira carta', () => {
  const s0 = base(); assert.equal(s0.startedAt, null);
  assert.equal(L.flip(s0, 0, 5000).state.startedAt, 5000);
});
test('mesma carta duas vezes não conta jogada', () => {
  const s = L.flip(base(), 0, 0).state;
  const r = L.flip(s, 0, 10); assert.equal(r.event, 'ignored'); assert.equal(r.state.moves, 0);
});
test('par diferente bloqueia a 3ª carta até hideMismatch', () => {
  let s = L.flip(L.flip(base(), 0, 0).state, 1, 0).state;
  assert.equal(s.moves, 1); assert.deepEqual(s.open, [0, 1]);
  assert.equal(L.flip(s, 2, 0).event, 'ignored');
  s = L.hideMismatch(s); assert.deepEqual(s.open, []);
  assert.equal(L.hideMismatch(s), s);
});
test('par igual fica encontrado; carta encontrada é ignorada; vitória para o tempo', () => {
  let r = L.flip(L.flip(base(), 0, 1000).state, 2, 2000);
  assert.equal(r.event, 'match'); assert.ok(r.state.cards[0].matched);
  assert.equal(L.flip(r.state, 0, 2500).event, 'ignored');
  r = L.flip(L.flip(r.state, 1, 3000).state, 3, 4000);
  assert.equal(r.event, 'won'); assert.equal(r.state.moves, 2);
  assert.equal(L.elapsedSeconds(r.state, 99999), 3);
});
test('2 jogadores: acerto mantém a vez, erro passa a vez', () => {
  let s = L.flip(L.flip(base(2), 0, 0).state, 2, 0).state;
  assert.equal(s.current, 0); assert.deepEqual(s.scores, [1, 0]);
  s = L.hideMismatch(L.flip(L.flip(s, 1, 0).state, 1, 0).state);
  assert.equal(s.current, 0);
  const miss = L.hideMismatch(L.flip(L.flip(base(2), 0, 0).state, 1, 0).state);
  assert.equal(miss.current, 1);
  assert.equal(L.winnerOf({ ...miss, scores: [3, 3] }), 'draw');
  assert.equal(L.winnerOf({ ...miss, scores: [4, 3] }), 0);
});
test('estrelas com 6 pares', () => {
  assert.equal(L.starsFor(9, 6), 3); assert.equal(L.starsFor(10, 6), 2);
  assert.equal(L.starsFor(15, 6), 2); assert.equal(L.starsFor(16, 6), 1);
});
test('recordes', () => {
  const r = L.updateBest({}, 'facil', 10, 40); assert.ok(r.isNew);
  assert.ok(!L.updateBest(r.best, 'facil', 11, 5).isNew);
  assert.ok(L.updateBest(r.best, 'facil', 10, 39).isNew);
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepEqual(L.loadBest(boom), {}); assert.doesNotThrow(() => L.saveBest(boom, {}));
  assert.equal(L.loadLevel(boom), 'facil'); assert.equal(L.loadPlayers(boom), 1);
});
test('formatTime', () => { assert.equal(L.formatTime(7), '0:07'); assert.equal(L.formatTime(750), '12:30'); assert.equal(L.formatTime(3723), '1:02:03'); });
test('historyEntry: 1 jogador, 2 jogadores e empate', () => {
  const solo = { level: 'medio', players: 1, moves: 14, seconds: 65, scores: [8, 0], winner: 0 };
  assert.deepEqual(L.historyEntry(solo), { level: 'Médio', result: 'Venceu', detail: '14 jogadas · 1:05' });
  const duo = { level: 'medio', players: 2, moves: 20, seconds: 90, scores: [5, 3], winner: 0 };
  assert.deepEqual(L.historyEntry(duo), { level: 'Médio · 2 jogadores', result: 'Jogador 1 venceu', detail: '5 × 3' });
  assert.deepEqual(L.historyEntry({ ...duo, level: 'facil', scores: [2, 4], winner: 1 }), { level: 'Fácil · 2 jogadores', result: 'Jogador 2 venceu', detail: '2 × 4' });
  assert.deepEqual(L.historyEntry({ ...duo, level: 'dificil', scores: [6, 6], winner: 'draw' }), { level: 'Difícil · 2 jogadores', result: 'Empate', detail: '6 × 6' });
});
test('recordRows: vazio e com recorde', () => {
  assert.deepEqual(L.recordRows({}), [['Fácil', '—'], ['Médio', '—'], ['Difícil', '—']]);
  assert.deepEqual(L.recordRows({ medio: { moves: 14, seconds: 65 } }), [['Fácil', '—'], ['Médio', '14 jogadas em 1:05'], ['Difícil', '—']]);
});
