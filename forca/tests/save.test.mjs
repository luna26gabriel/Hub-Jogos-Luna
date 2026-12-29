import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
function mem(init = {}) {
  const data = { ...init };
  return { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}
const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };

test('hasProgress: só partida em andamento com jogada', () => {
  const g = L.newGame({ word: 'GATO', category: 'Animais' });
  assert.equal(L.hasProgress(null), false);
  assert.equal(L.hasProgress(g), false);
  assert.equal(L.hasProgress({ ...g, guessed: ['A'] }), true);
  assert.equal(L.hasProgress({ ...g, errors: 1 }), true);
  assert.equal(L.hasProgress({ ...g, guessed: ['A'], status: 'won' }), false);
});
