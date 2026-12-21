# HUB dos jogos — design

## Intenção

Uma página de entrada única para acessar todos os jogos de forma prática, sem abrir arquivo por arquivo. Os jogos vieram prontos; o HUB é o que os reúne num site de jogos.

## Objetivos

- `index.html` na raiz com a lista de todos os jogos disponíveis.
- Cada item: ícone do jogo, nome do jogo e quantas pessoas estão jogando agora. Como só existe a versão offline, o contador fica cinza com "0".
- Clicar num item abre o jogo na mesma aba, na tela inicial dele (já existente: "Jogar local" / "Jogar online" desativado).
- Mesmo visual dos jogos (preto/branco/dourado, botão ☀/☾ com a escolha compartilhada).
- Cada jogo ganha um caminho de volta ao HUB.

## Fora do escopo

- Contador real de jogadores e qualquer parte do modo online.
- Publicidade (continua desligada).
- Integração com o portal (o contrato de iframe por jogo continua valendo, mas não é o foco).

## Anti-objetivos

- Quebrar a independência dos jogos: cada `<pasta>/index.html` continua abrindo e funcionando sozinho, inclusive via `file://`.
- Dependências externas (imagens, fontes, CDN).

## Restrições

- Funciona aberto direto do disco (`file://`) e hospedado; links relativos (`termo/index.html`, `../index.html`).
- Node 18.20, sem npm; testes com `node --test`.
- O tema vem de `shared/theme.css`/`shared/theme.js`, embutido por `tools/apply-theme.mjs`.

## Abordagens consideradas

- **A. HUB com links (escolhida).** Página na raiz com links para cada jogo; cada jogo ganha "← Jogos". Simples, robusto no celular, voltar do navegador funciona, jogos continuam independentes.
- **B. HUB que abre o jogo num iframe por cima.** Jogos intocados, mas teclado/foco/rolagem/altura no celular ficam mais frágeis e o voltar do navegador não volta à lista.
- **C. Juntar os 7 jogos num único arquivo.** Descartada: arquivo enorme (fonte embutida 7×) e quebra a independência e os testes de cada jogo.

## Decisões de como fica (aprovadas)

- Título da página e do cabeçalho: **"Jogos"**. Cabeçalho igual ao dos jogos (linha dourada) com o botão ☀/☾.
- Lista em cards: uma coluna no celular; grade de 2–3 colunas no computador. Card inteiro clicável, contorno dourado no hover/foco.
- Ícones: desenhos simples em SVG inline, em dourado, um por jogo — Palavra do Dia (quadrado de letras), Forca (forca), Jogo da Memória (cartas), Jogo da Cobrinha (cobra), Caça-palavras (lupa), Sudoku (grade 3×3), Conecte os Pontos (pontos ligados).
- "Jogando agora": ponto cinza + "0 jogando" em cinza. Quando o online existir, o ponto fica verde e o número vira real.
- Ordem: a do README — Palavra do Dia, Forca, Jogo da Memória, Jogo da Cobrinha, Caça-palavras, Sudoku, Conecte os Pontos.
- Voltar: cada jogo ganha um link "← Jogos" para `../index.html` na tela inicial e no cabeçalho.
- Sair pelo "← Jogos" do cabeçalho de um jogo **sempre** pede "Quer mesmo sair do jogo?" (pedido do usuário); Cancelar mantém o jogador no jogo. O da tela inicial volta direto, porque o jogo ainda não começou (interpretação a confirmar).
- O HUB entra no `tools/apply-theme.mjs` para receber o tema comum (fonte, cores, ☀/☾).
- Sem publicidade.

## Deixado para quem constrói

- A forma exata dos ícones SVG e o posicionamento do "← Jogos" no cabeçalho de cada jogo (sem quebrar o layout em 320px).
- Como o HUB fica descrito no README (estrutura, como abrir, tabela de status).
- Testes: estrutura do HUB (7 links para pastas existentes, nomes, contador "0"), tema embutido em dia, e cada jogo com o link de volta.
