// Gera os tabuleiros do jogo Rainhas e injeta em rainhas/index.html, entre /*BOARDS:START*/ e /*BOARDS:END*/.
// Uso: node rainhas/tools/build-boards.mjs
// Semente fixa: rodar de novo dá o mesmo resultado. Cada tabuleiro é um texto de N×N dígitos (a região de cada casa).
// 1) sorteia N rainhas válidas; 2) faz uma região conexa crescer em volta de cada uma; 3) enquanto houver outra solução,
// passa uma casa de rainha dela para a região vizinha, o que a invalida sem tocar na solução original.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const SEED = 20261228;
// tier: técnicas com que o tabuleiro precisa sair (ver solveByLogic); harder: recusa o que sai só com a técnica 1.
const LEVELS = {
  facil: { size: 6, tier: 1, harder: false },
  medio: { size: 8, tier: 2, harder: true },
  dificil: { size: 10, tier: 2, harder: true }
};

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const orthogonal = (i, n) => [i >= n && i - n, i < n * n - n && i + n, i % n > 0 && i - 1, i % n < n - 1 && i + 1].filter(j => j !== false);
const touches = (i, j, n) => Math.abs(Math.floor(i / n) - Math.floor(j / n)) <= 1 && Math.abs(i % n - j % n) <= 1;

// Uma coluna por linha, sem repetir e sem encostar na da linha de cima.
function randomQueens(n, rng) {
  const cols = [];
  const place = row => row === n || shuffle([...Array(n).keys()], rng).some(c => {
    if (cols.includes(c) || (row && Math.abs(cols[row - 1] - c) < 2)) return false;
    cols.push(c);
    if (place(row + 1)) return true;
    cols.pop();
    return false;
  });
  place(0);
  return cols.map((c, r) => r * n + c);
}

// Cada região cresce com um peso próprio, para os tamanhos variarem.
function grow(queens, n, rng) {
  const regions = Array(n * n).fill(-1);
  queens.forEach((i, id) => { regions[i] = id; });
  const weight = queens.map(() => 0.03 + rng() ** 3);
  for (let left = n * n - n; left > 0; left--) {
    const options = [];
    let total = 0;
    regions.forEach((id, i) => {
      if (id < 0) return;
      for (const j of orthogonal(i, n)) if (regions[j] < 0) { options.push([j, id]); total += weight[id]; }
    });
    let pick = rng() * total;
    const [cell, id] = options.find(([, id]) => (pick -= weight[id]) <= 0) || options[options.length - 1];
    regions[cell] = id;
  }
  return regions;
}

// Até `limit` soluções, cada uma como a lista das casas das rainhas.
function findSolutions(regions, n, limit) {
  const found = [], picked = [];
  let cols = 0, used = 0;
  const place = row => {
    if (row === n) { found.push(picked.slice()); return found.length >= limit; }
    for (let c = 0; c < n; c++) {
      const i = row * n + c, id = regions[i];
      if (cols & (1 << c) || used & (1 << id) || (row && Math.abs(picked[row - 1] % n - c) < 2)) continue;
      cols ^= 1 << c; used ^= 1 << id; picked.push(i);
      const stop = place(row + 1);
      cols ^= 1 << c; used ^= 1 << id; picked.pop();
      if (stop) return true;
    }
    return false;
  };
  place(0);
  return found;
}

// A região continua existindo e conexa sem a casa `gone`?
function staysConnected(regions, n, gone) {
  const id = regions[gone];
  const cells = regions.flatMap((v, i) => (v === id && i !== gone ? [i] : []));
  const seen = new Set(cells.slice(0, 1));
  for (const i of seen) for (const j of orthogonal(i, n)) if (j !== gone && regions[j] === id) seen.add(j);
  return cells.length > 0 && seen.size === cells.length;
}

const sizesOf = (regions, n) => Array.from({ length: n }, (_, id) => regions.filter(v => v === id).length);

function makeUnique(regions, queens, n, rng) {
  const intended = new Set(queens);
  for (let round = 0; round < 300; round++) {
    const other = findSolutions(regions, n, 2).find(s => s.some(i => !intended.has(i)));
    if (!other) return true;
    const moved = shuffle(other.filter(i => !intended.has(i)), rng).some(i => {
      if (!staysConnected(regions, n, i)) return false;
      const to = shuffle(orthogonal(i, n).map(j => regions[j]).filter(id => id !== regions[i]), rng)[0];
      if (to === undefined) return false;
      regions[i] = to;
      return true;
    });
    if (!moved) return false;
  }
  return false;
}

// Resolve como uma pessoa, sem chutar. Técnica 1: linha, coluna ou região com uma só casa possível, e região presa
// numa linha/coluna (ou o contrário). Técnica 2: também descarta a casa cuja rainha zeraria outro grupo, e pares e
// trios de regiões presos em 2 ou 3 linhas/colunas.
export function solveByLogic(board, tier) {
  const n = Math.sqrt(board.length);
  const regions = [...board].map(Number);
  const cells = [...regions.keys()];
  const rowOf = i => Math.floor(i / n), colOf = i => i % n, regionOf = i => regions[i];
  const groups = key => Array.from({ length: n }, (_, v) => cells.filter(i => key(i) === v));
  const units = [...groups(rowOf), ...groups(colOf), ...groups(regionOf)];
  const open = Array(n * n).fill(true);
  const queens = new Set();
  const attacks = (i, j) => i !== j && (rowOf(i) === rowOf(j) || colOf(i) === colOf(j) || regions[i] === regions[j] || touches(i, j, n));
  const drop = list => {
    let changed = false;
    for (const i of list) if (open[i] && !queens.has(i)) { open[i] = false; changed = true; }
    return changed;
  };
  const free = () => units.filter(u => !u.some(i => queens.has(i))).map(u => u.filter(i => open[i]));

  const single = () => {
    const only = free().find(u => u.length === 1);
    if (!only) return false;
    const i = only[0];
    queens.add(i);
    drop(cells.filter(j => attacks(i, j)));
    return true;
  };
  // k grupos de `from` presos em k grupos de `to`: os demais saem desses grupos de `to`.
  const confined = (from, to, k) => {
    const left = groups(from).filter(u => !u.some(i => queens.has(i))).map(u => u.filter(i => open[i]));
    const pick = (start, chosen) => {
      if (chosen.length === k) {
        const mine = new Set(chosen.flat());
        const targets = new Set([...mine].map(to));
        return targets.size === k && drop(cells.filter(i => targets.has(to(i)) && !mine.has(i)));
      }
      for (let g = start; g < left.length; g++) if (pick(g + 1, [...chosen, left[g]])) return true;
      return false;
    };
    return pick(0, []);
  };
  const pairs = [[regionOf, rowOf], [regionOf, colOf], [rowOf, regionOf], [colOf, regionOf]];
  const squeeze = () => free().length > 0 && drop([cells.find(i => open[i] && !queens.has(i) &&
    free().some(u => !u.includes(i) && u.every(j => attacks(i, j))))].filter(i => i !== undefined));

  while (queens.size < n) {
    if (single()) continue;
    if (pairs.some(([from, to]) => confined(from, to, 1))) continue;
    if (tier < 2) return false;
    if (squeeze()) continue;
    if ([2, 3].some(k => pairs.some(([from, to]) => confined(from, to, k)))) continue;
    return false;
  }
  return true;
}

// O mesmo desenho girado ou espelhado não conta como outro tabuleiro.
function shape(regions, n) {
  const forms = [];
  for (let k = 0; k < 8; k++) {
    const out = [], label = new Map();
    for (let i = 0; i < n * n; i++) {
      let r = Math.floor(i / n), c = i % n;
      if (k & 4) [r, c] = [c, r];
      if (k & 1) r = n - 1 - r;
      if (k & 2) c = n - 1 - c;
      const id = regions[r * n + c];
      if (!label.has(id)) label.set(id, label.size);
      out.push(label.get(id));
    }
    forms.push(out.join(''));
  }
  return forms.sort()[0];
}

function buildLevel({ size: n, tier, harder }, count, rng) {
  const boards = [], seen = new Set();
  for (let tries = 0; boards.length < count; tries++) {
    if (tries > 200000) throw new Error('Não deu para gerar os tabuleiros ' + n + '×' + n);
    const queens = randomQueens(n, rng);
    const regions = grow(queens, n, rng);
    if (!makeUnique(regions, queens, n, rng)) continue;
    const sizes = sizesOf(regions, n);
    if (sizes.filter(s => s === 1).length > 2 || new Set(sizes).size < 3 || Math.max(...sizes) > n * 3) continue;
    const colors = shuffle([...Array(n).keys()], rng); // senão a cor seguiria a linha da rainha
    const board = regions.map(id => colors[id]).join('');
    if (!solveByLogic(board, tier) || (harder && solveByLogic(board, 1))) continue;
    const key = shape(regions, n);
    if (seen.has(key)) continue;
    seen.add(key);
    boards.push(board);
  }
  return boards;
}

export function buildBoards({ count = 80, seed = SEED } = {}) {
  const rng = mulberry32(seed);
  return Object.fromEntries(Object.entries(LEVELS).map(([level, spec]) => [level, buildLevel(spec, count, rng)]));
}

export function injectBoards(html, boards) {
  const start = '/*BOARDS:START*/', end = '/*BOARDS:END*/';
  const i = html.indexOf(start), j = html.indexOf(end);
  if (i === -1 || j === -1 || j < i) throw new Error('Marcadores /*BOARDS:START*/ e /*BOARDS:END*/ não encontrados');
  const body = Object.entries(boards).map(([level, list]) => `  ${level}: [\n${list.map(b => `'${b}'`).join(',\n')}\n  ]`).join(',\n');
  return html.slice(0, i + start.length) + '\nconst BOARDS = {\n' + body + '\n};\n' + html.slice(j);
}

if (process.argv[1] && path.resolve(process.argv[1]) === SELF) {
  const file = path.join(path.dirname(SELF), '..', 'index.html');
  const t = performance.now();
  const boards = buildBoards();
  const html = fs.readFileSync(file, 'utf8');
  const crlf = html.includes('\r\n');
  const out = injectBoards(html.replace(/\r\n/g, '\n'), boards);
  fs.writeFileSync(file, crlf ? out.replace(/\n/g, '\r\n') : out);
  for (const [level, list] of Object.entries(boards)) {
    console.log(level, list.length, 'tabuleiros;', list.filter(b => solveByLogic(b, 1)).length, 'saem só com a técnica 1');
  }
  console.log((performance.now() - t).toFixed(0), 'ms');
}
