# Gás pintado (Perigo › Gás), 15/12/2026

Pedido do dono (PEDIDOS.md, 15/12 21:58): o botão Poça vira **Perigo**, com Poça e Gás; o gás é pintado a pincel e,
quando a ficha de um jogador entra nele ou o atravessa, a Caixa do mestre pergunta o que acontece.

## Prints (1280 px, `e2e/task-jornada-gas.spec.ts` com `LAB_PRINTS`)

- `gas-01-mestre-pinta-com-o-perigo-1280.png`: o mestre com o menu do Perigo aberto (Poça, Gás), o painel do gás
  (Pintar/Apagar, pincel de 1 casa, cor) e as 3 casas pintadas à direita da Lara.
- `gas-02-caixa-pergunta-1280.png`: a Lara entrou no gás; a Caixa pergunta com "Dano 2", "Envenenado" e "Nada"
  (e o campo opcional para outro número de dano).
- `gas-03-bia-ve-o-gas-1280.png`: a tela da Bia com o gás que ela conhece.

- `gas-04-painel-com-a-resposta-pronta-1280.png`: o painel com a resposta pronta ligada e o "Tirar todo o gás da cena".

Volta 2 (15/12): antes de cada print a rolagem da página volta ao topo (a roda que põe o mapa a 100% rolava a página).
Sem resposta pronta, os três botões da Caixa têm o mesmo peso; com ela ligada, o escolhido vem aceso.

## Medida (LAB_MEDIR=1, 1280 x 800, 3 s por tela, ROTINA DE NPC LIGADA: pátio com 24 figurantes e um guarda)

- Sem gás: mestre p95 16,8 ms (tarefa longa máx 80 ms), Bia p95 16,8 ms (0 ms).
- Com 108 casas de gás animado: mestre p95 16,8 ms (tarefa longa máx 59 ms), Bia p95 16,8 ms (0 ms).

O gás não acrescenta nada mensurável; a tarefa longa do mestre existe sem gás e fica abaixo de 200 ms.

## O que ficou de fora

- Apagar com o botão direito: o botão direito do editor é o menu de contexto. Apaga-se com Alt ou com o modo Apagar.
- O gás não entra no balanceador: ele não tira vida por turno; o mestre decide cada entrada.
- Monstro e NPC que entram no gás não geram pergunta (decisão do Claude, 15/12): o pedido fala da ficha de jogador, e
  NPC e monstro andam pela mão do mestre ou pela rotina; perguntar a cada passo deles encheria a Caixa de perguntas
  sobre o que o próprio mestre fez.
- A borda esfumada do gás (15 a 25% da casa) não entrou na volta 2: pede uma máscara por gás no shader; fica
  para a volta 3.
- A condição oferecida é a da resposta do gás (Envenenado de fábrica); outra condição se escolhe no painel, por gás.
