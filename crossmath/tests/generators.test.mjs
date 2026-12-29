import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
const SEEDS = 200;
const LIMIT_MS = 300;
const LEVEL_IDS = ['facil', 'medio', 'dificil'];

function timed(make) {
  const times = [], boards = [];
  for (let seed = 1; seed <= SEEDS; seed++) {
    const start = performance.now();
    boards.push(make(L.mulberry32(seed)));
    times.push(performance.now() - start);
  }
  const avg = times.reduce((a, b) => a + b) / SEEDS, worst = Math.max(...times);
  return { boards, avg, worst };
}
const solved = s => s.grid.map((v, i) => (v === '?' ? s.solution[i] : v));

// Toda sequência de casas ocupadas, na horizontal e na vertical, é uma conta do jogo (nada se encosta de lado).
function runs(s) {
  const out = [];
  const lines = [
    ...Array.from({ length: s.rows }, (_, r) => Array.from({ length: s.cols }, (_, c) => r * s.cols + c)),
    ...Array.from({ length: s.cols }, (_, c) => Array.from({ length: s.rows }, (_, r) => r * s.cols + c))
  ];
  for (const line of lines) {
    let run = [];
    for (const i of [...line, null]) {
      if (i !== null && s.grid[i] !== null) run.push(i);
      else { if (run.length > 1) out.push(run.join()); run = []; }
    }
  }
  return out;
}

const blankRatio = {};
for (const level of LEVEL_IDS) {
  test(`Cruzada ${level}: ${SEEDS} sementes`, t => {
    const { boards, avg, worst } = timed(rng => L.makeCross(level, rng));
    t.diagnostic(`média ${avg.toFixed(2)} ms, pior ${worst.toFixed(2)} ms`);
    assert.ok(worst < LIMIT_MS, `pior caso ${worst} ms`);
    const { ops, max } = L.LEVELS[level];
    let blanks = 0, numbers = 0, maxRows = 0, maxCols = 0;
    for (const s of boards) {
      assert.equal(s.eqs.length, L.CROSS[level].eqs);
      assert.ok(s.rows <= s.cols && s.cols <= 11);
      maxRows = Math.max(maxRows, s.rows); maxCols = Math.max(maxCols, s.cols);
      assert.deepEqual(runs(s).sort(), s.eqs.map(e => e.join()).sort(), 'contas encostadas');
      const full = solved(s);
      const texts = new Set();
      for (const e of s.eqs) {
        const cells = e.map(i => full[i]);
        assert.ok(L.isTrue(cells), cells.join(' '));
        assert.ok(ops.includes(cells[1]));
        for (const v of [cells[0], cells[2], cells[4]]) assert.ok(v >= 1 && v <= max);
        if (cells[1] === '×') assert.ok(cells[0] > 1 && cells[2] > 1);
        if (cells[1] === '÷') assert.ok(cells[2] > 1 && cells[4] > 1);
        texts.add(cells.join(' '));
        assert.ok(e.some(i => s.grid[i] === '?'), 'conta sem casa vazia');
      }
      assert.equal(texts.size, s.eqs.length, 'conta repetida');
      const seen = new Set(s.eqs[0]);
      for (let k = 0; k < s.eqs.length; k++) for (const e of s.eqs) if (e.some(i => seen.has(i))) e.forEach(i => seen.add(i));
      assert.ok(s.eqs.every(e => e.every(i => seen.has(i))), 'contas soltas');
      const holes = s.grid.map((v, i) => (v === '?' ? i : -1)).filter(i => i >= 0);
      assert.deepEqual(holes.map(i => s.solution[i]).sort((a, b) => a - b), s.tray);
      assert.ok(holes.length <= 14);
      blanks += holes.length;
      numbers += new Set(s.eqs.flatMap(e => [e[0], e[2], e[4]])).size;
    }
    blankRatio[level] = blanks / SEEDS;
    t.diagnostic(`casas vazias em média ${(blanks / SEEDS).toFixed(1)} de ${(numbers / SEEDS).toFixed(1)}; maior quadro ${maxRows}×${maxCols}`);
  });
}
test('Cruzada: mais casas vazias nos níveis difíceis', () => {
  assert.ok(blankRatio.facil < blankRatio.medio && blankRatio.medio < blankRatio.dificil);
});

for (const level of LEVEL_IDS) {
  test(`Caça-contas ${level}: ${SEEDS} sementes`, t => {
    const { boards, avg, worst } = timed(rng => L.makeHunt(level, rng));
    t.diagnostic(`média ${avg.toFixed(2)} ms, pior ${worst.toFixed(2)} ms`);
    assert.ok(worst < LIMIT_MS, `pior caso ${worst} ms`);
    const { size, count, dirs } = L.HUNT[level];
    const { ops, max } = L.LEVELS[level];
    const allowed = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]].slice(0, dirs).map(String);
    for (const { grid } of boards) {
      assert.equal(grid.size, size);
      assert.equal(grid.cells.length, size * size);
      for (const v of grid.cells) assert.ok(v === '=' || ops.includes(v) || (Number.isInteger(v) && v >= 0 && v <= max), String(v));
      const found = L.findAll(grid);
      assert.equal(found.length, count);
      assert.equal(new Set(found.map(e => e.text)).size, count);
      for (const e of found) {
        assert.ok(L.isTrue(e.cells.map(i => grid.cells[i])));
        const [a, b] = e.cells;
        assert.ok(allowed.includes(String([Math.floor(b / size) - Math.floor(a / size), b % size - a % size])), 'direção fora do nível');
      }
      // Há "=" de isca: nem todo "=" pertence a uma conta certa.
      const real = new Set(found.map(e => e.cells[3]));
      assert.ok(grid.cells.some((v, i) => v === '=' && !real.has(i)), 'sem iscas');
    }
  });
}
