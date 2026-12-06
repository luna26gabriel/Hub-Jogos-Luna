# Regras dos jogos

Regras, jogabilidade e regras especiais de 6 jogos simples para inserir no site.

1. [Forca](#1-forca)
2. [Jogo da memória](#2-jogo-da-memória)
3. [Caça-palavras](#3-caça-palavras)
4. [Sudoku](#4-sudoku)
5. [Conecte os pontos](#5-conecte-os-pontos)
6. [Jogo da cobrinha](#6-jogo-da-cobrinha)

---

## 1. Forca

**Objetivo:** descobrir a palavra secreta antes que o boneco fique completo.

### Como jogar

- A palavra aparece como um traço para cada letra. Uma categoria serve de dica (ex.: "Fruta", "País").
- O jogador escolhe uma letra no teclado da tela ou no teclado do computador.
- Se a letra estiver na palavra, todas as vezes em que ela aparece são reveladas.
- Se não estiver, uma parte do boneco é desenhada.

### Erros

O limite é 6 (cabeça, tronco, braço esquerdo, braço direito, perna esquerda, perna direita). No 6º erro o jogador perde e a palavra é revelada.

### Regras especiais

- **Acentos e cedilha:** o teclado mostra só letras sem acento. A letra **A** revela A, Á, Â, Ã e À, e a letra **C** revela C e Ç.
- **Espaços e hífens** já aparecem desde o início (ex.: "GUARDA-CHUVA", "SÃO PAULO").
- **Letra repetida:** depois de usada, a letra fica desativada no teclado e não pode custar outro erro.
- **Chutar a palavra inteira** (opcional): quem acerta vence na hora, e quem erra perde 2 partes do boneco.
- **Dica extra** (opcional): revelar uma letra custa 1 erro.

---

## 2. Jogo da memória

**Objetivo:** achar todos os pares de cartas com o menor número de jogadas possível.

### Como jogar

- As cartas ficam viradas para baixo numa grade e são embaralhadas a cada partida.
- Em cada jogada o jogador vira 2 cartas.
- **Se forem iguais**, as duas ficam viradas para cima e marcadas como encontradas.
- **Se forem diferentes**, ficam à vista por cerca de 1 segundo e depois voltam a ficar para baixo.

### Regras especiais

- Enquanto 2 cartas estão abertas, não dá para virar uma terceira (os cliques ficam bloqueados).
- Clicar duas vezes na mesma carta não conta como jogada.
- Cartas já encontradas não podem mais ser clicadas.
- O cronômetro começa quando a primeira carta é virada.
- A grade tem sempre um número par de cartas.

### Níveis sugeridos

| Nível   | Grade | Pares |
|---------|-------|-------|
| Fácil   | 3×4   | 6     |
| Médio   | 4×4   | 8     |
| Difícil | 4×6   | 12    |

### Pontuação (estrelas)

- ⭐⭐⭐: terminar em até 1,5× o número de pares em jogadas.
- ⭐⭐: terminar em até 2,5× o número de pares em jogadas.
- ⭐: acima disso.

### Variante com 2 jogadores

Quem acerta um par joga de novo, e vence quem encontrar mais pares.

---

## 3. Caça-palavras

**Objetivo:** encontrar na grade todas as palavras da lista.

### Como jogar

- A lista de palavras fica ao lado ou abaixo da grade.
- O jogador marca uma palavra arrastando da primeira à última letra, ou clicando na primeira e depois na última.
- A seleção só vale em linha reta: horizontal, vertical ou diagonal a 45°.
- Quando acerta, a palavra ganha uma cor na grade e é riscada na lista.

### Regras gerais

- A grade usa só letras maiúsculas sem acento ("AÇÃO" vira "ACAO"). A lista pode mostrar a palavra com acento.
- Duas palavras podem se cruzar e dividir uma letra, desde que seja a mesma letra.
- Os espaços que sobram são preenchidos com letras aleatórias.
- Cada palavra aparece uma única vez na grade.
- Evite colocar uma palavra que esteja dentro de outra (ex.: "SOL" e "SOLDADO").
- Use um filtro para que as letras aleatórias não formem palavras ofensivas por acidente.

### Por tamanho de grade

|                      | 5×5 (fácil)                   | 9×9 (médio)                | 15×15 (difícil)                                 |
|----------------------|-------------------------------|----------------------------|-------------------------------------------------|
| Nº de palavras       | 3 a 4                         | 6 a 8                      | 10 a 15                                         |
| Tamanho das palavras | 3 a 5 letras                  | 3 a 9 letras               | 4 a 15 letras                                   |
| Direções             | Horizontal (→) e vertical (↓) | + diagonal para baixo (↘)  | Todas as 8, incluindo invertidas (←, ↑, ↖, ↙…)  |
| Palavras invertidas  | Não                           | Poucas (opcional)          | Sim                                             |
| Cruzamentos          | Raros                         | Alguns                     | Frequentes                                      |

### Fim de jogo

A partida acaba quando todas as palavras são encontradas, e o tempo fica registrado.

**Opcional no difícil:** em vez das palavras, a lista mostra só dicas ou quantas palavras faltam.

---

## 4. Sudoku

**Objetivo:** preencher a grade 9×9 com os números de 1 a 9.

**Regra principal:** cada **linha**, cada **coluna** e cada **quadrante 3×3** precisa ter os números de 1 a 9, sem repetir nenhum.

### Como jogar

- O jogo começa com alguns números já preenchidos (as pistas). Eles aparecem em destaque e não podem ser alterados.
- O jogador seleciona uma célula vazia e escolhe um número no teclado numérico.
- Todo jogo tem **uma única solução**.

### Regras especiais e recursos

- **Modo anotação (lápis):** o jogador escreve números pequenos com os candidatos de cada célula. Quando um número definitivo é colocado, as anotações iguais a ele somem da mesma linha, coluna e quadrante.
- **Destaque:** ao selecionar uma célula, a linha, a coluna, o quadrante e os números iguais ficam destacados.
- **Conflitos:** um número repetido na linha, coluna ou quadrante fica vermelho.
- **Limite de erros** (opcional, modo desafio): o jogo compara cada número com a solução e termina no 3º erro.
- **Dica:** revela uma célula, com uma penalidade no tempo.
- **Desfazer e apagar** ficam sempre disponíveis.
- **Contador:** quando um número já aparece 9 vezes, ele some ou fica apagado no teclado.

### Níveis (por quantidade de pistas)

| Nível   | Pistas iniciais |
|---------|-----------------|
| Fácil   | 38 a 45         |
| Médio   | 30 a 37         |
| Difícil | 24 a 29         |

> A dificuldade real também depende das técnicas de raciocínio que o jogo exige, não só da quantidade de pistas.

---

## 5. Conecte os pontos

> Versão em que se ligam pares de pontos coloridos (o tipo mais comum em sites e apps).

**Objetivo:** ligar cada par de pontos da mesma cor com um caminho, preenchendo **todas** as células da grade.

### Como jogar

- O jogador arrasta o dedo ou o mouse a partir de um ponto colorido.
- O caminho passa por células vizinhas (cima, baixo, esquerda e direita, **sem diagonal**).
- O caminho termina no outro ponto da mesma cor.

### Regras especiais

- Os caminhos **não podem se cruzar nem se sobrepor**.
- Um caminho não pode passar por um ponto de outra cor.
- Se um traço novo passar por cima de um caminho que já existe, o antigo é **cortado** naquele ponto.
- Voltar com o dedo pelo mesmo caminho apaga o trecho percorrido.
- Tocar num ponto de um caminho já completo apaga esse caminho e começa de novo.
- **Vitória:** todos os pares ligados **e** 100% das células preenchidas. Se os pares estiverem ligados mas houver células vazias, aparece um aviso como "Quase lá! Preencha toda a grade".

### Níveis

| Nível   | Grade | Cores  |
|---------|-------|--------|
| Fácil   | 5×5   | 4 a 5  |
| Médio   | 7×7   | 6 a 7  |
| Difícil | 9×9   | 8 a 9  |

### Pontuação

A partida é "Perfeita" quando o jogador traça cada cor uma única vez, sem precisar refazer. O cronômetro é opcional.

---

## 6. Jogo da cobrinha

**Objetivo:** comer o máximo de comida possível, crescendo sem bater em nada.

### Como jogar

- A cobra começa no centro com 3 partes, virada para a direita, e só se move depois do primeiro comando do jogador.
- Ela anda sozinha, uma célula de cada vez, em ritmo constante.
- O jogador muda a direção com as setas ou WASD no computador, e deslizando o dedo ou com botões na tela no celular.

### Regras

- **Comer:** a cobra cresce 1 parte e o jogador ganha +10 pontos.
- **Comida:** aparece numa célula vazia aleatória, nunca em cima da cobra, e só existe uma de cada vez.
- **Velocidade:** aumenta a cada 5 comidas, até um limite máximo.
- **Fim de jogo:** bater na parede ou no próprio corpo.

### Regras especiais

- **Não pode dar meia-volta:** indo para a direita, apertar para a esquerda não faz nada.
- **Uma virada por passo:** a cobra muda de direção no máximo uma vez a cada passo, guardando até 2 comandos na fila. Isso evita que ela vire sobre si mesma quando o jogador aperta teclas muito rápido.
- **A cauda libera espaço:** a cabeça pode entrar na célula onde estava a cauda, porque a cauda sai no mesmo passo (exceto quando a cobra acabou de comer).
- **Comida bônus** (opcional): aparece por poucos segundos e vale +50.
- **Variante sem paredes** (opcional): a cobra sai por um lado e reaparece no lado oposto.
- **Pausa:** pela tecla de espaço ou por um botão. O jogo também pausa sozinho quando o jogador troca de aba.
- **Vitória:** acontece só se a cobra ocupar a grade inteira.
- **Recorde:** a maior pontuação fica salva no navegador.
