import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLogic } from './load-logic.mjs';

const L = loadLogic();
const cfg = L.CACA_CONFIG;
const grid = ['SOLXA', 'BCDEM', 'FGHIA', 'JKLNR', 'PQTUV'].map(r => [...r]);
const placements = [{ display: 'Sol', word: 'SOL', r: 0, c: 0, dir: 'E' }, { display: 'Mar', word: 'MAR', r: 1, c: 4, dir: 'S' }];
const fresh = () => L.newGameState('facil', { theme: 'Teste', grid, placements });

test('lineCells', () => {
  assert.deepEqual(L.lineCells(0, 0, 0, 2), [[0, 0], [0, 1], [0, 2]]);
  assert.deepEqual(L.lineCells(3, 3, 1, 1), [[3, 3], [2, 2], [1, 1]]);
  assert.equal(L.lineCells(0, 0, 2, 1), null);
  assert.deepEqual(L.lineCells(2, 2, 2, 2), [[2, 2]]);
});
test('placementCells', () => assert.deepEqual(L.placementCells(placements[1]), [[1, 4], [2, 4], [3, 4]]));
test('acha nos dois sentidos, repetida não conta, vitória', () => {
  let r = L.selectCells(fresh(), L.lineCells(0, 2, 0, 0));
  assert.equal(r.event, 'found'); assert.equal(r.index, 0);
  assert.equal(L.selectCells(r.state, L.lineCells(0, 0, 0, 2)).event, 'repeat');
  assert.equal(L.selectCells(r.state, L.lineCells(0, 0, 0, 1)).event, 'miss');
  assert.equal(L.selectCells(r.state, null).event, 'miss');
  r = L.selectCells(r.state, L.lineCells(1, 4, 3, 4));
  assert.equal(r.event, 'won'); assert.equal(r.state.status, 'won');
  assert.equal(L.tick(r.state, 5).elapsed, r.state.elapsed);
});
test('formatTime', () => { assert.equal(L.formatTime(7), '0:07'); assert.equal(L.formatTime(750), '12:30'); assert.equal(L.formatTime(3723), '1:02:03'); });
test('pickWords respeita tamanho, quantidade e "uma dentro da outra"', () => {
  const theme = { name: 'T', words: ['Sol', 'Soldado', 'Mar', 'Lua', 'Rio', 'Céu', 'Ilha', 'Monte'] };
  for (let seed = 1; seed <= 30; seed++) {
    const ws = L.pickWords(theme, cfg.levels.facil, L.mulberry32(seed)).map(L.normalizeWord);
    assert.ok(ws.length >= 3 && ws.length <= 4);
    assert.ok(ws.every(w => w.length >= 3 && w.length <= 5));
  }
  const nest = { name: 'N', words: ['Sol', 'Soldado', 'Mar', 'Lua', 'Rio', 'Céu', 'Ilha'] };
  const lv = { ...cfg.levels.medio, minWords: 5, maxWords: 5 };
  for (let seed = 1; seed <= 30; seed++) {
    const ws = L.pickWords(nest, lv, L.mulberry32(seed)).map(L.normalizeWord);
    assert.ok(!(ws.includes('SOL') && ws.includes('SOLDADO')));
  }
});
test('placeWords: fácil só → e ↓, sem invertidas', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const p = L.placeWords(['Sol', 'Mar', 'Lua', 'Céu'], cfg.levels.facil, L.mulberry32(seed));
    if (!p) continue;
    for (const pl of p.placements) {
      assert.ok(['E', 'S'].includes(pl.dir));
      L.placementCells(pl).forEach(([r, c], i) => assert.equal(p.grid[r][c], pl.word[i]));
    }
  }
});
test('fillGrid rejeita sequência proibida formada só por letras fixas', () => {
  const g = [['A', 'B', 'C'], [null, null, null], [null, null, null]];
  const pl = [{ display: 'Abc', word: 'ABC', r: 0, c: 0, dir: 'E' }];
  assert.equal(L.fillGrid(g, pl, L.mulberry32(1), ['CBA']), null);   // "ABC" lido para a esquerda
  const ok = L.fillGrid(g, pl, L.mulberry32(1), ['ZZZ']);
  assert.ok(ok.flat().every(ch => /^[A-Z]$/.test(ch))); assert.equal(L.countOccurrences(ok, 'ABC'), 1);
});
test('grades geradas são válidas em todos os níveis e temas', () => {
  for (const level of Object.keys(cfg.levels)) {
    const lc = cfg.levels[level];
    for (let seed = 1; seed <= 12; seed++) {
      const pz = L.generatePuzzle(L.THEMES, level, L.mulberry32(seed * 101), cfg, L.BLOCKLIST);
      assert.equal(pz.grid.length, lc.size);
      assert.ok(pz.grid.every(row => row.length === lc.size && row.every(ch => /^[A-Z]$/.test(ch))));
      assert.ok(pz.placements.length >= lc.minWords && pz.placements.length <= lc.maxWords);
      assert.ok(pz.placements.filter(p => lc.reverseDirs.includes(p.dir)).length <= lc.maxReversed);
      for (const p of pz.placements) {
        assert.ok([...lc.dirs, ...lc.reverseDirs].includes(p.dir));
        assert.equal(L.countOccurrences(pz.grid, p.word), 1, p.word);
        assert.equal(p.word, L.normalizeWord(p.display));
      }
      for (const b of L.BLOCKLIST) assert.equal(L.countOccurrences(pz.grid, b), 0, b);
    }
  }
});
test('recordes e nível', () => {
  const r = L.updateBest({}, 'medio', 90); assert.ok(r.isNew);
  assert.ok(!L.updateBest(r.best, 'medio', 95).isNew); assert.ok(L.updateBest(r.best, 'medio', 80).isNew);
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepEqual(L.loadBest(boom), {}); assert.equal(L.loadLevel(boom), 'medio');
});
test('historyEntry: nível e tempo', () => {
  assert.deepEqual(L.historyEntry({ ...fresh(), elapsed: 130 }), { level: 'Fácil', result: 'Venceu', detail: '2:10' });
  assert.equal(L.historyEntry({ ...fresh(), level: 'dificil' }).level, 'Difícil');
});
test('recordRows: vazio e melhor tempo por nível', () => {
  assert.deepEqual(L.recordRows({}), [['Fácil', '—'], ['Médio', '—'], ['Difícil', '—']]);
  assert.deepEqual(L.recordRows({ facil: 0, medio: 130 }), [['Fácil', '0:00'], ['Médio', '2:10'], ['Difícil', '—']]);
});
