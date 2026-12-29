import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadLogic } from './load-logic.mjs';
import { buildBoards, injectBoards, solveByLogic } from '../tools/build-boards.mjs';

const G = loadLogic();
const SIZES = { facil: 6, medio: 8, dificil: 10 };

function connected(board, size, id) {
  const cells = [...board].flatMap((c, i) => (c === String(id) ? [i] : []));
  const seen = new Set(cells.slice(0, 1));
  for (const i of seen) {
    for (const j of cells) {
      const d = Math.abs(Math.floor(i / size) - Math.floor(j / size)) + Math.abs(i % size - j % size);
      if (d === 1) seen.add(j);
    }
  }
  return cells.length > 0 && seen.size === cells.length;
}

function checkBoard(board, size) {
  assert.equal(board.length, size * size, board);
  const sizes = [];
  for (let id = 0; id < size; id++) {
    assert.ok(connected(board, size, id), `região ${id} desconexa: ${board}`);
    sizes.push([...board].filter(c => c === String(id)).length);
  }
  assert.equal(sizes.reduce((a, b) => a + b), size * size, board);
  assert.ok(sizes.filter(n => n === 1).length <= 2, 'regiões de 1 casa: ' + board);
  assert.ok(new Set(sizes).size > 1, 'tamanhos iguais: ' + board);
  assert.equal(G.countSolutions(board, size, 2), 1, board);
}

for (const [level, size] of Object.entries(SIZES)) {
  test(`${level}: ao menos 60 tabuleiros diferentes, ${size}x${size}, conexos e de solução única`, () => {
    assert.ok(G.BOARDS[level].length >= 60, String(G.BOARDS[level].length));
    assert.equal(new Set(G.BOARDS[level]).size, G.BOARDS[level].length);
    for (const board of G.BOARDS[level]) checkBoard(board, size);
  });
  test(`${level}: os 8 giros e espelhos continuam válidos`, () => {
    for (const board of G.BOARDS[level]) {
      for (let k = 0; k < 8; k++) checkBoard(G.transform(board, k), size);
    }
    const board = G.BOARDS[level][0];
    assert.equal(new Set(Array.from({ length: 8 }, (_, k) => G.transform(board, k))).size, 8);
  });
}

test('Fácil sai só com eliminação simples; Médio e Difícil, sem chute', () => {
  for (const board of G.BOARDS.facil) assert.ok(solveByLogic(board, 1), board);
  for (const board of [...G.BOARDS.medio, ...G.BOARDS.dificil]) assert.ok(solveByLogic(board, 2), board);
});

test('a ferramenta é repetível e a página está em dia com ela', () => {
  assert.deepEqual(buildBoards({ count: 3 }), buildBoards({ count: 3 }));
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(injectBoards(html, buildBoards()), html);
});

test('abrir um tabuleiro leva menos de 300 ms', () => {
  const t = performance.now();
  G.newGame('dificil', G.mulberry32(1));
  assert.ok(performance.now() - t < 300);
});
