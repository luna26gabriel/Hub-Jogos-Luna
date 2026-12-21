import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const { WORDS, FORCA_CONFIG } = loadLogic();
test('config', () => assert.deepEqual(FORCA_CONFIG, { maxErrors: 6, guessPenalty: 2, hintCost: 1, recentSize: 30, ads: { enabled: false, maxPerGame: 1, errorsPerAd: 1 } }));
test('10 categorias com 20+ palavras', () => {
  assert.equal(WORDS.length, 10);
  for (const c of WORDS) { assert.ok(c.category.length > 0); assert.ok(c.words.length >= 20, c.category); }
});
test('formato das palavras', () => {
  for (const w of WORDS.flatMap(c => c.words)) {
    assert.match(w, /^[A-ZÁÂÃÀÉÊÍÓÔÕÚÇ]+([ -][A-ZÁÂÃÀÉÊÍÓÔÕÚÇ]+)*$/, w);
    assert.ok(w.length >= 4 && w.length <= 16, w);
  }
});
test('sem repetição e com 8+ compostas', () => {
  const all = WORDS.flatMap(c => c.words);
  assert.equal(new Set(all).size, all.length);
  assert.ok(all.filter(w => /[ -]/.test(w)).length >= 8);
});
