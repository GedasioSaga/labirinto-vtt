# client/src/components/interior: a ficha Interior da sala

## O que mora aqui
A tela de mobiliar uma sala e de dividir a casa em cômodos. A regra é toda de `regras/interior/` (pura); esta pasta só
desenha, pergunta e chama a store (`stores/mapa/fatiaDoInterior.ts`). Ligada por uma linha no `RoomControls.tsx`
(`<InteriorDaSala key={salaId} salaId={salaId} />`, ficha "Interior").

- Não importa `net/` (muro `tela-sem-rede`). Nada daqui vai à jogadora.
- Todo texto mora em `rotulosDoInterior.ts` (mobiliar) e `rotulosDaPlanta.ts` (a planta da casa). A frase do tipo de
  casa só promete o que toda planta dele tem: confira em 10 casas antes de mudar (24/12/2026). Nada de "treemap",
  "grafo" nem "estratégia" na tela.
- O estilo é `interior.css`: só tokens de `theme.ts`/`main.css` (o `color-mix` com eles vale).

## Mobiliar (Cidade viva parte 4)
- `InteriorDaSala.tsx`: a ficha fechada (dica, "Mobiliar" e, na casa grande, "Dividir em cômodos").
- `EscolhaDoInterior.tsx`: Época, Riqueza, os modelos, as versões (`VersoesDoModelo.tsx`, `versoesDaSala.ts`), os
  ajustes (`AjustesDoArranjo.tsx`, `escolhaLembrada.ts`; "Coisas em cima dos móveis", a chave e "até quantas", é
  `ajustes.acabamento`, e a regra dela mora em `regras/interior/acabamento/`; a tela é `CoisasEmCimaDosMoveis.tsx`, a mesma no Mobiliar e na planta), "Meus arranjos" (`MeusArranjos.tsx`, `GuardarArranjo.tsx`),
  o aviso do que ficou (`AvisoDosCitados.tsx`) e "Mobiliar a casa" na sala com sub-salas (`MobiliarVarios.tsx`).
  O nome da sala escolhe a versão do Hospital (`comAVersaoDoNome`), no cartão, em "Mobiliar a casa" e nos cômodos achados; a
  versão clicada à mão vence. Pedido novo de mobiliar leva o nome junto. Prova: `versaoPeloNome.test.tsx`.
  O cartão "Casa inteira" saiu da lista em 18/12/2026 (P7a): a casa grande se divide pela planta.
- As miniaturas: `desenhoDaMiniatura.ts` (o `mobiliarSala` simulado, sem store) e `MiniaturaDoArranjo.tsx` (SVG no
  `viewBox` da sala), uma por quadro ocioso em `useMiniaturas.ts` (que exporta `quandoOcioso` e `cancelar`).

## A planta da casa (Cidade viva parte 5, P7a, 18/12/2026)
Plano: `docs/planos/cidade-viva/PARTE-5-PLANTA.md` (§6 e a volta 3 do conselho no topo).
- `plantasDaCasa.ts` (cola pura): `casaDaPlanta` (a casa SEM a planta, pela `casaSemAPlanta` da store, e a grade dela
  por `gradeDaSala` com as opções padrão: a store refaz essa grade ao pôr a planta, e uma grade diferente desencontra
  os índices das casas sem aviso), `botaoDaPlanta` e `motivoDaCasa` (o motivo do botão desligado, uma lista só, a do
  plano: sub-salas, não retangular, sem porta da rua, pequena demais; mais "paredes por dentro", só do P7a),
  `paredesNoTopo` (a planta ainda é o último passo do Ctrl+Z), `novaChaveDaPlanta` e `assinaturaDaCasa`.
- `geracaoDasPlantas.ts` + `plantas.worker.ts`: o `gerarPlantas` roda num Web Worker (meio a um segundo e meio na
  31x15; o alvo do plano era 15 ms). O pedido e a resposta são conferidos de `unknown` (`pedidoDoFio`, `respostaDoFio`).
  Sem `Worker` (teste) ou com o worker caído, a mesma geração roda num quadro ocioso da tela.
- O worker das plantas fica aberto enquanto a tela das plantas está aberta (24/12/2026): um novo a cada "Mais plantas" lia o gerador de novo e começava frio. Só o pedido ainda em curso, ao ser trocado, fecha o worker.
- `usePlantasDaCasa.ts`: o conjunto pela assinatura da casa sem a planta, a escolha e a vez (pôr ou tirar a planta não
  - NADA NO CLIQUE (24/12/2026): os móveis das plantas saem em fatias de 12 ms por quadro ocioso (`FATIA_MS`; a regra respira a cada passo de cada tentativa, `EmFatias`). `adiantar(i)` passa a planta clicada à frente (o cartão diz "Pondo a planta N no mapa…") e `mobiliarEmFatias` faz o mesmo para "Outros móveis" ("Arrumando…"). "Mais plantas" fica desligado com "Fazendo plantas…" enquanto o worker gera. Mudou o que o clique faz: meça a tarefa longa de novo, na casa de 40x25.
  gera de novo); o chão, as paredes e as portas na hora (`tracadoDaPlanta`) e os móveis um por quadro ocioso
  (`desenhoDaPlanta`: `aplicarPlanta` sobre a casa sem a planta, na mesma grade).
- `PlantaDaCasa.tsx`: Época, Riqueza, Tipo (os 5 de `TiposDeCasa.tsx`; o que não serve fica parado com o motivo), a grade "Planta 1".."Planta N" (uma por linha, na
  largura do trilho: em duas colunas a 31x15 não se lia) com a frase de cada uma e a lista dos cômodos, "Mais plantas", "Outros móveis" (mesmo passo do Ctrl+Z, pela chave da planta), a chave e a régua das coisas em cima (refazem os móveis da
  planta posta na mesma vez, no mesmo passo do Ctrl+Z; com o mapa já mexido depois da planta, só valem no próximo clique), "Voltar à planta anterior" (na
  primeira, "Voltar à casa vazia"; desligado com o porquê quando o passo da planta deixou de ser o último) e "Tirar a
  planta" (vale em qualquer dia; tira só o que a planta pôs; a dica dele é `lb-field__hint--fixa`, senão
  `lib/dicaDoPainel.ts` a vira balão escondido). O Ctrl+Z do teclado também conta: a planta cujas
  paredes saíram do mapa sai da pilha da tela. Gerador sem planta: a frase e "Tentar de novo" (a vez seguinte).
- `ParedesQueNaoFecham.tsx` (24/12/2026): o aviso e o botão "Fechar as paredes", só quando a casa já dividida tem parede de dentro que não chega na de fora (`temFresta`). Também avisa, sem botão, da parede na rua (`estadoDasParedes`) e da porta da rua em cima do fim de uma parede de dentro (`naPorta`). Aparece na ficha fechada e na planta aberta. Abrir o mapa nunca conserta sozinho.
- "Portão no muro do quintal" (24/12/2026, `portao` em `escolhaLembrada.ts`, ligado de fábrica): vale na miniatura e na planta posta, no mesmo passo do Ctrl+Z (`porPortaoDaPlanta`). Desligar tira também o portão que o mestre trancou.
- "Sala, cozinha e corredor de porta aberta" (24/12/2026, `portasAbertas` em `escolhaLembrada.ts`, ligada de fábrica): desligada, todas as portas de dentro nascem fechadas, na miniatura também. Mudar a chave refaz as portas da planta posta no mesmo passo do Ctrl+Z; "Fechar as portas de dentro" serve à casa de outro dia.
- PÔR A PLANTA SEM TRAVAR (24/12/2026): o clique no cartão, em "Outros móveis" e nas chaves passa por `pondo` (`PlantaDaCasa.tsx`): o cartão diz "Pondo no mapa…" (`PONDO_NO_CARTAO`, `aria-busy`, `data-pondo`), o segundo clique na mesma planta não faz nada, e a planta vai ao mapa num quadro ocioso, num passo só do Ctrl+Z. `MiniaturaDoArranjo` é `memo` e `usePlantasDaCasa.ts` (`useMesmoDesenho`) guarda a referência do desenho: prop nova nela tem de ser estável, senão as seis miniaturas se redesenham a cada clique.
- A miniatura da planta (`MiniaturaDoArranjo` com `tracado`, `data-modo="planta"`): o chão pelo uso (cinza o corredor
  e a entrada, azul quarto e banho, amarelo a sala, bege o resto; a régua da folha do P5), as paredes de dentro como
  linha (`path.lb-miniatura__paredes`, que a jornada lê) por cima do chão e por baixo dos móveis, a porta aberta
  laranja e a fechada vermelha, os móveis apagados. A legenda ganha "parede".

## Provas
- `e2e/interior-jornada.spec.ts` (mobiliar) e `e2e/planta-jornada.spec.ts` (a planta, só gestos: Dividir em
  cômodos, Planta 2, Planta 4, Ctrl+Z do teclado, Planta 4 de novo, Voltar à planta anterior, Mais plantas, Tirar a
  planta).
- Prints: `docs/design/cidade-viva/tela-interior-*.png` e `p7a-*.png` (os 3 da planta saem de
  `e2e/task-prints-planta-p7a.spec.ts` com `LAB_PRINTS=1`; sem a variável ele só confere que cabem).

## A casa com as paredes do dono (27/12/2026; pedido dele de 18/12)
- `ComodosDaCasa.tsx` + `useComodosDaCasa.ts`: "Mobiliar os cômodos". A miniatura numerada (`MiniaturaDosComodos.tsx`,
  `desenhoDosComodos.ts`), uma linha por cômodo com o que ele parece ser, o modelo trocável e o botão dele, e um botão
  para todos. A regra está em `regras/interior/planta/comodosAchados.ts` e `oQueParece.ts`; quem mobilia é o
  `mobiliarSala` de sempre, sobre uma Sala emprestada que nunca chega ao mapa.
- CADA CLIQUE É UM PASSO do Ctrl+Z, no botão de um cômodo ou no de todos: nada emenda. `filaDosComodos.ts` faz a conta num
  rascunho, um cômodo por quadro ocioso (`abrirObraDosComodos`, na store), e a casa inteira entra no mapa no fim. Gravar
  cômodo por cômodo partia o passo em dois quando o mestre selecionava outra coisa no meio. Parede, sala ou objeto que muda
  no meio para a conta: nada entra e a torrada avisa. Com a ficha fechada, ela termina. Os botões usam `aria-busy`.
- Somar ou Trocar vale em qualquer clique: mudou, o cômodo que tem móvel do dono volta a faltar. O cômodo que some com a chave
  da passagem deixa os móveis para o que ficou no lugar dele (`semComodo`), que os tira no clique.
- `InteriorDaSala.tsx`: com 2 cômodos ou mais separados por parede dele, o 1º botão abre `ComodosDaCasa`, o 2º é
  "Trocar a planta" e embaixo fica "Mobiliar como uma sala só", o Mobiliar de sempre: "Meus arranjos" e "Mobiliar todos os
  pisos" só existem nele. `RefazerAsParedes.tsx` pergunta antes, com a conta do que sai e a chave "Tirar também os móveis
  soltos" (desligada de fábrica); nada muda até o clique numa planta, e tudo sai no mesmo passo em que ela entra.
- `InteriorDasParedes.tsx` + `useCasaDeParedes.ts`: a mesma ficha na casa sem Sala nenhuma, na ficha da parede, da porta
  e da área (`livro/FichaDaParede.tsx`, `FichaDaPorta.tsx`, `FichaDaRegiao.tsx`). A parede que é de uma Sala não mostra.
  "Trocar a planta" ali fica parado: a planta precisa do contorno da ferramenta Sala.
- `casaDaPlanta(…, refazer)` da tela e `comAPlanta` da store partem da mesma `casaPorRefazer` (`stores/mapa/plantaNaCasa.ts`):
  o que sair a mais entra ali, senão a grade das duas se desencontra.
- A parede de dentro presa a um desenho não sai com a planta: o botão fica parado com o motivo `paredePresa`.
- Prova: `InteriorDaSala.comodos.test.tsx` (os passos do Ctrl+Z, Somar e Trocar, juntar cômodos, perguntar, cancelar, trocar, voltar).
