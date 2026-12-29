import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
function mem(init = {}) {
  const data = { ...init };
  return { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}
const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };

test('hasProgress: jogada, anotação, dica ou erro; só em andamento', () => {
  const s = { status: 'playing', history: [], hinted: [], errors: 0 };
  assert.equal(L.hasProgress(null), false);
  assert.equal(L.hasProgress(s), false);
  assert.equal(L.hasProgress({ ...s, history: [[]] }), true);
  assert.equal(L.hasProgress({ ...s, hinted: [3] }), true);
  assert.equal(L.hasProgress({ ...s, errors: 1 }), true);
  assert.equal(L.hasProgress({ ...s, history: [[]], status: 'won' }), false);
});
