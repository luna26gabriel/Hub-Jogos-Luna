import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLogic } from './load-logic.mjs';

const {
  MEGA_CONFIG, LINES, mulberry32, newGame, play, legalBoards, legalMoves, nextStarter,
  emptyStats, recordResult, loadStats, saveStats, loadLevel, saveLevel, loadPlayers, savePlayers,
  saveGame, loadGame, newMatchId, historyEntry, recordRows
} = loadLogic();

const GAME_KEY = 'luna-mega-jogo-da-velha:game';
const memory = (initial = {}) => {
  const data = { ...initial };
  return {
    data,
    getItem: k => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); }
  };
};
const broken = {
  getItem() { throw new Error('bloqueado'); },
  setItem() { throw new Error('cota'); }
};
const zero = { w: 0, d: 0, l: 0 };
const zeros = { facil: zero, medio: zero, dificil: zero };

const small = s => [...s].map(c => (c === '.' ? null : c));
const EMPTY = '.........';
const WON_X = 'XXX......';
const WON_O = 'OOO......';
const FULL = 'XOXXOOOXX';
const resultOf = s => ({ [EMPTY]: null, [WON_X]: 'X', [WON_O]: 'O', [FULL]: 'draw' })[s] ?? null;
// Estado montado à mão: nove tabuleiros em texto, e o que mais for preciso.
const from = (texts, extra = {}) => ({
  ...newGame('X'), cells: texts.map(small), boards: texts.map(resultOf), ...extra
});
const nine = (over = {}) => Array.from({ length: 9 }, (_, b) => over[b] ?? EMPTY);
const playAll = (state, moves) => moves.reduce((s, [b, c]) => {
  const next = play(s, b, c);
  assert.notEqual(next, s, 'jogada recusada: ' + b + ',' + c);
  return next;
}, state);
const randomGame = (seed, stopAt = Infinity) => {
  const rng = mulberry32(seed);
  let s = newGame(seed % 2 ? 'O' : 'X');
  while (s.status === 'playing' && s.moves < stopAt) {
    const moves = legalMoves(s);
    assert.ok(moves.length > 0, 'sem opção com a partida em andamento');
    const [b, c] = moves[Math.floor(rng() * moves.length)];
    const next = play(s, b, c);
    assert.notEqual(next, s);
    s = next;
  }
  return s;
};

test('config, linhas e jogo novo', () => {
  assert.deepEqual(MEGA_CONFIG, { cpuDelayMs: 400, hardNodes: 20000 });
  assert.equal(new Set(LINES.map(l => l.join())).size, 8);
  assert.deepEqual(newGame('O'), {
    cells: Array.from({ length: 9 }, () => Array(9).fill(null)), boards: Array(9).fill(null),
    target: null, turn: 'O', starter: 'O', status: 'playing', winner: null, line: null, moves: 0, last: null
  });
  assert.notEqual(newGame('X').cells[0], newGame('X').cells[1]);
});
test('primeira jogada é livre e a casa manda o adversário para o tabuleiro', () => {
  const s0 = newGame('X');
  assert.equal(legalMoves(s0).length, 81);
  assert.deepEqual(legalBoards(s0), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  const s1 = play(s0, 4, 2);
  assert.equal(s1.target, 2); assert.equal(s1.cells[4][2], 'X'); assert.equal(s1.turn, 'O');
  assert.equal(s1.moves, 1); assert.deepEqual(s1.last, [4, 2]);
  assert.deepEqual(legalBoards(s1), [2]);
  assert.equal(legalMoves(s1).length, 9);
  assert.ok(legalMoves(s1).every(([b]) => b === 2));
  assert.equal(s0.cells[4][2], null); assert.equal(s0.moves, 0);
});
test('jogada inválida devolve o mesmo objeto', () => {
  const s = play(newGame('X'), 4, 4);
  assert.equal(play(s, 0, 0), s, 'fora do destino');
  assert.equal(play(s, 4, 4), s, 'casa ocupada');
  for (const [b, c] of [[4, 9], [4, -1], [4, 1.5], [9, 0], [-1, 0], ['4', 0], [4, '0']]) assert.equal(play(s, b, c), s);
  const won = play(from(nine({ 0: WON_X, 1: WON_X, 2: 'XX.......' })), 2, 2);
  assert.equal(won.status, 'won');
  assert.equal(play(won, 5, 5), won);
  assert.deepEqual(legalBoards(won), []); assert.deepEqual(legalMoves(won), []);
});
test('vencer um pequeno marca o grande; cheio sem linha vira draw', () => {
  const win = play(from(nine({ 3: 'XX.......' })), 3, 2);
  assert.equal(win.boards[3], 'X'); assert.equal(win.status, 'playing');
  const full = play(from(nine({ 3: 'XOXXOOOX.' })), 3, 8);
  assert.equal(full.boards[3], 'draw'); assert.equal(full.status, 'playing');
});
test('destino já terminado deixa a escolha livre entre os abertos', () => {
  const s = play(from(nine({ 2: WON_X, 6: FULL })), 4, 2);
  assert.equal(s.target, null);
  assert.deepEqual(legalBoards(s), [0, 1, 3, 4, 5, 7, 8]);
  assert.ok(legalMoves(s).every(([b]) => b !== 2 && b !== 6));
});
test('destino terminado pela própria jogada também deixa livre', () => {
  const s = play(from(nine({ 2: 'XX.......' })), 2, 2);
  assert.equal(s.boards[2], 'X'); assert.equal(s.target, null);
  assert.deepEqual(legalBoards(s), [0, 1, 3, 4, 5, 6, 7, 8]);
});
test('três pequenos alinhados vencem a partida', () => {
  for (const line of LINES) {
    const [a, b, c] = line;
    const s = play(from(nine({ [a]: WON_X, [b]: WON_X, [c]: 'XX.......' })), c, 2);
    assert.equal(s.status, 'won'); assert.equal(s.winner, 'X'); assert.equal(s.target, null);
    assert.deepEqual(s.line, line);
  }
});
test('linha no grande fechada no último pequeno aberto é vitória, não empate', () => {
  const texts = [WON_X, WON_X, 'XX.......', WON_O, WON_O, WON_X, WON_X, WON_O, WON_O];
  const s = play(from(texts), 2, 2);
  assert.ok(s.boards.every(Boolean));
  assert.equal(s.status, 'won'); assert.equal(s.winner, 'X'); assert.deepEqual(s.line, [0, 1, 2]);
});
test('tabuleiro empatado não conta em linha', () => {
  const s = play(from(nine({ 0: FULL, 1: FULL, 2: 'XOXXOOOX.' })), 2, 8);
  assert.equal(s.boards[2], 'draw'); assert.equal(s.status, 'playing'); assert.equal(s.line, null);
});
test('todos terminados sem linha é empate', () => {
  const texts = [WON_X, WON_O, WON_X, WON_X, WON_O, WON_O, WON_O, WON_X, 'XOXXOOOX.'];
  const s = play(from(texts), 8, 8);
  assert.equal(s.status, 'draw'); assert.equal(s.winner, null); assert.equal(s.line, null); assert.equal(s.target, null);
  assert.deepEqual(legalMoves(s), []);
});
test('300 partidas ao acaso terminam em até 81 jogadas', () => {
  for (let i = 0; i < 300; i++) {
    const s = randomGame(i);
    assert.notEqual(s.status, 'playing');
    assert.ok(s.moves <= 81);
  }
});
test('nextStarter alterna só com a partida terminada', () => {
  assert.equal(nextStarter(newGame('X')), 'X');
  assert.equal(nextStarter(newGame('O')), 'O');
  assert.equal(nextStarter({ ...newGame('X'), status: 'won' }), 'O');
  assert.equal(nextStarter({ ...newGame('O'), status: 'draw' }), 'X');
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
  assert.ok('luna-mega-jogo-da-velha:stats' in st.data);
  assert.deepEqual(loadStats(st), { ...zeros, facil: { w: 1, d: 0, l: 0 } });
  for (const bad of ['abc', '[]', 'null', '7', '{"facil":null}', '{"facil":{"w":"1","d":0,"l":0}}', '{"facil":{"w":-1,"d":0,"l":0}}']) {
    assert.deepEqual(loadStats(memory({ 'luna-mega-jogo-da-velha:stats': bad })), zeros, bad);
  }
});
test('nível e jogadores: padrão e gravação', () => {
  const st = memory();
  assert.equal(loadLevel(st), 'facil'); assert.equal(loadPlayers(st), 1);
  saveLevel(st, 'dificil'); savePlayers(st, 2);
  assert.equal(st.data['luna-mega-jogo-da-velha:level'], 'dificil');
  assert.equal(st.data['luna-mega-jogo-da-velha:players'], '2');
  assert.equal(loadLevel(st), 'dificil'); assert.equal(loadPlayers(st), 2);
  for (const bad of ['abc', 'toString']) assert.equal(loadLevel(memory({ 'luna-mega-jogo-da-velha:level': bad })), 'facil');
});
test('storage que lança não quebra', () => {
  assert.deepEqual(loadStats(broken), zeros);
  assert.equal(loadLevel(broken), 'facil'); assert.equal(loadPlayers(broken), 1);
  assert.equal(loadGame(broken), null);
  saveStats(broken, emptyStats()); saveLevel(broken, 'medio'); savePlayers(broken, 2);
  saveGame(broken, { state: newGame('X'), players: 1, level: 'facil' });
});
test('partida salva: grava e lê igual', () => {
  const st = memory();
  assert.equal(loadGame(st), null);
  const saves = [
    { state: newGame('O'), players: 2, level: 'facil' },
    { state: play(newGame('X'), 4, 2), players: 1, level: 'medio' }
  ];
  for (let i = 0; i < 60; i++) {
    const state = randomGame(i, 5 + i);
    if (state.status === 'playing') saves.push({ state, players: 1, level: 'dificil' });
  }
  assert.ok(saves.some(s => s.state.moves > 0 && s.state.target === null), 'falta caso de escolha livre');
  assert.ok(saves.some(s => s.state.boards.some(Boolean)), 'falta caso com pequeno terminado');
  for (const save of saves) {
    saveGame(st, save);
    assert.ok(GAME_KEY in st.data);
    assert.deepEqual(loadGame(st), save);
  }
});
test('partida salva: o id vai e volta', () => {
  const st = memory();
  const save = { state: newGame('O'), players: 1, level: 'medio', id: 'abc-123' };
  saveGame(st, save);
  assert.deepEqual(loadGame(st), save);
});
test('partida salva antiga, sem id ou com id inválido, continua aceita', () => {
  const old = { state: newGame('X'), players: 2, level: 'facil' };
  for (const id of [undefined, '', 7, null]) {
    const loaded = loadGame(memory({ [GAME_KEY]: JSON.stringify({ ...old, id }) }));
    assert.deepEqual(loaded, old, String(id));
  }
});
test('id de partida muda mesmo no mesmo milissegundo', () => {
  const rng = mulberry32(1);
  const ids = Array.from({ length: 200 }, () => newMatchId(1000, rng));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every(id => typeof id === 'string' && id));
});
test('historyEntry leva o id da partida', () => {
  assert.equal(historyEntry({ ...newGame('X'), status: 'draw', moves: 40 }, 2, 'facil', 'abc').id, 'abc');
});
test('partida salva corrompida ou impossível vira null', () => {
  const good = { state: playAll(newGame('X'), [[4, 2], [2, 4]]), players: 1, level: 'facil' };
  const load = text => loadGame(memory({ [GAME_KEY]: text }));
  const tampered = change => {
    const copy = structuredClone(good);
    change(copy, copy.state);
    return load(JSON.stringify(copy));
  };
  assert.deepEqual(tampered(() => {}), good);
  for (const bad of ['', 'abc', '{}', 'null', '7', '[]', '{"state":null,"players":1,"level":"facil"}']) assert.equal(load(bad), null, bad);
  const cases = {
    'jogadores': save => { save.players = 3; },
    'nível': save => { save.level = 'toString'; },
    'cells incompleto': (_, s) => { s.cells.pop(); },
    'pequeno incompleto': (_, s) => { s.cells[0].pop(); },
    'pequeno que não é lista': (_, s) => { s.cells[0] = 'XXXXXXXXX'; },
    'símbolo desconhecido': (_, s) => { s.cells[0][0] = 'Z'; },
    'boards não corresponde': (_, s) => { s.boards[0] = 'X'; },
    'boards incompleto': (_, s) => { s.boards.pop(); },
    'destino que não segue a última jogada': (_, s) => { s.target = 5; },
    'destino livre indevido': (_, s) => { s.target = null; },
    'vez errada': (_, s) => { s.turn = 'O'; },
    'quem começou errado': (_, s) => { s.starter = 'Z'; },
    'contagem errada': (_, s) => { s.moves = 4; },
    'símbolos desbalanceados': (_, s) => { s.cells[4][2] = 'O'; },
    'sem a última jogada': (_, s) => { s.last = null; },
    'última jogada em casa vazia': (_, s) => { s.last = [0, 0]; },
    'última jogada do jogador errado': (_, s) => { s.last = [4, 2]; s.target = 2; },
    'última jogada fora de faixa': (_, s) => { s.last = [9, 4]; },
    'encerrada': (_, s) => { s.status = 'won'; },
    'com vencedor': (_, s) => { s.winner = 'X'; },
    'com linha': (_, s) => { s.line = [0, 1, 2]; }
  };
  for (const [name, change] of Object.entries(cases)) assert.equal(tampered(change), null, name);
});
test('partida salva com destino terminado ou já decidida vira null', () => {
  const load = state => {
    const st = memory();
    saveGame(st, { state, players: 2, level: 'facil' });
    return loadGame(st);
  };
  // Partida de verdade em que a última jogada apontou para um tabuleiro terminado.
  let state;
  for (let i = 0; !state; i++) {
    const s = randomGame(i, 40);
    if (s.status === 'playing' && s.boards[s.last[1]] !== null) state = s;
  }
  assert.ok(load(state));
  assert.equal(load({ ...state, target: state.last[1] }), null);
  for (let i = 0; i < 20; i++) {
    const over = randomGame(i);
    assert.equal(load(over), null, 'encerrada');
    assert.equal(load({ ...over, status: 'playing', winner: null, line: null }), null, 'decidida marcada como em andamento');
  }
});
const finished = (winner, extra = {}) => ({
  ...newGame('X'), status: winner ? 'won' : 'draw', winner, moves: 34, ...extra
});
test('historyEntry, 1 jogador', () => {
  assert.deepEqual(historyEntry(finished('X'), 1, 'medio'), { level: 'Médio', result: 'Venceu', detail: '34 jogadas' });
  assert.deepEqual(historyEntry(finished('O'), 1, 'medio'), { level: 'Médio', result: 'Perdeu', detail: '34 jogadas' });
  assert.deepEqual(historyEntry(finished(null), 1, 'medio'), { level: 'Médio', result: 'Empate', detail: '34 jogadas' });
});
test('historyEntry, 2 jogadores', () => {
  assert.deepEqual(historyEntry(finished('X'), 2, 'medio'), { level: '2 jogadores', result: 'Jogador 1 venceu', detail: '34 jogadas' });
  assert.deepEqual(historyEntry(finished('O'), 2, 'medio'), { level: '2 jogadores', result: 'Jogador 2 venceu', detail: '34 jogadas' });
  assert.deepEqual(historyEntry(finished(null), 2, 'medio'), { level: '2 jogadores', result: 'Empate', detail: '34 jogadas' });
});
test('recordRows', () => {
  const stats = { ...emptyStats(), facil: { w: 3, d: 1, l: 2 } };
  assert.deepEqual(recordRows(stats), [['Fácil', '3 V · 1 E · 2 D'], ['Médio', '—'], ['Difícil', '—']]);
});

test('a página pergunta pelo modal do site, sem window.confirm', () => {
  assert.doesNotMatch(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /window\.confirm/);
});
