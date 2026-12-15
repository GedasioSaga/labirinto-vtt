# R1.3: a arte final da gente de fundo, no programa

Pedido do goal (item 8): "Gente de fundo no programa, com passo, roupa do lugar, luz e sombra. Pronto: o conselho compara com o protótipo e diz que está igual ou melhor."

## Volta 3 do conselho (15/12/2026): o boneco sem borrão

O conselho viu o boneco borrado (borda macia e halo) contra o contorno firme do protótipo, e com isso o pender sumia.

**A causa, medida antes do conserto.** Uma página de teste desenhou 3 bonecos (um de pele escura) a 37,4 px por casa de 4 jeitos e mediu a nitidez (média do gradiente de Sobel sobre o boneco; maior = mais firme) e o contorno escuro com o boneco deslocado em 8 frações de pixel:

| Jeito | 37,4 px/casa | 20 px/casa | 70 px/casa | Contorno escuro em 8 frações (20 px/casa) |
|---|---|---|---|---|
| A: atlas de 64 px, linear + mipmap (antes) | 118 | 127 | 103 | 15 a 20 |
| B: atlas de 64 px, sem mipmap | 137 | 159 | 104 | 77 a 103 (serrilha que pisca ao andar) |
| C: pintado no tamanho da tela, sem mipmap, pixel inteiro | 126 | 133 | 111 | 16 a 16 (parado) |
| P: protótipo (carimbo de `round(0,9 x casa)` no canvas 2d) | 115 | 119 | 103 | 1 a 3 |

O mipmap era o borrão: reduzir o atlas de 64 px pela média amacia o contorno de 1 px e deixa o halo (A é o mais mole em 37,4 px). Só tirar o mipmap (B) deixa nítido em 37,4, mas a 20 px por casa a textura de 64 px é amostrada pulando texels: o contorno escuro muda de 77 para 103 px com o boneco em frações de pixel diferentes, e isso pisca quando ele anda; acima de 71 px por casa, B amplia e borra de novo. Pintar no tamanho da tela (C) fica pelo menos tão firme quanto o protótipo em todos os zooms e não pisca, então o conserto é o C, que é o mesmo método do protótipo.

**O conserto** (`client/src/pixi/gente/bonecoDaGente.ts` e `camadaDaGente.ts`; o desenho do boneco não mudou):
- o atlas de cada lugar é pintado com a célula no tamanho em que o boneco aparece (`degrauDoCarimbo`: o pixel inteiro mais perto de 0,9 casa na tela, de 10 a 192 px), sem mipmap; a marca "?"/"!" também;
- a escala põe o boneco nesse pixel inteiro, então a textura cai 1:1 na tela, e o sprite fica em pixel inteiro (`roundPixels`);
- a camada lê o zoom no `onRender` do container (a escala da câmera vezes a resolução); a escala acompanha o zoom na hora e o atlas do tamanho novo só é pintado com o zoom parado há 150 ms; cada lugar guarda os últimos 4 tamanhos.

Na prova, a 36,2 px por casa o carimbo saiu com 33 px (0,9 casa = 32,6 px). No zoom de dentro para fora (110,9 a 15,6 px por casa, 50 passos da roda, as 7 roupas na tela, metade dos passos parados 220 ms), o carimbo foi de 100 a 14 px em 25 trocas e nenhuma tarefa passou de 50 ms (teste `o zoom de dentro para fora` do spec).

**O pender.** Os números não mudaram (balanço de 0,07 rad e 0,03 casa, como no protótipo; o programa ainda pende até 0,04 rad para o lado em que anda, desde a volta 1). Na folha refeita, o boneco do programa passa de -0,081 rad a 0,057 rad nos 12 quadros; embaixo, o quadro de 308 ms do protótipo fica ao lado do quadro do programa com o maior giro (-0,081 rad). Duas coisas da prova escondiam o pender: o recorte da folha copiava o canvas numa origem fracionária com a suavização ligada (borrava a fileira do programa; agora é pixel inteiro e sem suavizar), e o boneco escolhido podia ser um que só terminava o deslize, sem balançar (a volta 3 escolhe um que já balança; na primeira rodada desta volta o escolhido ficou em 0,000 rad nos 12 quadros, com outros bonecos na tela a 0,094 rad).

**Também nesta volta:**
- Porto: o gorro ou o lenço na cabeça saem em 3 de cada 4 caras (era cerca de metade; só o peso do sorteio em `desenhoDoBoneco.ts`). No Cais velho da prova, os 4 têm gorro ou lenço.
- `lado-a-lado.png`: a Ana a 3,5 casas da parede de cima, com uma tocha de pé desenhada a 2 casas dela (aparece de dia e de noite) e uma tocha de parede; a parede é a beira reta de cima da vista.

## As provas (volta 3 do conselho, 15/12/2026)

Spec: `client/desempenho/prova-gente-r13.spec.ts` (`LAB_PROVA_GENTE=1`, sobre o build com a sonda). Toda ampliação é por vizinho mais próximo. O zoom saiu em 36,2 px por casa (a roda do mestre anda em degraus; o alvo era 37,4), igual no protótipo; a jogadora ficou em 35,7.

- `roupa-do-lugar.png`: 7 salas de lajotas, 4 figurantes em cada, tela do mestre de dia, cada sala ampliada 2x. O lugar é lido do mapa pela mesma conta do app (`lib/vida/gente/lugar.ts`), sem escolha forçada:
  - cidade: "Praça", padrão (nem objeto nem nome decidem);
  - porto: pelo nome "Cais velho";
  - oficina: pelos objetos bigorna + fornalha (sala "Sala A");
  - templo: pelos objetos altar + braseiro (sala "Sala B");
  - militar: pelo nome "Quartel";
  - castelo: pelo nome "Salão do trono";
  - campo: pelos objetos feno + arado (sala "Sala C").
- `detalhe-do-boneco.png`: um boneco da cidade, um do templo e um militar, ampliados 8x (a luz no peito vem de cima, a cabeça faz sombra no ombro).
- `folha-do-passo.png`: 12 quadros a cada ~60 ms de um boneco só, sem ficha nem rótulo na frente, ampliados 4x: o protótipo em cima (tela do mestre do protótipo, recorte no lugar do figurante) e o programa no meio, com o giro do corpo no rótulo (o recorte segue a reta do deslize em pixel inteiro, então o pender e o subir ficam no quadro); embaixo, o quadro de ~308 ms do protótipo ao lado do quadro do programa com o maior giro. Os números do balanço são os do protótipo (0,07 rad, 0,03 casa).
- `lado-a-lado.png`: a tela do jogador do protótipo ao lado da tela da jogadora no programa, de dia e de noite. O programa usa um pátio de lajotas com paredes, 3 tochas que crepitam (2 de pé e 1 de parede, desenhadas), 36 figurantes e a vista da Ana de 9 casas (metade à noite); a Ana fica a 3,5 casas da parede de cima e a 2 casas de uma tocha de pé. De dia a beira preta da vista aparece; de noite a gente perto das tochas esquenta e a de longe escurece no azul da noite, mantendo o contorno e um resto de cor. Por isso a tinta da noite sobre a gente não mudou (item 4 do conselho).
- O gráfico do passo é teste, amostrado a cada 0,1 s sem desenhar: `client/src/pixi/gente/passoDoBoneco.test.ts` e `camadaDaGente.test.ts`.

## O que mudou no boneco (volta 1)

- Braços com mãos, peito com luz de cima e sombra da cabeça, contorno no tom escuro da própria cor (ESTILO-DO-RPG, regras 1 e 5). As 8 roupas, as 5 peles e os 6 cabelos do protótipo.
- Roupa do lugar: 7 lugares, cada um com 8 cores e as peças dele (gorro e lenço no porto, boina e avental na oficina, capuz e estola no templo, elmo e ombreiras no militar, tiara, gola e capa no castelo, chapéu de palha no campo). A cidade usa as cores do protótipo. O lugar é lido nesta ordem: a escolha do mestre na área (`roupaDoLugar`; desligada = cidade); os objetos da sala pelo grupo do catálogo, com pelo menos 2; palavras do nome da sala; cidade.
- O passo (`client/src/pixi/gente/passoDoBoneco.ts`): ritmo e força crescem com a velocidade, o corpo pende para o lado em que anda, entra em 70 ms e sai em 80 ms. Com "Menos movimento" ou o balanço desligado na área, fica parado; o deslize continua.
- Luz e sombra: a gente fica embaixo do mapa de luz nos dois lados e, na jogadora, embaixo da névoa e da penumbra (faixa `genteDaVida`). No protótipo os figurantes são desenhados por cima do escuro.
- Opções por área: `roupaDoLugar` (ligada, lugar) e `balanco` (ligado, força de 0,5 a 1,5). Ainda sem tela: entram no painel da gente (R1.4).

## Medida `rotina-80-30-5` da volta 3 (15/12/2026, com o atlas no tamanho da tela)

| Trecho | Mestre | Ana | Bia |
|---|---|---|---|
| Janela 1 | 8,4 ms, 0 | 8,4 ms, 0 | 8,4 ms, 0 |
| Janela 2 (tiro) | 8,4 ms, 61 ms | 8,4 ms, 0 | 8,4 ms, 0 |
| Janela 3 | 8,5 ms, 0 | 8,4 ms, 0 | 8,4 ms, 0 |
| Pico | 8,4 ms, 61 ms | 8,4 ms, 0 | 8,4 ms, 0 |

p95 do quadro e maior tarefa: todos dentro de 17 ms e abaixo de 200 ms. JSON, prints e relatório em `docs/desempenho/rotina-r13-volta3/`. A medida reprovou outro item, de novo fora do desenho: na janela 2 as 5 jogadoras receberam 6 envios da vida no mesmo segundo (o teto é 5). A volta 3 não muda o envio; o build tinha as mudanças ainda não commitadas da rotina R2 (`lib/vida/`, `types/`). A causa não foi investigada.

## Medida `rotina-80-30-5` da volta 1 (p95 do quadro e maior tarefa; a volta 2 não mudou código)

| Trecho | Mestre antes | Mestre depois | Jogadoras antes | Jogadoras depois |
|---|---|---|---|---|
| Janela 1 | 16,6 ms, 0 | 8,4 ms, 0 | 8,4 ms, 0 | 8,4 ms, 0 |
| Janela 2 (tiro) | 16,7 ms, 87 ms | 8,4 ms, 51 ms | 16,7 ms, 0 | 8,4 ms, 0 |
| Janela 3 | 25 ms (reprova), 0 | 16,6 ms, 93 ms | 16,7 ms, 0 | 8,4 ms, 78 ms |
| Pico | 24,9 ms (reprova), 87 ms | 8,4 ms, 51 ms | 16,7 ms, 0 | 8,4 ms, 0 |

Os JSON e os relatórios estão em `docs/desempenho/rotina-r13/`. No depois, a janela 3 reprovou outro item: as 5 jogadoras receberam 7 envios da vida no mesmo segundo (o teto é 5), na janela da tarefa de 93 ms do mestre. O R1.3 não muda o envio; o build tinha as mudanças ainda não commitadas do R0.2b em `net/sessao/`. A causa não foi investigada.
