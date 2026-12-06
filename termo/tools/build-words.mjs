// Gera as listas de palavras do jogo e injeta em termo/index.html.
// Uso: node termo/tools/build-words.mjs [--regen-answers [--force]]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function normalizeWord(w) {
  return w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function isFiveLetter(w) {
  return w === w.toLowerCase() && /^[a-z]{5}$/.test(normalizeWord(w));
}

export function buildValid(lexico, conj, icf) {
  const set = new Set([...lexico, ...conj].filter(isFiveLetter));
  const rank = (w) => (icf.has(w) ? icf.get(w) : Infinity);
  return [...set].sort((a, b) => {
    const ra = rank(a), rb = rank(b);
    if (ra !== rb) return ra < rb ? -1 : 1;
    return a < b ? -1 : a > b ? 1 : 0;
  });
}

export function buildDictionary(valid) {
  const dict = new Map();
  for (const w of valid) {
    const key = normalizeWord(w);
    if (!dict.has(key)) dict.set(key, w);
  }
  return dict;
}

export function selectAnswers(lexico, icf, count) {
  const set = new Set(lexico.filter((w) => isFiveLetter(w) && !w.endsWith('s') && icf.has(w)));
  return [...set].sort((a, b) => icf.get(a) - icf.get(b)).slice(0, count);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle(arr, seed) {
  const out = [...arr];
  const rnd = mulberry32(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function injectWords(html, answers, valid) {
  const start = '/*WORDS:START*/';
  const end = '/*WORDS:END*/';
  const i = html.indexOf(start);
  const j = html.indexOf(end);
  if (i === -1 || j === -1 || j < i) throw new Error('Marcadores /*WORDS:START*/ e /*WORDS:END*/ não encontrados');
  const body = `const ANSWERS = ${JSON.stringify(answers)};const VALID = ${JSON.stringify(valid)};`;
  return html.slice(0, i + start.length) + body + html.slice(j);
}

const DOWNLOAD_HELP = `Fontes ausentes. Baixe com:
  mkdir -p termo/tools/sources && cd termo/tools/sources
  curl -sL -o lexico https://raw.githubusercontent.com/fserb/pt-br/master/lexico
  curl -sL -o conjugações "https://raw.githubusercontent.com/fserb/pt-br/master/conjuga%C3%A7%C3%B5es"
  curl -sL -o icf https://raw.githubusercontent.com/fserb/pt-br/master/icf`;

function readLines(file) {
  return fs.readFileSync(file, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);
}

function main() {
  const toolsDir = path.dirname(fileURLToPath(import.meta.url));
  const src = path.join(toolsDir, 'sources');
  const files = ['lexico', 'conjugações', 'icf'].map((n) => path.join(src, n));
  if (!files.every((f) => fs.existsSync(f))) {
    console.error(DOWNLOAD_HELP);
    process.exit(1);
  }
  const [lexico, conj, icfLines] = files.map(readLines);
  const icf = new Map();
  for (const line of icfLines) {
    const [word, score] = line.split(',');
    const n = parseFloat(score);
    if (word && !Number.isNaN(n)) icf.set(word, n);
  }
  const valid = buildValid(lexico, conj, icf);

  const answersFile = path.join(toolsDir, 'answers.txt');
  const regen = process.argv.includes('--regen-answers');
  if (regen && fs.existsSync(answersFile) && !process.argv.includes('--force')) {
    console.error('answers.txt já existe. Regerar embaralha a palavra de todos os dias seguintes; use --regen-answers --force só antes do lançamento.');
    process.exit(1);
  }
  if (!fs.existsSync(answersFile) || regen) {
    const gen = seededShuffle(selectAnswers(lexico, icf, 1000), 20261205);
    fs.writeFileSync(answersFile, gen.join('\n') + '\n');
  }
  const answers = readLines(answersFile).filter((l) => !l.startsWith('#'));
  const dupes = answers.filter((w, i) => answers.indexOf(w) !== i);
  if (dupes.length) {
    console.error('Respostas duplicadas em answers.txt: ' + [...new Set(dupes)].join(', '));
    process.exit(1);
  }
  const validSet = new Set(valid);
  const missing = answers.filter((w) => !validSet.has(w));
  if (missing.length) {
    console.error('Respostas fora da lista válida: ' + missing.join(', '));
    process.exit(1);
  }

  const firstForm = buildDictionary(valid);
  const differing = answers.filter((w) => firstForm.get(normalizeWord(w)) !== w);
  if (differing.length) {
    console.warn('Aviso: respostas cuja forma difere da primeira forma em VALID (a interface usa a grafia da resposta): ' +
      differing.map((w) => `${w} (VALID: ${firstForm.get(normalizeWord(w))})`).join(', '));
  }

  const htmlFile = path.join(toolsDir, '..', 'index.html');
  fs.writeFileSync(htmlFile, injectWords(fs.readFileSync(htmlFile, 'utf8'), answers, valid));
  console.log(`respostas: ${answers.length}, válidas: ${valid.length}`);
}

if (fileURLToPath(import.meta.url) === path.resolve(process.argv[1] || '')) main();
