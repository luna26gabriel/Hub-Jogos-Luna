import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
const P = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
const S = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
test('PEERS', () => { assert.equal(L.PEERS[0].length, 20); assert.ok(L.PEERS[0].includes(80) === false); assert.ok(L.PEERS[0].includes(20)); });
test('candidates', () => assert.equal(L.candidates(L.parseBoard(P), 2), (1 << 1) | (1 << 2) | (1 << 4)));
test('solve e countSolutions', () => {
  assert.deepEqual(L.solve(L.parseBoard(P)), L.parseBoard(S));
  assert.equal(L.countSolutions(L.parseBoard(P)), 1);
  assert.equal(L.countSolutions(L.parseBoard('.'.repeat(81))), 2);
  const b = L.parseBoard(P); L.countSolutions(b); assert.deepEqual(b, L.parseBoard(P));
});
test('tabuleiro impossível', () => {
  const bad = L.parseBoard('55' + '.'.repeat(79));
  assert.equal(L.countSolutions(bad), 0); assert.equal(L.solve(bad), null);
});
test('generateSolution é válida', () => {
  const s = L.generateSolution(L.mulberry32(4));
  for (let i = 0; i < 81; i++) { assert.ok(s[i] >= 1 && s[i] <= 9); assert.ok(L.PEERS[i].every(j => s[j] !== s[i])); }
});
test('generatePuzzle: faixa de pistas, solução única e coerente', () => {
  for (const [level, [min, max]] of Object.entries(L.SUDOKU_CONFIG.levels)) {
    for (let seed = 1; seed <= 4; seed++) {
      const t0 = Date.now();
      const { puzzle, solution } = L.generatePuzzle(level, L.mulberry32(seed), L.SUDOKU_CONFIG);
      const clues = puzzle.filter(Boolean).length;
      assert.ok(clues >= min && clues <= max, `${level}: ${clues}`);
      assert.equal(L.countSolutions(puzzle), 1);
      assert.deepEqual(L.solve(puzzle), solution);
      puzzle.forEach((v, i) => { if (v) assert.equal(v, solution[i]); });
      assert.ok(Date.now() - t0 < 3000, `${level} lento`);
    }
  }
});
