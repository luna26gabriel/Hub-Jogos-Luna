# Tema preto/branco com dourado, tela inicial e publicidade desligada — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Os 7 jogos passam a compartilhar um único visual (preto no modo escuro, branco no claro, detalhes dourados), abrem numa tela inicial com "Jogar local" (inicia o jogo) e "Jogar online" (desativado, "Em breve"), e ficam com toda a publicidade desligada.

**Architecture:** O visual comum vive em `shared/theme.css` (variáveis de cor nos dois modos + componentes comuns) e o comportamento comum em `shared/theme.js` (modo claro/escuro, tela inicial, chave da publicidade). `tools/apply-theme.mjs` copia os dois para dentro de cada `<pasta>/index.html` entre marcadores, como já faz com a fonte, então cada jogo continua um arquivo único que funciona via `file://` e em iframe. Cada jogo troca suas cores fixas por `var(--…)`, remove o CSS que ficou duplicado no tema comum, ganha a tela inicial e desliga o anúncio recompensado.

**Tech Stack:** HTML/CSS/JS sem framework, Node 18.20 (`node --test`, sem npm).

**Spec:** pedido do usuário nesta sessão (não há doc separado). Decisões tomadas com ele:
- Cores focadas no preto (escuro) e branco (claro), com detalhes dourados, iguais em todos os jogos; estilização comum num lugar só.
- Estilo comum num arquivo de origem único **embutido** em cada jogo pelo `tools/apply-theme.mjs` (cada jogo continua arquivo único).
- Modo: segue o sistema na primeira visita; um botão ☀/☾ troca e salva a escolha.
- Tela inicial em todos os jogos: "Jogar local" inicia o jogo normal; "Jogar online" aparece desativado (o online será feito depois, jogo a jogo).
- Publicidade desligada por enquanto: somem as laterais, a faixa do rodapé e o botão de anúncio recompensado; o código fica para religar depois.

## Global Constraints

- Continuam valendo [docs/convencoes-dos-jogos.md](../../convencoes-dos-jogos.md) e [docs/regras-dos-jogos.md](../../regras-dos-jogos.md), exceto onde este plano muda (cores, tela inicial, publicidade); a Task 1 atualiza o doc de convenções.
- Cada `<pasta>/index.html` continua funcionando sozinho via `file://`, sem rede. Nenhum `<link>` ou `<script src>` para `shared/`.
- Node 18.20, sem dependências npm, sem `package.json`. Interface em português do Brasil.
- Branch `feat/tema-dourado` a partir do `main`. Commits em português: `feat(tema):` para `shared/`/`tools/`/docs, `feat(<pasta>):` para cada jogo.
- Depois de editar `shared/theme.css` ou `shared/theme.js`, rodar `node tools/apply-theme.mjs` antes de commitar (o teste de sincronia falha se esquecer).
- Paleta (valores exatos, em `shared/theme.css`):

| Variável | Claro (`:root`) | Escuro (`:root[data-theme="dark"]`) | Uso |
|---|---|---|---|
| `--bg` | `#ffffff` | `#0a0a0a` | fundo da página |
| `--surface` | `#f5f5f4` | `#161616` | tabuleiros, cartas, canvas |
| `--surface-2` | `#e9e9e7` | `#262626` | teclas, hover, células neutras |
| `--line` | `#d4d4d4` | `#333333` | bordas e grades finas |
| `--line-strong` | `#8a8a8a` | `#6b6b6b` | borda de célula preenchida, grade 3x3 |
| `--text` | `#111111` | `#f2f2f2` | texto |
| `--muted` | `#5f5f5f` | `#a6a6a6` | texto secundário |
| `--gold` | `#b8922e` | `#d4af37` | fundo de botão principal, linha do cabeçalho, contornos de seleção |
| `--gold-strong` | `#8a6a12` | `#e6c45a` | dourado usado como texto/ícone sobre `--bg` |
| `--on-gold` | `#111111` | `#111111` | texto sobre `--gold` |
| `--gold-soft` | `rgba(184,146,46,.18)` | `rgba(212,175,55,.22)` | fundo de seleção (substitui o azul `#cfe0f5`) |
| `--ok` | `#2e8b57` | `#3a9d66` | acerto |
| `--warn` | `#d4a017` | `#d4a017` | "presente" do Termo, aviso |
| `--danger` | `#c62828` | `#ef5350` | erro (letra errada, número em conflito, comida da cobrinha) |
| `--absent` | `#6b6b6b` | `#3a3a3a` | letra ausente |
| `--on-color` | `#ffffff` | `#ffffff` | texto sobre `--ok`/`--warn`/`--absent`/`--danger` |
| `--backdrop` | `rgba(0,0,0,.5)` | `rgba(0,0,0,.7)` | fundo atrás dos modais |
| `--shadow` | `0 8px 30px rgba(0,0,0,.3)` | `0 8px 30px rgba(0,0,0,.6)` | sombra dos modais |
| `--ad-space` | `116px` | `116px` | altura reservada ao anúncio do rodapé no mobile; `0px` com `:root[data-ads="off"]` |

- O vermelho `#dc3636` deixa de ser cor de destaque: onde era destaque (linha do cabeçalho, `.btn-main`, `.btn-ad`, borda do turno na memória, início da seleção no caça-palavras) vira `--gold`; onde significava erro (`.ch.red` da forca, `.cell.bad` do sudoku, comida da cobrinha) vira `--danger`.
- Cores próprias do jogo que identificam peças continuam como estão: `COLORS` do conecte-os-pontos e `FOUND_COLORS` do caça-palavras (ficam no script, não no CSS).
- Textos fixos: botões da tela inicial "Jogar local" e "Jogar online", selo "Em breve", subtítulo "Escolha como jogar"; botão de tema com `aria-label` "Ativar modo claro" (mostrando `☀`) no escuro e "Ativar modo escuro" (mostrando `☾`) no claro.
- Chaves de storage novas: `luna-jogos:theme` (valor `"dark"` ou `"light"`, compartilhada entre os jogos).

## Review Focus

1. **Storage bloqueado** (Safari privado, iframe sem permissão): o botão de tema funciona durante a visita e nada lança exceção → testes `readSavedTheme`/`saveTheme` com storage que lança (Task 1).
2. **Esc ou teclado físico com a tela inicial aberta**: Esc não fecha a tela inicial; teclas não fazem jogada no Termo/Forca/Sudoku/Cobrinha, e cronômetros não andam antes de "Jogar local" → a tela inicial é um `<dialog>` (os jogos já ignoram teclado e pausam o tempo com `dialog[open]`), coberto pelo teste estrutural `start-screen é <dialog>` (Task 1) e pela verificação manual de cada jogo.
3. **Derrota com publicidade desligada** (Forca, Termo, Cobrinha, Sudoku desafio): o modal de resultado aparece já como derrota final, mostra a resposta quando o jogo a revela, conta nas estatísticas e não oferece botão de anúncio → teste `canWatchAd` com a configuração publicada em cada um dos 4 jogos e verificação manual de uma derrota.
4. **Trocar de modo com a partida aberta**: canvas (cobrinha) e SVG (conecte) redesenham na hora com as cores do novo modo, inclusive com a cobrinha pausada → evento `luna-themechange` (Task 1) consumido nas Tasks 5 e 8, verificação manual.
5. **Contraste no modo escuro**: texto, botão dourado e dourado como texto legíveis nos dois modos → teste de contraste ≥ 4,5:1 sobre os pares da paleta (Task 1); cores próprias (pares do conecte com `fill-opacity: .18`, `FOUND_COLORS`) conferidas à mão no escuro.

---

### Task 1: Tema comum, ferramenta de embutir e documentação

**Files:**
- Create: `shared/theme.css`
- Create: `shared/theme.js`
- Modify: `tools/apply-theme.mjs`
- Create: `shared/tests/theme.test.mjs`
- Create: `shared/tests/games.test.mjs`
- Modify: `README.md`, `docs/convencoes-dos-jogos.md`

**Interfaces:**
- Produces (em `shared/theme.js`, funções de topo, sem `export`):
  - `const THEME_KEY = 'luna-jogos:theme'`
  - `const ADS_ENABLED = false`
  - `resolveTheme(saved: string | null, prefersDark: boolean): 'dark' | 'light'` — `'dark'`/`'light'` salvos vencem; qualquer outro valor cai no sistema.
  - `nextTheme(current: 'dark' | 'light'): 'dark' | 'light'`
  - `readSavedTheme(storage): string | null` — `null` se `getItem` lançar.
  - `saveTheme(storage, theme): void` — engole exceções.
  - Runtime (só quando `typeof document !== 'undefined'`), executado no `<head>`: define `document.documentElement.dataset.theme` e `dataset.ads = ADS_ENABLED ? 'on' : 'off'`; sem escolha salva, acompanha `matchMedia('(prefers-color-scheme: dark)')`. Expõe:
    - `window.LunaTheme = { current(): 'dark'|'light', toggle(): void, color(name: string): string }` — `color('--surface')` lê a variável computada em `document.documentElement`. Cada troca de modo dispara `window.dispatchEvent(new Event('luna-themechange'))`.
    - Liga (no `DOMContentLoaded`) todo botão `[data-theme-toggle]` a `toggle()` e mantém o ícone e o `aria-label` (textos em Global Constraints).
    - `window.LunaStart = { init(onLocal: () => void): void }` — abre `#start-screen` com `showModal()`, impede o `cancel` (Esc), não fecha com clique fora; clique em `#btn-local` fecha o dialog e chama `onLocal` uma única vez. `#btn-online` fica `disabled`.
- Produces (em `shared/theme.css`): tokens da tabela de Global Constraints com os seletores exatos `:root { … }` e `:root[data-theme="dark"] { … }`, mais `:root[data-ads="off"] { --ad-space: 0px; }`; regras comuns: `body` (fundo/texto/`color-scheme`), `header` (borda inferior `3px solid var(--gold)`), `header button` e hover, `.btn-main` (fundo `--gold`, texto `--on-gold`), `.btn-sec`, `.btn-ad`, `dialog`/`::backdrop`/`.modal-body`/`.modal-close`, `.toast-msg`, `.levels` (nível marcado com `--gold`), `:focus-visible` com contorno `--gold`, `.ad` (fundo `--surface-2`, texto `--muted`), publicidade desligada (`:root[data-ads="off"] .ad { display: none !important }`, `body` sem `padding-bottom`, `.page` em coluna única no desktop), e a tela inicial (`.start-screen` ocupando a viewport inteira com fundo `--bg`, título com sublinhado dourado, `.btn-start` largos empilhados, `.badge` "Em breve" em `--gold-strong`).
- Produces (em `tools/apply-theme.mjs`): `export function applyTheme(html: string, parts: { fontsBlock: string, themeCss: string, themeJs: string }): string` e `export function loadParts(root: string): { fontsBlock, themeCss, themeJs }`; o `main` só roda quando o arquivo é executado direto (`process.argv[1]` igual ao próprio arquivo).
  - CSS entre `/*THEME:START*/` e `/*THEME:END*/`, logo depois do bloco `/*FONTS:END*/` (criado se não existir, substituído se existir).
  - JS em `<script id="shared-theme">/*THEME-JS:START*/…/*THEME-JS:END*/</script>` logo antes de `</head>` (criado ou substituído).
  - Remove a troca `#cc0000 → RED` e a constante `RED`. `applyTheme(applyTheme(x)) === applyTheme(x)`.
- Produces (em `shared/tests/games.test.mjs`): `const THEMED = []` — cada task de jogo acrescenta a sua pasta.

- [ ] **Step 1: Criar o branch**

Run: `git checkout -b feat/tema-dourado`

- [ ] **Step 2: Escrever os testes do tema comum**

`shared/tests/theme.test.mjs` carrega `shared/theme.js` com `new Function(code + '\n;return { THEME_KEY, ADS_ENABLED, resolveTheme, nextTheme, readSavedTheme, saveTheme };')()` (sem `document`, o runtime não roda) e importa `applyTheme`/`loadParts` de `../../tools/apply-theme.mjs`.

```js
test('resolveTheme: escolha salva vence o sistema', () => {
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('light', true), 'light');
});
test('resolveTheme: sem escolha válida segue o sistema', () => {
  assert.equal(resolveTheme(null, true), 'dark');
  assert.equal(resolveTheme(null, false), 'light');
  assert.equal(resolveTheme('azul', true), 'dark');
});
test('nextTheme alterna', () => { assert.equal(nextTheme('dark'), 'light'); assert.equal(nextTheme('light'), 'dark'); });
test('constantes', () => { assert.equal(THEME_KEY, 'luna-jogos:theme'); assert.equal(ADS_ENABLED, false); });
test('storage que lança não quebra', () => {
  const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.equal(readSavedTheme(bad), null);
  assert.doesNotThrow(() => saveTheme(bad, 'dark'));
});
test('saveTheme + readSavedTheme', () => {
  const m = new Map(); const s = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  saveTheme(s, 'light'); assert.equal(readSavedTheme(s), 'light');
});
test('claro e escuro definem as mesmas variáveis', () => {
  // extrai os nomes --x dos blocos ":root {" e ":root[data-theme=\"dark\"] {" de shared/theme.css
  assert.deepEqual([...dark].sort(), [...light].sort());
});
test('contraste ≥ 4.5 nos dois modos', () => {
  // luminância relativa WCAG; para light e dark:
  for (const [fg, bg] of [['--text', '--bg'], ['--on-gold', '--gold'], ['--gold-strong', '--bg'], ['--muted', '--bg']])
    assert.ok(ratio(t[fg], t[bg]) >= 4.5, `${fg} sobre ${bg}`);
});
test('applyTheme insere os blocos e é idempotente', () => {
  const html = '<!DOCTYPE html><html><head><style>\n/*FONTS:START*/\nx\n/*FONTS:END*/\nbody{}</style></head><body></body></html>';
  const once = applyTheme(html, parts);
  assert.match(once, /\/\*FONTS:END\*\/\n\/\*THEME:START\*\//);
  assert.match(once, /<script id="shared-theme">\/\*THEME-JS:START\*\/[\s\S]*<\/script>\n?<\/head>/);
  assert.equal(applyTheme(once, parts), once);
});
```

`shared/tests/games.test.mjs`, para cada pasta em `THEMED` (lida de `../../<pasta>/index.html`):

```js
test(`${g}: tema embutido em dia (rode node tools/apply-theme.mjs)`, () => assert.equal(applyTheme(html, parts), html));
test(`${g}: tela inicial`, () => {
  assert.match(html, /<dialog id="start-screen"/);
  assert.match(html, /<button[^>]*id="btn-local"[^>]*>Jogar local</);
  assert.match(html, /<button[^>]*id="btn-online"[^>]*\bdisabled\b/);
  assert.match(html, /LunaStart\.init\(/);
});
test(`${g}: botão de tema`, () => assert.match(html, /data-theme-toggle/));
test(`${g}: CSS do jogo só usa variáveis`, () => {
  // <style> sem os blocos FONTS e THEME
  assert.doesNotMatch(gameCss, /#[0-9a-fA-F]{3,8}\b|rgba?\(/);
});
test(`${g}: toda var(--x) existe no tema`, () => {
  for (const name of usedVars(html)) assert.ok(themeVars.has(name) || localVars.has(name), name);
});
```

`localVars` = nomes declarados no próprio CSS do jogo (ex.: `--cell`, `--fixed`, `--n`).

- [ ] **Step 3: Rodar e ver falhar**

Run: `node --test shared/tests/`
Expected: FAIL (`shared/theme.js` não existe; `applyTheme` não exportado).

- [ ] **Step 4: Implementar `shared/theme.js`, `shared/theme.css` e o refactor de `tools/apply-theme.mjs`** conforme o bloco Interfaces.

- [ ] **Step 5: Rodar e ver passar**

Run: `node --test`
Expected: PASS em todos (jogos ainda sem tema: `THEMED` vazio; os testes antigos dos 7 jogos continuam passando).

- [ ] **Step 6: Documentação**

- `README.md`: na seção "Estrutura", trocar "Nenhum arquivo é compartilhado entre pastas" por: o visual e o comportamento comuns ficam em `shared/` e são embutidos em cada jogo por `node tools/apply-theme.mjs`; o entregável continua um arquivo único. Reescrever "Tema (fonte e cor)" para a paleta preta/branca/dourada, a variável a editar em `shared/theme.css` e o comando. Nova seção "Publicidade desligada" explicando como religar: `ADS_ENABLED = true` em `shared/theme.js` e `ads.enabled: true` em `TERMO_CONFIG`, `FORCA_CONFIG`, `COBRINHA_CONFIG` e `SUDOKU_CONFIG`, depois `node tools/apply-theme.mjs`. Na tabela de status, coluna Publicidade de todos os jogos: "⚪ desligada".
- `docs/convencoes-dos-jogos.md`: na seção "Layout e publicidade", trocar a linha "Cores:" pela referência à paleta de `shared/theme.css` (o CSS do jogo só usa `var(--…)`); acrescentar seções curtas "Tela inicial" (markup da Task 2, `LunaStart.init(bootGame)`) e "Modo claro/escuro" (`[data-theme-toggle]` no cabeçalho, `luna-themechange` para canvas/SVG); no cabeçalho, `border-bottom` passa a ser dourado.

- [ ] **Step 7: Commit**

```bash
git add shared tools README.md docs/convencoes-dos-jogos.md
git commit -m "feat(tema): tema comum preto/branco/dourado, tela inicial e chave da publicidade"
```

---

### Task 2: Termo no tema comum (jogo de referência)

**Files:**
- Modify: `termo/index.html`
- Modify: `termo/tests/logic.test.mjs`
- Modify: `shared/tests/games.test.mjs` (`THEMED` ganha `'termo'`)

**Interfaces:**
- Consumes: `LunaStart.init`, `[data-theme-toggle]`, variáveis de `shared/theme.css`, `--ad-space` (Task 1).
- Produces (padrão repetido nas Tasks 3–8):
  - Markup da tela inicial, logo depois de `<body>`, com o título exibido do jogo:
    ```html
    <dialog id="start-screen" class="start-screen" aria-labelledby="start-title"><div class="start-body">
      <h1 id="start-title">Palavra do Dia</h1>
      <p class="start-sub">Escolha como jogar</p>
      <button type="button" id="btn-local" class="btn-main btn-start">Jogar local</button>
      <button type="button" id="btn-online" class="btn-sec btn-start" disabled>Jogar online <span class="badge">Em breve</span></button>
      <button type="button" class="theme-btn" data-theme-toggle aria-label="Ativar modo escuro">☾</button>
    </div></dialog>
    ```
  - No cabeçalho, antes do "?": `<button type="button" data-theme-toggle aria-label="Ativar modo escuro">☾</button>` (o runtime corrige ícone e rótulo).
  - As linhas finais de inicialização do bloco de UI (o `render()`/`newGameUI()` + abrir resultado ou ajuda na primeira visita) passam para `function bootGame()`, e o script termina com `LunaStart.init(bootGame);`. Listeners e `setInterval` continuam registrados como hoje.
  - `ads: { enabled: false, … }` na config e `canWatchAd` devolve `false` quando `!config.ads.enabled`.

- [ ] **Step 1: Escrever os testes**

Em `termo/tests/logic.test.mjs`:

```js
test('publicidade desligada: sem anúncio recompensado', () => {
  assert.equal(TERMO_CONFIG.ads.enabled, false);
  assert.equal(canWatchAd(lostState, TERMO_CONFIG), false);
});
test('com publicidade ligada a recompensa continua funcionando', () => {
  const on = { ...TERMO_CONFIG, ads: { ...TERMO_CONFIG.ads, enabled: true } };
  assert.equal(canWatchAd(lostState, on), true);
});
```

(`lostState` = estado perdido sem tentativas extras usadas, montado como nos testes atuais de `canWatchAd`.) Acrescentar `'termo'` a `THEMED`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `node --test termo/tests/ shared/tests/`
Expected: FAIL (`ads.enabled` indefinido; termo sem tela inicial nem tema embutido).

- [ ] **Step 3: Migrar `termo/index.html`**

- Trocar cada cor fixa do `<style>` por variável (`.cell.correct` → `--ok`, `.present` → `--warn`, `.absent` → `--absent`, texto delas `--on-color`; `.cell` borda `--line`, `.filled` `--line-strong`; `.key` fundo `--surface-2`, texto `--text`; `.dist-bar` `--absent`/`--ok`; `.stats-grid span`/`.countdown` `--muted`).
- Remover do `<style>` do jogo as regras que o tema comum já cobre (body, header, header button, dialog, modal, toast, `.btn-ad`, `.ad`); manter só o que difere (ex.: padding próprio do header do Termo).
- `body { padding-bottom: 116px }` → `var(--ad-space)`; os `--fixed` do mobile (`385px` e `340px`, que incluem os 116 do anúncio) viram `calc(269px + var(--ad-space))` e `calc(224px + var(--ad-space))`.
- Aplicar o padrão de Interfaces (tela inicial, botão de tema, `bootGame`, `ads.enabled`).

- [ ] **Step 4: Embutir o tema e rodar os testes**

Run: `node tools/apply-theme.mjs && node --test`
Expected: PASS.

- [ ] **Step 5: Verificação manual** (Chrome via `file://`, DevTools em modo dispositivo)

- Abre na tela inicial; Esc não fecha; digitar letras não preenche o tabuleiro; "Jogar online" não clica. "Jogar local" mostra o jogo (e a ajuda, depois de `localStorage.clear()`).
- 1280×800 e 375×667/320×568: sem nenhum espaço de publicidade, sem faixa vazia no rodapé, sem rolagem no mobile.
- ☀/☾ troca o modo nos dois lugares; recarregar mantém; apagar `luna-jogos:theme` e mudar o tema do sistema (DevTools › Rendering › prefers-color-scheme) acompanha.
- Perder: modal "Não foi dessa vez" com a palavra e sem botão de anúncio.
- Console sem erros, nos dois modos.

- [ ] **Step 6: Commit**

```bash
git add termo shared/tests/games.test.mjs
git commit -m "feat(termo): tema preto/branco/dourado, tela inicial e publicidade desligada"
```

---

### Tasks 3–8: os outros jogos

Cada uma segue a Task 2 inteira (mesmos passos, mesmo padrão de Interfaces, mesma verificação manual adaptada ao jogo), com estas diferenças. Testes: acrescentar a pasta a `THEMED`; nos jogos com anúncio recompensado, o par de testes `ads.enabled` da Task 2 com a config e um estado perdido do próprio jogo.

**Mapa de cores comum às Tasks 3–8** (o CSS desses 6 jogos tem a mesma base): `#fff` → `--bg` (fundo) ou `--on-color` (texto sobre cor); `#1a1a1a` → `--text`; `#6b6b6b` → `--muted`; `#f0f0f0`/`#eee`/`#f3f3f3` → `--surface` ou `--surface-2` (hover); `#c8c8c8`/`#d0d0d0`/`#d3d6da` → `--line`; `#e5e5e5` → `--surface-2`; `#2e8b57` → `--ok`; `#dc3636` conforme Global Constraints.

**Espaço do anúncio no mobile (Tasks 3–8):** `body { padding-bottom: 116px }` → `var(--ad-space)`. O `--fixed` do mobile vira `calc(<valor> - 116px + var(--ad-space))` (valores calculados abaixo em cada task). Esses jogos não documentam se o valor já contava os 116px do anúncio; o teste é a verificação manual: em 320×568, se aparecer rolagem depois da troca, o valor não contava o anúncio e volta a ser o original.

### Task 3: Forca

**Files:** Modify `forca/index.html`, `forca/tests/logic.test.mjs`, `shared/tests/games.test.mjs`.
- Título na tela inicial: "Forca". Recompensado: `FORCA_CONFIG.ads.enabled: false`.
- `.word .ch.red` → `--danger`; `#8a8a8a` → `--line-strong`; `#2e8b57` → `--ok`. O desenho da forca acompanha `currentColor`/`--text` nos dois modos.
- Verificação extra: perder mostra direto "A palavra era: …", sem "Quer uma chance extra?" e sem "Ver a palavra"; a derrota entra nas estatísticas (o handler de `close` que chama `giveUp` não pode deixar a partida presa em `lost` sem `revealed`).
- Commit: `feat(forca): tema preto/branco/dourado, tela inicial e publicidade desligada`

### Task 4: Jogo da Memória

**Files:** Modify `memoria/index.html`, `shared/tests/games.test.mjs`.
- Título: "Jogo da Memória". Sem recompensado (só o par de testes estruturais).
- `.scorebar .turn` → borda `--gold`; verso das cartas (`.card .back`, hoje `#4a4a4a` com texto branco) → fundo `--surface-2`, texto e borda `--gold-strong`; `.card.matched .front` borda `--ok`.
- `--fixed: 300px` (mobile) → `calc(184px + var(--ad-space))`.
- Commit: `feat(memoria): …` (mesma frase)

### Task 5: Jogo da Cobrinha

**Files:** Modify `cobrinha/index.html`, `cobrinha/tests/logic.test.mjs`, `shared/tests/games.test.mjs`.
- Título: "Jogo da Cobrinha". Recompensado: `COBRINHA_CONFIG.ads.enabled: false`.
- `--fixed: 330px` (mobile) → `calc(214px + var(--ad-space))`.
- Canvas: as cores do `draw` vêm de `LunaTheme.color(...)`: fundo `--surface`, grade `--line`, corpo da cobra `--ok`, cabeça (hoje `#1f6b42`) `--gold`, comida `--danger`, bônus `--gold`, véu de pausa `--bg` com `globalAlpha = .85`, texto `--text`. `window.addEventListener('luna-themechange', draw)`.
- Verificação extra: pausar, trocar de modo, o tabuleiro pausado redesenha nas cores novas; bater mostra "Fim de jogo" só com "Jogar de novo".
- Commit: `feat(cobrinha): …`

### Task 6: Caça-palavras

**Files:** Modify `caca-palavras/index.html`, `shared/tests/games.test.mjs`.
- Título: "Caça-palavras". Sem recompensado.
- `.cell.sel` → fundo `--gold-soft`, contorno `--gold`; `.cell.start` → contorno `--gold-strong`; `#1e5fb4`/`#cfe0f5` saem. `FOUND_COLORS` fica no script como está.
- `--fixed: 345px` (mobile, inclui o anúncio) → `calc(229px + var(--ad-space))`.
- Verificação extra: palavras encontradas legíveis no escuro.
- Commit: `feat(caca-palavras): …`

### Task 7: Sudoku

**Files:** Modify `sudoku/index.html`, `sudoku/tests/game.test.mjs`, `shared/tests/games.test.mjs`.
- Título: "Sudoku". Recompensado (modo desafio): `SUDOKU_CONFIG.ads.enabled: false`.
- `.cell` fundo `--bg`, borda `--line`, linhas 3x3 `--line-strong`; `.cell.sel` → `--gold-soft` + contorno `--gold`; `#eef3fa`/`#b7cdea` (mesma linha/mesmo número) → `--surface`/`--surface-2`; números dados `--text`, digitados `--gold-strong`; `.cell.bad` → `--danger`.
- `--fixed: 335px` (mobile) → `calc(219px + var(--ad-space))`.
- Verificação extra: no desafio, 3 erros mostram a derrota sem botão de anúncio.
- Commit: `feat(sudoku): …`

### Task 8: Conecte os Pontos

**Files:** Modify `conecte-os-pontos/index.html`, `shared/tests/games.test.mjs`.
- Título: "Conecte os Pontos". Sem recompensado.
- SVG: grade `stroke` `#d0d0d0` → `LunaTheme.color('--line')`; `window.addEventListener('luna-themechange', render)`. `COLORS` fica.
- `--fixed: 320px` (mobile) → `calc(204px + var(--ad-space))`.
- Verificação extra: pares coloridos e traços legíveis no escuro.
- Commit: `feat(conecte-os-pontos): …`

- [ ] **Step final (depois da Task 8): verificação cruzada**

Run: `node tools/apply-theme.mjs && git status --short && node --test`
Expected: `git status` sem mudanças (tudo já embutido), todos os testes passando, `THEMED` com as 7 pastas. Abrir os 7 jogos lado a lado no escuro e no claro: mesmo cabeçalho, mesmos botões dourados, mesma tela inicial.
