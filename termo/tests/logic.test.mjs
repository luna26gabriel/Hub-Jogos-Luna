import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLogic } from './load-logic.mjs';

test('termo-logic carrega e expõe TERMO_CONFIG', () => {
  const L = loadLogic();
  assert.deepEqual(L.TERMO_CONFIG, { wordLength: 5, maxAttempts: 6, epoch: '2026-01-01', ads: { enabled: false, maxPerGame: 1, rowsPerAd: 1 } });
});

test('valores do termo-logic são do realm do teste', () => {
  const L = loadLogic();
  assert.equal(Object.getPrototypeOf(L.TERMO_CONFIG), Object.prototype);
});

const L = loadLogic();
test('normalize', () => { assert.equal(L.normalize('AÇÃO'), 'acao'); });
test('buildDictionary: primeira forma vence', () => {
  const d = L.buildDictionary(['série', 'serie', 'termo']);
  assert.equal(d.get('serie'), 'série'); assert.equal(d.get('termo'), 'termo');
});
test('scoreGuess básico e acentos', () => {
  assert.deepEqual(L.scoreGuess('termo', 'termo'), Array(5).fill('correct'));
  assert.deepEqual(L.scoreGuess('saude', 'saúde'), Array(5).fill('correct'));
});
test('scoreGuess letras repetidas', () => {
  assert.deepEqual(L.scoreGuess('terra', 'termo'), ['correct', 'correct', 'correct', 'absent', 'absent']);
  assert.deepEqual(L.scoreGuess('arara', 'barco'), ['present', 'present', 'absent', 'absent', 'absent']);
});
test('keyboardStates prioriza correct', () => {
  const k = L.keyboardStates(['arara', 'barco'], 'barco');
  assert.equal(k.a, 'correct'); assert.equal(k.b, 'correct');
});
test('dayIndex', () => {
  assert.equal(L.dayIndex(new Date(2026, 0, 1, 23, 59), '2026-01-01'), 0);
  assert.equal(L.dayIndex(new Date(2026, 0, 2, 0, 1), '2026-01-01'), 1);
  assert.equal(L.dayIndex(new Date(2026, 2, 10, 12), '2026-01-01'), 68);
});
test('answerForDay cicla', () => {
  assert.equal(L.answerForDay(['a', 'b', 'c'], 4), 'b');
  assert.equal(L.answerForDay(['a', 'b', 'c'], -1), 'c');
});

describe('estado da partida', () => {
  const dict = L.buildDictionary(['saúde', 'termo', 'mundo', 'livro', 'nunca', 'tempo', 'coisa', 'mesmo']);
  const cfg = { ...L.TERMO_CONFIG, ads: { ...L.TERMO_CONFIG.ads, enabled: true } };
  const lostState = { ...L.newGameState(0), status: 'lost', guesses: Array(6).fill('termo') };
  test('publicidade desligada: sem anúncio recompensado', () => {
    assert.equal(L.TERMO_CONFIG.ads.enabled, false);
    assert.equal(L.canWatchAd(lostState, L.TERMO_CONFIG), false);
  });
  test('com publicidade ligada a recompensa continua funcionando', () => {
    const on = { ...L.TERMO_CONFIG, ads: { ...L.TERMO_CONFIG.ads, enabled: true } };
    assert.equal(L.canWatchAd(lostState, on), true);
  });
  test('erros de palpite', () => {
    const s = L.newGameState(0);
    assert.equal(L.submitGuess(s, 'abc', dict, 'saúde', cfg).error, 'short');
    assert.equal(L.submitGuess(s, 'xxxxx', dict, 'saúde', cfg).error, 'unknown');
    assert.equal(L.submitGuess(s, 'xxxxx', dict, 'saúde', cfg).state, s);
  });
  test('acento preenchido e vitória', () => {
    const r = L.submitGuess(L.newGameState(0), 'SAUDE', dict, 'saúde', cfg);
    assert.deepEqual(r.state.guesses, ['saúde']); assert.equal(r.state.status, 'won');
    assert.equal(L.submitGuess(r.state, 'termo', dict, 'saúde', cfg).error, 'over');
  });
  test('derrota, anúncio libera 1 linha, depois acabou', () => {
    let s = L.newGameState(0);
    for (const w of ['termo', 'mundo', 'livro', 'nunca', 'tempo', 'coisa']) s = L.submitGuess(s, w, dict, 'saúde', cfg).state;
    assert.equal(s.status, 'lost'); assert.ok(L.canWatchAd(s, cfg));
    s = L.applyAdReward(s, cfg);
    assert.equal(s.status, 'playing'); assert.equal(L.maxRows(s, cfg), 7);
    s = L.submitGuess(s, 'mesmo', dict, 'saúde', cfg).state;
    assert.equal(s.status, 'lost'); assert.ok(!L.canWatchAd(s, cfg));
  });
  test('configurável: 2 anúncios × 2 linhas', () => {
    const c = { ...cfg, ads: { enabled: true, maxPerGame: 2, rowsPerAd: 2 } };
    const s = { ...L.newGameState(0), status: 'lost', adRetriesUsed: 1, guesses: Array(8).fill('termo') };
    assert.ok(L.canWatchAd(s, c)); assert.equal(L.maxRows(L.applyAdReward(s, c), c), 10);
  });
  test('não muta entrada; estado inicial e mensagens', () => {
    const s = L.newGameState(3);
    assert.deepEqual(s, { day: 3, guesses: [], status: 'playing', adRetriesUsed: 0, recorded: false, statsBefore: null });
    const r = L.submitGuess(s, 'termo', dict, 'saúde', cfg);
    assert.deepEqual(s.guesses, []); assert.notEqual(r.state, s);
    assert.deepEqual(L.MESSAGES, { short: 'Só palavras com 5 letras', unknown: 'Palavra não aceita' });
    const w = { ...s, status: 'won' };
    assert.equal(L.applyAdReward(w, cfg), w);
  });
});

test('recordResult: vitórias, sequência, derrota, buraco', () => {
  let s = L.recordResult(L.emptyStats(), 10, 3);
  assert.deepEqual(s, { played: 1, wins: 1, currentStreak: 1, maxStreak: 1, lastWinDay: 10, lastPlayedDay: 10, distribution: { '3': 1 } });
  s = L.recordResult(s, 11, 7);   assert.equal(s.currentStreak, 2); assert.equal(s.distribution['7'], 1);
  assert.equal(L.recordResult(s, 11, 2), s);              // idempotente no mesmo dia
  s = L.recordResult(s, 13, null); assert.equal(s.currentStreak, 0); assert.equal(s.maxStreak, 2); assert.equal(s.played, 3);
  s = L.recordResult(s, 14, 4);   s = L.recordResult(s, 16, 4); assert.equal(s.currentStreak, 1);
  assert.equal(L.displayedStreak(s, 17), 1); assert.equal(L.displayedStreak(s, 18), 0);
});
test('recordResult não altera a entrada', () => {
  const s0 = L.emptyStats();
  const s1 = L.recordResult(s0, 1, 2);
  assert.deepEqual(s0, L.emptyStats());
  assert.notEqual(s1.distribution, s0.distribution);
});
test('syncStats: perder → anúncio → ganhar conta 1 jogo e 1 vitória', () => {
  let state = { ...L.newGameState(5), status: 'lost', guesses: Array(6).fill('termo') };
  let r = L.syncStats(state, L.emptyStats());
  assert.equal(r.stats.played, 1); assert.equal(r.stats.wins, 0);
  r = L.syncStats({ ...r.state, status: 'playing', adRetriesUsed: 1 }, r.stats);
  assert.equal(r.stats.played, 0);
  r = L.syncStats({ ...r.state, status: 'won', guesses: Array(7).fill('termo') }, r.stats);
  assert.equal(r.stats.played, 1); assert.equal(r.stats.wins, 1); assert.equal(r.stats.distribution['7'], 1);
  assert.equal(L.syncStats(r.state, r.stats).stats, r.stats);
});
test('syncStats não muda partida em andamento', () => {
  const state = L.newGameState(2); const stats = L.emptyStats();
  const r = L.syncStats(state, stats);
  assert.equal(r.state, state); assert.equal(r.stats, stats);
});
test('storage corrompido, ausente ou que lança erro', () => {
  const bad = { getItem: () => '{oops', setItem() {} };
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepEqual(L.loadStats(bad), L.emptyStats());
  assert.deepEqual(L.loadState(boom, 3), L.newGameState(3));
  assert.doesNotThrow(() => L.saveStats(boom, L.emptyStats()));
  assert.deepEqual(L.loadStats(null), L.emptyStats());
  assert.deepEqual(L.loadState(undefined, 3), L.newGameState(3));
  assert.doesNotThrow(() => L.saveState(null, L.newGameState(3)));
});
test('load valida formato dos dados', () => {
  const mk = v => ({ getItem: () => JSON.stringify(v), setItem() {} });
  assert.deepEqual(L.loadStats(mk([1])), L.emptyStats());
  assert.deepEqual(L.loadStats(mk({ played: 4, distribution: 5 })), { ...L.emptyStats(), played: 4 });
  assert.deepEqual(L.loadState(mk({ day: 3, guesses: 'x', status: 'playing' }), 3), L.newGameState(3));
  assert.deepEqual(L.loadState(mk({ day: 3, guesses: [], status: 'weird' }), 3), L.newGameState(3));
  assert.deepEqual(L.loadState(mk(null), 3), L.newGameState(3));
});
test('loadState restaura hoje e descarta ontem', () => {
  const mem = {}; const st = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } };
  const s = { ...L.newGameState(3), guesses: ['termo'] };
  L.saveState(st, s);
  assert.deepEqual(L.loadState(st, 3), s);
  assert.deepEqual(L.loadState(st, 4), L.newGameState(4));
  L.saveStats(st, L.recordResult(L.emptyStats(), 3, 2));
  assert.equal(L.loadStats(st).wins, 1);
  assert.ok('luna-termo:state' in mem && 'luna-termo:stats' in mem);
});

test('dictionaryFor: a grafia da resposta vence a forma mais frequente', () => {
  const L = loadLogic();
  const cfg = L.TERMO_CONFIG;
  const plain = L.buildDictionary(['louca', 'louça']);
  assert.equal(L.submitGuess(L.newGameState(0), 'louca', plain, 'louça', cfg).state.guesses[0], 'louca');
  const dict = L.dictionaryFor(['louca', 'louça'], 'louça');
  const r = L.submitGuess(L.newGameState(0), 'louca', dict, 'louça', cfg);
  assert.deepEqual(r.state.guesses, ['louça']);
  assert.equal(r.state.status, 'won');
  assert.equal(L.dictionaryFor(['louca'], 'louça').get('louca'), 'louça');
});

test('acertar na última linha permitida resulta em won, não lost', () => {
  const L = loadLogic();
  const cfg = L.TERMO_CONFIG;
  const dict = L.buildDictionary(['termo', 'mundo', 'livro', 'nunca', 'tempo', 'coisa', 'saúde']);
  let s = L.newGameState(0);
  for (const w of ['termo', 'mundo', 'livro', 'nunca', 'tempo']) s = L.submitGuess(s, w, dict, 'saúde', cfg).state;
  assert.equal(s.status, 'playing');
  s = L.submitGuess(s, 'saude', dict, 'saúde', cfg).state;
  assert.equal(s.status, 'won');
  assert.equal(s.guesses.length, 6);
});

// Listas reais do jogo, tiradas do bloco termo-words.
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const words = new Function(html.match(/<script id="termo-words">([\s\S]*?)<\/script>/)[1] + ';return { 5: ANSWERS, 6: ANSWERS6 };')();

const memStorage = (mem = {}) => ({ mem, getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); } });
const POOL = ['termo', 'mundo', 'livro', 'nunca', 'tempo', 'coisa', 'mesmo', 'saúde', 'louça', 'carta', 'ponte', 'festa', 'ligar'];
const play = (id, guesses, answers) => {
  const dict = L.dictionaryFor(POOL, answers);
  let s = L.newGameState(7);
  for (const w of guesses) {
    const r = L.submitGuess(s, w, dict, answers, L.configFor(id));
    assert.equal(r.error, null, w);
    s = r.state;
  }
  return s;
};

describe('tipos de jogo', () => {
  test('tabela MODES e configFor', () => {
    assert.deepEqual(L.MODE_IDS, ['padrao', 'seis', 'duplo', 'quarteto']);
    assert.deepEqual(L.MODES, {
      padrao: { label: 'Padrão', letters: 5, words: 1, attempts: 6, offsets: [0] },
      seis: { label: '6 letras', letters: 6, words: 1, attempts: 6, offsets: [0] },
      duplo: { label: 'Duplo', letters: 5, words: 2, attempts: 7, offsets: [124, 249] },
      quarteto: { label: 'Quarteto', letters: 5, words: 4, attempts: 9, offsets: [373, 497, 621, 745] }
    });
    assert.deepEqual(L.configFor('padrao'), { ...L.TERMO_CONFIG, words: 1 });
    assert.deepEqual(L.configFor('quarteto'), { ...L.TERMO_CONFIG, maxAttempts: 9, words: 4 });
    assert.equal(L.configFor('seis').wordLength, 6);
  });

  test('palavras do dia 0 a 2000: Padrão igual ao de hoje, sem repetição entre os tipos de 5 letras', () => {
    for (let d = 0; d <= 2000; d++) {
      const padrao = L.answersForDay('padrao', d, words);
      assert.deepEqual(padrao, [L.answerForDay(words[5], d)]);
      const all = [...padrao, ...L.answersForDay('duplo', d, words), ...L.answersForDay('quarteto', d, words)];
      assert.equal(all.length, 7);
      assert.equal(new Set(all.map(L.normalize)).size, 7, 'dia ' + d + ': ' + all.join(' '));
      assert.deepEqual(L.answersForDay('seis', d, words), [L.answerForDay(words[6], d)]);
    }
  });

  test('dictionaryFor com várias respostas: cada uma na sua grafia', () => {
    const d = L.dictionaryFor(['louca', 'louça', 'saude', 'saúde'], ['louça', 'saúde']);
    assert.equal(d.get('louca'), 'louça');
    assert.equal(d.get('saude'), 'saúde');
  });

  test('solvedAt e solvedCount ignoram acentos', () => {
    assert.equal(L.solvedAt(['termo', 'saude'], 'saúde'), 1);
    assert.equal(L.solvedAt(['termo'], 'saúde'), -1);
    assert.equal(L.solvedCount(['saude', 'termo'], ['saúde', 'mundo', 'termo']), 2);
    assert.equal(L.solvedCount(['saude'], 'saúde'), 1);
  });

  test('Duplo: só ganha com as duas', () => {
    const answers = ['saúde', 'louça'];
    assert.equal(play('duplo', ['saude'], answers).status, 'playing');
    assert.equal(play('duplo', ['saude', 'louca'], answers).status, 'won');
    const filler = ['termo', 'mundo', 'livro', 'nunca', 'tempo'];
    assert.equal(play('duplo', ['saude', ...filler, 'louca'], answers).status, 'won');
    const lost = play('duplo', ['saude', ...filler, 'coisa'], answers);
    assert.equal(lost.status, 'lost');
    assert.equal(lost.solved, 1);
  });

  test('Quarteto: só ganha com as quatro, em até 9 tentativas', () => {
    const answers = ['saúde', 'louça', 'carta', 'ponte'];
    const filler = ['termo', 'mundo', 'livro', 'nunca', 'tempo'];
    assert.equal(play('quarteto', ['saude'], answers).status, 'playing');
    assert.equal(play('quarteto', ['saude', 'louca', 'carta', 'ponte'], answers).status, 'won');
    assert.equal(play('quarteto', [...filler, 'saude', 'louca', 'carta', 'ponte'], answers).status, 'won');
    const lost = play('quarteto', [...filler, 'coisa', 'saude', 'louca', 'carta'], answers);
    assert.equal(lost.status, 'lost');
    assert.equal(lost.guesses.length, 9);
    assert.equal(lost.solved, 3);
  });

  test('uma resposta: estado salvo sem campos novos', () => {
    assert.deepEqual(Object.keys(play('padrao', ['termo'], ['saúde'])), Object.keys(L.newGameState(7)));
  });

  test('6 letras: palpite de 5 é curto e a mensagem acompanha o tipo', () => {
    const cfg = L.configFor('seis');
    const r = L.submitGuess(L.newGameState(0), 'termo', L.buildDictionary(['termo', 'cabelo']), 'cabelo', cfg);
    assert.equal(r.error, 'short');
    assert.equal(L.errorMessage(r.error, cfg), 'Só palavras com 6 letras');
    assert.equal(L.errorMessage('short', L.TERMO_CONFIG), 'Só palavras com 5 letras');
    assert.equal(L.errorMessage('unknown', cfg), 'Palavra não aceita');
    assert.equal(L.errorMessage('over', cfg), undefined);
  });

  test('keyboardStatesFor: um estado por tabuleiro, até o acerto dele', () => {
    const k = L.keyboardStatesFor(['termo', 'mundo'], ['termo', 'mundo']);
    assert.deepEqual(k.t, ['correct', 'absent']);
    assert.deepEqual(k.u, [null, 'correct']); // 'mundo' veio depois do acerto do 1º tabuleiro
    assert.deepEqual(k.o, ['correct', 'correct']);
    assert.deepEqual(L.keyboardStatesFor(['termo'], 'termo').t, ['correct']);
    assert.deepEqual(L.keyboardStatesFor([], ['termo', 'mundo']), {});
  });

  test('chaves por tipo; salvar um não toca nos outros', () => {
    assert.equal(L.stateKey('padrao'), 'luna-termo:state');
    assert.equal(L.statsKey('padrao'), 'luna-termo:stats');
    assert.equal(L.stateKey('duplo'), 'luna-termo:state-duplo');
    assert.equal(L.statsKey('duplo'), 'luna-termo:stats-duplo');
    const st = memStorage();
    const padrao = { ...L.newGameState(3), guesses: ['termo'] };
    const duplo = { ...L.newGameState(3), guesses: ['mundo'], solved: 1 };
    L.saveState(st, padrao);
    L.saveStats(st, L.recordResult(L.emptyStats(), 3, 2));
    L.saveState(st, duplo, 'duplo');
    L.saveStats(st, L.recordResult(L.emptyStats(), 3, null), 'duplo');
    assert.deepEqual(Object.keys(st.mem).sort(), ['luna-termo:state', 'luna-termo:state-duplo', 'luna-termo:stats', 'luna-termo:stats-duplo']);
    assert.deepEqual(L.loadState(st, 3), padrao);
    assert.deepEqual(L.loadState(st, 3, 'duplo'), duplo);
    assert.deepEqual(L.loadState(st, 3, 'quarteto'), L.newGameState(3));
    assert.equal(L.loadStats(st).wins, 1);
    assert.equal(L.loadStats(st, 'duplo').wins, 0);
    assert.deepEqual(L.loadStats(st, 'seis'), L.emptyStats());
  });

  test('loadState descarta palpites que não cabem no tipo', () => {
    const load = (guesses, id) => L.loadState({ getItem: () => JSON.stringify({ day: 3, guesses, status: 'playing' }) }, 3, id);
    assert.deepEqual(load(['termo'], 'seis'), L.newGameState(3));
    assert.deepEqual(load(['cabelo'], 'seis').guesses, ['cabelo']);
    assert.deepEqual(load(['cabelo'], 'padrao'), L.newGameState(3));
    assert.deepEqual(load(['termo', 5], 'duplo'), L.newGameState(3));
    assert.deepEqual(load([null], 'padrao'), L.newGameState(3));
    assert.deepEqual(load(['saúde']).guesses, ['saúde']);
  });

  test('loadMode/saveMode', () => {
    const st = memStorage();
    assert.equal(L.loadMode(st), 'padrao');
    L.saveMode(st, 'quarteto');
    assert.equal(st.mem['luna-termo:mode'], 'quarteto');
    assert.equal(L.loadMode(st), 'quarteto');
    st.mem['luna-termo:mode'] = 'octeto';
    assert.equal(L.loadMode(st), 'padrao');
    assert.equal(L.loadMode(null), 'padrao');
    assert.doesNotThrow(() => L.saveMode(null, 'duplo'));
  });
});

test('historyEntry: vitória, derrota e singular', () => {
  const state = { ...L.newGameState(355), guesses: ['termo', 'mundo', 'livro', 'nunca'], status: 'won' };
  assert.deepEqual(L.historyEntry(state, 'padrao'), { id: 'dia-355', level: 'Padrão', result: 'Venceu', detail: '4 tentativas' });
  assert.deepEqual(L.historyEntry({ ...state, guesses: ['termo'] }, 'padrao'), { id: 'dia-355', level: 'Padrão', result: 'Venceu', detail: '1 tentativa' });
  assert.deepEqual(L.historyEntry({ ...state, status: 'lost' }, 'padrao'), { id: 'dia-355', level: 'Padrão', result: 'Perdeu', detail: '4 tentativas' });
  assert.deepEqual(L.historyEntry({ ...state, status: 'lost' }, 'seis'), { id: 'dia-seis-355', level: '6 letras', result: 'Perdeu', detail: '4 tentativas' });
});

test('historyEntry: Duplo e Quarteto', () => {
  const eight = { ...L.newGameState(355), guesses: Array(8).fill('termo'), status: 'won', solved: 4 };
  assert.deepEqual(L.historyEntry(eight, 'quarteto'), { id: 'dia-quarteto-355', level: 'Quarteto', result: 'Venceu', detail: '8 tentativas' });
  assert.deepEqual(L.historyEntry({ ...eight, status: 'lost', solved: 3 }, 'quarteto'), { id: 'dia-quarteto-355', level: 'Quarteto', result: 'Perdeu', detail: '3 de 4 palavras' });
  assert.deepEqual(L.historyEntry({ ...eight, status: 'lost', solved: 0 }, 'duplo'), { id: 'dia-duplo-355', level: 'Duplo', result: 'Perdeu', detail: '0 de 2 palavras' });
});

test('recordRows: uma linha por tipo', () => {
  const stats = { ...L.emptyStats(), played: 20, wins: 12, currentStreak: 4, maxStreak: 7, lastWinDay: 10 };
  const byId = { padrao: stats, seis: L.emptyStats(), quarteto: { ...stats, played: 1, wins: 1, currentStreak: 1 } };
  assert.deepEqual(L.recordRows(byId, 11), [
    ['Padrão', '12 de 20 · sequência 4'], ['6 letras', '—'], ['Duplo', '—'], ['Quarteto', '1 de 1 · sequência 1']
  ]);
  assert.deepEqual(L.recordRows(byId, 12)[0], ['Padrão', '12 de 20 · sequência 0']);
});

test('seletor de tipo no HTML: quatro opções na ordem', () => {
  const group = html.match(/<div class="levels" id="modes" role="radiogroup" aria-label="Tipo de jogo">([\s\S]*?)<\/div>/);
  assert.ok(group, 'sem #modes');
  const radios = [...group[1].matchAll(/<button[^>]*role="radio"[^>]*data-level="(\w+)"[^>]*>([^<]+)<\/button>/g)];
  assert.deepEqual(radios.map(m => [m[1], m[2]]), L.MODE_IDS.map(id => [id, L.MODES[id].label]));
});
