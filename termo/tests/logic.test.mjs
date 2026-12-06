import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

test('termo-logic carrega e expõe TERMO_CONFIG', () => {
  const L = loadLogic();
  assert.deepEqual(L.TERMO_CONFIG, { wordLength: 5, maxAttempts: 6, epoch: '2026-01-01', ads: { maxPerGame: 1, rowsPerAd: 1 } });
});

test('valores do termo-logic são do realm do teste', () => {
  const L = loadLogic();
  assert.equal(Object.getPrototypeOf(L.TERMO_CONFIG), Object.prototype);
});
