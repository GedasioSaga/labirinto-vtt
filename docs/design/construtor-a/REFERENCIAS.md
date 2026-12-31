# Referências

O que foi olhado antes de desenhar, e o que cada coisa ensinou. Nenhuma tela, ícone, nome ou arte de fora foi copiada: o traço vem do pintor deste repositório e os ícones foram desenhados aqui.

## De dentro do repositório

- `docs/design/cidades/`: o pintor de azulejos, os telhados, a água, as plantas por dentro e as cores. O construtor usa essas funções direto; o que ele acrescenta mora em `fonte/pintura/`.
- `docs/design/ESTILO-DO-RPG.md`: a luz de cima à esquerda, a cor contida, o contorno só onde separa uma coisa da outra.
- As outras telas do programa: o escuro quente, o latão no que está ligado, a letra com serifa só em nome e número grande.

## Do jeito de construir

Os construtores de cidade em geral dividem o trabalho do mesmo jeito, e três ideias deles valeram aqui:

- **A rua manda no lote.** O terreno dos lados da rua se divide sozinho. Quem desenha só a forma do bairro ganha as ruas junto; quem puxa a rua ganha os lotes.
- **A zona é uma promessa, não uma casa.** Pintar diz o que pode nascer; o tempo faz nascer. Isso permite pintar errado e pintar de novo sem perder nada.
- **As cores no mapa respondem perguntas.** Uma vista de cada vez, com a legenda do lado.

O que ficou de fora de propósito: dinheiro, imposto, missão, conselheiro e alarme. Aqui quem constrói é o mestre de uma mesa, e ele não perde partida.

## Da forma da cidade

- Lote medieval estreito na frente e fundo comprido, com quintal atrás: é por isso que as casas densas encostam uma na outra e as simples têm vão.
- Cidade murada: a muralha passa no meio dos quarteirões, entre dois anéis de rua, e só cruza as saídas. O portão nasce no cruzamento.
- Quebra-mar curvo, píer reto e cais acompanhando a margem: três obras diferentes, com larguras diferentes.
- Ofícios por tamanho de cidade: um padeiro para cada cento e tantos moradores, um ferreiro para cada duzentos. Os números estão em `fonte/catalogo.js`, em `PRECISA`, e são aproximações para a mesa, não história.
