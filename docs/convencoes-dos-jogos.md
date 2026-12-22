# Convenções dos jogos

Valem para todos os jogos do repositório. Elas descrevem o que o `termo/` já faz, para que os próximos jogos fiquem com a mesma cara, o mesmo contrato de embed e o mesmo jeito de testar. Cada plano em `docs/superpowers/plans/2026-12-06-*.md` traz só o que é próprio do jogo e herda tudo daqui.

## Ordem de implementação

| # | Pasta | Título exibido | Plano | Anúncio recompensado |
|---|-------|----------------|-------|----------------------|
| 1 | `forca/` | Forca | `2026-12-06-forca.md` | sim: +1 chance depois de perder |
| 2 | `memoria/` | Jogo da Memória | `2026-12-06-memoria.md` | não |
| 3 | `cobrinha/` | Jogo da Cobrinha | `2026-12-06-cobrinha.md` | sim: continuar depois de bater |
| 4 | `caca-palavras/` | Caça-palavras | `2026-12-06-caca-palavras.md` | não |
| 5 | `sudoku/` | Sudoku | `2026-12-06-sudoku.md` | sim: continuar no modo desafio |
| 6 | `conecte-os-pontos/` | Conecte os Pontos | `2026-12-06-conecte-os-pontos.md` | não |

A ordem vai do mais parecido com o Termo (Forca) até o de lógica mais difícil (geradores do Sudoku e do Conecte os pontos). Os planos não dependem uns dos outros e podem ser executados em qualquer ordem.

Cada jogo vai num branch próprio, `feat/<pasta>`, criado a partir do `main`. Mensagens de commit em português, com o prefixo `feat(<pasta>):`, `fix(<pasta>):` ou `test(<pasta>):`.

## Modo de jogo

Fora o Termo (palavra do dia), todos os jogos são de **partida livre**: há um botão "Novo jogo" e um seletor de nível, e cada partida é gerada na hora com `Math.random`. Não existe "desafio do dia".

## Independência e arquivo único

- Uma pasta por jogo. Nada em `<pasta>/` importa, lê ou copia arquivo de outra pasta. A ideia pode se repetir entre jogos (o loader de testes, o storage seguro, o layout de anúncios), mas cada pasta tem o seu próprio código.
- O entregável é `<pasta>/index.html`: funciona sozinho, inclusive via `file://`, sem requisições de rede, sem CDN, sem fontes nem imagens externas (desenhos em SVG/CSS/canvas ou emoji).
- Node 18.20, sem dependências npm, sem `package.json`. Toda a interface em português do Brasil.

## Estrutura do `index.html`

Na ordem: `<!DOCTYPE html>`, `<html lang="pt-BR">`, `<meta charset="UTF-8">`, viewport `width=device-width, initial-scale=1`, `<title>` = título exibido, `<style>`, markup e depois os blocos de script:

1. `<script id="<pasta>-data">`: conteúdo editável por humanos (listas de palavras, temas), só quando o jogo tem conteúdo.
2. `<script id="<pasta>-logic">`: funções puras, sem DOM, sem `window`, sem `localStorage` direto (o storage chega por parâmetro). Termina com `const LOGIC_EXPORTS = [...]`, a lista de todos os nomes que os testes usam.
3. `<script id="<pasta>-ui">`: DOM, eventos, timers e storage.

Toda aleatoriedade da lógica entra por um parâmetro `rng: () => number` (valor em [0, 1)). A interface passa `Math.random`; os testes passam `mulberry32(seed)`, que cada bloco de lógica define:

```js
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

O tempo também entra por parâmetro (`now: number`, em ms) em toda função pura que dependa dele.

## Testes

- `<pasta>/tests/load-logic.mjs` exporta `loadLogic(): Record<string, any>`. Ele lê `../index.html` (relativo ao próprio arquivo), junta o conteúdo do bloco `<pasta>-data` (se existir) e do bloco `<pasta>-logic` e executa com `new Function(code + '\n;return Object.fromEntries(LOGIC_EXPORTS.map(n => [n, eval(n)]));')()`. Lança um erro claro se o bloco de lógica não existir. Mesmo comportamento de `termo/tests/load-logic.mjs`, escrito de novo dentro da pasta.
- Testes em `<pasta>/tests/*.test.mjs` com `node:test` e `node:assert/strict`.
- `node --test` na raiz roda os testes de todas as pastas (já verificado com o Termo). Para um jogo só: `node --test <pasta>/tests/`.

## Layout e publicidade (igual ao Termo)

- `.page` em grid. Desktop = `@media (min-width: 992px)`: colunas `300px minmax(0, 1fr) 300px`, `gap: 16px`, `padding: 16px`. As laterais `#ad-left` e `#ad-right` (`<aside class="ad ad-side" data-ad-sizes="300x600,300x250">`) medem 300x600 e ficam com `position: sticky; top: 16px`. `#ad-bottom` fica escondido.
- Abaixo de 992px: laterais escondidas; `#ad-bottom` (`data-ad-sizes="320x100,300x100"`) fixo no rodapé, centralizado, com 320x100 (300x100 abaixo de 340px de largura), e `body { padding-bottom: 116px }`.
- Blocos de anúncio (`--surface-2`, texto `--muted`): "Publicidade" e o tamanho. Os ids `ad-left`, `ad-right` e `ad-bottom` são fixos, para a futura integração com o GPT.
- No mobile, a área do jogo (cabeçalho, controles e tabuleiro) cabe acima do anúncio fixo **sem rolagem** em 375×667 e em 320×568, usando `min()` com `vw` e `dvh` (com fallback em `vh`), como o `#board` do Termo. Nunca pode haver rolagem horizontal.
- Cores: a paleta (claro e escuro) vive em `shared/theme.css`; o CSS do jogo só usa `var(--…)`, sem cor fixa. Fonte `"Portal"` (arquivos em `fonts/`), com fallback `system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`. Fonte, `shared/theme.css` e `shared/theme.js` são embutidos em cada `index.html` por `node tools/apply-theme.mjs`.
- Publicidade desligada por enquanto (`ADS_ENABLED = false` em `shared/theme.js`): os blocos `.ad` ficam escondidos e `--ad-space` vale `0px`. O markup e o código dos anúncios continuam nos jogos para religar depois.

## Cabeçalho, nível e controles

- `<header>` com `<h1>` (título exibido), borda inferior `3px solid var(--gold)`, e os botões "?" (`aria-label="Como jogar"`) e "📊" (`aria-label="Estatísticas"`).
- Link de volta ao HUB, antes do `<h1>`: `<a class="back-link back-link--header" href="../index.html" aria-label="Voltar aos jogos"><span aria-hidden="true">←</span><span class="back-text"> Jogos</span></a>`. Sair por ele **sempre** pergunta "Quer mesmo sair do jogo?" num modal do site (`#leave-dialog`, botões Cancelar e Sair), não no `confirm` do navegador. Fica em `shared/theme.js`, ligado a todo `.back-link--header`. Ao abrir, dispara `luna-leaveprompt` na `window`: jogo com relógio que não para sozinho com `dialog[open]` deve pausar nesse evento (a Cobrinha faz isso). Abaixo de 400px o texto "Jogos" some e fica só a seta.
- Seletor de nível: `<div class="levels" role="radiogroup" aria-label="Nível">` com três `<button role="radio" aria-checked>`: Fácil, Médio, Difícil. O último nível escolhido fica salvo em `luna-<pasta>:level`. Trocar de nível ou clicar em "Novo jogo" com uma partida em andamento (pelo menos uma jogada feita e status `playing`) pede `confirm('Começar uma nova partida? O progresso atual será perdido.')`.
- O teclado físico é ignorado quando há um `<dialog>` aberto, quando Ctrl/Meta/Alt estão pressionados ou quando o foco está em `input`, `textarea`, `select` ou `[contenteditable]`.
- Toast (`#toast`, `aria-live="polite"`) com o mesmo visual do Termo, por 1,5s.

## Modais

- Um `<dialog id="result-modal">` e um `<dialog id="help-modal">`, com o mesmo CSS do Termo. Fecham com Esc, com o botão ✕ (`data-close`) e com clique fora. A ajuda abre sozinha na primeira visita, quando a chave principal de estatísticas do jogo ainda não existe no storage.
- O modal de resultado tem uma estrutura só; o que muda é o título: vitória **"Parabéns!"**, derrota **"Não foi dessa vez"**, e **"Estatísticas"** quando aberto pelo 📊 durante a partida. Embaixo, as estatísticas do jogo e um botão principal "Jogar de novo" (`.btn-main`, dourado).
- Anúncio recompensado, nos jogos que o têm: `requestRewardedAd(): Promise<boolean>` no bloco de UI, que hoje faz `return Promise.resolve(true);` com o comentário `// TODO: integrar anúncio recompensado (GPT rewarded) aqui`. O botão fica desabilitado enquanto a promessa não resolve, e a quantidade é configurável em `<JOGO>_CONFIG.ads.maxPerGame`.

## Tela inicial

Todo jogo abre numa tela inicial, um `<dialog id="start-screen" class="start-screen">` (assim Esc não a fecha e o jogo ignora o teclado e pausa o tempo enquanto ela está aberta) com o `<h1>` do jogo, o subtítulo "Escolha como jogar", `<button id="btn-local" class="btn-start">Jogar local</button>` e `<button id="btn-online" class="btn-start" disabled>Jogar online <span class="badge">Em breve</span></button>`. Na primeira linha de `.start-body` fica `<a class="back-link" href="../index.html" aria-label="Voltar aos jogos">← Jogos</a>`, que volta ao HUB sem perguntar (o jogo ainda não começou). No fim do script de UI, o jogo chama `LunaStart.init(bootGame)`: "Jogar local" fecha a tela e chama `bootGame` uma vez.

## Modo claro/escuro

O cabeçalho tem um `<button type="button" data-theme-toggle>`; `shared/theme.js` liga o clique, troca `data-theme` em `<html>`, salva em `luna-jogos:theme` e mantém o ícone e o `aria-label`. Canvas e SVG pintados por script devem ler as cores com `LunaTheme.color('--surface')` e redesenhar no evento `luna-themechange` de `window`.

## Storage

- Chaves `luna-<pasta>:<nome>` (ex.: `luna-forca:stats`).
- Na UI, `storage = window.localStorage`, testado com um `getItem` dentro de `try`; se falhar, um objeto em memória com `getItem/setItem`.
- As funções `load*` da lógica recebem o `storage` e devolvem o valor padrão quando há exceção, JSON inválido ou formato inesperado. As funções `save*` engolem exceções. O jogo nunca quebra por causa do storage (modo privado do Safari, cota cheia, dado corrompido).

## Cronômetro

- `formatTime(seconds: number): string` → `M:SS` abaixo de 1 hora (`0:07`, `12:30`) e `H:MM:SS` a partir dela (`1:02:03`).
- O tempo conta só com a aba visível: em `visibilitychange` para `hidden` ele pausa, e na volta retoma.

## README e embed

A Task 1 de cada plano troca a linha do jogo na tabela do `README.md` da raiz para "em desenvolvimento" (acrescentando a linha quando o jogo é novo: `memoria/` e `cobrinha/`), troca a seção "Testes" para `node --test` na raiz quando ainda estiver como `node --test termo/tests/`, e acrescenta o jogo ao exemplo de iframe. O contrato é o mesmo do Termo: iframe com `width:100%;height:100vh;border:0` e o `title` igual ao título exibido.

## Verificação manual (toda task de interface)

Abrir `<pasta>/index.html` direto no Chrome (via `file://`) e, no DevTools em modo dispositivo, conferir:

- 1280×800: dois anúncios 300x600 nas laterais, jogo no centro, sem faixa inferior.
- 375×667 e 320×568: sem laterais, faixa inferior fixa, jogo inteiro acima dela sem rolagem e sem rolagem horizontal.
- Console sem erros. `localStorage.clear()` + recarregar → ajuda abre sozinha.
- Modo anônimo, ou `localStorage` bloqueado nas configurações do site → o jogo funciona.
