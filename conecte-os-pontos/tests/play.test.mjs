import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
const pz = { size: 3, dots: [[0, 2], [3, 8]], solution: [] };
const fresh = () => L.newGameState('facil', pz);
const draw = (s, cells) => { s = L.startDrag(s, cells[0]); for (const c of cells.slice(1)) s = L.extendDrag(s, c); return s; };

test('começar em célula vazia não faz nada', () => assert.equal(L.startDrag(fresh(), 4).drawing, null));
test('liga o par; depois de completo não estende; sem diagonal nem salto', () => {
  const s = draw(fresh(), [0, 1, 2]); assert.ok(L.isComplete(s, 0));
  assert.deepEqual(L.extendDrag(s, 5).paths[0], [0, 1, 2]);
  assert.deepEqual(draw(fresh(), [0, 4]).paths[0], [0]);
  assert.deepEqual(draw(fresh(), [0, 2]).paths[0], [0]);
});
test('voltar apaga e laço corta', () => {
  assert.deepEqual(draw(fresh(), [0, 1, 0]).paths[0], [0]);
  assert.deepEqual(draw(fresh(), [3, 6, 7, 4, 3]).paths[1], [3]);
});
test('ponto de outra cor bloqueia; cruzar outra cor corta', () => {
  assert.deepEqual(draw(fresh(), [3, 4, 5, 2]).paths[1], [3, 4, 5]);
  let s = L.endDrag(draw(fresh(), [3, 4, 5])).state;
  s = draw(s, [0, 1, 4]);
  assert.deepEqual(s.paths[1], [3]); assert.deepEqual(s.paths[0], [0, 1, 4]); assert.equal(s.redraws, 1);
});
test('quase lá e vitória perfeita', () => {
  const s = L.endDrag(draw(fresh(), [0, 1, 2])).state;
  const almost = L.endDrag(draw(s, [3, 4, 5, 8]));
  assert.equal(almost.event, 'almost'); assert.equal(L.coveredCount(almost.state), 7);
  const won = L.endDrag(draw(s, [3, 6, 7, 4, 5, 8]));
  assert.equal(won.event, 'won'); assert.ok(L.isPerfect(won.state)); assert.equal(L.connectedCount(won.state), 2);
});
test('continuar do fim não é refazer; tocar no meio ou no ponto de caminho completo é', () => {
  let s = L.endDrag(draw(fresh(), [3, 6])).state;
  s = L.startDrag(s, 6); assert.equal(s.redraws, 0); assert.equal(s.drawing, 1);
  s = L.endDrag(draw(s, [6, 7, 4])).state;
  s = L.startDrag(s, 6); assert.deepEqual(s.paths[1], [3, 6]); assert.equal(s.redraws, 1);
  s = L.endDrag(draw(L.endDrag(s).state, [0, 1, 2])).state;
  s = L.startDrag(s, 2); assert.deepEqual(s.paths[0], [2]); assert.equal(s.redraws, 2);
});
test('a solução do gerador resolve a fase pela máquina de estados', () => {
  for (const level of Object.keys(L.CONECTE_CONFIG.levels)) {
    const p = L.generatePuzzle(level, L.mulberry32(11), L.CONECTE_CONFIG);
    let s = L.newGameState(level, p), ev;
    for (const seg of p.solution) ({ state: s, event: ev } = L.endDrag(draw(s, seg)));
    assert.equal(ev, 'won');
  }
});
test('resetPaths', () => {
  const s = L.resetPaths(draw(fresh(), [0, 1]));
  assert.deepEqual(s.paths, [[], []]); assert.equal(s.redraws, 1);
});
test('recordes e estatísticas', () => {
  assert.ok(L.updateBest({}, 'facil', 30).isNew); assert.ok(!L.updateBest({ facil: 20 }, 'facil', 30).isNew);
  assert.deepEqual(L.recordWin(L.recordWin({ solved: 0, perfect: 0 }, true), false), { solved: 2, perfect: 1 });
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepEqual(L.loadStats(boom), { solved: 0, perfect: 0 }); assert.equal(L.loadLevel(boom), 'facil');
});
test('resetPaths depois da vitória não altera nada (tabuleiro não fica travado vazio)', () => {
  const s = L.endDrag(draw(L.endDrag(draw(fresh(), [0, 1, 2])).state, [3, 6, 7, 4, 5, 8])).state;
  assert.equal(s.status, 'won');
  assert.equal(L.resetPaths(s), s);
});
test('historyEntry: perfeita ou só vencida', () => {
  const s = { ...fresh(), elapsed: 48 };
  assert.deepEqual(L.historyEntry(s, true), { level: 'Fácil', result: 'Perfeita', detail: '0:48' });
  assert.deepEqual(L.historyEntry(s, false), { level: 'Fácil', result: 'Venceu', detail: '0:48' });
});
test('recordRows: vazio e com recordes', () => {
  assert.deepEqual(L.recordRows({}, { solved: 0, perfect: 0 }),
    [['Fácil', '—'], ['Médio', '—'], ['Difícil', '—'], ['Fases resolvidas', '0'], ['Fases perfeitas', '0']]);
  assert.deepEqual(L.recordRows({ medio: 48 }, { solved: 5, perfect: 2 }),
    [['Fácil', '—'], ['Médio', '0:48'], ['Difícil', '—'], ['Fases resolvidas', '5'], ['Fases perfeitas', '2']]);
});
