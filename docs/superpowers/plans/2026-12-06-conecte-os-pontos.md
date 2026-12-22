# Conecte os Pontos — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entregar o "Conecte os Pontos" (ligar pares de pontos coloridos preenchendo a grade toda) em `conecte-os-pontos/index.html`, um único arquivo pronto para embutir no site, com fases geradas na hora em 3 níveis, traço por arraste com corte, volta e reinício, aviso de "Quase lá!", selo de "Perfeita", cronômetro, recordes e os mesmos espaços de publicidade do Termo.

**Architecture:** Arquivo único com os blocos `conecte-os-pontos-logic` e `conecte-os-pontos-ui`. O gerador cria um caminho hamiltoniano aleatório (serpentina + movimentos "backbite") e o corta em N segmentos; as pontas de cada segmento viram os pontos, o que garante uma fase sempre solucionável com a grade toda preenchida. O traço é uma máquina de estados pura (`startDrag` / `extendDrag` / `endDrag`), testada sem DOM; a UI só converte o ponteiro em células e desenha em SVG.

**Tech Stack:** HTML/CSS/JS puro, SVG, Pointer Events, Node 18 (`node:test`) só para testes.

**Spec:** `docs/regras-dos-jogos.md` § 5 (Conecte os pontos) e `docs/convencoes-dos-jogos.md`.

## Global Constraints

- Todas as de `docs/convencoes-dos-jogos.md`.
- Título exibido: **"Conecte os Pontos"** (sem usar nome nem visual de apps existentes do gênero). Chaves: `luna-conecte-os-pontos:best`, `luna-conecte-os-pontos:stats`, `luna-conecte-os-pontos:level`.
- `CONECTE_CONFIG = { levels: { facil: { size: 5, colors: [4, 5] }, medio: { size: 7, colors: [6, 7] }, dificil: { size: 9, colors: [8, 9] } }, minSegment: 3 }`.
- `COLORS = ['#e6194b', '#3cb44b', '#4363d8', '#f2c500', '#f58231', '#911eb4', '#2bb5d8', '#f032e6', '#9a6324']`. A cor `k` é `COLORS[k]`.
- Célula `i = linha * size + coluna`. Vizinhas = só cima, baixo, esquerda e direita.
- Uma fase é aceita como resolvida por **qualquer** solução que ligue todos os pares e preencha a grade, não só pela solução do gerador.

## Review Focus

1. **Ponteiro que pula células** (movimento rápido de 2 células numa linha, ou na diagonal): na mesma linha ou coluna, as células do meio entram no traço; na diagonal nada acontece, e nunca se liga uma célula na diagonal. Testes na Task 3.
2. **Passar por cima de outra cor**: o caminho antigo é cortado naquela célula e fica só com a parte que sai do ponto dele; passar por um ponto de outra cor é bloqueado. Testes na Task 3.
3. **Voltar pelo traço e fazer laço**: voltar uma célula apaga o trecho; entrar numa célula anterior do próprio traço corta o traço até ela. Testes na Task 3.
4. **Pares ligados com células vazias**: dá "Quase lá! Preencha toda a grade", não vitória. Teste na Task 3.
5. **O gerador sempre entrega uma fase válida e resolvível**, rápido, em todos os níveis: cobertura total, segmentos com 3 ou mais células, pontas não vizinhas e quantidade de cores dentro da faixa. Testes na Task 2.

---

## Estrutura de arquivos

```
conecte-os-pontos/
  index.html
  README.md               já existe; troca "Em breve" por como jogar/testar
  tests/load-logic.mjs
  tests/generator.test.mjs
  tests/play.test.mjs
```

---

### Task 1: Esqueleto, loader e utilidades da grade

**Files:**
- Create: `conecte-os-pontos/index.html`, `conecte-os-pontos/tests/load-logic.mjs`, `conecte-os-pontos/tests/generator.test.mjs`
- Modify: `conecte-os-pontos/README.md`, `README.md` (ver "README e embed" nas convenções)

**Interfaces (no `conecte-os-pontos-logic`, todas em `LOGIC_EXPORTS`):**
- `CONECTE_CONFIG`, `COLORS`, `mulberry32`.
- `neighbors(size, i): number[]`: vizinhas ortogonais dentro da grade.
- `isAdjacent(size, a, b): boolean`.
- `stepsBetween(size, from, to): number[]|null`: na mesma linha ou coluna, as células de `from` (exclusive) até `to` (inclusive), em ordem; `[]` se `from === to`; senão `null`.
- `formatTime(seconds): string` (convenções).

- [ ] **Step 1: Escrever os testes**

```js
const L = loadLogic();
test('config e cores', () => { assert.equal(L.COLORS.length, 9); assert.deepEqual(L.CONECTE_CONFIG.levels.medio, { size: 7, colors: [6, 7] }); });
test('neighbors e isAdjacent', () => {
  assert.deepEqual(L.neighbors(3, 0).sort(), [1, 3]);
  assert.deepEqual(L.neighbors(3, 4).sort(), [1, 3, 5, 7]);
  assert.ok(L.isAdjacent(3, 2, 5)); assert.ok(!L.isAdjacent(3, 2, 3)); assert.ok(!L.isAdjacent(3, 0, 4));
});
test('stepsBetween', () => {
  assert.deepEqual(L.stepsBetween(3, 0, 2), [1, 2]);
  assert.deepEqual(L.stepsBetween(3, 7, 1), [4, 1]);
  assert.equal(L.stepsBetween(3, 0, 8), null);
  assert.deepEqual(L.stepsBetween(3, 4, 4), []);
});
test('formatTime', () => { assert.equal(L.formatTime(7), '0:07'); assert.equal(L.formatTime(3723), '1:02:03'); });
```

- [ ] **Step 2:** Run `node --test conecte-os-pontos/tests/`. Expected: FAIL.
- [ ] **Step 3:** Criar o esqueleto (convenções, `<title>Conecte os Pontos</title>`), o loader, os READMEs e as funções acima.
- [ ] **Step 4:** Run `node --test conecte-os-pontos/tests/`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(conecte-os-pontos): esqueleto, loader de testes e utilidades da grade`

---

### Task 2: Gerador de fases

**Files:** Modify `conecte-os-pontos/index.html` (logic); Test `conecte-os-pontos/tests/generator.test.mjs`

**Interfaces:**
- Consumes: `neighbors`, `isAdjacent` (Task 1).
- `serpentine(size): number[]`: linha 0 da esquerda para a direita, linha 1 da direita para a esquerda, e assim por diante.
- `backbite(path: number[], size, rng): number[]`: escolhe uma das duas pontas com `rng`; escolhe uma vizinha da ponta na grade que não seja a célula vizinha dela no próprio caminho; sendo `k` a posição dessa vizinha no caminho, inverte o trecho entre a ponta e `k` (ponta final: inverte `path[k+1 .. fim]`; ponta inicial: inverte `path[0 .. k-1]`). Devolve um caminho novo, que continua passando por todas as células.
- `randomHamiltonianPath(size, rng): number[]`: `serpentine` seguido de `size * size * 20` movimentos `backbite`.
- `splitPath(path, k, rng, minLen): number[][]`: corta em `k` segmentos consecutivos, cada um com pelo menos `minLen` células; a sobra (`path.length - k * minLen`) é distribuída por `k - 1` cortes sorteados.
- `type Puzzle = { size: number, dots: [number, number][], solution: number[][] }` (o índice em `dots` é a cor).
- `generatePuzzle(level, rng, config): Puzzle`: sorteia `k` na faixa de cores; gera o caminho e o corta; rejeita e tenta de novo (até 200 vezes; depois lança erro) se as duas pontas de algum segmento forem vizinhas; `dots[c] = [primeira, última]` do segmento `c`.

- [ ] **Step 1: Escrever os testes**

```js
const validPath = (p, size) => p.length === size * size && new Set(p).size === p.length && p.every((c, i) => i === 0 || L.isAdjacent(size, p[i - 1], c));
test('serpentine e backbite mantêm um caminho que cobre tudo', () => {
  assert.deepEqual(L.serpentine(3), [0, 1, 2, 5, 4, 3, 6, 7, 8]);
  let p = L.serpentine(5); const rng = L.mulberry32(3);
  for (let n = 0; n < 500; n++) { p = L.backbite(p, 5, rng); assert.ok(validPath(p, 5)); }
});
test('splitPath respeita o mínimo', () => {
  const segs = L.splitPath(L.serpentine(5), 5, L.mulberry32(1), 3);
  assert.equal(segs.length, 5); assert.ok(segs.every(s => s.length >= 3));
  assert.deepEqual(segs.flat(), L.serpentine(5));
});
test('fases válidas em todos os níveis', () => {
  for (const [level, { size, colors: [min, max] }] of Object.entries(L.CONECTE_CONFIG.levels)) {
    for (let seed = 1; seed <= 15; seed++) {
      const t0 = Date.now();
      const pz = L.generatePuzzle(level, L.mulberry32(seed), L.CONECTE_CONFIG);
      assert.equal(pz.size, size);
      assert.ok(pz.dots.length >= min && pz.dots.length <= max);
      assert.equal(pz.solution.flat().length, size * size);
      assert.equal(new Set(pz.solution.flat()).size, size * size);
      pz.solution.forEach((seg, c) => {
        assert.ok(seg.length >= 3);
        assert.ok(seg.every((x, i) => i === 0 || L.isAdjacent(size, seg[i - 1], x)));
        assert.deepEqual(pz.dots[c], [seg[0], seg.at(-1)]);
        assert.ok(!L.isAdjacent(size, seg[0], seg.at(-1)));
      });
      assert.ok(Date.now() - t0 < 500, `${level} lento`);
    }
  }
});
```

- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** `node --test conecte-os-pontos/tests/` → PASS.
- [ ] **Step 5: Commit** `feat(conecte-os-pontos): gerador de fases por caminho hamiltoniano`

---

### Task 3: Traço (máquina de estados) e vitória

**Files:** Modify `conecte-os-pontos/index.html` (logic); Create `conecte-os-pontos/tests/play.test.mjs`

**Interfaces:**
- Consumes: `isAdjacent`, `Puzzle` (Tasks 1–2).
- `type GameState = { level, size, dots: [number, number][], paths: number[][] /* por cor, a partir de um dos pontos */, drawing: number|null, redraws: number, elapsed: number, status: 'playing'|'won' }`.
- `newGameState(level, puzzle): GameState`: `paths` = um `[]` por cor, `drawing: null`, `redraws: 0`, `elapsed: 0`, `status: 'playing'`. (A `solution` não entra no estado.)
- `dotColorAt(state, cell): number` (-1 se não há ponto), `ownerAt(state, cell): number` (cor do caminho que passa pela célula, ou -1).
- `isComplete(state, color): boolean`: o caminho tem 2 ou mais células e começa e termina nos dois pontos da cor.
- `startDrag(state, cell): GameState` (só jogando):
  - Ponto da cor `c`: `paths[c] = [cell]` e `drawing = c`. Se o caminho anterior tinha mais de uma célula, `redraws + 1` (isso cobre "tocar num ponto de um caminho completo apaga e recomeça").
  - Última célula de um caminho incompleto da cor `c`: continua o traço (`drawing = c`), sem `redraws`.
  - Outra célula de um caminho da cor `c`: corta o caminho até essa célula (inclusive), `drawing = c`, `redraws + 1`.
  - Célula vazia: não muda nada.
- `extendDrag(state, cell): GameState`, com `drawing = c` e `last` = a última célula de `paths[c]`, nesta ordem:
  1. Sem `drawing`, `cell === last` ou `cell` não vizinha de `last`: não muda nada.
  2. `cell` é a penúltima célula do caminho: tira a última (voltar apaga).
  3. `cell` já está antes no próprio caminho: corta o caminho até ela.
  4. Caminho já completo: não muda nada.
  5. `cell` é ponto de outra cor: não muda nada.
  6. `cell` está no caminho de outra cor `d`: `paths[d]` fica só com as células antes de `cell`, `redraws + 1`, e depois acrescenta `cell`.
  7. Senão acrescenta `cell` (se `cell` é o outro ponto de `c`, o caminho fica completo).
- `endDrag(state): { state, event: 'none'|'almost'|'won' }`: `drawing = null`. `'won'` (com `status: 'won'`) se todas as cores estão completas e `coveredCount === size * size`; `'almost'` se todas estão completas e faltam células; senão `'none'`.
- `coveredCount(state): number`: células em algum caminho mais os pontos (sem repetir).
- `connectedCount(state): number`: quantas cores estão completas.
- `resetPaths(state): GameState`: esvazia todos os caminhos; `redraws + 1` se algum tinha células.
- `isPerfect(state): boolean` = `status === 'won' && redraws === 0`.
- `tick(state, seconds)`: soma em `elapsed` só jogando.

- [ ] **Step 1: Escrever os testes** (fase fixa 3×3: cor 0 com pontos 0 e 2, cor 1 com pontos 3 e 8; a solução completa é `[0,1,2]` e `[3,6,7,4,5,8]`)

```js
const L = loadLogic();
const pz = { size: 3, dots: [[0, 2], [3, 8]], solution: [] };
const fresh = () => L.newGameState('facil', pz);
const draw = (s, cells) => { s = L.startDrag(s, cells[0]); for (const c of cells.slice(1)) s = L.extendDrag(s, c); return s; };
test('começar em célula vazia não faz nada', () => assert.equal(L.startDrag(fresh(), 4).drawing, null));
test('liga o par; depois de completo não estende; sem diagonal nem salto', () => {
  let s = draw(fresh(), [0, 1, 2]); assert.ok(L.isComplete(s, 0));
  assert.deepEqual(L.extendDrag(s, 5).paths[0], [0, 1, 2]);
  assert.deepEqual(draw(fresh(), [0, 4]).paths[0], [0]);
  assert.deepEqual(draw(fresh(), [0, 2]).paths[0], [0]);
});
test('voltar apaga e laço corta', () => {
  assert.deepEqual(draw(fresh(), [0, 1, 0]).paths[0], [0]);
  assert.deepEqual(draw(fresh(), [3, 6, 7, 4, 3]).paths[1], [3]);
});
test('ponto de outra cor bloqueia; cruzar outra cor corta', () => {
  assert.deepEqual(draw(fresh(), [3, 4, 5, 2]).paths[1], [3, 4, 5]);
  let s = L.endDrag(draw(fresh(), [3, 4, 5])).state;
  s = draw(s, [0, 1, 4]);
  assert.deepEqual(s.paths[1], [3]); assert.deepEqual(s.paths[0], [0, 1, 4]); assert.equal(s.redraws, 1);
});
test('quase lá e vitória perfeita', () => {
  let s = L.endDrag(draw(fresh(), [0, 1, 2])).state;
  const almost = L.endDrag(draw(s, [3, 4, 5, 8]));
  assert.equal(almost.event, 'almost'); assert.equal(L.coveredCount(almost.state), 7);
  const won = L.endDrag(draw(s, [3, 6, 7, 4, 5, 8]));
  assert.equal(won.event, 'won'); assert.ok(L.isPerfect(won.state)); assert.equal(L.connectedCount(won.state), 2);
});
test('continuar do fim não é refazer; tocar no meio ou no ponto de caminho completo é', () => {
  let s = L.endDrag(draw(fresh(), [3, 6])).state;
  s = L.startDrag(s, 6); assert.equal(s.redraws, 0); assert.equal(s.drawing, 1);
  s = L.endDrag(draw(s, [6, 7, 4])).state;
  s = L.startDrag(s, 6); assert.deepEqual(s.paths[1], [3, 6]); assert.equal(s.redraws, 1);
  s = L.endDrag(draw(L.endDrag(s).state, [0, 1, 2])).state;
  s = L.startDrag(s, 2); assert.deepEqual(s.paths[0], [2]); assert.equal(s.redraws, 2);
});
test('a solução do gerador resolve a fase pela máquina de estados', () => {
  for (const level of Object.keys(L.CONECTE_CONFIG.levels)) {
    const p = L.generatePuzzle(level, L.mulberry32(11), L.CONECTE_CONFIG);
    let s = L.newGameState(level, p), ev;
    for (const seg of p.solution) ({ state: s, event: ev } = L.endDrag(draw(s, seg)));
    assert.equal(ev, 'won');
  }
});
test('resetPaths', () => {
  const s = L.resetPaths(draw(fresh(), [0, 1]));
  assert.deepEqual(s.paths, [[], []]); assert.equal(s.redraws, 1);
});
```

- [ ] **Step 2:** Run `node --test conecte-os-pontos/tests/`. Expected: FAIL.
- [ ] **Step 3:** Implementar e acrescentar a `LOGIC_EXPORTS`.
- [ ] **Step 4:** Run `node --test conecte-os-pontos/tests/`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(conecte-os-pontos): traço com corte, volta e vitória`

---

### Task 4: Recordes, interface, modal e ajuda

**Files:** Modify `conecte-os-pontos/index.html` (logic, `<style>`, markup, ui); Test `conecte-os-pontos/tests/play.test.mjs`

**Interfaces:**
- `updateBest(best, level, seconds): { best, isNew }` (menos segundos vence), `loadBest`/`saveBest` (padrão `{}`); `type Stats = { solved: number, perfect: number }`, `recordWin(stats, perfect: boolean): Stats`, `loadStats`/`saveStats` (padrão `{ solved: 0, perfect: 0 }`); `loadLevel` (padrão `'facil'`)/`saveLevel`.
- No ui: `state = newGameState(level, generatePuzzle(level, Math.random, CONECTE_CONFIG))`; a partida não é salva. `setInterval` de 1 s com `tick` só com a aba visível.

- [ ] **Step 1: Escrever os testes**

```js
test('recordes e estatísticas', () => {
  assert.ok(L.updateBest({}, 'facil', 30).isNew); assert.ok(!L.updateBest({ facil: 20 }, 'facil', 30).isNew);
  assert.deepEqual(L.recordWin(L.recordWin({ solved: 0, perfect: 0 }, true), false), { solved: 2, perfect: 1 });
  const boom = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepEqual(L.loadStats(boom), { solved: 0, perfect: 0 }); assert.equal(L.loadLevel(boom), 'facil');
});
```

- [ ] **Step 2:** FAIL. **Step 3:** Implementar as funções. **Step 4:** `node --test conecte-os-pontos/tests/` → PASS.
- [ ] **Step 5:** Implementar a interface:
  - Controles: seletor de nível, "Reiniciar" (`resetPaths`) e "Novo jogo" (com o `confirm` das convenções quando há algum traço). Placar: "Pares: N/M", "Preenchido: P%" (`coveredCount`) e "Tempo: M:SS".
  - Tabuleiro: um `<svg>` quadrado com `viewBox="0 0 size size"`, lado `min(480px, 100vw - 16px, altura disponível)` (técnica do `--fixed` do Termo), `touch-action: none`. Linhas da grade finas `#d0d0d0`; cada célula ocupada recebe um fundo da cor com 18% de opacidade; cada caminho é uma `<polyline>` com a largura de 0,36 célula, pontas e junções arredondadas; os pontos são círculos de raio 0,32 célula, com `aria-label` "Ponto da cor N".
  - Ponteiro: `pointerdown` → `setPointerCapture` e a célula pela posição dentro do retângulo do SVG → `startDrag`. `pointermove` → célula atual; se mudou, aplica `extendDrag` em cada célula de `stepsBetween(last, atual)` (com `null`, ignora o movimento) e redesenha. `pointerup`/`pointercancel` → `endDrag`; `'almost'` mostra o toast **"Quase lá! Preencha toda a grade"**; `'won'` grava o recorde e as estatísticas e abre o modal.
  - Modal (vitória): "Parabéns!", o selo **"Perfeita!"** quando `isPerfect`, "Tempo: M:SS", "Novo recorde!" quando `isNew`, "Recorde do nível: M:SS" e o botão **"Próxima fase"** (novo jogo do mesmo nível). O 📊 mostra os recordes dos três níveis, fases resolvidas e quantas foram perfeitas.
  - `help-modal` com as regras do § 5 da spec: objetivo, sem diagonal, sem cruzar, corte, voltar apaga, tocar no ponto recomeça, encher tudo, "Perfeita".
- [ ] **Step 6: Verificação manual** (lista das convenções, mais):
  - Nos 3 níveis, a grade e o número de cores batem com a tabela da spec.
  - Arrastar rápido numa linha reta preenche as células do meio; arrastar na diagonal não liga nada.
  - Passar com uma cor por cima de outra corta a outra; passar por um ponto de outra cor não avança.
  - Voltar pelo traço apaga; tocar no ponto de um par completo apaga e recomeça.
  - Ligar todos os pares deixando um buraco → toast "Quase lá!"; preencher → modal. Resolver sem refazer nada → "Perfeita!".
  - No celular, o arraste não rola a página e o tabuleiro cabe acima do anúncio.
- [ ] **Step 7:** `node --test` na raiz passa.
- [ ] **Step 8: Commit** `feat(conecte-os-pontos): interface, recordes, modal e ajuda`
