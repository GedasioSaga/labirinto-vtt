# doRobo

Os pedaços do robô do treino (`lib/treino/robo.ts`), tirados dele na Fase 3 da arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`). O `robo.ts` continua sendo a porta: reexporta tudo o que exportava (quem chama não muda) e guarda as entradas de fora da vez (a reação pendente, o contra-ataque, a marca, as passivas, a `jogadaDoRobo`) e os motivos de pulo da técnica.

As camadas, de baixo para cima (cada uma só importa as de baixo; nenhuma importa o `robo.ts`):

- `tipos.ts`: a vista, o mapa, o andar, a jogada, o lutador, a `VezDoRobo` e o `GolpeCandidato`.
- `lutadores.ts`: quem está de pé, o mais ferido, o invocado que cai logo, quem pode ser alvo.
- `leituraDaTecnica.ts`: se dá para usar, o custo que derruba, o papel da técnica, o preparo da vez, as técnicas de apoio.
- `pedidos.ts`: o pedido à batalha (o selo da mira, as respostas que cabem, a fórmula que dá mais, a bala).
- `golpes.ts`: os golpes candidatos (Atacar e técnicas), o dano nos alvos e a ordem do mais forte.
- `apoio.ts`: cura, reviver, forma, ajuda, dissipar e comando.
- `liberacao.ts`: o preparo que libera o golpe e os golpes que sobem na frente.
- `mapa.ts`: salto, terreno, muralha, armadilha, o andar até o alvo e o do apoio.
- `queda.ts`: a resposta do robô a "Você caiu. Ativar X?" (a peça "De pé"; opção `queda`): tenta cada técnica da pergunta e por fim "Cair". Só espera quem segue na ordem (`perguntasDaQueda`).
- `vez.ts`: a leitura da carta (`lerACarta`) e a lista do que tentar na vez (`vezDoRobo`).

Os testes continuam ao lado do `robo.ts` (`robo*.test.ts`, `lutaAutomatica*.test.ts`, `cemLutas.test.ts`). O robô não olha id aleatório para decidir: a mesma semente dá a mesma luta. Mudança aqui muda o balanceador e o duelo do Lobby (o `doDuelo/recalculo.ts` lê o dano do robô).
