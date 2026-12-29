import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
function mem(init = {}) {
  const data = { ...init };
  return { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}
const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };

function started() {
  const puzzle = L.generatePuzzle('facil', L.mulberry32(3), L.CONECTE_CONFIG);
  let s = L.newGameState('facil', puzzle);
  s = L.startDrag(s, puzzle.solution[0][0]);
  s = L.extendDrag(s, puzzle.solution[0][1]);
  return { ...s, elapsed: 12 };
}
test('ida e volta sem arrasto pendurado', () => {
  const st = mem();
  const s = started();
  assert.equal(s.drawing, 0);
  L.saveGame(st, s);
  assert.deepEqual(L.loadGame(st), { ...s, drawing: null });
});
test('só tocar num ponto ou terminar não conta', () => {
  const st = mem();
  const s = started();
  L.saveGame(st, s);
  L.saveGame(st, L.startDrag(L.resetPaths({ ...s, redraws: 0 }), s.dots[0][0]));
  assert.notEqual(L.loadGame(st), null, 'limpar tudo é jogada');
  L.saveGame(st, L.startDrag(L.newGameState('facil', s), s.dots[0][0]));
  assert.equal(L.loadGame(st), null);
  L.saveGame(st, s);
  L.saveGame(st, { ...s, status: 'won' });
  assert.equal(L.loadGame(st), null);
});
test('caminhos inconsistentes são recusados', () => {
  const s = started();
  const empty = s.paths.map(() => []);
  const withFirst = p => [p].concat(empty.slice(1));
  for (const patch of [{ size: 4 }, { level: 'x' }, { paths: empty.slice(1) }, { paths: withFirst([999]) },
    { paths: withFirst([s.paths[0][1], s.paths[0][0]]) }, { paths: withFirst([s.dots[1][0]]) }, { dots: [[0, 0]] }, { elapsed: -1 }]) {
    assert.equal(L.loadGame(mem({ 'luna-conecte-os-pontos:game': JSON.stringify({ ...s, ...patch }) })), null, JSON.stringify(patch));
  }
});

test('salvo inválido ou storage quebrado não vira partida', () => {
  for (const text of ['{', 'null', '[]', '{}', '"x"', '42']) {
    const st = mem({ 'luna-conecte-os-pontos:game': text });
    assert.equal(L.loadGame(st), null, text);
  }
  assert.equal(L.loadGame(boom), null);
});
