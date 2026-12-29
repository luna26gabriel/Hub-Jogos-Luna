import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
const LEVELS = { facil: [5, 12], medio: [10, 10], dificil: [15, 8] };

function memory(init = {}) {
  const data = { ...init };
  return { data, getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}
// Coração: .#.#. / ##### / ##### / .###. / ..#..
const heart = () => L.newGame('coracao');
const solutionCells = id => L.pictureById(id).rows.join('').split('').map(c => (c === '#' ? 1 : 0));
const solved = id => L.setCells(L.newGame(id), solutionCells(id).map((v, i) => (v ? i : -1)).filter(i => i >= 0), 1);

test('cluesFor: grupos na ordem; ✕ não conta', () => {
  assert.deepEqual(L.cluesFor([1, 1, 0, 1, 2, 1, 1, 1]), [2, 1, 3]);
  assert.deepEqual(L.cluesFor([0, 2, 0]), []);
});

test('solveByLines: resolve o que dá linha a linha e devolve null no resto', () => {
  assert.deepEqual(L.solveByLines([[2], [1]], [[2], [1]]), [[1, 1], [1, 0]]);
  assert.equal(L.solveByLines([[1], [1]], [[1], [1]]), null, 'duas soluções: exigiria chute');
  assert.equal(L.solveByLines([[2], []], [[], []]), null, 'contradição');
});

for (const [level, [size, count]] of Object.entries(LEVELS)) {
  test(`${level}: ${count} desenhos ${size}×${size}, de solução única linha a linha`, () => {
    const list = L.PICTURES[level];
    assert.equal(list.length, count);
    for (const p of list) {
      assert.equal(p.rows.length, size, p.id);
      for (const row of p.rows) assert.match(row, new RegExp(`^[.#]{${size}}$`), p.id);
      const { rows, cols } = L.puzzleClues(p.id);
      const start = performance.now();
      const grid = L.solveByLines(rows, cols);
      assert.ok(performance.now() - start < 300, p.id + ' lento');
      assert.ok(grid, p.id + ' não se resolve linha a linha');
      assert.deepEqual(grid.flat(), solutionCells(p.id), p.id);
    }
  });
}

test('ids e nomes não se repetem', () => {
  const all = Object.values(L.PICTURES).flat();
  assert.equal(new Set(all.map(p => p.id)).size, all.length);
  assert.equal(new Set(all.map(p => p.name)).size, all.length);
});

test('newGame: vazio, com o nível do desenho e o número dele', () => {
  const g = heart();
  assert.equal(g.level, 'facil');
  assert.deepEqual(g.cells, Array(25).fill(0));
  assert.equal(g.status, 'playing');
  assert.equal(L.pictureNumber('coracao'), 1);
});

test('setCells: muda as casas, conta a jogada e não altera o estado anterior', () => {
  const a = heart();
  const b = L.setCells(a, [0, 1], 1);
  assert.deepEqual(b.cells.slice(0, 3), [1, 1, 0]);
  assert.equal(b.moves, 1);
  assert.equal(a.cells[0], 0);
  assert.equal(L.setCells(b, [0, 1], 1), b, 'nada muda: mesmo objeto');
});

test('stroke: a primeira casa decide pintar ou apagar e o arraste não mexe no outro tipo', () => {
  // casas: 0 vazia, 1 ✕, 2 pintada, 3 vazia
  let g = L.setCells(heart(), [1], 2);
  g = L.setCells(g, [2], 1);
  const paint = L.stroke(g, [0, 1, 2, 3], 1);
  assert.deepEqual(paint.cells.slice(0, 4), [1, 2, 1, 1]);
  const erase = L.stroke(g, [2, 1, 0], 1);
  assert.deepEqual(erase.cells.slice(0, 3), [0, 2, 0]);
  const mark = L.stroke(g, [0, 1, 2, 3], 2);
  assert.deepEqual(mark.cells.slice(0, 4), [2, 2, 1, 2]);
  const unmark = L.stroke(g, [1, 2, 3], 2);
  assert.deepEqual(unmark.cells.slice(1, 4), [0, 1, 0]);
  // toque direto numa casa do outro tipo troca
  assert.equal(L.stroke(g, [1], 1).cells[1], 1);
  const painted = L.setCells(L.newGame(g.picture), [0, 1], 1);
  assert.deepEqual(L.stroke(painted, [1, 2, 3], 2).cells.slice(0, 5), [1, 1, 2, 2, 0], 'arraste que começa numa casa da outra ferramenta não a troca');
  assert.equal(L.stroke(g, [2], 2).cells[2], 2);
});

test('lineCells: linha reta no eixo dominante', () => {
  assert.deepEqual(L.lineCells(5, 0, 0), [0]);
  assert.deepEqual(L.lineCells(5, 1, 4), [1, 2, 3, 4]);
  assert.deepEqual(L.lineCells(5, 4, 1), [4, 3, 2, 1]);
  assert.deepEqual(L.lineCells(5, 0, 11), [0, 5, 10]); // 2 abaixo, 1 ao lado
  assert.deepEqual(L.lineCells(5, 0, 7), [0, 1, 2]); // 1 abaixo, 2 ao lado
});

test('undo: desfaz uma jogada inteira', () => {
  const a = L.setCells(heart(), [0, 1, 2], 1);
  const b = L.setCells(a, [1], 2);
  assert.deepEqual(L.undo(b).cells, a.cells);
  assert.deepEqual(L.undo(L.undo(b)).cells, heart().cells);
  const empty = heart();
  assert.equal(L.undo(empty), empty);
});

test('isSolved e vitória: só com todas as pistas batendo; ✕ é ignorado', () => {
  const g = solved('coracao');
  assert.equal(L.isSolved(g), true);
  assert.equal(g.status, 'won');
  assert.equal(L.isSolved(heart()), false);
  assert.equal(L.setCells(g, [0], 1), g, 'terminada não muda');
  assert.equal(L.undo(g), g);
  const marked = L.setCells(solved('coracao'), [], 1);
  assert.equal(marked.status, 'won');
});

test('hint: acerta uma casa e soma 30 s', () => {
  const wrong = L.setCells(heart(), [0], 1); // casa 0 não é do desenho
  const rng = L.mulberry32(3);
  let g = wrong;
  const solution = solutionCells('coracao');
  const errors = s => s.cells.filter((v, i) => (v === 1) !== (solution[i] === 1)).length;
  const h = L.hint(g, rng);
  assert.equal(errors(h.state), errors(g) - 1);
  assert.equal(h.state.elapsed, g.elapsed + 30000);
  assert.equal(h.state.cells[h.index], solution[h.index] ? 1 : 2);
  while (g.status === 'playing') g = L.hint(g, rng).state;
  assert.equal(L.isSolved(g), true);
  assert.equal(L.hint(g, rng).state, g);
});

test('nextPicture: não repete os últimos do nível', () => {
  const rng = L.mulberry32(7);
  let recent = [];
  for (let i = 0; i < 200; i++) {
    const id = L.nextPicture('dificil', recent, rng);
    assert.ok(!recent.slice(0, 4).includes(id), id);
    recent = L.pushRecent(recent, id);
    assert.ok(recent.length <= 12);
  }
  assert.equal(new Set(Array.from({ length: 100 }, () => L.nextPicture('facil', [], rng))).size, 12);
});

test('salvar e retomar: ida e volta', () => {
  const s = memory();
  let g = L.setCells(heart(), [1, 3], 1);
  g = { ...L.setCells(g, [0], 2), elapsed: 4321, id: 'abc' };
  L.saveGame(s, g);
  assert.deepEqual(L.loadGame(s), g);
});

test('loadGame: sem jogada, terminada ou inválida não conta', () => {
  const ok = { ...L.setCells(heart(), [1], 1), id: 'abc' };
  const load = v => L.loadGame(memory({ 'luna-nonograma:game': typeof v === 'string' ? v : JSON.stringify(v) }));
  assert.ok(load(ok));
  assert.equal(load({ ...heart(), id: 'abc' }), null);
  assert.equal(load({ ...solved('coracao'), id: 'abc' }), null);
  assert.equal(load({ ...ok, cells: solutionCells('coracao') }), null, 'resolvida');
  for (const bad of ['{', 'null', '[]', '3',
    { ...ok, picture: 'nada' }, { ...ok, picture: 'toString' }, { ...ok, level: 'medio' }, { ...ok, cells: [1] },
    { ...ok, cells: ok.cells.map(() => 3) }, { ...ok, history: null }, { ...ok, history: [[[99, 0]]] }, { ...ok, history: [3] },
    { ...ok, elapsed: -1 }, { ...ok, elapsed: 'x' }, { ...ok, moves: 1.5 }, { ...ok, id: 4 }]) {
    assert.equal(load(bad), null, JSON.stringify(bad));
  }
  assert.equal(L.loadGame({ getItem() { throw new Error('x'); } }), null);
  L.saveGame({ setItem() { throw new Error('cheio'); } }, ok);
});

test('recordes, histórico, nível e recentes', () => {
  assert.deepEqual(L.recordRows({ facil: 65 }), [['Fácil', '1:05'], ['Médio', '—'], ['Difícil', '—']]);
  const g = { ...solved('coracao'), id: 'abc', elapsed: 200500 };
  assert.deepEqual(L.historyEntry(g), { id: 'abc', level: 'Fácil', result: 'Venceu', detail: '3:20' });
  assert.equal(L.formatTime(3723), '1:02:03');
  assert.deepEqual(L.updateBest({ facil: 10 }, 'facil', 12), { best: { facil: 10 }, isNew: false });
  assert.deepEqual(L.updateBest({}, 'facil', 12), { best: { facil: 12 }, isNew: true });
  const s = memory({ 'luna-nonograma:best': '{"facil":5,"medio":"x","outro":1}', 'luna-nonograma:level': 'zzz', 'luna-nonograma:recent': '{"facil":["coracao",3,"nada"]}' });
  assert.deepEqual(L.loadBest(s), { facil: 5 });
  assert.equal(L.loadLevel(s), 'facil');
  assert.deepEqual(L.loadRecent(s), { facil: ['coracao'], medio: [], dificil: [] });
  L.saveLevel(s, 'medio');
  assert.equal(L.loadLevel(s), 'medio');
});
