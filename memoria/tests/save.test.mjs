import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
function mem(init = {}) {
  const data = { ...init };
  return { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}
const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };

const fresh = (players = 1) => L.newGame('facil', players, L.mulberry32(1), L.MEMORIA_CONFIG);
const twin = (s, i) => s.cards.findIndex((c, k) => k !== i && c.symbol === s.cards[i].symbol);
const other = (s, i) => s.cards.findIndex(c => c.symbol !== s.cards[i].symbol && !c.matched);
function oneMatch(players) {
  let s = L.flip(fresh(players), 0, 1000).state;
  return L.flip(s, twin(s, 0), 3000).state;
}
test('ida e volta guarda o tempo decorrido', () => {
  const st = mem();
  const s = oneMatch(1);
  L.saveGame(st, s, 11000);
  const back = L.loadGame(st, 500000);
  assert.deepEqual(back, { ...s, startedAt: 490000 });
  assert.equal(L.elapsedSeconds(back, 500000), 10);
});
test('volta sem carta à espera e passa a vez do par errado', () => {
  const st = mem();
  let s = oneMatch(2);
  const a = s.cards.findIndex(c => !c.matched);
  s = L.flip(s, a, 4000).state;
  L.saveGame(st, s, 5000);
  assert.deepEqual(L.loadGame(st, 9000).open, []);
  s = L.flip(s, other(s, a), 5000).state;
  L.saveGame(st, s, 6000);
  const back = L.loadGame(st, 9000);
  assert.deepEqual(back.open, []);
  assert.equal(back.current, 1);
  assert.equal(back.moves, 2);
});
test('sem jogada completa ou terminada não conta', () => {
  const st = mem();
  L.saveGame(st, L.flip(fresh(), 0, 1000).state, 2000);
  assert.equal(L.loadGame(st, 2000), null);
  L.saveGame(st, oneMatch(1), 4000);
  L.saveGame(st, { ...oneMatch(1), status: 'won', finishedAt: 4000 }, 4000);
  assert.equal(L.loadGame(st, 5000), null);
});
test('baralho inconsistente é recusado', () => {
  const st = mem();
  L.saveGame(st, oneMatch(1), 4000);
  const good = JSON.parse(st.getItem('luna-memoria:game'));
  for (const patch of [{ cards: good.cards.slice(2) }, { level: 'x' }, { scores: [5, 0] }, { elapsedMs: -1 }, { open: [99] }, { players: 3 },
    { cards: good.cards.map((c, i) => (i ? c : { ...c, symbol: 'z' })) }]) {
    assert.equal(L.loadGame(mem({ 'luna-memoria:game': JSON.stringify({ ...good, ...patch }) }), 5000), null, JSON.stringify(patch));
  }
});

test('salvo inválido ou storage quebrado não vira partida', () => {
  for (const text of ['{', 'null', '[]', '{}', '"x"', '42']) {
    const st = mem({ 'luna-memoria:game': text });
    assert.equal(L.loadGame(st, 0), null, text);
  }
  assert.equal(L.loadGame(boom, 0), null);
});
