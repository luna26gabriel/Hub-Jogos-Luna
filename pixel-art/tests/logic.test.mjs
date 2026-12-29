import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
const LEVELS = { facil: { size: 10, min: 3, max: 5 }, medio: { size: 15, min: 4, max: 7 }, dificil: { size: 20, min: 5, max: 9 } };
const memory = (init = {}) => {
  const data = { ...init };
  return { data, getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
};
const solve = state => L.target(state.id).reduce((s, color, i) => L.paint(s, i, color).state, state);

test('seis desenhos por nível, com id e nome únicos', () => {
  for (const level of Object.keys(LEVELS)) assert.equal(L.PICTURES.filter(p => p.level === level).length, 6, level);
  assert.equal(L.PICTURES.length, 18);
  assert.equal(new Set(L.PICTURES.map(p => p.id)).size, 18);
  assert.equal(new Set(L.PICTURES.map(p => p.name)).size, 18);
});

test('tamanho, quantidade de cores, cores todas usadas e nenhum símbolo desconhecido', () => {
  for (const p of L.PICTURES) {
    const { size, min, max } = LEVELS[p.level];
    assert.equal(p.rows.length, size, p.id);
    for (const row of p.rows) assert.equal(row.length, size, p.id);
    assert.ok(p.palette.length >= min && p.palette.length <= max, p.id + ' tem ' + p.palette.length + ' cores');
    for (const hex of p.palette) assert.match(hex, /^#[0-9a-f]{6}$/, p.id);
    assert.equal(new Set(p.palette).size, p.palette.length, p.id + ': cor repetida');
    const used = [...new Set(p.rows.join(''))].sort();
    assert.deepEqual(used, p.palette.map((_, i) => String(i + 1)), p.id);
  }
});

test('o número sobre cada cor se lê (contraste de pelo menos 4,5)', () => {
  const lum = hex => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const hex of L.PICTURES.flatMap(p => p.palette)) {
    const [hi, lo] = [lum(hex), lum(L.textOn(hex))].sort((a, b) => b - a);
    assert.ok((hi + 0.05) / (lo + 0.05) >= 4.5, hex);
  }
});

test('newGame começa sem nada pintado; id desconhecido devolve null', () => {
  const s = L.newGame('coracao');
  assert.equal(s.painted.length, 100);
  assert.ok(s.painted.every(v => v === false));
  assert.equal(s.status, 'playing');
  assert.equal(s.elapsed, 0);
  assert.equal(L.newGame('nada'), null);
});

test('paint: cor certa pinta, cor errada não pinta e avisa', () => {
  const s = L.newGame('coracao');
  const right = L.target('coracao')[0], wrong = right === 1 ? 2 : 1;
  const bad = L.paint(s, 0, wrong);
  assert.equal(bad.error, true);
  assert.equal(bad.state, s);
  const ok = L.paint(s, 0, right);
  assert.equal(ok.error, false);
  assert.equal(ok.state.painted[0], true);
  assert.equal(s.painted[0], false, 'o estado anterior não muda');
  // casa já pintada, índice fora da grade e cor inexistente não fazem nada
  for (const [i, c] of [[0, wrong], [-1, 1], [100, 1], [1.5, 1], [1, 0], [1, 99]]) {
    const r = L.paint(ok.state, i, c);
    assert.equal(r.state, ok.state, i + ',' + c);
    assert.equal(r.error, false, i + ',' + c);
  }
});

test('remaining conta por cor e a última casa termina o desenho', () => {
  for (const p of L.PICTURES) {
    const start = L.newGame(p.id);
    assert.equal(L.remaining(start).reduce((a, b) => a + b, 0), p.rows.length ** 2);
    const done = solve(start);
    assert.equal(done.status, 'won', p.id);
    assert.ok(L.remaining(done).every(n => n === 0));
    assert.equal(L.paint(done, 0, 1).state, done);
  }
});

test('nextPicture prefere um desenho não pintado do nível', () => {
  const ids = L.PICTURES.filter(p => p.level === 'medio').map(p => p.id);
  for (let seed = 1; seed <= 30; seed++) {
    const rng = L.mulberry32(seed);
    assert.equal(L.nextPicture('medio', ids.slice(1), rng), ids[0]);
    assert.ok(ids.includes(L.nextPicture('medio', [], rng)));
    assert.ok(ids.includes(L.nextPicture('medio', ids, rng)), 'todos pintados: repete um do nível');
    assert.notEqual(L.nextPicture('medio', [], rng, ids[2]), ids[2], 'não repete o que está na tela');
    assert.notEqual(L.nextPicture('medio', ids, rng, ids[2]), ids[2]);
    assert.equal(L.nextPicture('medio', ids.slice(1), rng, ids[0]), ids[0], 'o único que falta continua');
  }
});

test('partida salva: volta igual; sem jogada, terminada ou inválida não conta', () => {
  const store = memory();
  assert.equal(L.loadGame(store), null);
  let s = { ...L.newGame('gato'), elapsed: 65, color: 3, match: 'abc' };
  L.saveGame(store, s);
  assert.equal(L.loadGame(store), null, 'sem nenhuma casa pintada');
  s = L.paint(s, 0, L.target('gato')[0]).state;
  L.saveGame(store, s);
  assert.deepEqual(L.loadGame(store), s);
  L.saveGame(store, solve(s));
  assert.equal(L.loadGame(store), null, 'terminada');
  L.saveGame(store, s);
  const good = JSON.parse(store.data['luna-pixel-art:game']);
  const all = '1'.repeat(225);
  for (const bad of ['{', 'null', '7', '[]', { ...good, v: 0 }, { ...good, id: 'x' }, { ...good, painted: '1' }, { ...good, painted: all },
    { ...good, painted: 'a'.repeat(225) }, { ...good, elapsed: -1 }, { ...good, elapsed: 'x' }, { ...good, color: 0 }, { ...good, color: 99 }, { ...good, match: 5 }]) {
    store.data['luna-pixel-art:game'] = typeof bad === 'string' ? bad : JSON.stringify(bad);
    assert.equal(L.loadGame(store), null, store.data['luna-pixel-art:game'].slice(0, 80));
  }
  const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.equal(L.loadGame(broken), null);
  L.saveGame(broken, s);
});

test('pintados e nível: guardam e toleram dado inválido', () => {
  const store = memory();
  assert.deepEqual(L.loadDone(store), []);
  L.saveDone(store, ['gato', 'lua']);
  assert.deepEqual(L.loadDone(store), ['gato', 'lua']);
  store.data['luna-pixel-art:done'] = '["gato","gato","nada",3]';
  assert.deepEqual(L.loadDone(store), ['gato']);
  store.data['luna-pixel-art:done'] = '{';
  assert.deepEqual(L.loadDone(store), []);
  assert.equal(L.loadLevel(store), 'facil');
  L.saveLevel(store, 'dificil');
  assert.equal(L.loadLevel(store), 'dificil');
  store.data['luna-pixel-art:level'] = 'constructor';
  assert.equal(L.loadLevel(store), 'facil');
});

test('histórico, recordes e tempo', () => {
  const s = { ...L.newGame('coracao'), elapsed: 200.7, match: 'm1' };
  assert.deepEqual(L.historyEntry(s), { id: 'm1', level: 'Fácil', result: 'Concluída', detail: 'Coração · 3:20' });
  assert.deepEqual(L.recordRows(['coracao', 'lua', 'casa', 'gato']), [['Fácil', '3 de 6'], ['Médio', '1 de 6'], ['Difícil', '0 de 6']]);
  assert.equal(L.formatTime(7), '0:07');
  assert.equal(L.formatTime(3723), '1:02:03');
});
