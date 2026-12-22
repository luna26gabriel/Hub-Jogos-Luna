import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const { MEGA_CONFIG, mulberry32, newGame, play, legalMoves, evaluate, chooseMove } = loadLogic();

const LEVELS = ['facil', 'medio', 'dificil'];
const small = s => [...s].map(c => (c === '.' ? null : c));
const EMPTY = '.........';
const WON_X = 'XXX......';
const WON_O = 'OOO......';
const RESULTS = { [WON_X]: 'X', [WON_O]: 'O' };
// Estado montado à mão: só os tabuleiros que importam, e o que mais for preciso.
const from = (over, extra = {}) => {
  const texts = Array.from({ length: 9 }, (_, b) => over[b] ?? EMPTY);
  return { ...newGame('X'), cells: texts.map(small), boards: texts.map(t => RESULTS[t] ?? null), ...extra };
};
const choose = (state, level, seed = 1, config = MEGA_CONFIG) => chooseMove(state, level, mulberry32(seed), config);
const isLegal = (state, [b, c]) => legalMoves(state).some(([x, y]) => x === b && y === c);
const alwaysChooses = (state, level, expected, config = MEGA_CONFIG) => {
  for (let seed = 0; seed < 20; seed++) assert.deepEqual(choose(state, level, seed, config), expected, 'semente ' + seed);
};
// Jogo completo; levels diz o nível de cada símbolo.
const match = (seed, starter, levels, config) => {
  const rng = mulberry32(seed);
  let s = newGame(starter);
  while (s.status === 'playing') {
    const move = chooseMove(s, levels[s.turn], rng, config);
    assert.ok(isLegal(s, move), levels[s.turn] + ' jogou fora: ' + move);
    s = play(s, ...move);
  }
  return s;
};

for (const level of LEVELS) {
  test(level + ': 50 partidas só com jogadas válidas', () => {
    for (let i = 0; i < 50; i++) match(i, i % 2 ? 'O' : 'X', { X: level, O: level }, { ...MEGA_CONFIG, hardNodes: 200 });
  });
}
test('evaluate: oposta para cada lado e favorece quem joga livre', () => {
  assert.equal(evaluate(newGame('X'), 'X'), 8);
  assert.equal(evaluate(newGame('X'), 'O'), -8);
  const s = from({ 0: WON_X, 4: 'OO.......' }, { target: 4 });
  assert.equal(evaluate(s, 'X'), -evaluate(s, 'O'));
});
test('médio fecha a partida antes de só vencer um pequeno', () => {
  alwaysChooses(from({ 0: WON_X, 1: WON_X, 2: 'XX.......', 5: 'XX.......' }), 'medio', [2, 2]);
});
test('médio vence um pequeno antes de bloquear', () => {
  alwaysChooses(from({ 3: 'XX.OO....' }, { target: 3 }), 'medio', [3, 2]);
});
test('médio bloqueia um pequeno', () => {
  alwaysChooses(from({ 3: 'OO.......' }, { target: 3 }), 'medio', [3, 2]);
});
test('médio bloqueia primeiro a vitória da partida', () => {
  alwaysChooses(from({ 0: WON_O, 1: WON_O, 2: 'OO.......', 5: 'OO.......' }), 'medio', [2, 2]);
});
test('difícil fecha a partida na hora', () => {
  const s = from({ 0: WON_X, 1: WON_X, 2: 'XX.......', 5: 'XX.......' });
  alwaysChooses(s, 'dificil', [2, 2]);
  alwaysChooses(s, 'dificil', [2, 2], { ...MEGA_CONFIG, hardNodes: 1 });
});
test('difícil faz a única jogada que evita a derrota na vez seguinte', () => {
  const s = from({ 0: WON_X, 1: WON_X, 2: 'XX.......', 4: '...XO.OXO' }, { target: 4, turn: 'O' });
  const safe = legalMoves(s).filter(move => {
    const next = play(s, ...move);
    return !legalMoves(next).some(reply => play(next, ...reply).status === 'won');
  });
  assert.deepEqual(safe, [[4, 5]]);
  alwaysChooses(s, 'dificil', [4, 5]);
});
test('difícil não altera o estado recebido', () => {
  const rng = mulberry32(7);
  let s = newGame('X');
  while (s.status === 'playing') {
    const before = JSON.stringify(s);
    const move = chooseMove(s, 'dificil', rng, { ...MEGA_CONFIG, hardNodes: 500 });
    assert.equal(JSON.stringify(s), before);
    s = play(s, ...move);
  }
});
test('difícil vence o fácil em pelo menos 8 de 10', () => {
  let wins = 0;
  for (let i = 0; i < 10; i++) {
    const s = match(i, i % 2 ? 'O' : 'X', { X: 'dificil', O: 'facil' }, { ...MEGA_CONFIG, hardNodes: 2000 });
    if (s.winner === 'X') wins++;
  }
  assert.ok(wins >= 8, 'vitórias: ' + wins);
});
