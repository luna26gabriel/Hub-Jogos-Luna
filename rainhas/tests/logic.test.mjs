import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const G = loadLogic();
const start = (level = 'facil', seed = 3) => G.newGame(level, G.mulberry32(seed), 'p1');
const sizeOf = s => Math.sqrt(s.regions.length);
const queens = s => G.solve(s.regions).map((c, r) => r * sizeOf(s) + c);
const wrong = s => [...s.cells].findIndex((c, i) => c === '.' && !queens(s).includes(i));
function memory(init = {}) {
  const data = { ...init };
  return { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, data };
}

test('partida nova: vazia, 3 vidas, 3 dicas', () => {
  const s = start('medio');
  assert.equal(s.cells, '.'.repeat(64));
  assert.deepEqual([s.lives, s.hints, s.moves, s.elapsed, s.status, s.id], [3, 3, 0, 0, 'playing', 'p1']);
});

test('toggleMark marca e tira; desfazer volta', () => {
  const s = start();
  const a = G.toggleMark(s, 4);
  assert.equal(a.cells[4], 'x');
  assert.equal(G.toggleMark(a, 4).cells[4], '.');
  assert.equal(G.undo(a).cells[4], '.');
  assert.equal(G.undo(G.toggleMark(a, 4)).cells[4], 'x');
  assert.equal(G.undo(s), s);
});

test('arrastar só marca, e desfaz o traço inteiro de uma vez', () => {
  let s = G.toggleMark(start(), 1);
  s = G.markCells(s, [0, 1, 2]);
  s = G.markCells(s, [3], true);
  assert.equal(s.cells.slice(0, 4), 'xxxx');
  assert.equal(G.undo(s).cells.slice(0, 4), '.x..');
  assert.equal(G.markCells(s, [1, 2]), s, 'nada a marcar');
});

test('rainha certa fica fixa; ✕ automático marca linha, coluna, vizinhas e região', () => {
  const s = start();
  const n = sizeOf(s), i = queens(s)[0];
  const plain = G.placeQueen(s, i, false);
  assert.equal(plain.cells[i], 'c');
  assert.equal(plain.cells.replace('c', '.'), '.'.repeat(n * n));
  assert.equal(G.toggleMark(plain, i), plain);
  assert.equal(G.placeQueen(plain, i, false), plain);
  const auto = G.placeQueen(s, i, true);
  for (let j = 0; j < n * n; j++) {
    const dr = Math.abs(Math.floor(i / n) - Math.floor(j / n)), dc = Math.abs(i % n - j % n);
    const hit = dr === 0 || dc === 0 || (dr <= 1 && dc <= 1) || s.regions[i] === s.regions[j];
    assert.equal(auto.cells[j], j === i ? 'c' : hit ? 'x' : '.', 'casa ' + j);
  }
});

test('rainha colocada sobre um ✕ também vale', () => {
  const s = start();
  const i = queens(s)[2];
  assert.equal(G.placeQueen(G.toggleMark(s, i), i, false).cells[i], 'c');
});

test('rainha errada custa uma vida e vira ✕ fixo; três erros perdem', () => {
  let s = start();
  const i = wrong(s);
  s = G.placeQueen(s, i, false);
  assert.deepEqual([s.cells[i], s.lives, s.status], ['w', 2, 'playing']);
  assert.equal(G.placeQueen(s, i, false), s);
  assert.equal(G.toggleMark(s, i), s);
  s = G.placeQueen(s, wrong(s), false);
  s = G.placeQueen(s, wrong(s), false);
  assert.deepEqual([s.lives, s.status], [0, 'lost']);
  assert.equal(G.toggleMark(s, wrong(s)), s);
  assert.equal(G.hint(s, false), s);
  assert.equal(G.isWon(s), false);
});

test('desfazer não mexe em rainha nem devolve vida', () => {
  let s = start();
  const i = queens(s)[0];
  s = G.placeQueen(G.toggleMark(s, i), i, false);
  assert.equal(G.undo(s).cells[i], 'c');
});

test('todas as rainhas certas vencem', () => {
  let s = start('dificil');
  for (const i of queens(s)) s = G.placeQueen(s, i, true);
  assert.equal(s.status, 'won');
  assert.equal(G.isWon(s), true);
});

test('dica coloca uma rainha certa, soma 30 s e acaba depois de 3', () => {
  let s = start('medio');
  for (let k = 1; k <= 3; k++) {
    s = G.hint(s, false);
    assert.deepEqual([[...s.cells].filter(c => c === 'c').length, s.hints, s.elapsed], [k, 3 - k, 30000 * k]);
  }
  assert.ok([...s.cells].every((c, i) => c !== 'c' || queens(s).includes(i)));
  assert.equal(G.hint(s, false), s);
});

test('salvar e carregar devolve a mesma partida', () => {
  const store = memory();
  let s = G.toggleMark(start('medio'), 5);
  s = G.placeQueen(G.placeQueen(s, queens(s)[1], true), wrong(s), true);
  s = { ...s, elapsed: 12345 };
  G.saveGame(store, s);
  assert.deepEqual(G.loadGame(store), s);
});

test('sem jogada, terminada ou corrompida não é retomada', () => {
  const key = 'luna-rainhas:game';
  const s = start();
  const playing = G.toggleMark(s, 0);
  let won = s;
  for (const i of queens(s)) won = G.placeQueen(won, i, false);
  const bad = [
    s, won,
    { ...playing, level: 'medio' }, { ...playing, regions: '0'.repeat(36) }, { ...playing, cells: 'x' },
    { ...playing, lives: 2 }, { ...playing, hints: 9 }, { ...playing, elapsed: -1 }, { ...playing, moves: 'a' },
    { ...playing, cells: playing.cells.slice(0, wrong(playing)) + 'c' + playing.cells.slice(wrong(playing) + 1) },
    { ...playing, id: '' }, { ...playing, undo: [['z', [1]]] }, { ...playing, undo: null }
  ];
  for (const state of bad) assert.equal(G.loadGame(memory({ [key]: JSON.stringify(state) })), null, JSON.stringify(state));
  for (const text of ['{', 'null', '[]', '""']) assert.equal(G.loadGame(memory({ [key]: text })), null);
  const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.equal(G.loadGame(broken), null);
  G.saveGame(broken, playing);
});

test('histórico: nível, resultado, tempo e vidas', () => {
  const s = { ...start('medio'), status: 'won', lives: 2, elapsed: 200400 };
  assert.deepEqual(G.historyEntry(s), { id: 'p1', level: 'Médio', result: 'Venceu', detail: '3:20 · 2 vidas' });
  assert.equal(G.historyEntry({ ...s, lives: 1 }).detail, '3:20 · 1 vida');
  assert.deepEqual(G.historyEntry({ ...s, status: 'lost', lives: 0 }).result, 'Perdeu');
});

test('recordes: melhor tempo por nível, só de vitória', () => {
  const store = memory();
  const empty = G.loadRecords(store);
  assert.deepEqual(G.recordRows(empty), [['Fácil', '—'], ['Médio', '—'], ['Difícil', '—']]);
  const won = { ...start(), status: 'won', elapsed: 65000 };
  let r = G.addRecord(empty, won);
  r = G.addRecord(r, { ...won, elapsed: 90000 });
  r = G.addRecord(r, { ...won, status: 'lost', elapsed: 1000 });
  G.saveRecords(store, r);
  assert.deepEqual(G.recordRows(G.loadRecords(store))[0], ['Fácil', '1:05']);
  assert.deepEqual(G.loadRecords(memory({ 'luna-rainhas:records': '{"facil":-3}' })), {});
});

test('nível e ✕ automático salvos; automático começa ligado só no Fácil', () => {
  const store = memory();
  assert.equal(G.loadLevel(store), 'facil');
  assert.deepEqual(['facil', 'medio', 'dificil'].map(l => G.loadAuto(store, l)), [true, false, false]);
  G.saveLevel(store, 'dificil');
  G.saveAuto(store, 'facil', false);
  G.saveAuto(store, 'medio', true);
  assert.equal(G.loadLevel(store), 'dificil');
  assert.deepEqual(['facil', 'medio', 'dificil'].map(l => G.loadAuto(store, l)), [false, true, false]);
});

test('formatTime', () => {
  assert.deepEqual([7, 750, 3723].map(G.formatTime), ['0:07', '12:30', '1:02:03']);
});
