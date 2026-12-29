import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyTheme, loadParts } from '../../tools/apply-theme.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// Cada task de jogo acrescenta a sua pasta aqui.
const THEMED = ['termo', 'forca', 'memoria', 'cobrinha', 'caca-palavras', 'sudoku', 'conecte-os-pontos', 'jogo-da-velha', 'mega-jogo-da-velha', 'pixel-art', 'nonograma', '2048', 'crossmath', 'rainhas'];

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
  test(`${g}: voltar: do jogo ao menu dele, do menu ao HUB`, () => {
    const start = html.match(/<dialog id="start-screen"[\s\S]*?<\/dialog>/)[0];
    assert.match(start, /<a class="back-link" href="\.\.\/index\.html" aria-label="Voltar aos jogos">← Jogos<\/a>/);
    const header = html.match(/<header>[\s\S]*?<\/header>/)[0];
    assert.match(header, /<a class="back-link back-link--header" href="index\.html" aria-label="Voltar ao menu do jogo"><span aria-hidden="true">←<\/span><span class="back-text"> Menu<\/span><\/a>\s*<h1>/);
  });
  test(`${g}: tela inicial`, () => {
    assert.match(html, /<dialog id="start-screen"/);
    assert.match(html, /<button[^>]*id="btn-local"[^>]*>Jogar local</);
    assert.match(html, /<button[^>]*id="btn-online"[^>]*\bdisabled\b/);
    assert.match(html, /LunaStart\.init\(/);
  });
  // Scripts clássicos dividem o escopo global: uma função do jogo com o mesmo nome sobrescreve a do código comum.
  test(`${g}: nenhum nome do jogo sobrescreve o código comum`, () => {
    const names = code => [...code.matchAll(/^(?:async )?(?:function|const|let|var|class)\s+([\w$]+)/gm)].map(m => m[1]);
    const common = new Set(names(parts.themeJs.replace(/\r/g, '')));
    const own = [...html.replace(/\r/g, '').matchAll(/<script id="(?!shared-theme)[^"]*">([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
    assert.deepEqual(names(own).filter(n => common.has(n)), []);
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

for (const g of THEMED) {
  const html = readFileSync(path.join(root, g, 'index.html'), 'utf8');
  test(`${g}: aba oculta não sobrescreve a partida salva ao fechar`, () => {
    for (const [line] of html.matchAll(/^.*addEventListener\('pagehide'.*$/gm)) assert.match(line, /visibilityState === 'visible'/);
  });
  test(`${g}: botão de estatísticas com o ícone do projeto`, () => {
    assert.match(html, /<button id="btn-stats" type="button" aria-label="Estatísticas"><svg class="stats-icon"[^>]*aria-hidden="true"/);
    assert.ok(!html.includes('📊'));
  });
  test(`${g}: registra histórico e mostra recordes`, () => {
    assert.match(html, new RegExp(`LunaStart\\.init\\(bootGame, \\{ game: '${g}', records: `));
    assert.match(html, /LunaHistory\.add\(historyEntry\(/);
  });
}

for (const g of THEMED) {
  const html = readFileSync(path.join(root, g, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
  test(`${g}: modal de regras no padrão comum`, () => {
    const modal = html.match(/<dialog id="help-modal" class="rules-modal" aria-labelledby="rules-title">([\s\S]*?)<\/dialog>/);
    assert.ok(modal, 'sem modal de regras');
    const title = html.match(/<title>([^<]+)<\/title>/)[1];
    assert.match(modal[1], new RegExp(`^\\s*<div class="rules-head">\\s*<h2 id="rules-title">${title}</h2>\\s*<button type="button" class="modal-close" data-close aria-label="Fechar">`));
    assert.match(modal[1], /<div class="rules-body" tabindex="0">\s*<h3>Como jogar<\/h3>/);
    assert.match(modal[1], /<h3>(Níveis|Dificuldade|Tipos de jogo)/);
    assert.match(modal[1], /<div class="rules-foot"><button type="button" class="btn-main" data-close>Iniciar<\/button><\/div>\s*$/);
    // Todo nível, modo ou tipo que se escolhe na tela está explicado nas regras.
    for (const [, label] of html.matchAll(/role="radio"[^>]*>([^<]+)</g)) assert.ok(modal[1].includes(`<strong>${label}:</strong>`), label);
    assert.match(html, /LunaRules\.auto\(\)/);
    assert.doesNotMatch(gameCssOf(html), /\.rules-(modal|head|foot)|\.modal-body \{/, 'o tamanho vem do tema');
  });
}
