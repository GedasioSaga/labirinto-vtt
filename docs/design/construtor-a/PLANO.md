# Prefeitura: a página de decisão

Uma mecânica só: **a rua faz os lotes, a zona diz o que nasce neles e quem vive ali, a casa é de alguém, e tudo se clica e se muda.**
O bairro deixa de ser outra coisa: cada pedaço pintado de zona é um bairro, com nome, estilo, casas e gente na mesma ficha.

## A tela (1920 x 1080)

- **Embaixo, a barra:** Selecionar, Ruas, Zonas, Prédios, Gente, Água e muros, Verde, Vistas. Um clique abre a gaveta logo acima,
  com miniaturas das peças, a forma de desenhar e a largura. Uma linha diz o que o próximo clique faz.
- **À esquerda, a ficha** do que está selecionado. Com nada selecionado, a ficha é a da cidade: números, semente, cidade pronta.
- **Em cima:** desfazer e refazer, casas, moradores, ofícios que faltam, a hora do dia e a velocidade do crescimento.
- **À direita, em cima:** o cartão Experimente, com os cinco desafios. Dobra e some.

## Os gestos

- Roda aproxima. Botão direito (ou Espaço) arrasta o mapa em qualquer ferramenta; em Selecionar, o esquerdo no chão vazio também.
- Desenhar: clique a clique (dois cliques terminam) ou arrastando. Formas: pincel, quarteirão, retângulo, círculo, polígono, à mão.
- Selecionar: clique, Shift soma, caixa. Arrastar move. Alças: pontos da rua, da água, do muro, da praça; giro da casa.
- Teclas: Ctrl+Z, Ctrl+Y, Ctrl+C, Ctrl+V, Delete, R gira, Esc larga. Nada depende só de tecla.
- Três cliques até a primeira casa: a página abre em Ruas, com casas dos dois lados ligadas. Clique, clique, nasce.

## O modelo de dados, um só

```
aguas  (mar, rio, lago, terra)      obras (cais, píer, quebra-mar)      muros
   \________________ quem manda no chão _______________/
ruas { p, largura, chao, faixas: { e: [t0, t1, zona, sorteio], d: [...] } }
   -> lotes      calculados da rua, nunca gravados
zonas { tipo, nome, estilo, cores, andares, aperto, gente { porCasa, ofícios, sai, volta, ... } }
   -> casas { rua, lado, t, x, y, giro, w, d, telhado, andares, mao, trancada, pessoas }
        -> pessoas   calculadas da casa e da zona; só o que ele mudou fica gravado
areas  (praça, plantação: contorno)            plantas (árvore, moita, pedra, peça solta)
```

Quem depende de quem: água > rua > lote > casa > pessoa. A zona mora na rua (por lado e por trecho), em fração do comprimento:
puxar, dividir ou juntar a rua leva a zona junto. O muro e a ponte são consequência: portão onde a rua cruza, ponte onde há água.

Toda mudança passa por uma porta só (`mesa.js`), que anota o antes e o depois de cada registro. A mesma anotação serve para o
desfazer, para o pintor repintar só o que mudou e para o robô de teste conferir. O que cresce sozinho entra no gesto que o causou.

## Como o que ele mexeu à mão sobrevive

1. A casa que nasce sozinha é `mao: false`. Mover, girar, trocar, pôr andar, dar nome ou pôr gente liga `mao`. O cadeado liga `trancada`.
2. Refazer (quarteirão, zona, rua puxada) só tira casa com `mao: false`. As outras viram obstáculo, e o resto nasce em volta.
3. Rua, água ou muro em cima de uma casa mexida: ela dá um passo para o lado, com o mesmo dono, e procura caminho até a rua.
   Em cima de uma trancada, ou se não há onde pôr: o gesto não acontece, e a tela diz qual casa segurou.
4. Apagar uma casa deixa o lote vazio de propósito: nada nasce ali até ele pintar de novo.
5. Árvore plantada à mão segura o lote; a da mata sai do caminho.

## O que se confere por conta própria

Robô de semente fixa, 300 gestos: nada em cima de nada, toda casa com rua ou caminho até ela, trancada no mesmo lugar, mexida viva
com o mesmo jeito, e desfazer tudo devolve o começo, registro por registro.

## A ordem

Pintor e mapa vazio; ruas e lotes; zonas e casas que nascem; ficha com a gente; editar depois; terreno; prédios à mão; vistas;
jogadora; cidade pronta; medidas e fotos. Um commit por passo, sempre com a página abrindo.
