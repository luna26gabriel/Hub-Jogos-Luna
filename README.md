# Jogos para o navegador

Coleção de mini-jogos que rodam no navegador.

## Estrutura

- Uma pasta por jogo. Nenhum arquivo é compartilhado entre pastas.
- O entregável de cada jogo é `<pasta>/index.html`, um único arquivo que funciona sozinho, inclusive via `file://`.

| Pasta | Jogo | Status |
| --- | --- | --- |
| `termo/` | Palavra do Dia | em desenvolvimento |
| `forca/` | Forca | pronto para revisão |
| `memoria/` | Jogo da Memória | pronto para revisão |
| `cobrinha/` | Jogo da Cobrinha | pronto para revisão |
| `caca-palavras/` | Caça-palavras | pronto para revisão |
| `sudoku/` | Sudoku | pronto para revisão |
| `conecte-os-pontos/` | Conecte os Pontos | pronto para revisão |

## Testes

Requer Node.js 18 ou superior, sem dependências npm.

```
node --test
```

Para um jogo só: `node --test <pasta>/tests/`. Regras e convenções comuns: [docs/regras-dos-jogos.md](docs/regras-dos-jogos.md) e [docs/convencoes-dos-jogos.md](docs/convencoes-dos-jogos.md).

## Conteúdo a revisar

As palavras da `forca/`, os temas do `caca-palavras/` e a lista de bloqueio (palavras ofensivas filtradas das letras aleatórias) foram escritos junto com o código e precisam de revisão humana antes de publicar.

## Listas de palavras

As listas do `termo/` são regeradas com:

```
node termo/tools/build-words.mjs
```

### Lista de respostas (`termo/tools/answers.txt`)

Depois do lançamento, **nunca apague nem reordene linhas** de `answers.txt`: a palavra de cada dia é a linha `(dias desde 2026-01-01) mod total`, então qualquer remoção ou troca de ordem muda a palavra de todos os dias seguintes. Para retirar uma palavra, substitua-a **na mesma linha** por outra palavra válida (presente na lista de válidas) e rode `node termo/tools/build-words.mjs`.

`--regen-answers` embaralha tudo e por isso recusa rodar quando `answers.txt` já existe; só use `--regen-answers --force` antes do lançamento.

## Como embutir no site

O jogo deve ser embutido como **iframe em tamanho total**, com largura de 100% e altura de pelo menos a da janela:

```html
<iframe src=".../termo/index.html" style="width:100%;height:100vh;border:0" title="Palavra do Dia"></iframe>
```

O breakpoint de 992px e o anúncio fixo inferior (mobile) valem para a viewport do iframe, por isso ele não deve ser menor que a área visível. Os outros jogos seguem o mesmo contrato (troque a pasta e o `title`: Forca, Jogo da Memória, Jogo da Cobrinha, Caça-palavras, Sudoku, Conecte os Pontos). Não cole o HTML direto na página: o arquivo traz CSS e JavaScript globais que conflitariam com os do site.

## Tema (fonte e cor)

A fonte do portal está em `fonts/` (woff2, família "Portal", pesos 400/500/700 embutidos; o 300 não é usado) e o vermelho de destaque é `#dc3636`. Como cada jogo precisa continuar sendo um arquivo único, a fonte é embutida em base64 dentro de cada `index.html`. Para trocar a fonte ou a cor, edite as constantes no topo de `tools/apply-theme.mjs` e rode:

```
node tools/apply-theme.mjs
```
