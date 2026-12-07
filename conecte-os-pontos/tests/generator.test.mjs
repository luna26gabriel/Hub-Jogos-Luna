import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
const validPath = (p, size) => p.length === size * size && new Set(p).size === p.length && p.every((c, i) => i === 0 || L.isAdjacent(size, p[i - 1], c));

test('config e cores', () => { assert.equal(L.COLORS.length, 9); assert.deepEqual(L.CONECTE_CONFIG.levels.medio, { size: 7, colors: [6, 7] }); });
test('neighbors e isAdjacent', () => {
  assert.deepEqual(L.neighbors(3, 0).sort(), [1, 3]);
  assert.deepEqual(L.neighbors(3, 4).sort(), [1, 3, 5, 7]);
  assert.ok(L.isAdjacent(3, 2, 5)); assert.ok(!L.isAdjacent(3, 2, 3)); assert.ok(!L.isAdjacent(3, 0, 4));
});
test('stepsBetween', () => {
  assert.deepEqual(L.stepsBetween(3, 0, 2), [1, 2]);
  assert.deepEqual(L.stepsBetween(3, 7, 1), [4, 1]);
  assert.equal(L.stepsBetween(3, 0, 8), null);
  assert.deepEqual(L.stepsBetween(3, 4, 4), []);
});
test('formatTime', () => { assert.equal(L.formatTime(7), '0:07'); assert.equal(L.formatTime(3723), '1:02:03'); });
test('serpentine e backbite mantêm um caminho que cobre tudo', () => {
  assert.deepEqual(L.serpentine(3), [0, 1, 2, 5, 4, 3, 6, 7, 8]);
  let p = L.serpentine(5); const rng = L.mulberry32(3);
  for (let n = 0; n < 500; n++) { p = L.backbite(p, 5, rng); assert.ok(validPath(p, 5)); }
});
test('splitPath respeita o mínimo', () => {
  const segs = L.splitPath(L.serpentine(5), 5, L.mulberry32(1), 3);
  assert.equal(segs.length, 5); assert.ok(segs.every(s => s.length >= 3));
  assert.deepEqual(segs.flat(), L.serpentine(5));
});
test('fases válidas em todos os níveis', () => {
  for (const [level, { size, colors: [min, max] }] of Object.entries(L.CONECTE_CONFIG.levels)) {
    for (let seed = 1; seed <= 15; seed++) {
      const t0 = Date.now();
      const pz = L.generatePuzzle(level, L.mulberry32(seed), L.CONECTE_CONFIG);
      assert.equal(pz.size, size);
      assert.ok(pz.dots.length >= min && pz.dots.length <= max);
      assert.equal(pz.solution.flat().length, size * size);
      assert.equal(new Set(pz.solution.flat()).size, size * size);
      pz.solution.forEach((seg, c) => {
        assert.ok(seg.length >= 3);
        assert.ok(seg.every((x, i) => i === 0 || L.isAdjacent(size, seg[i - 1], x)));
        assert.deepEqual(pz.dots[c], [seg[0], seg.at(-1)]);
        assert.ok(!L.isAdjacent(size, seg[0], seg.at(-1)));
      });
      assert.ok(Date.now() - t0 < 500, `${level} lento`);
    }
  }
});
