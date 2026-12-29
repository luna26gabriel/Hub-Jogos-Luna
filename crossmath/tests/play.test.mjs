import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
const rng = seed => L.mulberry32(seed);
const memory = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
const blanksOf = s => s.grid.map((v, i) => (v === '?' ? i : -1)).filter(i => i >= 0);
const freeTile = (s, value) => s.tray.findIndex((v, n) => v === value && !s.put.includes(n));

// Duas contas com números trocáveis: _ + _ = 5, com 1, 2, 3 e 4 na bandeja.
function twoSolutions() {
  const grid = ['?', '+', '?', '=', 5, null, null, null, null, null, '?', '+', '?', '=', 5];
  return {
    type: 'cross', level: 'facil', rows: 3, cols: 5, grid, eqs: [[0, 1, 2, 3, 4], [10, 11, 12, 13, 14]],
    tray: [1, 2, 3, 4], put: Array(15).fill(null), solution: [2, null, 3, null, null, null, null, null, null, null, 4, null, 1, null, null],
    moves: 0, hints: 0, elapsed: 0, status: 'playing'
  };
}
const put = (s, cell, value) => L.placeNumber(s, cell, freeTile(s, value));

test('placeNumber coloca, move, devolve e ignora jogada inválida', () => {
  let s = twoSolutions();
  assert.equal(L.placeNumber(s, 4, 0), s);
  assert.equal(L.placeNumber(s, 0, 9), s);
  s = L.placeNumber(s, 0, 1);
  assert.equal(L.valueAt(s, 0), 2);
  s = L.placeNumber(s, 2, 1);
  assert.equal(L.valueAt(s, 0), null);
  assert.equal(L.valueAt(s, 2), 2);
  s = L.placeNumber(s, 2, null);
  assert.equal(L.valueAt(s, 2), null);
  assert.equal(s.moves, 3);
});
test('checkEquations avalia as contas e qualquer solução válida vence', () => {
  let s = put(put(twoSolutions(), 0, 4), 2, 1);
  assert.deepEqual(L.checkEquations(s), [{ complete: true, ok: true }, { complete: false, ok: false }]);
  s = put(put(s, 10, 3), 12, 2);
  assert.equal(s.status, 'won');
  const wrong = put(put(twoSolutions(), 0, 4), 2, 3);
  assert.deepEqual(L.checkEquations(wrong)[0], { complete: true, ok: false });
});
test('dica respeita outra solução válida e devolve o que não cabe', () => {
  let s = put(put(twoSolutions(), 0, 4), 2, 1);
  s = L.hint(s, rng(1));
  assert.equal(L.valueAt(s, 0), 4);
  assert.equal(L.valueAt(s, 2), 1);
  assert.equal(s.hints, 1);
  assert.equal(s.elapsed, 30000);
  // 4 e 3 juntos não fecham conta nenhuma: um deles volta.
  const bad = L.hint(put(put(twoSolutions(), 0, 4), 2, 3), rng(1));
  assert.ok(L.checkEquations(bad)[0].ok);
});
test('dicas a partir de jogadas quaisquer sempre terminam em vitória', t => {
  let worst = 0;
  for (const level of ['facil', 'medio', 'dificil']) {
    for (let seed = 1; seed <= 200; seed++) {
      const r = rng(seed);
      let s = L.makeCross(level, r);
      const holes = blanksOf(s);
      for (let k = 0; k < holes.length && s.status === 'playing'; k++) {
        s = L.placeNumber(s, holes[Math.floor(r() * holes.length)], Math.floor(r() * s.tray.length));
      }
      for (let k = 0; k <= holes.length && s.status === 'playing'; k++) {
        const start = performance.now();
        const next = L.hint(s, r);
        worst = Math.max(worst, performance.now() - start);
        assert.notEqual(next, s);
        s = next;
        // O que fica colocado sempre se completa: a solução encontrada concorda com tudo.
        const sol = L.solveCross(s);
        for (const i of blanksOf(s)) if (s.put[i] !== null) assert.equal(sol[i], s.tray[s.put[i]]);
      }
      assert.equal(s.status, 'won', `${level} ${seed}`);
    }
  }
  t.diagnostic(`dica: pior ${worst.toFixed(2)} ms`);
  assert.ok(worst < 300, `dica lenta: ${worst} ms`);
});
test('equationAt aceita as duas pontas, só em linha reta', () => {
  const cells = Array(25).fill(1);
  [2, '+', 3, '=', 5].forEach((v, k) => { cells[k] = v; });
  const grid = { size: 5, cells };
  assert.deepEqual(L.equationAt(grid, [0, 1, 2, 3, 4]), [0, 1, 2, 3, 4]);
  assert.deepEqual(L.equationAt(grid, [4, 3, 2, 1, 0]), [0, 1, 2, 3, 4]);
  assert.equal(L.equationAt(grid, [0, 1, 2, 3]), null);
  assert.equal(L.equationAt(grid, [0, 1, 2, 3, 9]), null);
  assert.equal(L.findAll(grid).length, 1);
});
test('lineFrom segue o dedo em 8 direções, até 5 casas e dentro da grade', () => {
  assert.deepEqual(L.lineFrom(9, 0, .2, 4.3), [0, 1, 2, 3, 4]);
  assert.deepEqual(L.lineFrom(9, 0, 3.8, 4.2), [0, 10, 20, 30, 40]);
  assert.deepEqual(L.lineFrom(9, 40, -4, 0), [40, 31, 22, 13, 4]);
  assert.deepEqual(L.lineFrom(9, 0, .1, .2), [0]);
  assert.deepEqual(L.lineFrom(9, 7, 0, 8), [7, 8]);
});
test('Caça-contas: achar todas vence; repetida e errada não contam; dica mostra um começo', () => {
  let s = L.makeHunt('medio', rng(5));
  const all = L.findAll(s.grid);
  const hinted = L.hint(s, rng(2));
  assert.equal(hinted.elapsed, 30000);
  assert.ok(all.some(e => e.cells[0] === hinted.shown[0]));
  assert.equal(L.selectHunt(s, [0, 1]).result, 'wrong');
  for (const e of all) {
    const r = L.selectHunt(s, e.cells.slice().reverse());
    assert.equal(r.result, 'found');
    s = r.state;
    if (s.status === 'playing') assert.equal(L.selectHunt(s, e.cells).result, 'repeated');
  }
  assert.equal(s.status, 'won');
});
test('partida salva: ida e volta, sem jogada, terminada e inválida', () => {
  for (const type of ['cross', 'hunt']) {
    const storage = memory();
    let s = { ...L.makeGame(type, 'dificil', rng(3)), id: 'x' };
    L.saveGame(storage, s);
    assert.equal(L.loadGame(storage), null, 'sem jogada não conta');
    s = L.hint(s, rng(1));
    s.elapsed += 1234;
    delete s.hinted;
    L.saveGame(storage, s);
    assert.deepEqual(L.loadGame(storage), s);
    L.saveGame(storage, { ...s, status: 'won' });
    assert.equal(L.loadGame(storage), null);
    for (const bad of [{ ...s, level: 'x' }, { ...s, type: 'x' }, { ...s, elapsed: -1 }, { ...s, id: '' }, { ...s, grid: null }, { ...s, grid: [] }]) {
      L.saveGame(storage, bad);
      assert.equal(L.loadGame(storage), null);
    }
    storage.setItem('luna-crossmath:game', '{ruim');
    assert.equal(L.loadGame(storage), null);
  }
});
test('adulterar a bandeja ou as casas colocadas invalida a partida', () => {
  const storage = memory();
  const s = { ...L.hint(L.makeCross('medio', rng(4)), rng(1)), id: 'x' };
  L.saveGame(storage, { ...s, tray: s.tray.map(v => v + 1) });
  assert.equal(L.loadGame(storage), null);
  L.saveGame(storage, { ...s, put: s.put.map(() => 0) });
  assert.equal(L.loadGame(storage), null);
});
test('histórico, recordes e melhor tempo', () => {
  assert.deepEqual(L.historyEntry({ id: 'a', level: 'facil', type: 'hunt', elapsed: 65400 }),
    { id: 'a', level: 'Fácil · Caça-contas', result: 'Venceu', detail: '1:05' });
  let stats = L.loadStats(memory());
  stats = L.recordTime(stats, 'cross', 'medio', 90);
  assert.equal(L.recordTime(stats, 'cross', 'medio', 100), stats);
  const rows = L.recordRows(stats);
  assert.equal(rows.length, 6);
  assert.deepEqual(rows[1], ['Cruzada · Médio', '1:30']);
});
