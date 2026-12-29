import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyTheme, loadParts } from '../tools/apply-theme.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAMES = [['termo', 'Palavra do Dia'], ['forca', 'Forca'], ['memoria', 'Jogo da Memória'], ['cobrinha', 'Jogo da Cobrinha'], ['caca-palavras', 'Caça-palavras'], ['sudoku', 'Sudoku'], ['conecte-os-pontos', 'Conecte os Pontos'], ['jogo-da-velha', 'Jogo da Velha'], ['mega-jogo-da-velha', 'Mega Jogo da Velha'], ['pixel-art', 'Pixel Art'], ['nonograma', 'Nonograma'], ['2048', '2048'], ['crossmath', 'Crossmath'], ['meowdoku', 'Meowdoku']];

const html = readFileSync(path.join(root, 'index.html'), 'utf8');
const parts = loadParts(root);
const cards = [...html.matchAll(/<a class="game-card" href="([^"]+)">([\s\S]*?)<\/a>/g)];
const themeVars = new Set([...parts.themeCss.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));

function hubCss() {
  const style = html.match(/<style>([\s\S]*?)<\/style>/)[1];
  return style.replace(/\/\*FONTS:START\*\/[\s\S]*?\/\*FONTS:END\*\//, '').replace(/\/\*THEME:START\*\/[\s\S]*?\/\*THEME:END\*\//, '');
}

test('HUB: título e cabeçalho', () => {
  assert.match(html, /<title>Jogos<\/title>/);
  assert.match(html, /<h1>Jogos<\/h1>/);
  assert.match(html, /data-theme-toggle/);
});
test('HUB: um card por jogo, na ordem, links relativos para jogos existentes', () => {
  assert.equal(cards.length, GAMES.length);
  cards.forEach(([, href, body], i) => {
    const [folder, name] = GAMES[i];
    assert.equal(href, `${folder}/index.html`);
    assert.ok(existsSync(path.join(root, href)), href);
    assert.match(body, new RegExp(`<span class="game-name">${name}</span>`));
    const gameTitle = readFileSync(path.join(root, href), 'utf8').match(/<title>([^<]+)<\/title>/)[1];
    assert.equal(gameTitle, name);
  });
});
test('HUB: cada card tem ícone SVG e "0 jogando"', () => {
  for (const [, , body] of cards) {
    assert.match(body, /<svg class="game-icon"[^>]*aria-hidden="true"/);
    assert.match(body, /<span class="players">[\s\S]*0 jogando<\/span>/);
  }
});
test('HUB: tema embutido em dia (rode node tools/apply-theme.mjs)', () => assert.equal(applyTheme(html, parts), html));
test('HUB: CSS próprio só usa variáveis do tema', () => {
  const css = hubCss();
  assert.ok(css.trim().length > 0);
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  const local = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
  for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(themeVars.has(name) || local.has(name), name);
});
test('HUB: sem publicidade e sem rede', () => {
  assert.doesNotMatch(html, /class="ad\b|id="ad-/);
  assert.doesNotMatch(html, /\b(src|href)="https?:/);
});
