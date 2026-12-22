# Caça-palavras — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar o caça-palavras em `caca-palavras/index.html`, um único arquivo pronto para embutir no site, com grades geradas na hora em 3 níveis (5×5, 9×9, 15×15), temas, seleção por arraste ou por dois cliques, filtro de palavras ofensivas, cronômetro, recordes e os mesmos espaços de publicidade do Termo.

**Architecture:** Arquivo único com os blocos `caca-palavras-data` (temas e lista de bloqueio), `caca-palavras-logic` (gerador puro: escolher palavras → posicionar → preencher → filtrar; e validação da seleção) e `caca-palavras-ui` (grade em CSS grid, eventos de ponteiro). O gerador recebe `rng` e é testado em muitas sementes para garantir que nunca trava nem gera grade inválida.

**Tech Stack:** HTML/CSS/JS puro, Pointer Events, Node 18 (`node:test`) só para testes.

**Spec:** `docs/regras-dos-jogos.md` § 3 (Caça-palavras) e `docs/convencoes-dos-jogos.md`.

## Global Constraints

- Todas as de `docs/convencoes-dos-jogos.md`.
- Título exibido: **"Caça-palavras"**. Chaves: `luna-caca-palavras:best`, `luna-caca-palavras:level`.
- Direções `[dr, dc]`: `DIRS = { E: [0, 1], S: [1, 0], SE: [1, 1], NE: [-1, 1], W: [0, -1], N: [-1, 0], NW: [-1, -1], SW: [1, -1] }`. Diretas: E, S, SE, NE. Invertidas: W, N, NW, SW.
- Configuração:

```js
const CACA_CONFIG = { levels: {
  facil:   { size: 5,  minWords: 3,  maxWords: 4,  minLen: 3, maxLen: 5,  dirs: ['E', 'S'],             reverseDirs: [],                         maxReversed: 0,  overlapBias: 0 },
  medio:   { size: 9,  minWords: 6,  maxWords: 8,  minLen: 3, maxLen: 9,  dirs: ['E', 'S', 'SE'],       reverseDirs: ['W', 'N', 'NW'],           maxReversed: 2,  overlapBias: 0.4 },
  dificil: { size: 15, minWords: 10, maxWords: 15, minLen: 4, maxLen: 15, dirs: ['E', 'S', 'SE', 'NE'], reverseDirs: ['W', 'N', 'NW', 'SW'],     maxReversed: 15, overlapBias: 0.8 } } };
```

- Cores das palavras encontradas, em ordem e repetindo: `FOUND_COLORS = ['rgba(46,139,87,.35)', 'rgba(212,160,23,.4)', 'rgba(204,0,0,.25)', 'rgba(30,110,200,.3)', 'rgba(140,70,170,.3)', 'rgba(0,150,150,.3)', 'rgba(230,110,20,.35)', 'rgba(110,110,110,.3)']`.
- A opção "só dicas no difícil" da spec fica de fora.

## Review Focus

1. **Seleção torta**: um arraste que não está a 0°, 90° ou 45° exatos (ex.: 2 linhas para baixo e 1 coluna para o lado) não seleciona nada nem marca célula. Teste na Task 2.
2. **Seleção de trás para frente e palavra repetida**: marcar da última letra para a primeira também vale; marcar de novo uma palavra já encontrada não conta duas vezes. Testes na Task 2.
3. **Acento e cedilha**: "MAÇÃ" vai para a grade como `MACA` e aparece na lista como "Maçã". Testes nas Tasks 1 e 3.
4. **Letras aleatórias formando palavrão ou uma segunda cópia de uma palavra da lista**, inclusive quando a sequência é formada só por letras de palavras posicionadas: nenhuma grade gerada contém palavra da lista de bloqueio, e cada palavra aparece uma única vez. Testes na Task 3.
5. **Gerador nunca trava**: todos os níveis × todos os temas × várias sementes geram uma grade válida rapidamente. Teste na Task 3.

---

## Estrutura de arquivos

```
caca-palavras/
  index.html
  README.md               já existe; troca "Em breve" por como jogar/testar
  tests/load-logic.mjs
  tests/data.test.mjs
  tests/logic.test.mjs
```

---

### Task 1: Esqueleto, loader, temas e lista de bloqueio

**Files:**
- Create: `caca-palavras/index.html`, `caca-palavras/tests/load-logic.mjs`, `caca-palavras/tests/data.test.mjs`
- Modify: `caca-palavras/README.md`, `README.md` (ver "README e embed" nas convenções)

**Interfaces:**
- Produces no `caca-palavras-data`: `THEMES: { name: string, words: string[] }[]` e `BLOCKLIST: string[]`.
- Produces no `caca-palavras-logic`: `CACA_CONFIG`, `DIRS`, `FOUND_COLORS`, `mulberry32`, `normalizeWord(w: string): string` (NFD, remove `̀-ͯ`, maiúsculas).

Conteúdo:
- `THEMES`: 8 temas (Frutas, Animais, Países, Esportes, Profissões, Corpo humano, Na cozinha, Natureza), cada um com pelo menos 30 palavras, com a primeira letra maiúscula e a grafia correta (ex.: "Maçã"). Uma palavra só (sem espaço nem hífen), sem palíndromos, nada ofensivo nem de marca. Por tema: pelo menos 8 palavras com 3 a 5 letras e pelo menos 16 com 4 a 15 letras, das quais pelo menos 4 com 10 letras ou mais.
- `BLOCKLIST`: cerca de 40 palavrões e insultos comuns em português, já normalizados (A–Z, maiúsculas), com 3 letras ou mais. Fica num comentário que a lista existe só para filtrar as letras aleatórias.

- [ ] **Step 1: Escrever os testes de dados**

```js
const { THEMES, BLOCKLIST, normalizeWord } = loadLogic();
const N = w => normalizeWord(w);
test('normalizeWord', () => assert.equal(normalizeWord('Maçã'), 'MACA'));
test('8 temas com 30+ palavras válidas', () => {
  assert.equal(THEMES.length, 8);
  for (const t of THEMES) {
    assert.ok(t.words.length >= 30, t.name);
    for (const w of t.words) { assert.match(N(w), /^[A-Z]{3,15}$/, w); assert.notEqual(N(w), [...N(w)].reverse().join(''), w); }
    assert.equal(new Set(t.words.map(N)).size, t.words.length, t.name);
    assert.ok(t.words.filter(w => N(w).length <= 5).length >= 8, t.name);
    assert.ok(t.words.filter(w => N(w).length >= 4).length >= 16, t.name);
    assert.ok(t.words.filter(w => N(w).length >= 10).length >= 4, t.name);
  }
});
test('lista de bloqueio normalizada e sem conflito com os temas', () => {
  assert.ok(BLOCKLIST.length >= 30);
  for (const b of BLOCKLIST) assert.match(b, /^[A-Z]{3,}$/);
  for (const w of THEMES.flatMap(t => t.words)) for (const b of BLOCKLIST) assert.ok(!N(w).includes(b), `${w} contém ${b}`);
});
```

- [ ] **Step 2:** Run `node --test caca-palavras/tests/`. Expected: FAIL.
- [ ] **Step 3:** Criar o esqueleto (convenções, `<title>Caça-palavras</title>`), o loader (junta `caca-palavras-data` + `caca-palavras-logic`), os dados, as constantes e `normalizeWord`. Atualizar os READMEs.
- [ ] **Step 4:** Run `node --test caca-palavras/tests/`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(caca-palavras): esqueleto, temas e lista de bloqueio`. Avisar o usuário que os temas e a lista de bloqueio devem passar por revisão humana.

---

### Task 2: Seleção em linha reta e estado da partida

**Files:** Modify `caca-palavras/index.html` (`caca-palavras-logic`); Create `caca-palavras/tests/logic.test.mjs`

**Interfaces:**
- `type Cell = [number, number]` (`[linha, coluna]`).
- `type Placement = { display: string, word: string /* normalizada */, r: number, c: number, dir: keyof DIRS }`.
- `placementCells(p: Placement): Cell[]`.
- `lineCells(r1, c1, r2, c2): Cell[]|null`: as células do início ao fim quando estão na mesma linha, na mesma coluna ou numa diagonal exata (`|dr| === |dc|`); `[[r1, c1]]` quando é a mesma célula; senão `null`.
- `type GameState = { level, theme: string, grid: string[][], placements: Placement[], found: number[], elapsed: number, status: 'playing'|'won' }`.
- `newGameState(level, puzzle: { theme, grid, placements }): GameState`: `found: []`, `elapsed: 0`, `status: 'playing'`.
- `selectCells(state, cells: Cell[]|null): { state, event: 'found'|'repeat'|'miss'|'won', index: number }`: procura a palavra cujas células são iguais a `cells` na mesma ordem ou ao contrário. Achou e ainda não estava em `found`: acrescenta e devolve `'found'` (ou `'won'` se era a última, com `status: 'won'`). Já estava em `found`: `'repeat'`. Senão (inclusive `cells` nulo ou com 1 célula): `'miss'` e `index: -1`. Com `status !== 'playing'`, devolve sempre `'miss'`.
- `tick(state, seconds: number): GameState`: soma `seconds` a `elapsed` só quando `status === 'playing'`.
- `formatTime(seconds)` (convenções).

- [ ] **Step 1: Escrever os testes** (puzzle fixo à mão, 5×5, com `SOL` em `E` a partir de (0,0) e `MAR` em `S` a partir de (1,4))

```js
const L = loadLogic();
const grid = ['SOLXA', 'BCDEM', 'FGHIA', 'JKLNR', 'PQTUV'].map(r => [...r]);
const placements = [{ display: 'Sol', word: 'SOL', r: 0, c: 0, dir: 'E' }, { display: 'Mar', word: 'MAR', r: 1, c: 4, dir: 'S' }];
const fresh = () => L.newGameState('facil', { theme: 'Teste', grid, placements });
test('lineCells', () => {
  assert.deepEqual(L.lineCells(0, 0, 0, 2), [[0, 0], [0, 1], [0, 2]]);
  assert.deepEqual(L.lineCells(3, 3, 1, 1), [[3, 3], [2, 2], [1, 1]]);
  assert.equal(L.lineCells(0, 0, 2, 1), null);
  assert.deepEqual(L.lineCells(2, 2, 2, 2), [[2, 2]]);
});
test('placementCells', () => assert.deepEqual(L.placementCells(placements[1]), [[1, 4], [2, 4], [3, 4]]));
test('acha nos dois sentidos, repetida não conta, vitória', () => {
  let r = L.selectCells(fresh(), L.lineCells(0, 2, 0, 0));
  assert.equal(r.event, 'found'); assert.equal(r.index, 0);
  assert.equal(L.selectCells(r.state, L.lineCells(0, 0, 0, 2)).event, 'repeat');
  assert.equal(L.selectCells(r.state, L.lineCells(0, 0, 0, 1)).event, 'miss');
  assert.equal(L.selectCells(r.state, null).event, 'miss');
  r = L.selectCells(r.state, L.lineCells(1, 4, 3, 4));
  assert.equal(r.event, 'won'); assert.equal(r.state.status, 'won');
  assert.equal(L.tick(r.state, 5).elapsed, r.state.elapsed);
});
test('formatTime', () => { assert.equal(L.formatTime(7), '0:07'); assert.equal(L.formatTime(750), '12:30'); assert.equal(L.formatTime(3723), '1:02:03'); });
```

- [ ] **Step 2:** Run `node --test caca-palavras/tests/`. Expected: FAIL.
- [ ] **Step 3:** Implementar e acrescentar a `LOGIC_EXPORTS`.
- [ ] **Step 4:** Run `node --test caca-palavras/tests/`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(caca-palavras): seleção em linha reta e estado da partida`

---

### Task 3: Gerador de grades

**Files:** Modify `caca-palavras/index.html` (`caca-palavras-logic`); Test `caca-palavras/tests/logic.test.mjs`

**Interfaces:**
- Consumes: `normalizeWord`, `placementCells`, `DIRS`, `CACA_CONFIG`, `THEMES`, `BLOCKLIST`.
- `pickWords(theme, levelCfg, rng): string[]`: formas exibidas. Candidatas: palavras cuja forma normalizada tem entre `minLen` e `min(maxLen, size)` letras. Embaralha e escolhe em sequência, pulando qualquer palavra cuja forma normalizada contém ou está contida numa já escolhida (regra "SOL"/"SOLDADO"), até chegar a `minWords + floor(rng() * (maxWords - minWords + 1))`. Lança erro se não houver palavras suficientes.
- `placeWords(words: string[], levelCfg, rng): { grid: (string|null)[][], placements: Placement[] }|null`: posiciona da mais longa para a mais curta. Para cada palavra, lista todas as posições válidas `(r, c, dir)`: `dir` em `dirs`, mais `reverseDirs` enquanto o número de invertidas for menor que `maxReversed`; todas as células dentro da grade e vazias ou com a mesma letra; e nem todas as células já ocupadas (uma palavra não pode ficar inteira por cima de outra). Sem posição válida: `null`. Com probabilidade `overlapBias`, escolhe ao acaso entre as posições com mais cruzamentos (se houver alguma com cruzamento); senão escolhe ao acaso entre todas.
- `countOccurrences(grid: string[][], word: string): number`: quantos pares `(célula inicial, direção)`, nas 8 direções, formam `word`.
- `fillGrid(grid: (string|null)[][], placements, rng, blocklist: string[]): string[][]|null`: preenche as células vazias com letras A–Z uniformes. Depois repete até 200 vezes: junta as ocorrências (nas 8 direções) de cada palavra de `blocklist` e as ocorrências de cada palavra da lista que não são a sua própria posição. Se não há nenhuma, devolve a grade. Se alguma dessas ocorrências usa só células de palavras posicionadas, devolve `null` (não tem conserto). Senão sorteia de novo as letras de preenchimento dessas ocorrências. Depois de 200 voltas sem resolver: `null`.
- `generatePuzzle(themes, level, rng, config, blocklist): { theme: string, grid: string[][], placements: Placement[] }`: sorteia o tema e faz `pickWords` → `placeWords` → `fillGrid`; se um passo devolver `null`, recomeça (sorteando de novo o tema e as palavras), até 50 tentativas; depois disso lança erro.

- [ ] **Step 1: Escrever os testes**

```js
const cfg = L.CACA_CONFIG;
test('pickWords respeita tamanho, quantidade e "uma dentro da outra"', () => {
  const theme = { name: 'T', words: ['Sol', 'Soldado', 'Mar', 'Lua', 'Rio', 'Céu', 'Ilha', 'Monte'] };
  for (let seed = 1; seed <= 30; seed++) {
    const ws = L.pickWords(theme, cfg.levels.facil, L.mulberry32(seed)).map(L.normalizeWord);
    assert.ok(ws.length >= 3 && ws.length <= 4);
    assert.ok(ws.every(w => w.length >= 3 && w.length <= 5));
    assert.ok(!(ws.includes('SOL') && ws.includes('SOLDADO')));
  }
});
test('placeWords: fácil só → e ↓, sem invertidas', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const p = L.placeWords(['Sol', 'Mar', 'Lua', 'Céu'], cfg.levels.facil, L.mulberry32(seed));
    if (!p) continue;
    for (const pl of p.placements) {
      assert.ok(['E', 'S'].includes(pl.dir));
      L.placementCells(pl).forEach(([r, c], i) => assert.equal(p.grid[r][c], pl.word[i]));
    }
  }
});
test('fillGrid rejeita sequência proibida formada só por letras fixas', () => {
  const grid = [['A', 'B', 'C'], [null, null, null], [null, null, null]];
  const pl = [{ display: 'Abc', word: 'ABC', r: 0, c: 0, dir: 'E' }];
  assert.equal(L.fillGrid(grid, pl, L.mulberry32(1), ['CBA']), null);   // "ABC" lido para a esquerda
  const ok = L.fillGrid(grid, pl, L.mulberry32(1), ['ZZZ']);
  assert.ok(ok.flat().every(ch => /^[A-Z]$/.test(ch))); assert.equal(L.countOccurrences(ok, 'ABC'), 1);
});
test('grades geradas são válidas em todos os níveis e temas', () => {
  for (const level of Object.keys(cfg.levels)) {
    const lc = cfg.levels[level];
    for (let seed = 1; seed <= 12; seed++) {
      const pz = L.generatePuzzle(L.THEMES, level, L.mulberry32(seed * 101), cfg, L.BLOCKLIST);
      assert.equal(pz.grid.length, lc.size);
      assert.ok(pz.grid.every(row => row.length === lc.size && row.every(ch => /^[A-Z]$/.test(ch))));
      assert.ok(pz.placements.length >= lc.minWords && pz.placements.length <= lc.maxWords);
      assert.ok(pz.placements.filter(p => lc.reverseDirs.includes(p.dir)).length <= lc.maxReversed);
      for (const p of pz.placements) {
        assert.ok([...lc.dirs, ...lc.reverseDirs].includes(p.dir));
        assert.equal(L.countOccurrences(pz.grid, p.word), 1, p.word);
        assert.equal(p.word, L.normalizeWord(p.display));
      }
      for (const b of L.BLOCKLIST) assert.equal(L.countOccurrences(pz.grid, b), 0, b);
    }
  }
});
```

- [ ] **Step 2:** Run `node --test caca-palavras/tests/`. Expected: FAIL.
- [ ] **Step 3:** Implementar e acrescentar a `LOGIC_EXPORTS`.
- [ ] **Step 4:** Run `node --test caca-palavras/tests/`. Expected: PASS, com o arquivo inteiro levando menos de 5 s.
- [ ] **Step 5: Commit** `feat(caca-palavras): gerador de grades com filtro de palavras`

---

### Task 4: Recordes, interface, modal e ajuda

**Files:** Modify `caca-palavras/index.html` (`caca-palavras-logic`, `<style>`, markup, `caca-palavras-ui`); Test `caca-palavras/tests/logic.test.mjs`

**Interfaces:**
- `updateBest(best: Record<level, number>, level, seconds): { best, isNew }` (menos segundos vence), `loadBest(storage)` (padrão `{}`), `saveBest(storage, best)`, `loadLevel(storage): level` (padrão `'medio'`), `saveLevel(storage, level)`.
- No `caca-palavras-ui`: `state = newGameState(level, generatePuzzle(THEMES, level, Math.random, CACA_CONFIG, BLOCKLIST))`. Um `setInterval` de 1 s chama `tick(state, 1)` só com a aba visível. A partida não é salva.

- [ ] **Step 1: Escrever os testes**

```js
test('recordes e nível', () => {
  const r = L.updateBest({}, 'medio', 90); assert.ok(r.isNew);
  assert.ok(!L.updateBest(r.best, 'medio', 95).isNew); assert.ok(L.updateBest(r.best, 'medio', 80).isNew);
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepEqual(L.loadBest(boom), {}); assert.equal(L.loadLevel(boom), 'medio');
});
```

- [ ] **Step 2:** FAIL. **Step 3:** Implementar as funções. **Step 4:** `node --test caca-palavras/tests/` → PASS.
- [ ] **Step 5:** Implementar a interface:
  - Controles: seletor de nível e "Novo jogo" (com o `confirm` das convenções quando `found.length > 0`). Placar: "Tema: <nome>", "Encontradas: N/M" e "Tempo: M:SS".
  - Grade: `display: grid` com `size` colunas de `<div class="cell">` e `touch-action: none; user-select: none`. Lado da célula: `min(36px, (100vw - 16px) / size, altura disponível / size)`, com a altura disponível calculada como no Termo (`--fixed` com `dvh` e fallback em `vh`). A letra ocupa cerca de 55% da célula.
  - Seleção por arraste: `pointerdown` numa célula define o início; `pointermove` (com `setPointerCapture` e a célula calculada pela posição do ponteiro dentro do retângulo da grade) atualiza o fim e pinta `lineCells(início, atual)` com um contorno, ou não pinta nada quando é `null`; `pointerup` chama `selectCells`.
  - Seleção por cliques: um `pointerdown` + `pointerup` na mesma célula marca o início (célula destacada); o próximo clique em outra célula fecha a seleção; um clique de novo na mesma célula cancela.
  - Resultado da seleção: `'found'` pinta as células da palavra com `FOUND_COLORS[ordem em que foi achada % 8]` (uma célula de cruzamento fica com a cor da última palavra) e risca a palavra na lista; `'miss'` faz uma tremida curta (300 ms) no contorno; `'repeat'` não faz nada.
  - Lista: as formas exibidas (com acento), em ordem alfabética. No desktop fica ao lado da grade, se couber na coluna central; senão, abaixo. No mobile fica abaixo, em "chips" de 12px que quebram linha.
  - Modal (abre na vitória): "Parabéns!", "Você encontrou as M palavras em M:SS", "Novo recorde!" quando `isNew`, "Recorde do nível: M:SS" e "Jogar de novo". O 📊 mostra os recordes dos três níveis.
  - `help-modal` com as regras do § 3 da spec: objetivo, como marcar (arrastar ou dois cliques), direções por nível, acentos.
- [ ] **Step 6: Verificação manual** (lista das convenções, mais):
  - No fácil, só palavras → e ↓; no médio também ↘ e no máximo 2 invertidas; no difícil, as 8 direções.
  - Arrastar da última letra para a primeira funciona. Arrastar torto não pinta nada.
  - Clicar na primeira letra e depois na última funciona; tocar duas vezes na mesma célula cancela.
  - No celular (375×667 e 320×568), a grade de 15×15 e a lista cabem acima do anúncio; o arraste não rola a página.
  - Achar todas → modal com o tempo; o recorde continua depois de recarregar.
- [ ] **Step 7:** `node --test` na raiz passa.
- [ ] **Step 8: Commit** `feat(caca-palavras): interface, recordes, modal e ajuda`
