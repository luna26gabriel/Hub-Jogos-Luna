import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
function mem(init = {}) {
  const data = { ...init };
  return { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}
const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };

test('hasProgress: há palpite hoje, no tipo, e não terminou', () => {
  const st = mem();
  assert.equal(L.hasProgress(L.loadState(st, 10, 'padrao')), false);
  L.saveState(st, { ...L.newGameState(10), guesses: ['jeito'] }, 'padrao');
  assert.equal(L.hasProgress(L.loadState(st, 10, 'padrao')), true);
  assert.equal(L.hasProgress(L.loadState(st, 11, 'padrao')), false);
  assert.equal(L.hasProgress({ ...L.newGameState(10), guesses: ['jeito'], status: 'won' }), false);
});
