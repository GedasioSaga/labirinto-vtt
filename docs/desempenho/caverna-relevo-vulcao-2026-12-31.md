# Caverna, relevo e vulcão em mapa grande (31/12/2026)

Antes = `538dc7fd6`. Depois = o código dos PRs 202, 203 e 204. Do pior para o melhor. Uma rodada de cada lado, com a máquina em uso por outras tarefas: diferença pequena é ruído.

## Na tela de verdade

Edge, 1600 x 900, servidor de desenvolvimento, mapa forrado de grama com caverna, montanha e vulcão. A maior tarefa do gesto, em ms (`desempenho/terreno.spec.ts`). Cada gesto do mestre conferiu que mudou o mapa num passo do desfazer.

| Mapa de 1.000 | antes | depois |
| --- | --- | --- |
| Jogadora: andar com a ficha | 495 | **206** |
| Pintar altura | 483 | 81 |
| Puxar montanha | 414 | 105 |
| Cavar, 1º traço | 341 | 93 |
| Desfazer | 333 | 69 |
| Abrir salão | 271, com quadro de 66,7 no arrasto | 78, com quadro de 16,8 |
| Cavar, 2º traço | 167 | 88 |

| Mapa de 500 | antes | depois |
| --- | --- | --- |
| Jogadora: andar com a ficha | 276 | 172 |
| Cavar, 2º traço | 128 | 102 |
| Puxar montanha | 121 | 90 |
| Cavar, 1º traço | 101 | 121 |
| Abrir salão | 99 | 71 |
| Desfazer | 97 | 69 |
| Pintar altura | 96 | 72 |

Parado, arrastando o mapa e no zoom, de perto e de longe, no mestre e na jogadora: p95 de 16,8 ms e nenhuma tarefa longa, **antes e depois**, nos dois tamanhos. A lentidão medida estava nos gestos, e não em andar pelo mapa. Memória da página do mestre em 1.000: 784 > 715 MB.

Não medidos na tela: criar e mover o vulcão, abrir a cena, o mapa de 200 e a memória da placa de vídeo.

## Em node (`desempenho/terreno/medir.mjs`), mapa de 1.000

A maior tarefa da página, em ms, sem placa de vídeo e sem o pintor.

| Gesto | antes | depois |
| --- | --- | --- |
| Jogadora: um passo (p95) | 1.118 | 94 |
| Criar vulcão | 837 | **602** |
| Penhasco, soltar | 570 | 39 |
| Mapa vazio: 2º traço, soltar | 558 | 55 |
| Refazer | 528 | 175 |
| Rio, soltar | 527 | 69 |
| Mover vulcão, soltar | 504 | **331** |
| Material, soltar | 502 | 43 |
| Mapa vazio: 1º traço, soltar | 495 | 193 |
| Desfazer | 479 | 182 |
| Nível da caverna, soltar | 470 | 7 |
| Altura, soltar | 433 | 48 |
| Montanha, soltar | 351 | 91 |
| Mapa vazio: 1º traço, apertar | 282 | 102 |
| Salão, pior quadro do arrasto | 125 | 23 |

Mandado aos pintores por gesto do relevo: 114 MB > até 0,9 MB. Memória da página no fim do roteiro: 1.354 > 942 MB. Em 500, criar e mover o vulcão **não têm ganho provado**: as rodadas se misturam (mover, 174 a 258 antes e 180 a 309 depois).

## O que ainda pesa

1. O vulcão: a junção do campo da água (`comporCampo`) e a luz da lava, que refaz a lista do que tapa a luz.
2. A jogadora andando perto de relevo em 1.000.
3. O primeiro traço num mapa vazio de 1.000: a rocha nasce no mapa todo.

Medir na tela e em node ao mesmo tempo coincidiu com a paginação do Windows em 45 GB; parada a medida, voltou a 30. Uma medida de cada vez.
