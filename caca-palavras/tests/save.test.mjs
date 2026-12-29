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
  const s = L.newGameState('medio', L.generatePuzzle(L.THEMES, 'medio', L.mulberry32(2), L.CACA_CONFIG, L.BLOCKLIST));
  return { ...L.selectCells(s, L.placementCells(s.placements[0])).state, elapsed: 42 };
}
test('ida e volta da partida em andamento', () => {
  const st = mem();
  const s = started();
  L.saveGame(st, s);
  assert.deepEqual(L.loadGame(st), s);
});
test('sem palavra encontrada ou terminada não conta', () => {
  const st = mem();
  L.saveGame(st, started());
  L.saveGame(st, { ...started(), found: [] });
  assert.equal(L.loadGame(st), null);
  L.saveGame(st, started());
  L.saveGame(st, { ...started(), status: 'won' });
  assert.equal(L.loadGame(st), null);
});
test('grade ou posições inconsistentes são recusadas', () => {
  const s = started();
  for (const patch of [{ grid: s.grid.slice(1) }, { found: [99] }, { found: [0, 0] }, { placements: [] }, { level: 'x' }, { elapsed: 'a' },
    { placements: s.placements.map(p => ({ ...p, r: 50 })) }]) {
    assert.equal(L.loadGame(mem({ 'luna-caca-palavras:game': JSON.stringify({ ...s, ...patch }) })), null, JSON.stringify(patch).slice(0, 60));
  }
});

test('salvo inválido ou storage quebrado não vira partida', () => {
  for (const text of ['{', 'null', '[]', '{}', '"x"', '42']) {
    const st = mem({ 'luna-caca-palavras:game': text });
    assert.equal(L.loadGame(st), null, text);
  }
  assert.equal(L.loadGame(boom), null);
});
