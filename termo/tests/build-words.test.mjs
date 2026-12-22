import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normalizeWord, isLength, buildValid, selectAnswers, seededShuffle, injectWords } from '../tools/build-words.mjs';

test('normalizeWord', () => { assert.equal(normalizeWord('Ação'), 'acao'); assert.equal(normalizeWord('saúde'), 'saude'); });
test('isLength', () => {
  assert.ok(isLength('saúde', 5)); assert.ok(isLength('então', 5)); assert.ok(isLength('cabeça', 6));
  assert.ok(!isLength('casa', 5)); assert.ok(!isLength('guarda-', 6)); assert.ok(!isLength('Paulo', 5));
  assert.ok(!isLength('Ação', 4));
});
test('buildValid deduplica e ordena por ICF', () => {
  const icf = new Map([['série', 9], ['termo', 5]]);
  assert.deepEqual(buildValid(['termo', 'série', 'zebra'], ['termo', 'serie'], icf), ['termo', 'série', 'serie', 'zebra']);
});
test('selectAnswers exclui plurais e respeita count', () => {
  const icf = new Map([['casas', 1], ['termo', 2], ['mundo', 3], ['livro', 4]]);
  assert.deepEqual(selectAnswers(['casas', 'termo', 'mundo', 'livro'], icf, 2), ['termo', 'mundo']);
});
test('buildValid e selectAnswers respeitam o tamanho pedido', () => {
  const icf = new Map([['termo', 1], ['cabeça', 2], ['janela', 3], ['portas', 4]]);
  const lexico = ['termo', 'cabeça', 'janela', 'portas'];
  assert.deepEqual(buildValid(lexico, [], icf, 6), ['cabeça', 'janela', 'portas']);
  assert.deepEqual(buildValid(lexico, [], icf), ['termo']);
  assert.deepEqual(selectAnswers(lexico, icf, 10, 6), ['cabeça', 'janela']);
  assert.deepEqual(selectAnswers(lexico, icf, 10), ['termo']);
});
test('seededShuffle é determinístico e não altera a entrada', () => {
  const a = ['a', 'b', 'c', 'd', 'e'];
  assert.deepEqual(seededShuffle(a, 1), seededShuffle(a, 1));
  assert.deepEqual([...seededShuffle(a, 1)].sort(), a);
  assert.deepEqual(a, ['a', 'b', 'c', 'd', 'e']);
});
test('injectWords grava cada lista entre os marcadores', () => {
  const out = injectWords('x/*WORDS:START*/old/*WORDS:END*/y',
    { ANSWERS: ['termo'], VALID: ['termo', 'mundo'], ANSWERS6: ['janela'], VALID6: ['janela', 'cabeça'] });
  assert.equal(out, 'x/*WORDS:START*/const ANSWERS = ["termo"];const VALID = ["termo","mundo"];' +
    'const ANSWERS6 = ["janela"];const VALID6 = ["janela","cabeça"];/*WORDS:END*/y');
  assert.throws(() => injectWords('sem marcadores', {}));
});

test('index.html traz as listas dos arquivos de respostas', () => {
  const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url), 'utf8');
  const lines = (rel) => read(rel).split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  const block = read('../index.html').split('/*WORDS:START*/')[1].split('/*WORDS:END*/')[0];
  const { ANSWERS, ANSWERS6, VALID6 } = new Function(`${block}return { ANSWERS, ANSWERS6, VALID6 };`)();
  assert.deepEqual(ANSWERS, lines('../tools/answers.txt'));
  assert.deepEqual(ANSWERS6, lines('../tools/answers-6.txt'));
  assert.ok(ANSWERS6.length >= 600, `só ${ANSWERS6.length} respostas de 6 letras`);
  assert.equal(new Set(ANSWERS6.map(normalizeWord)).size, ANSWERS6.length, 'repetidas');
  const valid = new Set(VALID6);
  assert.deepEqual(ANSWERS6.filter((w) => !isLength(w, 6) || w.endsWith('s') || !valid.has(w)), []);
});
