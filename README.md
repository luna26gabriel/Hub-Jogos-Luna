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
