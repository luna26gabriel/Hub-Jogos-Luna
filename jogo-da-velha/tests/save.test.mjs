import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
function mem(init = {}) {
  const data = { ...init };
  return { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}
const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };

test('ida e volta da partida em andamento', () => {
  const st = mem();
  const state = L.play(L.play(L.newGame('O'), 4), 0);
  L.saveGame(st, { state, players: 2, level: 'medio' });
  assert.deepEqual(L.loadGame(st), { state, players: 2, level: 'medio' });
});
test('sem jogada ou terminada apaga o salvo', () => {
  const st = mem();
  const playing = L.play(L.newGame('X'), 4);
  L.saveGame(st, { state: playing, players: 1, level: 'facil' });
  L.saveGame(st, { state: L.newGame('X'), players: 1, level: 'facil' });
  assert.equal(L.loadGame(st), null);
  let s = L.newGame('X');
  for (const i of [0, 3, 1, 4, 2]) s = L.play(s, i);
  L.saveGame(st, { state: playing, players: 1, level: 'facil' });
  L.saveGame(st, { state: s, players: 1, level: 'facil' });
  assert.equal(L.loadGame(st), null);
});
test('tabuleiro impossível é recusado', () => {
  const load = board => L.loadGame(mem({ 'luna-jogo-da-velha:game': JSON.stringify({ state: { ...L.newGame('X'), board }, players: 1, level: 'facil' }) }));
  const _ = null;
  assert.equal(load(['X', 'X', _, _, _, _, _, _, _]), null);
  assert.equal(load(['X', 'X', 'X', 'O', 'O', _, _, _, _]), null);
  assert.equal(load(['Z', _, _, _, _, _, _, _, _]), null);
});

test('salvo inválido ou storage quebrado não vira partida', () => {
  for (const text of ['{', 'null', '[]', '{}', '"x"', '42']) {
    const st = mem({ 'luna-jogo-da-velha:game': text });
    assert.equal(L.loadGame(st), null, text);
  }
  assert.equal(L.loadGame(boom), null);
});
