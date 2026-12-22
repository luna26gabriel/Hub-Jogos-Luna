import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLogic } from './load-logic.mjs';

const {
  VELHA_CONFIG, LINES, mulberry32, newGame, play, emptyCells, winningCell, chooseMove, nextStarter,
  emptyStats, recordResult, loadStats, saveStats, loadLevel, saveLevel, loadPlayers, savePlayers,
  historyEntry, recordRows
} = loadLogic();

const from = (s, turn = 'X') => ({ ...newGame('X'), board: [...s].map(c => (c === '.' ? null : c)), turn });
const memory = (initial = {}) => {
  const data = { ...initial };
  return { data, getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
};
const broken = { getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('cota'); } };
const zero = { w: 0, d: 0, l: 0 };
const zeros = { facil: zero, medio: zero, dificil: zero };

test('config, linhas e jogo novo', () => {
  assert.deepEqual(VELHA_CONFIG, { cpuDelayMs: 400 });
  assert.equal(new Set(LINES.map(l => l.join())).size, 8);
  assert.deepEqual(newGame('O'), { board: Array(9).fill(null), turn: 'O', starter: 'O', status: 'playing', winner: null, line: null });
});
test('jogada passa a vez sem alterar o estado anterior', () => {
  const s0 = newGame('X');
  const s1 = play(s0, 4);
  assert.equal(s1.board[4], 'X'); assert.equal(s1.turn, 'O'); assert.equal(s1.status, 'playing');
  assert.equal(s0.board[4], null);
  assert.equal(play(s1, 0).board[0], 'O');
});
test('vitória nas 8 linhas', () => {
  for (const line of LINES) {
    const board = Array(9).fill(null); board[line[0]] = board[line[1]] = 'X';
    const s = play({ ...newGame('X'), board }, line[2]);
    assert.equal(s.status, 'won'); assert.equal(s.winner, 'X'); assert.deepEqual([...s.line].sort(), [...line].sort());
  }
});
test('nona jogada que vence não é empate', () => assert.equal(play(from('XXOOXXOO.'), 8).status, 'won'));
test('tabuleiro cheio sem linha é empate', () => {
  const s = play(from('XOXXOOOX.'), 8);
  assert.equal(s.status, 'draw'); assert.equal(s.winner, null); assert.equal(s.line, null);
});
test('jogada inválida devolve o mesmo estado', () => {
  const s = play(newGame('X'), 4);
  assert.equal(play(s, 4), s); assert.equal(play(s, 9), s); assert.equal(play(s, -1), s); assert.equal(play(s, 1.5), s);
  const won = play(from('XX.OO....'), 2);
  assert.equal(play(won, 8), won);
});
test('emptyCells e winningCell', () => {
  assert.deepEqual(emptyCells(from('XO.OXXXO.').board), [2, 8]);
  assert.equal(winningCell(from('XX.......').board, 'X'), 2);
  assert.equal(winningCell(from('XX.......').board, 'O'), -1);
  assert.equal(winningCell(from('XXO......').board, 'X'), -1);
});
test('médio: ganha antes de bloquear, e bloqueia', () => {
  assert.equal(chooseMove(from('XX.OO...X', 'O'), 'medio', mulberry32(1)), 5);
  assert.equal(chooseMove(from('XX.O.....', 'O'), 'medio', mulberry32(1)), 2);
});
test('médio sem ameaça joga ao acaso em casa vazia', () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) seen.add(chooseMove(from('....X....', 'O'), 'medio', mulberry32(i)));
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 5, 6, 7, 8]);
});
test('fácil: só casas vazias', () => {
  for (let i = 0; i < 200; i++) assert.ok([2, 8].includes(chooseMove(from('XO.OXXXO.', 'O'), 'facil', mulberry32(i))));
});
test('difícil: nunca perde, em nenhuma sequência', () => {
  const walk = (s, cpu) => {
    if (s.status === 'won') { assert.equal(s.winner, cpu); return; }
    if (s.status === 'draw') return;
    if (s.turn === cpu) walk(play(s, chooseMove(s, 'dificil', mulberry32(7))), cpu);
    else for (const c of emptyCells(s.board)) walk(play(s, c), cpu);
  };
  walk(newGame('X'), 'O'); walk(newGame('O'), 'O');
});
test('difícil: ganha o quanto antes', () => {
  // Há vitória imediata na casa 5; qualquer outra jogada que ainda force a vitória demora mais.
  for (let i = 0; i < 50; i++) assert.equal(chooseMove(from('XX.OO...X', 'O'), 'dificil', mulberry32(i)), 5);
});
test('difícil: sorteia entre jogadas empatadas', () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) seen.add(chooseMove(newGame('O'), 'dificil', mulberry32(i)));
  assert.ok(seen.size > 1);
});
test('nextStarter alterna a cada partida terminada', () => {
  assert.equal(nextStarter(play(from('XX.......'), 2)), 'O');
  assert.equal(nextStarter(play(from('XOXXOOOX.'), 8)), 'O');
  assert.equal(nextStarter({ ...play(from('XX.......'), 2), starter: 'O' }), 'X');
  assert.equal(nextStarter(play(newGame('X'), 0)), 'X');
  assert.equal(nextStarter(newGame('O')), 'O');
});
test('recordResult soma só no nível jogado', () => {
  const s0 = emptyStats();
  assert.deepEqual(s0, zeros);
  let s = recordResult(s0, 'medio', 'X');
  s = recordResult(s, 'medio', null);
  s = recordResult(s, 'medio', 'O');
  s = recordResult(s, 'medio', 'O');
  assert.deepEqual(s, { ...zeros, medio: { w: 1, d: 1, l: 2 } });
  assert.deepEqual(s0, zeros);
});
test('estatística: grava, lê e volta a zero quando corrompida', () => {
  const st = memory();
  saveStats(st, recordResult(emptyStats(), 'facil', 'X'));
  assert.ok('luna-jogo-da-velha:stats' in st.data);
  assert.deepEqual(loadStats(st), { ...zeros, facil: { w: 1, d: 0, l: 0 } });
  for (const bad of ['abc', '[]', 'null', '7', '{"facil":null}', '{"facil":{"w":"1","d":0,"l":0}}', '{"facil":{"w":-1,"d":0,"l":0}}']) {
    assert.deepEqual(loadStats(memory({ 'luna-jogo-da-velha:stats': bad })), zeros, bad);
  }
  const partial = memory({ 'luna-jogo-da-velha:stats': '{"medio":{"w":2,"d":1,"l":0}}' });
  assert.deepEqual(loadStats(partial), { ...zeros, medio: { w: 2, d: 1, l: 0 } });
});
test('nível e jogadores: padrão e gravação', () => {
  const st = memory();
  assert.equal(loadLevel(st), 'facil'); assert.equal(loadPlayers(st), 1);
  saveLevel(st, 'dificil'); savePlayers(st, 2);
  assert.equal(st.data['luna-jogo-da-velha:level'], 'dificil'); assert.equal(st.data['luna-jogo-da-velha:players'], '2');
  assert.equal(loadLevel(st), 'dificil'); assert.equal(loadPlayers(st), 2);
  for (const bad of ['abc', 'toString']) assert.equal(loadLevel(memory({ 'luna-jogo-da-velha:level': bad })), 'facil');
});
test('storage que lança não quebra', () => {
  assert.deepEqual(loadStats(broken), zeros);
  assert.equal(loadLevel(broken), 'facil'); assert.equal(loadPlayers(broken), 1);
  saveStats(broken, emptyStats()); saveLevel(broken, 'medio'); savePlayers(broken, 2);
});
test('historyEntry, 1 jogador', () => {
  const win = play(from('XX.......'), 2);
  const loss = play(from('OO.......', 'O'), 2);
  const draw = play(from('XOXXOOOX.'), 8);
  assert.deepEqual(historyEntry(win, 1, 'medio'), { level: 'Médio', result: 'Venceu', detail: '' });
  assert.deepEqual(historyEntry(loss, 1, 'medio'), { level: 'Médio', result: 'Perdeu', detail: '' });
  assert.deepEqual(historyEntry(draw, 1, 'medio'), { level: 'Médio', result: 'Empate', detail: '' });
});
test('historyEntry, 2 jogadores', () => {
  const x = play(from('XX.......'), 2);
  const o = play(from('OO.......', 'O'), 2);
  const draw = play(from('XOXXOOOX.'), 8);
  assert.deepEqual(historyEntry(x, 2, 'medio'), { level: '2 jogadores', result: 'Jogador 1 venceu', detail: '' });
  assert.deepEqual(historyEntry(o, 2, 'medio'), { level: '2 jogadores', result: 'Jogador 2 venceu', detail: '' });
  assert.deepEqual(historyEntry(draw, 2, 'medio'), { level: '2 jogadores', result: 'Empate', detail: '' });
});
test('recordRows', () => {
  const stats = { ...emptyStats(), facil: { w: 3, d: 1, l: 2 } };
  assert.deepEqual(recordRows(stats), [['Fácil', '3 V · 1 E · 2 D'], ['Médio', '—'], ['Difícil', '—']]);
});
test('a pergunta de recomeço usa o modal do site, não o do navegador', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /window\.confirm/);
  assert.match(html, /LunaConfirm\.ask\(/);
});
