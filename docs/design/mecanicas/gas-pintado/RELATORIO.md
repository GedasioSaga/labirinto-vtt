# Gás pintado (Perigo › Gás), 15/12/2026

Pedido do dono (PEDIDOS.md, 15/12 21:58): o botão Poça vira **Perigo**, com Poça e Gás; o gás é pintado a pincel e,
quando a ficha de um jogador entra nele, a Caixa do mestre pergunta o que acontece.

## Prints (1280 px, `e2e/task-jornada-gas.spec.ts` com `LAB_PRINTS`)

- `gas-01-mestre-pinta-com-o-perigo-1280.png`: o mestre com o menu do Perigo aberto (Poça, Gás), o painel do gás
  (Pintar/Apagar, pincel de 1 casa, cor) e as 3 casas pintadas à direita da Lara.
- `gas-02-caixa-pergunta-1280.png`: a Lara entrou no gás; a Caixa pergunta com "Dano 2", "Envenenado" e "Nada"
  (e o campo opcional para outro número de dano).
- `gas-03-bia-ve-o-gas-1280.png`: a tela da Bia com o gás que ela conhece.

Os prints do mestre saem com a página rolada uns 150 px para cima (a roda que põe o mapa a 100% rola a página
também, como na jornada das poças): o topo da Caixa fica fora do quadro no print, não no app.

## Medida (LAB_MEDIR=1, 1280 x 800, 3 s por tela)

108 casas de gás animado: mestre p95 16,8 ms e Bia p95 16,8 ms, sem tarefa longa (0 ms). A rotina de NPC não
estava ligada nessa medida.

## O que ficou de fora

- Apagar com o botão direito: o botão direito do editor é o menu de contexto. Apaga-se com Alt ou com o modo Apagar.
- O gás não entra no balanceador: ele não tira vida por turno; o mestre decide cada entrada.
- A condição oferecida é a da resposta do gás (Envenenado de fábrica); outra condição se escolhe no painel, por gás.
