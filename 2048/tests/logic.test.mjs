import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
const mem = (init = {}) => {
  const d = { ...init };
  return { d, getItem: k => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); } };
};
const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
// Linhas de 4 números, completando o tabuleiro 4×4 com vazio.
const grid = (...rows) => [...rows.flat(), ...Array(16).fill(0)].slice(0, 16);
const st = (g, extra = {}) => ({ size: 4, grid: g, score: 0, moves: 1, status: 'playing', prev: null, id: 'a', ...extra });
// Sem jogada possível depois que o buraco da primeira linha receber a peça nova.
const almostFull = grid([0, 8, 16, 32], [64, 128, 256, 512], [8, 16, 32, 64], [128, 256, 512, 1024]);

test('slide: cada peça junta uma vez por jogada', () => {
  const r = L.slide(grid([2, 2, 2, 2], [4, 4, 8, 0], [2, 0, 0, 2], [8, 0, 0, 0]), 4, 'left');
  assert.deepEqual(r.grid, grid([4, 4, 0, 0], [8, 8, 0, 0], [4, 0, 0, 0], [8, 0, 0, 0]));
  assert.equal(r.gained, 4 + 4 + 8 + 4);
  assert.equal(r.moved, true);
});
test('slide: três iguais juntam do lado para onde se desliza', () => {
  assert.deepEqual(L.slide(grid([2, 2, 2, 0]), 4, 'left').grid.slice(0, 4), [4, 2, 0, 0]);
  assert.deepEqual(L.slide(grid([2, 2, 2, 0]), 4, 'right').grid.slice(0, 4), [0, 0, 2, 4]);
});
test('slide: para cima e para baixo', () => {
  const g = grid([2, 0, 0, 0], [2, 0, 0, 0], [4, 0, 0, 0]);
  assert.deepEqual(L.slide(g, 4, 'up').grid, grid([4, 0, 0, 0], [4, 0, 0, 0]));
  assert.deepEqual(L.slide(g, 4, 'down').grid, grid([0, 0, 0, 0], [0, 0, 0, 0], [4, 0, 0, 0], [4, 0, 0, 0]));
});
test('slide: movimentos de cada peça para a animação', () => {
  const r = L.slide(grid([0, 2, 0, 2]), 4, 'left');
  assert.deepEqual(r.moves, [{ from: 1, to: 0, value: 2, merged: false }, { from: 3, to: 0, value: 2, merged: true }]);
});
test('slide 5×5', () => {
  const g = Array(25).fill(0); g[0] = 2; g[4] = 2;
  const r = L.slide(g, 5, 'right');
  assert.equal(r.grid[4], 4);
  assert.equal(r.gained, 4);
});
test('newGame: duas peças, 2 ou 4', () => {
  for (const size of [4, 5]) {
    const s = L.newGame(size, L.mulberry32(size));
    assert.equal(s.grid.length, size * size);
    const tiles = s.grid.filter(Boolean);
    assert.equal(tiles.length, 2);
    assert.ok(tiles.every(v => v === 2 || v === 4));
    assert.deepEqual([s.score, s.moves, s.status, s.prev], [0, 0, 'playing', null]);
  }
});
test('peça nova: 2 em 90%, 4 em 10%', () => {
  const next = v => L.move(st(grid([0, 2])), 'left', () => v).grid.filter(Boolean).sort();
  assert.deepEqual(next(0.89), [2, 2]);
  assert.deepEqual(next(0.95), [2, 4]);
});
test('move: sem mudança devolve o mesmo estado e não nasce peça', () => {
  const s = st(grid([2, 4]));
  assert.equal(L.move(s, 'left', Math.random), s);
  assert.equal(L.move(s, 'up', Math.random), s);
});
test('move: pontos, jogadas e anterior', () => {
  const s = st(grid([2, 2]), { score: 10 });
  const n = L.move(s, 'left', L.mulberry32(1));
  assert.equal(n.score, 14);
  assert.equal(n.moves, 2);
  assert.equal(n.id, 'a');
  assert.deepEqual(n.prev, { grid: s.grid, score: 10 });
  assert.equal(n.grid.filter(Boolean).length, 2);
});
test('canMove', () => {
  assert.equal(L.canMove(grid([2]), 4), true);
  const full = grid([2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]);
  assert.equal(L.canMove(full, 4), false);
  assert.equal(L.canMove(full.with(15, 4), 4), true);
});
test('fim de jogo: não aceita jogada nem desfazer', () => {
  const s = L.move(st(grid([8, 0, 16, 32], ...[almostFull.slice(4)])), 'left', () => 0);
  assert.equal(s.status, 'over');
  assert.equal(L.move(s, 'right', Math.random), s);
  assert.equal(L.undo(s), s);
});
test('undo: volta uma jogada, só uma', () => {
  const s = st(grid([2, 2]), { score: 6 });
  const n = L.move(s, 'left', L.mulberry32(2));
  const u = L.undo(n);
  assert.deepEqual(u.grid, s.grid);
  assert.equal(u.score, 6);
  assert.equal(u.prev, null);
  assert.equal(u.moves, n.moves);
  assert.equal(L.undo(u), u);
});
test('2048: anuncia a vitória uma vez, sem desfazer a jogada vencedora', () => {
  const won = L.move(st(grid([1024, 1024])), 'left', L.mulberry32(3));
  assert.equal(won.status, 'won');
  assert.equal(won.prev, null);
  assert.equal(L.undo(won), won);
  assert.equal(L.move(won, 'right', Math.random), won);
  const on = L.keepPlaying(won);
  assert.equal(on.status, 'playing');
  const after = L.move(on, 'down', L.mulberry32(4));
  assert.equal(after.status, 'playing');
  assert.ok(L.maxTile(L.undo(after).grid) >= 2048);
  const again = L.move(st(grid([2048, 1024, 1024])), 'left', L.mulberry32(5));
  assert.equal(again.status, 'playing');
});
test('2048 na última casa: fim de jogo, contado como vitória', () => {
  const g = grid([1024, 1024, 16, 32], [64, 128, 256, 512], [8, 16, 32, 64], [128, 256, 512, 1024]);
  const s = L.move(st(g), 'left', () => 0);
  assert.equal(s.status, 'over');
  assert.equal(L.historyEntry(s).result, 'Venceu');
});
test('salvar e retomar', () => {
  const storage = mem();
  const s = L.move(st(grid([2, 2])), 'left', L.mulberry32(6));
  L.saveGame(storage, s);
  assert.ok('luna-2048:game' in storage.d);
  assert.deepEqual(L.loadGame(storage), s);
  const won = L.move(st(grid([1024, 1024])), 'left', L.mulberry32(3));
  L.saveGame(storage, won);
  assert.deepEqual(L.loadGame(storage), won);
});
test('loadGame: sem jogada, terminada ou inválida não conta', () => {
  const load = s => L.loadGame(mem({ 'luna-2048:game': typeof s === 'string' ? s : JSON.stringify(s) }));
  const ok = st(grid([2, 4]));
  assert.ok(load(ok));
  const bad = [
    'x{', 'null', '[]', '{}', { ...ok, moves: 0 }, { ...ok, status: 'over' }, { ...ok, size: 6 }, { ...ok, grid: [2, 4] },
    { ...ok, grid: grid([3]) }, { ...ok, grid: grid([-2]) }, { ...ok, grid: grid([]) }, { ...ok, grid: grid(['2']) },
    { ...ok, score: -1 }, { ...ok, score: '4' }, { ...ok, id: '' }, { ...ok, status: 'won' }, { ...ok, prev: {} },
    { ...ok, prev: { grid: grid([3]), score: 0 } }, { ...ok, grid: grid([2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]) },
  ];
  for (const b of bad) assert.equal(load(b), null, JSON.stringify(b));
  assert.equal(L.loadGame(mem()), null);
  assert.equal(L.loadGame(broken), null);
  L.saveGame(broken, ok);
});
test('tipo escolhido', () => {
  const storage = mem();
  assert.equal(L.loadSize(storage), 4);
  L.saveSize(storage, 5);
  assert.equal(storage.d['luna-2048:level'], '5');
  assert.equal(L.loadSize(storage), 5);
  assert.equal(L.loadSize(mem({ 'luna-2048:level': '9' })), 4);
  assert.equal(L.loadSize(broken), 4);
});
test('recordes: pontos e maior peça por tipo, nunca diminuem', () => {
  let r = L.updateRecords(L.emptyRecords(), st(grid([64, 8]), { score: 500 }));
  r = L.updateRecords(r, st(grid([2]), { score: 4 }));
  assert.deepEqual(r['4'], { score: 500, tile: 64 });
  assert.deepEqual(r['5'], { score: 0, tile: 0 });
  assert.deepEqual(L.recordRows(r), [['Pontos 4×4', '500'], ['Peça 4×4', '64'], ['Pontos 5×5', '—'], ['Peça 5×5', '—']]);
  const storage = mem();
  L.saveRecords(storage, r);
  assert.deepEqual(L.loadRecords(storage), r);
  assert.deepEqual(L.loadRecords(mem({ 'luna-2048:records': '{"4":{"score":-1,"tile":"x"}}' })), L.emptyRecords());
  assert.deepEqual(L.loadRecords(broken), L.emptyRecords());
});
test('histórico', () => {
  assert.deepEqual(L.historyEntry(st(grid([1024, 8]), { score: 12340, status: 'over' })),
    { id: 'a', level: '4×4', result: 'Fim de jogo', detail: '12340 pontos · peça 1024' });
  assert.equal(L.historyEntry(st(grid([2048]), { status: 'won' })).result, 'Venceu');
});
