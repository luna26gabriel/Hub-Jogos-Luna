// Aplica o tema do portal a todos os jogos.
// Uso: node tools/apply-theme.mjs [pasta...]  (sem pasta: todos os jogos e o HUB)
// - Embute as fontes de fonts/ (woff2) em base64 entre /*FONTS:START*/ e /*FONTS:END*/ no <style> de cada <pasta>/index.html.
// - Embute shared/theme.css entre /*THEME:START*/ e /*THEME:END*/, logo depois do bloco de fontes.
// - Embute shared/theme.js em <script id="shared-theme"> antes de </head>.
// - Define a família "Portal" como fonte principal.
// Cada jogo continua sendo um arquivo único. O script é idempotente.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const ROOT = path.join(path.dirname(SELF), '..');
const FAMILY = 'Portal';
// arquivo → peso (identificados pela tabela OS/2 de cada woff2; a família não tem nome interno)
const FONTS = [['8117a33218787fa7-s.p.woff2', 400], ['b1fe131f39c57354-s.p.woff2', 500], ['adf4fb6ca97b7f48-s.p.woff2', 700]];
const GAMES = ['termo', 'forca', 'memoria', 'cobrinha', 'caca-palavras', 'sudoku', 'conecte-os-pontos', 'jogo-da-velha', 'mega-jogo-da-velha', 'pixel-art', 'nonograma', '2048', 'crossmath', 'meowdoku'];
const PAGES = [...GAMES.map(g => g + '/index.html'), 'index.html'];
const STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

export function loadParts(root = ROOT) {
  const faces = FONTS.map(([file, weight]) => {
    const b64 = readFileSync(path.join(root, 'fonts', file)).toString('base64');
    return `@font-face { font-family: "${FAMILY}"; font-weight: ${weight}; font-style: normal; font-display: swap; src: url(data:font/woff2;base64,${b64}) format("woff2"); }`;
  }).join('\n');
  return {
    fontsBlock: `/*FONTS:START*/\n${faces}\ninput, button, select, textarea { font-family: inherit; }\n/*FONTS:END*/\n`,
    themeCss: readFileSync(path.join(root, 'shared', 'theme.css'), 'utf8').trim(),
    themeJs: readFileSync(path.join(root, 'shared', 'theme.js'), 'utf8').trim(),
  };
}

const lf = s => s.replace(/\r\n/g, '\n');

export function applyTheme(html, parts) {
  // Trabalha em LF e devolve com a quebra de linha original (checkout com core.autocrlf=true tem CRLF).
  const crlf = html.includes('\r\n');
  const out = applyThemeLf(lf(html), { fontsBlock: lf(parts.fontsBlock), themeCss: lf(parts.themeCss), themeJs: lf(parts.themeJs) });
  return crlf ? out.replace(/\n/g, '\r\n') : out;
}

function applyThemeLf(html, { fontsBlock, themeCss, themeJs }) {
  const fontsRe = /\/\*FONTS:START\*\/[\s\S]*?\/\*FONTS:END\*\/\n/;
  if (fontsRe.test(html)) html = html.replace(fontsRe, () => fontsBlock);
  else html = html.replace('<style>\n', () => '<style>\n' + fontsBlock);

  const cssBlock = `/*THEME:START*/\n${themeCss}\n/*THEME:END*/\n`;
  const cssRe = /\/\*THEME:START\*\/[\s\S]*?\/\*THEME:END\*\/\n/;
  if (cssRe.test(html)) html = html.replace(cssRe, () => cssBlock);
  else html = html.replace('/*FONTS:END*/\n', () => '/*FONTS:END*/\n' + cssBlock);

  const jsBlock = `<script id="shared-theme">/*THEME-JS:START*/\n${themeJs}\n/*THEME-JS:END*/</script>\n`;
  const jsRe = /<script id="shared-theme">[\s\S]*?<\/script>\n/;
  if (jsRe.test(html)) html = html.replace(jsRe, () => jsBlock);
  else html = html.replace('</head>', () => jsBlock + '</head>');

  html = html.split(`font-family: "${FAMILY}", ${STACK}`).join(`font-family: ${STACK}`).split(`font-family: ${STACK}`).join(`font-family: "${FAMILY}", ${STACK}`);
  html = html.replace(/px (?:"Portal", )?system-ui, sans-serif/, `px "${FAMILY}", system-ui, sans-serif`);
  return html;
}

function main() {
  const parts = loadParts(ROOT);
  const only = process.argv.slice(2).map(g => g + '/index.html');
  for (const page of only.length ? only : PAGES) {
    const file = path.join(ROOT, page);
    if (!existsSync(file)) continue;
    const html = applyTheme(readFileSync(file, 'utf8'), parts);
    writeFileSync(file, html);
    console.log(page, (html.length / 1024).toFixed(0) + ' KB');
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === SELF) main();
