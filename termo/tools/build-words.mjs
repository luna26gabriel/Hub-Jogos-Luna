// Gera as listas de palavras do jogo e injeta em termo/index.html.
// Uso: node termo/tools/build-words.mjs [--regen-answers [--force]]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function normalizeWord(w) {
  return w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function isLength(w, n) {
  const plain = normalizeWord(w);
  return w === w.toLowerCase() && plain.length === n && /^[a-z]+$/.test(plain);
}

export function buildValid(lexico, conj, icf, n = 5) {
  const set = new Set([...lexico, ...conj].filter((w) => isLength(w, n)));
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

export function selectAnswers(lexico, icf, count, n = 5) {
  const set = new Set(lexico.filter((w) => isLength(w, n) && !w.endsWith('s') && icf.has(w)));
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

export function injectWords(html, lists) {
  const start = '/*WORDS:START*/';
  const end = '/*WORDS:END*/';
  const i = html.indexOf(start);
  const j = html.indexOf(end);
  if (i === -1 || j === -1 || j < i) throw new Error('Marcadores /*WORDS:START*/ e /*WORDS:END*/ não encontrados');
  const body = Object.entries(lists).map(([name, words]) => `const ${name} = ${JSON.stringify(words)};`).join('');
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

const LISTS = [
  { length: 5, suffix: '', file: 'answers.txt' },
  { length: 6, suffix: '6', file: 'answers-6.txt' },
];

// Encerra o script se as respostas de um arquivo não puderem ir para o jogo.
function checkAnswers(file, answers, valid) {
  const dupes = answers.filter((w, i) => answers.indexOf(w) !== i);
  if (dupes.length) {
    console.error(`Respostas duplicadas em ${file}: ` + [...new Set(dupes)].join(', '));
    process.exit(1);
  }
  const validSet = new Set(valid);
  const missing = answers.filter((w) => !validSet.has(w));
  if (missing.length) {
    console.error(`Respostas de ${file} fora da lista válida: ` + missing.join(', '));
    process.exit(1);
  }

  const firstForm = buildDictionary(valid);
  const differing = answers.filter((w) => firstForm.get(normalizeWord(w)) !== w);
  if (differing.length) {
    console.warn(`Aviso (${file}): respostas cuja forma difere da primeira forma em VALID (a interface usa a grafia da resposta): ` +
      differing.map((w) => `${w} (VALID: ${firstForm.get(normalizeWord(w))})`).join(', '));
  }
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
  const regen = process.argv.includes('--regen-answers');
  const existing = LISTS.map((l) => l.file).filter((f) => fs.existsSync(path.join(toolsDir, f)));
  if (regen && existing.length && !process.argv.includes('--force')) {
    console.error(`${existing.join(' e ')} já existe(m). Regerar embaralha a palavra de todos os dias seguintes; use --regen-answers --force só antes do lançamento.`);
    process.exit(1);
  }

  const lists = {};
  const counts = [];
  for (const { length, suffix, file } of LISTS) {
    const valid = buildValid(lexico, conj, icf, length);
    const answersFile = path.join(toolsDir, file);
    if (!fs.existsSync(answersFile) || regen) {
      const gen = seededShuffle(selectAnswers(lexico, icf, 1000, length), 20261205);
      fs.writeFileSync(answersFile, gen.join('\n') + '\n');
    }
    const answers = readLines(answersFile).filter((l) => !l.startsWith('#'));
    checkAnswers(file, answers, valid);
    lists[`ANSWERS${suffix}`] = answers;
    lists[`VALID${suffix}`] = valid;
    counts.push(`${length} letras: ${answers.length} respostas, ${valid.length} válidas`);
  }

  const htmlFile = path.join(toolsDir, '..', 'index.html');
  fs.writeFileSync(htmlFile, injectWords(fs.readFileSync(htmlFile, 'utf8'), lists));
  console.log(counts.join('\n'));
}

if (fileURLToPath(import.meta.url) === path.resolve(process.argv[1] || '')) main();
