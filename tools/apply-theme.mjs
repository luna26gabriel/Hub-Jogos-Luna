// Aplica o tema do portal (fonte e vermelho) a todos os jogos.
// Uso: node tools/apply-theme.mjs
// - Embute as fontes de fonts/ (woff2) em base64 dentro de cada <pasta>/index.html, para o arquivo continuar sozinho.
// - Reescreve o bloco entre /*FONTS:START*/ e /*FONTS:END*/ (cria o bloco no início do <style> se não existir).
// - Define a família "Portal" como fonte principal e troca o vermelho antigo (#cc0000) por RED.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const RED = '#dc3636';
const FAMILY = 'Portal';
// arquivo → peso (identificados pela tabela OS/2 de cada woff2; a família não tem nome interno)
const FONTS = [['8117a33218787fa7-s.p.woff2', 400], ['b1fe131f39c57354-s.p.woff2', 500], ['adf4fb6ca97b7f48-s.p.woff2', 700]];
const GAMES = ['termo', 'forca', 'memoria', 'cobrinha', 'caca-palavras', 'sudoku', 'conecte-os-pontos'];

const faces = FONTS.map(([file, weight]) => {
  const b64 = readFileSync(path.join(root, 'fonts', file)).toString('base64');
  return `@font-face { font-family: "${FAMILY}"; font-weight: ${weight}; font-style: normal; font-display: swap; src: url(data:font/woff2;base64,${b64}) format("woff2"); }`;
}).join('\n');
const block = `/*FONTS:START*/\n${faces}\ninput, button, select, textarea { font-family: inherit; }\n/*FONTS:END*/\n`;
const STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

for (const game of GAMES) {
  const file = path.join(root, game, 'index.html');
  if (!existsSync(file)) continue;
  let html = readFileSync(file, 'utf8');
  const re = /\/\*FONTS:START\*\/[\s\S]*?\/\*FONTS:END\*\/\n/;
  if (re.test(html)) html = html.replace(re, () => block);
  else html = html.replace('<style>\n', () => '<style>\n' + block);
  html = html.split(`font-family: "${FAMILY}", ${STACK}`).join(`font-family: ${STACK}`).split(`font-family: ${STACK}`).join(`font-family: "${FAMILY}", ${STACK}`);
  html = html.replace(/px (?:"Portal", )?system-ui, sans-serif/, `px "${FAMILY}", system-ui, sans-serif`);
  html = html.replace(/#cc0000/gi, RED).replace(/rgba\(204,0,0,/g, 'rgba(220,54,54,');
  writeFileSync(file, html);
  console.log(game, (html.length / 1024).toFixed(0) + ' KB');
}
