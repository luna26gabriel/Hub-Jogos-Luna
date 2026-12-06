# Jogos para o navegador

Coleção de mini-jogos que rodam no navegador.

## Estrutura

- Uma pasta por jogo. Nenhum arquivo é compartilhado entre pastas.
- O entregável de cada jogo é `<pasta>/index.html`, um único arquivo que funciona sozinho, inclusive via `file://`.

| Pasta | Jogo | Status |
| --- | --- | --- |
| `termo/` | Palavra do Dia | em desenvolvimento |
| `forca/` | Forca | em breve |
| `caca-palavras/` | Caça-palavras | em breve |
| `sudoku/` | Sudoku | em breve |
| `conecte-os-pontos/` | Conecte os pontos | em breve |

## Testes

Requer Node.js 18 ou superior, sem dependências npm.

```
node --test termo/tests/
```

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

O breakpoint de 992px e o anúncio fixo inferior (mobile) valem para a viewport do iframe, por isso ele não deve ser menor que a área visível. Não cole o HTML direto na página: o arquivo traz CSS e JavaScript globais que conflitariam com os do site.
