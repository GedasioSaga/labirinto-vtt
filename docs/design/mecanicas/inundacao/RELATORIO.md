# A sala que inunda (6a): prova de 15/12/2026

Spec: `client/e2e/task-jornada-inundacao.spec.ts` (roda com `PROVA_INUNDACAO=1`). A jornada usa só gestos. O mestre clica na sala, clica em "Água sobe", leva o tempo a 10 s pelo teclado (Home) e clica em Começar. A store do mestre só é lida.

## O que se vê

- `01-mestre-painel-agua-subindo.png`: o mestre aos 2,8 s, com o bloco "Água sobe" no painel da Sala (status "Subindo: 28%, falta 8 s.", medidor, os três deslizantes e Começar, Pausar e Esvaziar). A frente anda a partir do meio da sala.
- `02-jogadora-ve-a-agua-subir.png`: a jogadora no mesmo instante, com a água na sala que ela conhece.
- `03-jogadora-barrada-pela-agua.png`: acima de 80%, a jogadora arrasta a Lara para dentro da sala. O passo é recusado ("A água barra a passagem") e a ficha fica fora.
- `folha-de-contato.png`: 16 quadros da tela da jogadora, um a cada 0,7 s, com o tempo embaixo de cada um. A frente se espalha até o nível 40, depois cobre a sala, e o fundo escurece com o nível.
- `04-jogadora-patio-inundando-com-a-rotina.png`: o pátio inundando na mesa da rotina (80 pessoas, 30 fichas com vida).

## Desempenho com a rotina ligada (1920x1080, 8 s)

| Medida | Mestre p95 | Jogadora p95 | Tarefa mais longa |
| --- | --- | --- | --- |
| Com a água subindo (`medida-p95.json`) | 16,9 ms | 16,8 ms | 80 ms / 0 ms |
| Com a água subindo, 1ª rodada | 33,1 ms | 16,8 ms | 126 ms / 153 ms |
| Sem água, a base (`medida-p95-sem-agua.json`) | 33,2 ms | 16,9 ms | 133 ms / 0 ms |

O p95 do mestre alterna entre um quadro (16,9 ms) e dois quadros (33 ms) com ou sem água. A água não é o que muda esse número. Nenhuma tarefa passou de 200 ms.

## Fora desta entrega

- O "anda devagar" (`limiarLento`) é lido e gravado, mas não tem efeito. Ainda não existe passo dobrado no `moveValidation`.
- Não foram feitos o "Transbordar" nem a entrada pela porta. A água nasce no ralo, se houver um, ou no meio da sala. Também não há gesto para pôr o ralo.
- O lago não acompanha a sala quando ela é movida.
- Na folha, os quadros de 0,7 s e 1,4 s ainda estão secos na tela da jogadora, e a água aparece aos 2,1 s. A causa não foi investigada: pode ser a compilação do shader na primeira água ou o atraso do pacote.
