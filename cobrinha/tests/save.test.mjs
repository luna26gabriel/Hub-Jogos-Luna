import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
function mem(init = {}) {
  const data = { ...init };
  return { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}
const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };

const C = L.COBRINHA_CONFIG;
const playing = () => ({ ...L.step({ ...L.newGame(C, L.mulberry32(1), false), status: 'playing' }, L.mulberry32(2), C), gameId: '7' });
test('padDirection: quatro lados, eixo maior e zona morta', () => {
  assert.equal(L.padDirection(0, -40, 26), 'up');
  assert.equal(L.padDirection(0, 40, 26), 'down');
  assert.equal(L.padDirection(-40, 0, 26), 'left');
  assert.equal(L.padDirection(40, 0, 26), 'right');
  assert.equal(L.padDirection(50, -40, 26), 'right');
  assert.equal(L.padDirection(-30, 60, 26), 'down');
  assert.equal(L.padDirection(20, -20, 26), null);
  assert.equal(L.padDirection(26, 0, 26), null);
  assert.equal(L.padDirection(0, 0, 0), null);
});
test('ida e volta: retorna pausada', () => {
  const st = mem();
  const s = playing();
  L.saveGame(st, s);
  assert.deepEqual(L.loadGame(st), { ...s, status: 'paused' });
});
test('continuação depois do anúncio é guardada', () => {
  const st = mem();
  const s = { ...playing(), status: 'ready', adsUsed: 1, score: 30 };
  L.saveGame(st, s);
  assert.deepEqual(L.loadGame(st), s);
});
test('sem comando ou terminada não conta', () => {
  const st = mem();
  for (const status of ['ready', 'over', 'won']) {
    L.saveGame(st, playing());
    L.saveGame(st, { ...playing(), status });
    assert.equal(L.loadGame(st), null, status);
  }
});
test('cobra ou comida inválida é recusada', () => {
  const st = mem();
  L.saveGame(st, playing());
  const good = JSON.parse(st.getItem('luna-cobrinha:game'));
  for (const patch of [{ snake: [] }, { snake: [{ x: 99, y: 0 }, { x: 98, y: 0 }, { x: 97, y: 0 }] }, { snake: [good.snake[0], good.snake[0], good.snake[0]] },
    { dir: 'x' }, { queue: ['x'] }, { food: null }, { bonus: { x: 1, y: 1 } }, { score: -1 }, { status: 'over' }]) {
    assert.equal(L.loadGame(mem({ 'luna-cobrinha:game': JSON.stringify({ ...good, ...patch }) })), null, JSON.stringify(patch));
  }
});

test('salvo inválido ou storage quebrado não vira partida', () => {
  for (const text of ['{', 'null', '[]', '{}', '"x"', '42']) {
    const st = mem({ 'luna-cobrinha:game': text });
    assert.equal(L.loadGame(st), null, text);
  }
  assert.equal(L.loadGame(boom), null);
});
