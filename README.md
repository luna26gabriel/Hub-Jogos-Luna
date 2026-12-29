# Jogos para o navegador

Coleção de mini-jogos em português que rodam no navegador, sem instalar nada e sem internet.

## Como jogar

Abra o `index.html` da raiz e escolha um jogo. Cada jogo abre em uma tela inicial com:

- **Jogar local**, que começa a partida. **Jogar online** aparece desativado ("Em breve").
- **Recordes** e **Histórico** das últimas 10 partidas, em 1 coluna no celular e 2 no desktop.
- O botão ☀/☾, que troca entre o modo claro e o escuro.

Ao começar, abrem as regras do jogo, com os níveis e os tipos. Depois de fechadas, elas só voltam a abrir sozinhas após 30 dias (`RULES_DAYS` em `shared/theme.js`); o botão **?** abre a qualquer momento. O prazo é de cada jogo e fica no `localStorage`.

O Jogo da Velha e o Mega Jogo da Velha são para 1 jogador (contra o computador, nos níveis Fácil, Médio e Difícil) ou 2 jogadores no mesmo aparelho.

A partida em andamento fica salva no aparelho: se a página fechar sem querer, a tela inicial mostra **Continuar partida** e o jogo volta de onde parou (a cobrinha volta pausada). Dentro do jogo, **← Menu** volta à tela inicial dele; na tela inicial, **← Jogos** volta ao HUB. O voltar do celular (ou do navegador) faz o mesmo caminho: com uma janela aberta, como as regras, ele só a fecha; no jogo, pergunta antes de sair; no menu, vai ao HUB.

Jogos de lógica e números:

- **Pixel Art**: pinte cada casa com a cor do seu número até o desenho aparecer. O botão Achar mostra as casas que faltam da cor escolhida.
- **Nonograma**: os números de cada linha e coluna dizem quantas casas seguidas pintar; no fim aparece o desenho.
- **2048**: junte peças iguais até formar 2048, em 4×4 ou 5×5.
- **Crossmath**: complete as contas cruzadas com os números disponíveis (Cruzada) ou ache as contas escondidas, como em um caça-palavras (Caça-contas).
- **Rainhas**: uma rainha (coroa) por linha, coluna e região colorida, sem que duas rainhas se encostem.

## Estrutura

- O `index.html` da raiz é o HUB (Jogos): lista todos os jogos; abra-o para acessar todos.
- Uma pasta por jogo, com os testes em `<pasta>/tests/`.
- O entregável de cada jogo é `<pasta>/index.html`, um único arquivo que funciona sozinho, inclusive via `file://`.
- `shared/` e `fonts/` guardam o tema, a tela inicial, o histórico e a fonte, que `tools/apply-theme.mjs` copia para dentro de cada jogo (veja [Tema](#tema-fonte-e-cor)).
- `tests/` tem os testes do HUB, e `shared/tests/` os que valem para todos os jogos.

## Status dos jogos

| Pasta | Jogo | Versão | Testes | Publicidade | Jogabilidade | Conteúdo |
| --- | --- | --- | --- | --- | --- | --- |
| `index.html` | HUB (Jogos) | 0.2.0 | 🟢 6 passando | ⚪ não se aplica | 🟡 pronto para revisão | ⚪ não se aplica |
| `termo/` | Palavra do Dia | 0.3.4 | 🟢 59 passando | ⚪ desligada | 🟡 layout do Quarteto aprovado no celular e no desktop | 🟡 lista de 6 letras a revisar |
| `forca/` | Forca | 0.2.4 | 🟢 21 passando | ⚪ desligada | 🟡 pronto para revisão | 🔴 palavras a revisar |
| `memoria/` | Jogo da Memória | 0.3.2 | 🟢 18 passando | ⚪ desligada | 🟡 pronto para revisão | ⚪ não se aplica |
| `cobrinha/` | Jogo da Cobrinha | 0.3.2 | 🟢 23 passando | ⚪ desligada | 🟡 pronto para revisão | ⚪ não se aplica |
| `caca-palavras/` | Caça-palavras | 0.3.2 | 🟢 18 passando | ⚪ desligada | 🟡 pronto para revisão | 🔴 temas a revisar |
| `sudoku/` | Sudoku | 0.2.4 | 🟢 23 passando | ⚪ desligada | 🟡 pronto para revisão | ⚪ não se aplica |
| `conecte-os-pontos/` | Conecte os Pontos | 0.3.2 | 🟢 23 passando | ⚪ desligada | 🟡 pronto para revisão | ⚪ não se aplica |
| `jogo-da-velha/` | Jogo da Velha | 0.2.2 | 🟢 26 passando | ⚪ desligada | 🟡 pronto para revisão | ⚪ não se aplica |
| `mega-jogo-da-velha/` | Mega Jogo da Velha | 0.1.4 | 🟢 40 passando | ⚪ desligada | 🟡 pronto para revisão | ⚪ não se aplica |
| `pixel-art/` | Pixel Art | 0.1.2 | 🟢 10 passando | ⚪ desligada | 🟡 pronto para revisão | 🟡 desenhos a revisar |
| `nonograma/` | Nonograma | 0.1.2 | 🟢 17 passando | ⚪ desligada | 🟡 pronto para revisão | 🟡 desenhos a revisar |
| `2048/` | 2048 | 0.1.2 | 🟢 19 passando | ⚪ desligada | 🟡 pronto para revisão | ⚪ não se aplica |
| `crossmath/` | Crossmath | 0.1.2 | 🟢 17 passando | ⚪ desligada | 🟡 pronto para revisão | ⚪ não se aplica |
| `rainhas/` | Rainhas | 0.2.2 | 🟢 24 passando | ⚪ desligada | 🟡 pronto para revisão | ⚪ não se aplica |

Legenda: 🟢 ok · 🟡 parcial ou aguardando · 🔴 bloqueia a publicação · ⚪ não se aplica.

- **Versão**: versão do jogo, no formato `maior.menor.correção`. Suba-a aqui a cada mudança publicada.
- **Testes**: resultado de `node --test` para os testes da pasta. Eles cobrem as regras; só a Palavra do Dia testa também parte da interface.
- **Publicidade**: desligada por enquanto (laterais, faixa do rodapé e anúncio recompensado escondidos; veja [Publicidade desligada](#publicidade-desligada) para religar). Fica 🟢 quando os blocos e o recompensado estiverem integrados ao GAM.
- **Jogabilidade**: fica 🟢 depois de alguém jogar no desktop e no celular e aprovar.
- **Conteúdo**: textos e listas que precisam de revisão humana (veja [Conteúdo a revisar](#conteúdo-a-revisar)).

A tela inicial de cada jogo mostra os recordes e as últimas 10 partidas; os dois ficam no `localStorage` de cada navegador (não há servidor nem sincronização entre aparelhos).

## Palavra do Dia: tipos de jogo

| Tipo | Letras | Palavras ao mesmo tempo | Tentativas |
| --- | --- | --- | --- |
| Padrão | 5 | 1 | 6 |
| 6 letras | 6 | 1 | 6 |
| Duplo | 5 | 2 | 7 |
| Quarteto | 5 | 4 | 9 |

Cada tipo tem seu desafio diário, sua partida salva e suas estatísticas. No Duplo e no Quarteto cada palpite vale para todos os tabuleiros, e só vence quem acertar todas as palavras.

## Testes

Requer Node.js 18 ou superior, sem dependências npm.

```
node --test
```

Para um jogo só: `node --test "<pasta>/tests/*.test.mjs"` (com as aspas). Regras e convenções comuns ficam em `docs/`, que é só local (fora do git).

## Conteúdo a revisar

As palavras da `forca/`, os temas do `caca-palavras/` e a lista de bloqueio (palavras ofensivas filtradas das letras aleatórias) foram escritos junto com o código e precisam de revisão humana antes de publicar.

As 855 respostas de 6 letras do `termo/` (`termo/tools/answers-6.txt`) são as palavras mais frequentes, filtradas por um assistente de IA. As mais duvidosas já foram revisadas por uma pessoa; falta a leitura da lista inteira.

Os 18 desenhos do `pixel-art/` e os 30 do `nonograma/` foram feitos por um assistente de IA. Vale uma pessoa olhar se todos são fáceis de reconhecer, principalmente os 5×5 do Nonograma.

## Listas de palavras

As listas do `termo/` são regeradas com:

```
node termo/tools/build-words.mjs
```

### Listas de respostas (`termo/tools/answers.txt` e `termo/tools/answers-6.txt`)

Depois do lançamento, **nunca apague nem reordene linhas** de `answers.txt` nem de `answers-6.txt`: a palavra de cada dia sai da posição `(dias desde 2026-01-01 + deslocamento do tipo) mod total` (os deslocamentos estão em `MODES`, no `termo/index.html`), então qualquer remoção ou troca de ordem muda a palavra de todos os dias seguintes. Para retirar uma palavra, substitua-a **na mesma linha** por outra palavra válida (presente na lista de válidas do mesmo tamanho) e rode `node termo/tools/build-words.mjs`.

`--regen-answers` embaralha tudo e por isso recusa rodar quando algum desses arquivos já existe; só use `--regen-answers --force` antes do lançamento.

## Como embutir no site

O jogo deve ser embutido como **iframe em tamanho total**, com largura de 100% e altura de pelo menos a da janela:

```html
<iframe src=".../termo/index.html" style="width:100%;height:100vh;border:0" title="Palavra do Dia"></iframe>
```

O breakpoint de 992px e o anúncio fixo inferior (mobile) valem para a viewport do iframe, por isso ele não deve ser menor que a área visível. Os outros jogos seguem o mesmo contrato (troque a pasta e o `title`: Forca, Jogo da Memória, Jogo da Cobrinha, Caça-palavras, Sudoku, Conecte os Pontos, Jogo da Velha, Mega Jogo da Velha, Pixel Art, Nonograma, 2048, Crossmath, Rainhas). O HUB pode ser embutido do mesmo jeito (`.../index.html`), e cada jogo continua podendo ser embutido sozinho. Não cole o HTML direto na página: o arquivo traz CSS e JavaScript globais que conflitariam com os do site.

## Tema (fonte e cor)

Todos os jogos usam o mesmo visual: preto no modo escuro, branco no claro, com detalhes dourados. O modo segue o sistema na primeira visita e o botão ☀/☾ do cabeçalho troca e salva a escolha. As cores são variáveis CSS (`--bg`, `--gold`, `--text` etc.) definidas em `shared/theme.css`, uma vez para o claro (`:root`) e uma para o escuro (`:root[data-theme="dark"]`); o CSS dos jogos só usa `var(--…)`. A fonte está em `fonts/` (woff2, família "Portal", pesos 400/500/700).

Como cada jogo precisa continuar sendo um arquivo único, a fonte, `shared/theme.css` e `shared/theme.js` são embutidos em cada `index.html`. Depois de editar qualquer um deles (ou as constantes de `tools/apply-theme.mjs`), rode:

```
node tools/apply-theme.mjs
```

Os testes de `shared/tests/` falham se algum jogo estiver com o tema desatualizado.

## Publicidade desligada

Por enquanto nenhum jogo mostra anúncio: somem as laterais, a faixa do rodapé e o botão de anúncio recompensado. O código continua nos jogos. Para religar: `ADS_ENABLED = true` em `shared/theme.js` e `ads.enabled: true` em `TERMO_CONFIG`, `FORCA_CONFIG`, `COBRINHA_CONFIG` e `SUDOKU_CONFIG`, depois `node tools/apply-theme.mjs`.
