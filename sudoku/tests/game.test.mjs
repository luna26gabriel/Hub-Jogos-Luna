import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
const cfg = { ...L.SUDOKU_CONFIG, ads: { ...L.SUDOKU_CONFIG.ads, enabled: true } };
const P = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79';
const S = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
const g = (mode = 'normal') => L.newGameState('facil', mode, { puzzle: L.parseBoard(P), solution: L.parseBoard(S) });
const almostBoard = () => L.parseBoard(S).map((v, i) => (i === 2 ? 0 : v));

test('pista é intocável', () => {
  const s = g();
  assert.equal(L.setValue(s, 0, 9, cfg).event, 'ignored');
  assert.equal(L.erase(s, 0), s); assert.equal(L.toggleNote(s, 0, 1), s);
});
test('colocar número apaga anotações iguais nos vizinhos; desfazer devolve', () => {
  let s = L.toggleNote(L.toggleNote(g(), 3, 4), 3, 2);
  s = L.toggleNote(s, 40, 4);
  const placed = L.setValue(s, 2, 4, cfg).state;
  assert.equal(placed.notes[3], 1 << 2); assert.equal(placed.notes[40], 1 << 4);
  const back = L.undo(placed);
  assert.equal(back.values[2], 0); assert.equal(back.notes[3], (1 << 4) | (1 << 2));
});
test('conflitos e contagem', () => {
  const s = L.setValue(g(), 2, 5, cfg).state;
  assert.ok(L.conflicts(s.values).has(2)); assert.ok(L.conflicts(s.values).has(0));
  assert.equal(L.digitCounts(L.parseBoard(S))[9], 9);
});
test('desafio: erro repetido não conta, 3º erro perde, anúncio volta a 2', () => {
  let s = g('challenge');
  s = L.setValue(s, 2, 1, cfg).state; assert.equal(s.errors, 1);
  assert.equal(L.setValue(s, 2, 1, cfg).event, 'ignored');
  s = L.setValue(s, 2, 2, cfg).state;
  const r = L.setValue(s, 3, 1, cfg); assert.equal(r.event, 'lost');
  assert.equal(L.setValue(r.state, 5, 2, cfg).event, 'ignored');
  assert.ok(L.canWatchAd(r.state, cfg));
  const back = L.applyAdReward(r.state, cfg);
  assert.equal(back.errors, 2); assert.equal(back.status, 'playing');
  assert.equal(L.undo(L.setValue(back, 5, 2, cfg).state).errors, L.setValue(back, 5, 2, cfg).state.errors);
  assert.ok(!L.canWatchAd({ ...r.state, mode: 'normal' }, cfg));
});
test('publicidade desligada: derrota do desafio sem anúncio recompensado', () => {
  let s = g('challenge');
  s = L.setValue(s, 2, 1, cfg).state; s = L.setValue(s, 2, 2, cfg).state;
  const lost = L.setValue(s, 3, 1, cfg).state;
  assert.equal(lost.status, 'lost');
  assert.equal(L.SUDOKU_CONFIG.ads.enabled, false);
  assert.equal(L.canWatchAd(lost, L.SUDOKU_CONFIG), false);
});
test('com publicidade ligada a recompensa continua funcionando', () => {
  let s = g('challenge');
  s = L.setValue(s, 2, 1, cfg).state; s = L.setValue(s, 2, 2, cfg).state;
  const lost = L.setValue(s, 3, 1, cfg).state;
  assert.equal(L.canWatchAd(lost, cfg), true);
});
test('modo normal não conta erros', () => assert.equal(L.setValue(g(), 2, 1, cfg).state.errors, 0));
test('dica: revela, penaliza tempo, não se desfaz e pode vencer', () => {
  const r = L.hint(g(), L.mulberry32(1), cfg);
  assert.equal(r.state.values[r.index], L.parseBoard(S)[r.index]);
  assert.equal(r.state.elapsed, 30); assert.deepEqual(r.state.hinted, [r.index]);
  assert.equal(L.undo(r.state), r.state);
  assert.equal(L.setValue(r.state, r.index, 1, cfg).event, 'ignored');
  const almost = { ...g(), values: almostBoard() };
  const last = L.hint(almost, L.mulberry32(1), cfg);
  assert.equal(last.index, 2); assert.equal(last.state.status, 'won');
});
test('desfazer não desfaz uma célula revelada por dica', () => {
  let s = { ...g(), values: L.parseBoard(S).map((v, i) => (i === 2 || i === 3 ? 0 : v)) };
  s = L.setValue(s, 2, 1, cfg).state;
  const r = L.hint(s, () => 0, cfg);
  assert.equal(r.index, 2);
  assert.equal(r.state.status, 'playing');
  assert.equal(L.undo(r.state).values[2], 4);
});
test('vitória colocando o último número', () => {
  const almost = { ...g(), values: almostBoard() };
  assert.equal(L.setValue(almost, 2, 4, cfg).event, 'won');
});
const memStore = () => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
test('salva e restaura a partida inteira', () => {
  const st = memStore();
  let s = L.toggleNote(L.setValue(g('challenge'), 2, 1, cfg).state, 3, 7);
  s = L.tick(s, 42);
  L.saveGame(st, s);
  const back = L.loadGame(st);
  assert.deepEqual(back, s);
  assert.equal(L.undo(back).notes[3], 0);
});
test('partida terminada ou corrompida não volta', () => {
  const st = memStore();
  L.saveGame(st, { ...g(), status: 'won' }); assert.equal(L.loadGame(st), null);
  st.setItem('luna-sudoku:game', '{"values":[1,2]}'); assert.equal(L.loadGame(st), null);
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.equal(L.loadGame(boom), null); assert.doesNotThrow(() => L.saveGame(boom, g()));
  L.saveGame(st, g()); L.clearGame(st); assert.equal(L.loadGame(st), null);
});
test('histórico limitado a 200', () => {
  const st = memStore(); let s = g();
  for (let k = 0; k < 250; k++) s = L.toggleNote(s, 2, 1 + (k % 9));
  L.saveGame(st, s); assert.equal(L.loadGame(st).history.length, 200);
});
test('recordes, nível e formatTime', () => {
  assert.ok(L.updateBest({}, 'medio', 600).isNew);
  assert.ok(!L.updateBest({ medio: 500 }, 'medio', 600).isNew);
  assert.equal(L.formatTime(3723), '1:02:03');
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepEqual(L.loadBest(boom), {}); assert.equal(L.loadLevel(boom), 'facil');
});
test('historyEntry: vitória, derrota e desafio', () => {
  const won = { ...g(), status: 'won', elapsed: 750 };
  assert.deepEqual(L.historyEntry(won, '1'), { id: '1', level: 'Fácil', result: 'Venceu', detail: '12:30' });
  const lost = { ...g('challenge'), status: 'lost', elapsed: 750 };
  assert.deepEqual(L.historyEntry(lost, '2'), { id: '2', level: 'Fácil · Desafio', result: 'Perdeu', detail: '12:30' });
});
test('recordRows: vazio e melhor tempo por nível', () => {
  assert.deepEqual(L.recordRows({}), [['Fácil', '—'], ['Médio', '—'], ['Difícil', '—']]);
  assert.deepEqual(L.recordRows({ dificil: 750 }), [['Fácil', '—'], ['Médio', '—'], ['Difícil', '12:30']]);
});
