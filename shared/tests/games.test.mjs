import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyTheme, loadParts } from '../../tools/apply-theme.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// Cada task de jogo acrescenta a sua pasta aqui.
const THEMED = ['termo', 'forca', 'memoria', 'cobrinha', 'caca-palavras', 'sudoku', 'conecte-os-pontos'];

const parts = loadParts(root);
const themeVars = new Set([...parts.themeCss.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));

function gameCssOf(html) {
  const style = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  return style.replace(/\/\*FONTS:START\*\/[\s\S]*?\/\*FONTS:END\*\//, '').replace(/\/\*THEME:START\*\/[\s\S]*?\/\*THEME:END\*\//, '');
}

for (const g of THEMED) {
  const html = readFileSync(path.join(root, g, 'index.html'), 'utf8');
  const gameCss = gameCssOf(html);
  test(`${g}: tema embutido em dia (rode node tools/apply-theme.mjs)`, () => assert.equal(applyTheme(html, parts), html));
  test(`${g}: link de volta ao HUB`, () => {
    const start = html.match(/<dialog id="start-screen"[\s\S]*?<\/dialog>/)[0];
    assert.match(start, /<a class="back-link" href="\.\.\/index\.html" aria-label="Voltar aos jogos">← Jogos<\/a>/);
    const header = html.match(/<header>[\s\S]*?<\/header>/)[0];
    assert.match(header, /<a class="back-link back-link--header" href="\.\.\/index\.html" aria-label="Voltar aos jogos">[\s\S]*?<h1>/);
  });
  test(`${g}: tela inicial`, () => {
    assert.match(html, /<dialog id="start-screen"/);
    assert.match(html, /<button[^>]*id="btn-local"[^>]*>Jogar local</);
    assert.match(html, /<button[^>]*id="btn-online"[^>]*\bdisabled\b/);
    assert.match(html, /LunaStart\.init\(/);
  });
  test(`${g}: botão de tema`, () => assert.match(html, /data-theme-toggle/));
  test(`${g}: CSS do jogo só usa variáveis`, () => {
    assert.doesNotMatch(gameCss, /#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  });
  test(`${g}: toda var(--x) existe no tema`, () => {
    const localVars = new Set([...gameCss.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
    for (const [, name] of gameCss.matchAll(/var\((--[\w-]+)/g)) assert.ok(themeVars.has(name) || localVars.has(name), name);
  });
}

const WITH_HISTORY = ['termo', 'forca'];

for (const g of WITH_HISTORY) {
  const html = readFileSync(path.join(root, g, 'index.html'), 'utf8');
  test(`${g}: registra histórico e mostra recordes`, () => {
    assert.match(html, new RegExp(`LunaStart\\.init\\(bootGame, \\{ game: '${g}', records: `));
    assert.match(html, /LunaHistory\.add\(historyEntry\(/);
  });
}
