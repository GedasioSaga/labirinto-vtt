# Velocidade da 0.6.39: antes e depois

Medido em 13/12/2026, das 17:47 às 18:52, com a máquina em uso leve e nenhuma outra tarefa pesada. Mapas: cópias dos mapas reais do dono, chamados aqui pelo número de paredes.

- **Antes:** commit 4f087afb4 (a 0.6.38). **Depois:** commit 86030fd06, com todos os consertos e as três obras de velocidade.
- Cinco rodadas de cada lado, alternadas. O número é a mediana da maior tarefa do navegador do mestre, o tempo em que a mão dele trava. Quando é outra medida, está dito.
- Os números completos estão em `docs/desempenho/0.6.39/`. Os comandos, em `VELOCIDADE-ROTEIROS.md`.

## As três piores

| Lentidão | Mapa | Antes | Depois | Ganho | Rodadas com ganho |
|---|---|---|---|---|---|
| 1ª: contorno do chão, ao arrastar uma sala | 1.321 | 1.675 ms | 229 ms | 86% | 5 de 5 |
| 1ª: contorno do chão, ao arrastar um pedaço de chão | 1.321 | 1.631 ms | 242 ms | 85% | 5 de 5 |
| 1ª: contorno do chão, quando um jogador entra | 442 | 9.463 ms | 639 ms | 93% | 5 de 5 |
| 2ª: mestre arrasta ficha com 4 na mesa | 1.321 | 453 ms | 109 ms | 76% | 5 de 5 |
| 3ª: mestre arrasta ficha com 4 na mesa | 442 | 167 ms | 65 ms | 61% | 5 de 5 |

Na entrada do mapa de 442 paredes, a tela do jogador não abria em nenhuma das 5 rodadas antes. Depois ela abre nas 5 e responde em 1,7 s.

## O que melhorou junto

| Ação | Mapa | Antes | Depois | Ganho |
|---|---|---|---|---|
| arrastar sala | 442 | 235 ms | 103 ms | 56% |
| jogador entra: trava do mestre | 1.321 | 1.326 ms | 271 ms | 80% |
| jogador entra: a tela dele responde | 1.321 | 2.244 ms | 1.157 ms | 48% |
| jogador entra: trava do mestre | 124 | 238 ms | 116 ms | 51% |
| abrir o mapa: a tela responde | 1.321 | 3.544 ms | 2.411 ms | 32% |
| abrir o mapa: maior tarefa | 1.321 | 1.909 ms | 578 ms | 70% |
| jogador anda: até a última tela receber | 1.321 | 403 ms | 100 ms | 75% |
| jogador anda: até a última tela receber | 442 | 145 ms | 64 ms | 56% |

## O que ficou igual

- Arrastar parede: já não travava.
- Arrastar chão no mapa de 124 paredes: 107 ms antes, 111 depois. O pedaço medido ali é a maior peça do mapa, que muda a borda dele, e a grade do contorno é refeita inteira.
- Abrir os mapas de 442 e de 124 paredes: de 2% a 5%, dentro da variação da medida.
- A maior tarefa na tela do jogador que entra: perto de 0,5 s nos mapas grandes. É a pintura das linhas do chão (`pintarLinhas`). Seria a próxima.

## O jogador recebe o mesmo?

- O recorte rápido, sozinho, foi comparado com o antigo em 1.440 vistas dos 5 mapas: todas iguais. No contorno, 635 de 635 formas sorteadas iguais.
- A comparação entre a 0.6.38 e a 0.6.39 inteiras mostra diferenças, todas dos consertos de vazamento: o colega longe ou disfarçado sai da lista de quem é de quem, a Sala não diz mais que o nome dela está escondido, e o desenho cortado não leva os pontos de fora.
- **Custo desse conserto:** quando um colega cruza a metade do raio de visão, a lista muda e o jogador recebe a tela inteira, e não só a diferença. Contagem em 140 passos, telas inteiras antes e depois: 86 e 68 no mapa de 240 paredes, 19 e 21 no de 152, 15 e 16 no de 442, 18 e 51 no de 124. Já era assim quando o colega entrava ou saía da vista. Os tempos acima incluem esse custo.
