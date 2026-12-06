import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeWord, isFiveLetter, buildValid, selectAnswers, seededShuffle, injectWords } from '../tools/build-words.mjs';

test('normalizeWord', () => { assert.equal(normalizeWord('Ação'), 'acao'); assert.equal(normalizeWord('saúde'), 'saude'); });
test('isFiveLetter', () => {
  assert.ok(isFiveLetter('saúde')); assert.ok(isFiveLetter('então'));
  assert.ok(!isFiveLetter('casa')); assert.ok(!isFiveLetter('guarda-')); assert.ok(!isFiveLetter('Paulo'));
});
test('buildValid deduplica e ordena por ICF', () => {
  const icf = new Map([['série', 9], ['termo', 5]]);
  assert.deepEqual(buildValid(['termo', 'série', 'zebra'], ['termo', 'serie'], icf), ['termo', 'série', 'serie', 'zebra']);
});
test('selectAnswers exclui plurais e respeita count', () => {
  const icf = new Map([['casas', 1], ['termo', 2], ['mundo', 3], ['livro', 4]]);
  assert.deepEqual(selectAnswers(['casas', 'termo', 'mundo', 'livro'], icf, 2), ['termo', 'mundo']);
});
test('seededShuffle é determinístico e não altera a entrada', () => {
  const a = ['a', 'b', 'c', 'd', 'e'];
  assert.deepEqual(seededShuffle(a, 1), seededShuffle(a, 1));
  assert.deepEqual([...seededShuffle(a, 1)].sort(), a);
  assert.deepEqual(a, ['a', 'b', 'c', 'd', 'e']);
});
test('injectWords substitui entre marcadores', () => {
  const out = injectWords('x/*WORDS:START*/old/*WORDS:END*/y', ['termo'], ['termo', 'mundo']);
  assert.equal(out, 'x/*WORDS:START*/const ANSWERS = ["termo"];const VALID = ["termo","mundo"];/*WORDS:END*/y');
  assert.throws(() => injectWords('sem marcadores', [], []));
});
