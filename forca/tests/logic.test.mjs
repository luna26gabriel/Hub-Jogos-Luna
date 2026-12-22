import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
const cfg = { ...L.FORCA_CONFIG, ads: { ...L.FORCA_CONFIG.ads, enabled: true } };
const g = w => L.newGame({ category: 'Teste', word: w });

test('normalizeLetter / isGuessable', () => {
  assert.equal(L.normalizeLetter('ç'), 'C'); assert.equal(L.normalizeLetter('ã'), 'A');
  assert.ok(L.isGuessable('é')); assert.ok(!L.isGuessable('-')); assert.ok(!L.isGuessable(' ')); assert.ok(!L.isGuessable('1'));
});
test('maskWord: acentos, espaço e hífen', () => {
  assert.deepEqual(L.maskWord('MAÇÃ', ['A']), [null, 'A', null, 'Ã']);
  assert.deepEqual(L.maskWord('MAÇÃ', ['C']), [null, null, 'Ç', null]);
  assert.deepEqual(L.maskWord('SÃO PAULO', []), [null, null, null, ' ', null, null, null, null, null]);
  assert.deepEqual(L.maskWord('BEIJA-FLOR', [])[5], '-');
});
test('isSolved ignora espaço e hífen', () => {
  assert.ok(L.isSolved('BEIJA-FLOR', ['B', 'E', 'I', 'J', 'A', 'F', 'L', 'O', 'R']));
  assert.ok(!L.isSolved('BEIJA-FLOR', ['B', 'E', 'I', 'J', 'A']));
});
test('pickEntry evita recentes e é determinístico', () => {
  const words = [{ category: 'Fruta', words: ['UVA X', 'KIWI', 'PERA'] }];
  const e = L.pickEntry(words, L.mulberry32(1), ['KIWI', 'PERA']);
  assert.deepEqual(e, { category: 'Fruta', word: 'UVA X' });
  assert.deepEqual(L.pickEntry(words, L.mulberry32(7), []), L.pickEntry(words, L.mulberry32(7), []));
  assert.ok(['UVA X', 'KIWI', 'PERA'].includes(L.pickEntry(words, L.mulberry32(3), ['UVA X', 'KIWI', 'PERA']).word));
});
test('acerto, erro, repetida e inválida', () => {
  let r = L.guessLetter(g('MAÇÃ'), 'a', cfg); assert.equal(r.result, 'hit');
  r = L.guessLetter(r.state, 'Z', cfg); assert.equal(r.result, 'miss'); assert.equal(r.state.errors, 1);
  const again = L.guessLetter(r.state, 'z', cfg); assert.equal(again.result, 'repeat'); assert.equal(again.state.errors, 1);
  assert.equal(L.guessLetter(r.state, '-', cfg).result, 'invalid');
});
test('vence revelando com ç e perde no 6º erro', () => {
  let s = g('MAÇÃ');
  for (const c of ['M', 'A', 'ç']) s = L.guessLetter(s, c, cfg).state;
  assert.equal(s.status, 'won');
  s = g('MAÇÃ');
  for (const c of 'BDEFGH') s = L.guessLetter(s, c, cfg).state;
  assert.equal(s.status, 'lost'); assert.equal(s.errors, 6);
  assert.equal(L.guessLetter(s, 'M', cfg).result, 'over');
});
test('chute: ignora hífen/acento; erro custa 2 e para em 6', () => {
  assert.equal(L.guessWord(g('GUARDA-CHUVA'), 'guarda chuva', cfg).state.status, 'won');
  assert.equal(L.guessWord(g('SÃO PAULO'), 'sao paulo', cfg).result, 'won');
  assert.equal(L.guessWord(g('MAÇÃ'), 'PERA', cfg).state.errors, 2);
  const five = { ...g('MAÇÃ'), errors: 5 };
  const r = L.guessWord(five, 'PERA', cfg);
  assert.equal(r.state.errors, 6); assert.equal(r.state.status, 'lost');
  assert.equal(L.guessWord(g('MAÇÃ'), ' - ', cfg).result, 'invalid');
});
test('dica: custa 1, recusada com 5 erros, pode vencer', () => {
  const r = L.useHint(g('KIWI'), L.mulberry32(1), cfg);
  assert.equal(r.state.errors, 1); assert.ok(['K', 'I', 'W'].includes(r.letter));
  const five = { ...g('KIWI'), errors: 5 };
  assert.deepEqual(L.useHint(five, L.mulberry32(1), cfg), { state: five, letter: null });
  const almost = { ...g('KIWI'), guessed: ['K', 'I'] };
  const last = L.useHint(almost, L.mulberry32(1), cfg);
  assert.equal(last.letter, 'W'); assert.equal(last.state.status, 'won');
});
test('anúncio: volta a 5 erros uma vez; desistir revela', () => {
  let s = { ...g('KIWI'), errors: 6, status: 'lost' };
  assert.ok(L.canWatchAd(s, cfg)); assert.ok(!L.isFinal(s, cfg));
  s = L.applyAdReward(s, cfg);
  assert.equal(s.status, 'playing'); assert.equal(s.errors, 5);
  s = L.guessLetter(s, 'Z', cfg).state;
  assert.equal(s.status, 'lost'); assert.ok(!L.canWatchAd(s, cfg)); assert.ok(L.isFinal(s, cfg));
  const fresh = { ...g('KIWI'), errors: 6, status: 'lost' };
  assert.ok(L.isFinal(L.giveUp(fresh), cfg)); assert.ok(L.giveUp(fresh).revealed);
});
test('publicidade desligada: derrota é final, sem anúncio recompensado', () => {
  const lost = { ...g('KIWI'), errors: 6, status: 'lost' };
  assert.equal(L.FORCA_CONFIG.ads.enabled, false);
  assert.equal(L.canWatchAd(lost, L.FORCA_CONFIG), false);
  assert.ok(L.isFinal(lost, L.FORCA_CONFIG));
  const r = L.syncStats(lost, L.emptyStats(), L.FORCA_CONFIG);
  assert.equal(r.stats.played, 1); assert.ok(r.state.recorded);
});
test('com publicidade ligada a recompensa continua funcionando', () => {
  const lost = { ...g('KIWI'), errors: 6, status: 'lost' };
  assert.equal(L.canWatchAd(lost, cfg), true);
});
test('recordResult e sequência', () => {
  let s = L.recordResult(L.emptyStats(), true); s = L.recordResult(s, true);
  assert.deepEqual(s, { played: 2, wins: 2, currentStreak: 2, maxStreak: 2 });
  s = L.recordResult(s, false);
  assert.deepEqual(s, { played: 3, wins: 2, currentStreak: 0, maxStreak: 2 });
});
test('syncStats: não grava enquanto há anúncio; grava uma vez só', () => {
  const lost = { ...g('KIWI'), errors: 6, status: 'lost' };
  assert.equal(L.syncStats(lost, L.emptyStats(), cfg).stats.played, 0);
  const won = L.applyAdReward(lost, cfg);
  const r = L.syncStats({ ...won, status: 'won' }, L.emptyStats(), cfg);
  assert.equal(r.stats.wins, 1); assert.ok(r.state.recorded);
  assert.equal(L.syncStats(r.state, r.stats, cfg).stats, r.stats);
});
test('storage: ida e volta, corrompido e com erro', () => {
  const mem = {}; const st = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  const game = L.guessLetter(g('KIWI'), 'K', cfg).state;
  L.saveGame(st, game); assert.deepEqual(L.loadGame(st), game);
  const bad = { getItem: () => '{"word":1}', setItem() {} };
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.equal(L.loadGame(bad), null); assert.deepEqual(L.loadStats(boom), L.emptyStats());
  assert.doesNotThrow(() => L.saveStats(boom, L.emptyStats()));
  for (let i = 0; i < 35; i++) L.pushRecent(st, 'W' + i, cfg);
  assert.equal(L.loadRecent(st).length, 30); assert.equal(L.loadRecent(st).at(-1), 'W34');
});
test('historyEntry: vitória, derrota, singular e sem erros', () => {
  const won = { ...g('KIWI'), status: 'won', errors: 2 };
  assert.deepEqual(L.historyEntry(won), { level: 'Padrão', result: 'Venceu', detail: '2 erros' });
  assert.deepEqual(L.historyEntry({ ...won, errors: 1 }), { level: 'Padrão', result: 'Venceu', detail: '1 erro' });
  assert.deepEqual(L.historyEntry({ ...won, errors: 0 }), { level: 'Padrão', result: 'Venceu', detail: 'Sem erros' });
  assert.deepEqual(L.historyEntry({ ...won, status: 'lost', errors: 6 }), { level: 'Padrão', result: 'Perdeu', detail: '6 erros' });
});
test('recordRows: sem partidas e com estatística', () => {
  assert.deepEqual(L.recordRows(L.emptyStats()), [['Vitórias', '—'], ['Sequência atual', '0'], ['Maior sequência', '0']]);
  assert.deepEqual(L.recordRows({ played: 20, wins: 12, currentStreak: 4, maxStreak: 7 }),
    [['Vitórias', '12 de 20'], ['Sequência atual', '4'], ['Maior sequência', '7']]);
});
