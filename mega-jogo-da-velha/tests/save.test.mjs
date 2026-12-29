import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
function mem(init = {}) {
  const data = { ...init };
  return { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}
const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };

test('hasProgress: partida salva com jogada', () => {
  const state = L.newGame('X');
  assert.equal(L.hasProgress(null), false);
  assert.equal(L.hasProgress({ state }), false);
  assert.equal(L.hasProgress({ state: L.play(state, 0, 0) }), true);
});
