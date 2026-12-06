import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const { THEMES, BLOCKLIST, normalizeWord } = loadLogic();
const N = w => normalizeWord(w);
test('normalizeWord', () => assert.equal(normalizeWord('Maçã'), 'MACA'));
test('8 temas com 30+ palavras válidas', () => {
  assert.equal(THEMES.length, 8);
  for (const t of THEMES) {
    assert.ok(t.words.length >= 30, t.name);
    for (const w of t.words) { assert.match(N(w), /^[A-Z]{3,15}$/, w); assert.notEqual(N(w), [...N(w)].reverse().join(''), w); }
    assert.equal(new Set(t.words.map(N)).size, t.words.length, t.name);
    assert.ok(t.words.filter(w => N(w).length <= 5).length >= 8, t.name);
    assert.ok(t.words.filter(w => N(w).length >= 4).length >= 16, t.name);
    assert.ok(t.words.filter(w => N(w).length >= 10).length >= 4, t.name);
  }
});
test('lista de bloqueio normalizada e sem conflito com os temas', () => {
  assert.ok(BLOCKLIST.length >= 30);
  for (const b of BLOCKLIST) assert.match(b, /^[A-Z]{3,}$/);
  for (const w of THEMES.flatMap(t => t.words)) for (const b of BLOCKLIST) assert.ok(!N(w).includes(b), `${w} contém ${b}`);
});
