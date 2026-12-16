# A sala que inunda (6a): prova de 15/12/2026, volta 2 do conselho

Spec: `client/e2e/task-jornada-inundacao.spec.ts` (roda com `PROVA_INUNDACAO=1`). A jornada usa só gestos. O mestre clica na sala, clica em "Água sobe", leva o tempo a 10 s pelo teclado (Home) e clica em Começar. A store do mestre só é lida.

## Por que a jogadora não batia com o mestre (a causa, achada antes do conserto)

Na volta 1, a jogadora ficava seca aos 0,0, 0,7 e 1,4 s e, depois, corria na frente do mestre. Eram três coisas:

1. **A sala dela era maior que a do mestre.** A tela dela mede a sala pelas casas que conhece (`raioDasCelulas`, antes em `pixi/agua/enchenteNoDesenho.ts`). O recorte põe a casa de cada ponto da beira pelo `floor` (`recorteDaArea`, `lib/agua/recorte.ts:259-261`). Assim, o ponto da parede da direita (x = 500) e o da parede de baixo (y = 500) caem na casa de FORA da sala. Medido até o canto dessa casa, o raio dela dava 320,4 px, e o do mestre, 250 px: 28% a mais. A frente é `cobertura × raio`, então a dela andava 28% adiantada a cada instante. Na folha antiga isso aparece como uma razão quase fixa de 1,3 entre os dois círculos (aos 2,1 s e aos 2,8 s). O teste da sincronia nasceu vermelho exatamente com esse número: `expected 320.3991953341119 to be close to 250`.
2. **A conta dela começava na chegada do pacote.** `subidaDoRecorte` (`lib/agua/enchente.ts:52`) andava o nível desde `chegou`, e não desde o instante do pacote. Isso atrasa a jogadora pela rede e recomeça a conta a cada reenvio. Corrigido o raio, o mesmo teste ficou vermelho no nível: `o nível aos 1.1 s: expected 3 to be close to 11`.
3. **A primeira água dela esperava o shader compilar.** O mestre compila o shader da água no "Água sobe", com a sala ainda seca. A jogadora só recebe o lago no Começar, porque a água seca e parada não sai no recorte (o corte contra o vazamento). Só então a página dela compilava o shader (`aquecerAgua`), e por isso ficava seca até perto dos 2 s.

## Os consertos

- O pacote leva o instante do nível (`RecorteDaEnchente.em`, o relógio do mestre). A jogadora anda o nível desde ele, pela mesma `nivelNoInstante` do mestre. Se o relógio dela discorda do do mestre em mais de 5 s, a conta volta à chegada do pacote.
- `raioDoRecorte` (`lib/agua/enchente.ts`) mede a sala pela beira conhecida, ponto a ponto, e pelas casas de dentro, sem as casas da beira. Com a sala inteira à vista, dá o `raioMaximo` do mestre e, portanto, a mesma frente.
- A página da jogadora compila o shader da água já na montagem, em segundo plano (`aquecerCedo` em `pixi/aguaDoMapa.ts`, ligado em `player/vista/aguaNaCena.ts`).
- O lago preso à sala: `comLagosPresosAsSalas` roda no mesmo lugar das paredes presas (o `set` e o `withHistory` de `stores/mapStore.ts`). A sala movida, girada ou mudada leva a água junto, e o Ctrl+Z devolve as duas.
- "Esvaziar" e "Tirar a água da sala" agora dizem a diferença, na dica e no texto do painel. Um baixa a água no tempo, e a sala continua pronta para encher de novo. O outro apaga o lago na hora.

## O que se vê

- `folha-de-contato.png`: 2 fileiras no mesmo relógio, o mestre em cima e a jogadora embaixo. Uma coluna a cada 0,7 s, numa subida de 10 s. As duas fotos de cada coluna foram tiradas ao mesmo tempo, e cada uma leva a hora dela embaixo. `folha-de-contato.json` traz a parte azul (água) de cada foto, no mesmo retângulo do mundo. A maior diferença entre as fileiras é de 0,008: aos 0,73 s, 0,023 contra 0,018; aos 1,43 s, 0,119 contra 0,112; aos 2,83 s, 0,453 contra 0,446. A jogadora já tem a mancha aos 0,73 s.
- `01-mestre-painel-agua-subindo.png` (2,92 s) e `02-jogadora-ve-a-agua-subir.png` (2,92 s): as duas horas estão gravadas em `folha-de-contato.json`, campo `fotos`. As duas mostram o círculo com os cantos secos.
- `03-jogadora-barrada-pela-agua.png`: acima de 80%, a jogadora arrasta a Lara para dentro da sala, e o passo é recusado ("A água barra a passagem").
- `05-mestre-sala-movida-com-a-agua.png`: o mestre arrastou o Porão cheio 7 casas para a direita (349,4 px, sem a grade), e a água foi junto. A spec confere a água no lugar novo e o lugar velho seco pela cor da tela, e lê na store que a sala e o lago andaram juntos.
- `06-jogadora-anda-onde-a-sala-estava.png`: a Lara entra na casa onde a sala estava (5,5 × 6,5 casas), e o passo é aceito.
- `04-jogadora-patio-inundando-com-a-rotina.png`: o pátio cheio na mesa da rotina (80 pessoas, 30 fichas com vida).

## Desempenho com a sala cheia, escura e barrando (rotina ligada, 1920x1080, janelas de 8 s)

O pátio sobe de 0 a 100 em 10 s, e a janela vai de 3 s a 11 s. Dentro dela, a frente já cobriu o pátio, o fundo escurece, a água barra a partir dos 8 s e fica cheia aos 10 s. Nas 4 rodadas com água, `nivelNoFim` deu 100. A coluna "perdidos" conta os intervalos acima de 25 ms. Ela entrou na 2ª sessão porque o p95 do mestre pula de 16,9 para 33 ms com poucos quadros perdidos.

| Sessão | Medida | Mestre p95 | Perdidos | Mais longa | Jogadora p95 | Mais longa |
| --- | --- | --- | --- | --- | --- | --- |
| 1ª (02:05 UTC) | base sem água | 16,9 ms | (não medido) | 128 ms | 16,8 ms | 0 ms |
| 1ª | rodada 1, cheia | 33,4 ms | (não medido) | 148 ms | 16,8 ms | 0 ms |
| 1ª | rodada 2, cheia | 33,4 ms | (não medido) | 134 ms | 16,9 ms | 0 ms |
| 2ª (02:12 UTC, `medida-p95.json`) | base sem água, antes | 16,9 ms | 17 de 448 | 103 ms | 16,8 ms | 0 ms |
| 2ª | rodada 1, cheia | 16,9 ms | 19 de 449 | 96 ms | 16,8 ms | 0 ms |
| 2ª | rodada 2, cheia | 16,9 ms | 20 de 441 | 95 ms | 16,8 ms | 0 ms |
| 2ª | base sem água, depois | 33,2 ms | 23 de 425 | 106 ms | 16,8 ms | 0 ms |

Leitura: a jogadora fica em 16,8-16,9 ms, sem nenhuma tarefa longa, nas 7 janelas. O p95 do mestre pula entre 16,9 e 33 ms com água e sem ela: na 2ª sessão, a base sem água de depois deu 33,2 ms. Com a água, o mestre perdeu 19 e 20 quadros, entre os 17 e os 23 das duas bases sem água em volta. Pela regra do plano, o que passou de 17 ms não é culpa da água: ela continua ligada. O 33 do mestre vem do peso da mesa da rotina (item 7), e não da água. Nenhuma tarefa chegou a 200 ms.

## Volta 3 (15/12, 23:53 no relógio do Windows): a medida limpa e a borda da jogadora

Uma sessão nova, a 1920x1080, com a rotina ligada (as fichas com vida andaram) e janelas de 8 s, nesta ordem. O `medida-p95.json` foi regravado com as 6 janelas em ordem e, em cada uma, se havia lago na store (`lago`) e se a água já tinha sido ligada na sessão (`aguaJaLigada`).

| Ordem | Janela | Lago | Mestre p95 | Perdidos | Mais longa | Jogadora p95 | Perdidos |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | base 1, a água nunca ligada | não | 33,2 ms | 24 de 424 (5,7%) | 117 ms | 16,8 ms | 0 |
| 2 | base 2, a água nunca ligada | não | 17,0 ms | 21 de 438 (4,8%) | 119 ms | 16,8 ms | 0 |
| 3 | base 3, a água nunca ligada | não | 16,9 ms | 16 de 442 (3,6%) | 118 ms | 16,8 ms | 0 |
| 4 | enchente subindo até cheia (3 a 11 s) | sim | 16,9 ms | 16 de 450 (3,6%) | 81 ms | 16,8 ms | 0 |
| 5 | enchente cheia, parada (100%) | sim | 16,9 ms | 20 de 431 (4,6%) | 95 ms | 16,8 ms | 0 |
| 6 | base depois de "Tirar a água da sala" (o lago saiu da store) | não | 33,2 ms | 21 de 416 (5,0%) | 126 ms | 16,8 ms | 0 |

O veredito, pela regra do conselho: a rotina sozinha, antes de qualquer água, já chega a 33 ms e passa de 5% de perdidos (janela 1). A água está absolvida, e o peso é do item 7. As duas janelas com água ficaram entre as bases, e nenhuma tarefa chegou a 200 ms.

A borda da sala cheia da jogadora: a jogadora recebe a margem do lago pelo recorte, e o campo dela pintava a faixa de barro (de 9 a 17 u) além da parede. O mestre não tem margem ali e não pintava nada. Depois que a frente cobria a sala (40%, aos 4 s), nada mais segurava essa faixa. O conserto está no shader (`pixi/agua/shaderDaAgua.ts`): na água da enchente, nada se desenha fora da água (`d < 0`). Na `folha-de-contato.png` nova, a sala cheia dela tem a borda reta do mestre, sem sombra no chão de fora e sem os pontinhos.

As fotos: a 06 mostra a sala inteira, cheia, no lugar novo, mas pequena. A 05 ainda sai com a sala sob o painel da direita, porque o enquadramento automático (roda e arrasto pelo botão do meio) não fez a sala caber.

## Fora desta entrega

Está no `PEDIDOS.md`, em "Sala que inunda (6a): o que ficou de fora": o "anda devagar" (o `limiarLento` saiu do código), o Transbordar, a entrada pela porta, o gesto de pôr o ralo e a tarefa de 153 ms da 1ª rodada da jogadora na volta 1. Nesta volta, a jogadora não teve nenhuma tarefa longa.

Na sala que ela só conhece em parte, a frente dela anda pelo raio da parte conhecida, que é menor que o do mestre. A sala fica coberta no mesmo instante nos dois lados (nível 40), mas, até lá, a frente dela fica atrás da do mestre. Mandar o raio do mestre contaria o tamanho da parte que ela não viu.
