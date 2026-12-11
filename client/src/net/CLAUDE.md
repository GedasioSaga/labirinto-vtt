# client/src/net: a rede do lado do mestre

## O que mora aqui
- `hostSession.ts`: monta a sessão (`createHostSession`, um closure só; abaixo de 1.000 linhas desde 11/12). Guarda os `let` (contadores e escolhas), chama os `criar*NaSessao` de `sessao/` na ordem certa e monta o objeto `api` com os `...metodosDo*`.
  - Recebe cada mensagem já validada e devolve as respostas e a vista de cada jogador. O roteador (`routeMessage`) mora em `sessao/rotaNaSessao.ts`: mensagem nova do jogador ganha um `case` lá e o tratador entra no contexto dele.
  - É puro: só importa `lib/`, `types/` e os tipos de `minigames/`, `puzzles/` e `documentos/`. Não importa React, Pixi, store nem Tauri.
  - Reexporta tudo o que sai para `sessao/`: quem importa de `./hostSession` não muda.
- `sessao/`: os pedaços que saíram do `hostSession.ts` (Fase 3). Mesmas regras de import do `hostSession.ts`.
  - `mundoDaSessao.ts`: `HostScene`, `HostWorld`, `singleSceneWorld`, `sceneKey`, `toWorld` e as contas pequenas sobre cenas.
  - `tiposDosPedidos.ts`: os pedidos que esperam o mestre (`DoorRequest`, `TravelRequest`...) e as mudanças a aplicar (`AppliedMove`, `AppliedTransfer`...).
  - `resultadoDaSessao.ts`: `HostResult`, `PlayerInfo` e o que o mestre lê dos jogadores.
  - `limitesDaSessao.ts`: os tetos e os intervalos mínimos (`*_MIN_INTERVAL_MS`, `VISION_RADIUS_*`).
  - `registrosDaSessao.ts`: o que só o host guarda (`PlayerRecord`, `PendingTravel`, `PendingDoor`...).
  - `utilidadesDaSessao.ts`: contas sem estado (`normalizeName`, `pistaDaFala`, `roomLeavesMark`...).
  - `minijogosNaSessao.ts`: `criarMinijogosNaSessao(ctx)`, o pedido e as jogadas de dança, fogo, bolha, alavanca, pesca, jogo de mesa e tiro, e os métodos de convite do mestre (`metodosDosConvites`, `metodosDoTiro`, espalhados no objeto da sessão).
  - `puzzlesNaSessao.ts`: `criarPuzzlesNaSessao(ctx)`, o `objeto.*`, o `puzzle.*` (fechadura, estátua) e o `documento.*` do jogador, mais o `puzzlesAoVivo` do mestre (`metodosDosPuzzles`).
  - `correioEChatNaSessao.ts`: `criarCorreioEChatNaSessao(ctx)`, a carta entre jogadores (`letter.*`, e `deliverLetter`/`interceptLetter` do mestre em `metodosDoCorreio`), o chat da cena e o geral, e o chat do mestre (`masterChat*`).
  - `pistasEMapasNaSessao.ts`: `criarPistasEMapasNaSessao(ctx)`, o `clue.*`, o `view.switch`, o `map.share` (com o `giveMap`) e o `route.show`. Nasce depois do correio (lê o `chatSceneUpdate`); o `rev += 1` entra como `avancarRev`.
  - `chegadasNaSessao.ts`: `criarChegadasNaSessao(ctx)`, o que vai junto na passagem (`carriedAlong`, a comitiva `withEntourage`, `loanedFollowers`), o `transferResult`, a resposta do mestre ao pino (`pin.answer`), o Volto já (`away`), a marca no lugar e a espiada pelo pino (`pin.peek.request`).
  - `viagensNaSessao.ts`: `criarViagensNaSessao(ctx)`, o pedido de passagem (`validTravel`, `handleTravelRequest`, as fichas escolhidas) e a chamada da cabine. Nasce depois das chegadas (usa o `transferResult`).
  - `personagensNaSessao.ts`: `criarPersonagensNaSessao(ctx)`, a ficha de personagem do jogador (`personagem.criar|editar|ajustar|imagem`), o `livro.pedir`, as listas por jogador (`personagensUpdate`, `criadasUpdate`) e as mensagens da batalha (`handleBatalha`, a mira, a DBT). O `broadcastsFeitos` entra como `lerBroadcastsFeitos`.
  - `trocasNaSessao.ts`: `criarTrocasNaSessao(ctx)`, dar item e moedas (`item.give`, `coins.give`), a troca entre jogadores (`trade.*`, `forgetTradesOf`), a mochila (`mochila.*`) e o dar/pagar a um NPC (`troca.*`, `conferirTrocaComNpc`).
  - `fichaNaSessao.ts`: `criarFichaNaSessao(ctx)`, o que o jogador muda na própria ficha: `token.piso`, `vehicle.board|leave`, `token.edit`, `token.aura`, `item.acender`, `item.usar`.
  - `portasEPinosNaSessao.ts`: `criarPortasEPinosNaSessao(ctx)`, a porta do jogador (`door.toggle|use_key|bar|request`, `doorSeenBy`, `doorAnswer`), a barra do pino, o esconder-se e o pino de pegar, comprar e a alavanca. Também `esperaDaJanela`, `darDevagar` e `backgroundSceneName`, que as trocas usam.
  - `sinaisNaSessao.ts`: `criarSinaisNaSessao(ctx)`, o `signal` (e o eco aos colegas), o `door.peek`, o `dice.roll`, o destino marcado (`destinationUpdateFor`), o laser do jogador (o contador `laserGestureCount` mora aqui), a medida mandada ao mestre e o `point.action`. O `laserColorOf` sai daqui para as pistas.
  - `movimentoNaSessao.ts`: `criarMovimentoNaSessao(ctx)`, o `token.move` (caminhada pelo conhecido, paredes do esbarrão, veículo dirigido), quem fica para trás no pedido de passagem, `dropPendingTravel`, `dropFrozenTravels` e o desistir (`pin.travel.cancel`).
  - `entradaNaSessao.ts`: `criarEntradaNaSessao(ctx)`, a chegada do jogador: os assentos (`seatOptionsFor`, `seat.claim`), o `join` com nome e com conta (`handleAccountJoin`), o `entryOutbound`, as anotações guardadas (`my.notes.set`), o `forgetPlayer`, o `mergeInto` e a herança de memória. Nasce por último, logo antes do `routeMessage` (usa `forgetTravelsOf` e `puzzleNaVolta`). `ownershipRev`, `viewEpoch` e `waitsEndedInViews` são `let`: entram como funções (`avancar*`, `lerWaitsEndedInViews`, `zerarWaitsEndedInViews`).
  - `memoriaNaSessao.ts`: `criarMemoriaNaSessao(ctx)`, a memória por cena de cada jogador (`existingMemory`, `memoryFor`, `giftMemoryFor`, `nextPlaceId`) e de cada ficha (`recordTokenMemories`, `inheritFromTokens`), e o que se esquece (`esquecerForaDoChao`, `esquecerSalasQueAbriram`). Nasce no lugar antigo; o `ownsTokenIn` entra por uma seta.
  - `recorteNaSessao.ts`: `criarRecorteNaSessao(ctx)`, a vista de cada jogador: `snapshotFor` (com `barrasDoMapa`, `formasDoMapa`, `pastilhasDoMapa`, `aurasDoMapa`), `seedSentView`, `viewIfChanged` (o patch contra a última tela), `resendView` e `forgetSentView`. Nasce no lugar antigo, antes de todos; o que ele lê e só é declarado depois (`settleWait`, `fichasDoPersonagem`, `ocupadasPorOutros`...) entra por uma seta. `memorySeq`, `rev`, `ownershipRev` e `cegosDoMundo` entram como `ler*`/`definir*`.
  - `estadoNaSessao.ts`: `criarEstadoNaSessao(ctx)`, tudo o que a sessão guarda (os Maps e Sets por jogador e por conexão, os pedidos no ar, os limites de ritmo, o chat restaurado, os assentos, as telas mandadas e os motores dos minijogos e da batalha). Nasce primeiro, logo depois dos `let` (contadores e escolhas), que ficam no `hostSession.ts`. Map novo por jogador ou por conexão entra aqui, com `porJogador.registrar`/`porConexao.registrar`.
  - `rotaNaSessao.ts`: `criarRotaNaSessao(ctx)`, o `routeMessage` (o switch pelo `msg.type`). O contexto lista os tratadores; nasce logo depois da entrada, antes dos métodos do mestre.
  - As contas auxiliares do closure (molde `criar*NaSessao`, nascem no lugar antigo; o que vem depois entra por uma seta):
    - `fichasRaiosETrancasNaSessao.ts`: o raio de visão (`radiusFor`, `radiusIn`, `tokenRadiusIn`, o período), a posse e o empréstimo (`loansFor`, `giveToken`, `expireDue`), os ferrolhos e as barras (`trancasDe`) e quem vê cada pino (`audienceOf`, `jogadorVePino`). Nasce logo depois do estado.
    - `vistaECadernoNaSessao.ts`: em que cena o jogador está (`sceneFor`, `tellScene`), a vista que sai (`viewFor`, `floorsFor`), o caderno (notas, pistas, peças, cartas não lidas), a cena pausada e a planta revelada. Nasce depois da memória.
    - `esperasEMesaNaSessao.ts`: o encontro marcado (`settleWait`, `wait.set|clear`), o fim da dança, quem fica sem ficha, o teste secreto, o alarme, a tela da mesa (`tableView`, `handleTableJoin`) e os gatilhos e perigos de área. Nasce depois do recorte. Candidato a partir em dois (esperas e segredos; mesa e área).
    - `chamadasEPedidosNaSessao.ts`: os `findPending*`, a ação sobre a ficha (`token.action`), `companionsOf`, `forgetTravelsOf`, a chamada ao mestre (`call.raise|lower`), o `seat.claim` e o `refuseMalformed`.
  - Os métodos do mestre (o objeto `api`) saem em grupos `metodosDo*`, espalhados no objeto. Cada `criar*NaSessao` deles nasce logo antes do `const api`; o que chama outro método da sessão (`api.approveTravel`, `api.assignToken`) usa `lerApi()`.
    - `respostasDoMestreNaSessao.ts` (`metodosDasRespostas`): os assentos (`seatOptionsUpdates`, `approveSeatClaim`), o item pedido, o pedido ao NPC e a entrega, a compra, a troca, a chamada, a ação no ponto, o dado do mestre, o `masterChat*`, o encontro marcado (`expireWaits`) e a ação sobre a ficha.
    - `passagensDoMestreNaSessao.ts` (`metodosDasPassagens`): aprovar e recusar a viagem (e a viagem junto), a porta pedida, a disputa da barra, o esconder-se, `sendPlayer`, `returnPlayer`, `bringToken` e a caravana.
    - `jogadoresDoMestreNaSessao.ts` (`metodosDosJogadores`): dar e tirar a ficha, o empréstimo, a conexão que caiu (`sendFailed`, `disconnect`), o `kick`, a volta, dispensar e passar o jogador, `closeRoom`, o raio e o fator da visão e o que se guarda da mesa (`saved*`).
    - `revelacoesDoMestreNaSessao.ts` (`metodosDasRevelacoes`): quem vê cada pino, a pista do pino, o cenário lido e a fala dita, o segredo revelado, a planta, a vista do grupo, os mapas dados e a poda dos ferrolhos.
    - `difusaoNaSessao.ts` (`metodosDaDifusao`): o `broadcast` (a vista de cada jogador depois de uma mudança no mapa), o `listPlayers` e o `partyUpdates`. `broadcastsFeitos`, `rev` e `waitsEndedInViews` entram como `avancar*`, `lerWaitsEndedInViews` e `zerarWaitsEndedInViews`.
    - `avisosDoMestreNaSessao.ts` (`metodosDosAvisos`): a cena da mesa, a cena pausada, o laser do mestre, a nota da cena e a do jogador, o alarme, o barulho, o teste secreto, o abalo e o `tokenVisionRadii`. `tableSceneChoice` e `alarm` entram como `ler*`/`definir*`.
  - Sinais, movimento, portas, trocas e ficha nascem nessa ordem, depois do correio e dos personagens (usam `masterChatSend`, `fichasDoPersonagem` e `autoriaDosItens`).
  - **O molde do corte do closure:** `criar<Assunto>NaSessao(ctx: Contexto<Assunto>)`. O contexto lista o que o trecho lê do closure, com o tipo escrito; `createHostSession` chama no lugar onde o trecho estava e desestrutura o que o resto usa. Variável `let` do closure não entra por valor: passe uma função que lê.
- `hostBridge.ts` ⚠ (`createHostBridge`, 3.937 linhas em 11/12, era 5.933): a costura. Fala com o Rust (`invoke('net_send' | 'net_start_room' | 'net_kick'...)`, `listen('net:message')`), com as stores e com os toasts. Reexporta tudo o que sai para `ponte/`: quem importa de `./hostBridge` não muda.
- `ponte/`: os pedaços que saíram do `hostBridge.ts` (Fase 3). Podem importar `stores/` como o `hostBridge.ts`; não importam o `hostBridge.ts` (ele é quem importa deles).
  - `tiposDaPonte.ts`: `HostBridgeDeps` (o que a ponte recebe), `HostBridge` (o que devolve), `StartOptions`, `RoomInfo`, `TunnelState`, `InvokeFn`, `ListenFn`.
  - `textosDaPonte.ts`: as linhas da Caixa e dos avisos (`doorRequestLine`, `tradeUpdateLine`, `accountJoinText`, `dropText`, `linhasDoDesfechoDaDanca`...). Sem estado.
  - `limitesDaPonte.ts`: os tempos e tetos (`*_TOAST_MS`, `HOST_STALE_AFTER_MS`, `LIVENESS_SWEEP_MS`, `DROP_ANNOUNCE_DELAY_MS`, `KICK_ON_JOIN_ERROR`...).
  - `leitoresDaPonte.ts`: o que se lê do Rust e do `join` (`parseClientId`, `parseRoomInfo`, `parseTunnelEvent`, `accountCredentialOf`, `entrouNaSala`).
  - O molde do corte do closure é o mesmo do `sessao/`: `criar<Assunto>NaPonte(ctx)`, chamado no lugar antigo, com o `let session` entrando como `lerSessao` e o que nasce depois (`dispatch`, `broadcastNow`) por uma seta.
    - `minijogosNaPonte.ts`: os painéis de dança, pesca, fogo, bolha, tiro, jogos de mesa e alavanca (cada aviso só quando mudou; cada comando despacha e relê), o desfecho da dança e da alavanca, os `last*Key` e o relógio da alavanca (`pararRepasseDaAlavanca`). `SEM_JOGOS_DE_MESA` mora aqui.
    - `desafiosNaPonte.ts`: o baú aberto, o puzzle e o documento lido no mapa do mestre (grava, manda a vista, avisa com "Ver").
    - `sonsAoVivoNaPonte.ts`: os sons ao vivo (loops, efeitos, pré-carga, mídias liberadas, teto do `som.falhou`), o registro da aba Sons (`abrirSalaDosSons`) e o `limparSons` (que também solta o registro da cutscene, por `soltarRegistroDaCutscene`).
    - `cutsceneEmVideoNaPonte.ts`: a exibição do vídeo (uma por vez), o `preparar` a cada tela, a largada sem prazo e o painel (`cutscenesStore`).
    - `gravacoesNaPonte.ts`: o explorado e as notas gravados com atraso (`schedule*`/`flush*`, com os timers pendentes) e o arquivo da mesa (`saveTableNow`). A sala de agora entra como `lerSalaAtual`.
  - Ficam no `hostBridge.ts` por ora: `telasDaMesa`, a largada combinada e o aquecimento da abertura (o `anunciarBatalha` mexe no estado deles), o túnel, o laser, os pedidos do mestre (`ask*`/`answer*`), o `concludeMessage`, o `openRoom` e o objeto devolvido.
  - Testes: `hostBridge.textos.test.ts` (as linhas), `hostBridge.paineisDosMinijogos.test.ts` (fogo, bolha, alavanca, tiro, sala fechada) e `ponte/desafiosNaPonte.test.ts` (o documento).
- `protocol.ts` ⚠ (4.278 linhas): os tipos `PlayerMessage` e `HostMessage`, os limites (`PLAYER_MESSAGE_MAX_BYTES`...), `PROTOCOL_VERSION` e `parsePlayerMessage` (`:3906`).
- Um par por assunto: `<assunto>NoHost.ts` (o lado do host) + `protocoloDo<assunto>.ts` (as mensagens). Exemplos: `batalhaNoHost.ts` + `protocoloDaBatalha.ts`, `dancaNoHost.ts` + `protocoloDaDanca.ts`, `puzzleNoHost.ts` + `protocoloDoPuzzle.ts`. **Esse é o molde para tudo que sair do `hostSession.ts`.**
- `viewPatch.ts`: o patch da vista (`view.patch`) contra o último `snapshot`.
- `nuvem/` (o sincronizador com o Lobby) e `visaoDeTeste/` (a ponte da Visão de jogador).

## O que NÃO mora aqui
- Tela React e desenho Pixi. Esses ficam em `components/` e `pixi/`.
- Estado do editor. Ele fica em `stores/`. Hoje leem store `hostBridge.ts` (e, de `ponte/`, `desafiosNaPonte.ts` e `cutsceneEmVideoNaPonte.ts`), `playerChanges.ts`, `pinPassageFromRequest.ts` e os avisos (`avisoDeChegada`, `avisosDaPonte`, `chamadoDeFundo`). `hostSession.ts` e os `*NoHost.ts` não leem.
- Regra do jogo que o jogador também calcula (alcance, passageiro, ajudante, congelado). Ela mora em `client/src/regras/`.

## Imports
- `hostSession.ts` e os `*NoHost.ts`: importam `lib/`, `types/`, `regras/` e os tipos dos jogos. Nunca `stores/`, `pixi/`, `components/`, React nem `@tauri-apps`.
- `hostBridge.ts` pode importar `stores/` e `@tauri-apps`. Além dele, só `nuvem/` importa `@tauri-apps`.
- Quem importa `net/`: o `App.tsx`, as stores (os tipos de `hostSession`) e o `player/` (os protocolos).
- Tela não deve importar rede direto (muro da guarda). Hoje 49 arquivos de `components/` importam `net/`. Essa é a linha de base: não aumente.

## Plano de corte (Fase 3, item 4)
1. Minijogos primeiro. **Feito (11/12):** os tipos do topo e os minijogos saíram para `sessao/`.
   - O ciclo de minijogo comum (no lugar das 6 cópias do convite) ainda não entrou: o corte só moveu, sem mudar comportamento.
2. Depois, um arquivo por assunto: puzzles, objeto e documento; portas e ferrolho; ficha e mochila; viagem; chat e pistas; assentos; batalha. **Feito (11/12):** o `hostSession.ts` ficou abaixo de 1.000 linhas (estado, contas auxiliares, rota e métodos do mestre em `sessao/`).
3. `hostBridge.ts` e `protocol.ts` ficam para o item 5. Os validadores de mensagem vão para um lugar só (Fase 2).
   - `hostBridge.ts`, rodada 1 (11/12): de 5.933 para 3.937 linhas (tipos, textos, limites, leitores, minijogos, desafios, sons, vídeo e gravações em `ponte/`). Próximos blocos: os pedidos do mestre (`ask*`/`answer*`, um arquivo por assunto: passagem, porta, item e loja, troca, chamadas), o `concludeMessage` e o objeto devolvido em grupos `metodosDa*`.

O passo a passo de cada pedaço:
1. Teste de caracterização da área.
2. Mover sem mudar o comportamento.
3. Rodar o teste da área, o `tsc` e o teste da campanha.
4. `git commit -- <caminhos>`.

## Como testar a área
- Há cerca de 360 arquivos de teste aqui. Os maiores grupos:
  - `hostSession.<assunto>.test.ts` (193);
  - `hostBridge.<assunto>.test.ts` (83);
  - `protocol*.test.ts` (16).
- Um assunto: `cd client; npx vitest run src/net/hostSession.chat.test.ts`.
- O vitest filtra por trecho do caminho: `npx vitest run src/net/hostSession.` roda os 193 arquivos (é pesado, uma suíte por vez na máquina).
- Mestre e jogador juntos (e2e): os 68 specs que usam `e2e/helpers/lanDeMentira.ts`. Exemplos: `comigo-bala-criada-pela-lan.spec.ts` e `alcance-no-site-ao-andar.spec.ts`.
- Rust da sala: `desktop/src-tauri/tests/net_server.rs`.

## Pegadinhas reais (auditoria de 10/12/2026)
- **Regra que o jogador também calcula: um lugar só, `client/src/regras/`** (o `CLAUDE.md` de lá diz quem chama cada uma). Importe de lá; não copie a conta para cá.
  - alcance até o pino: `alcancaPino` (`regras/alcance.ts`);
  - congelado: `estaCongelada` (`regras/congelado.ts`; `lib/congelar.ts` reexporta);
  - quem vai à frente com ajudante contratado: `quemPodeIrAFrente` (`regras/ajudante.ts`), com os empréstimos de `loansFor` injetados;
  - passageiro que não dirige: `vaiABordoSemDirigir(marcaABordo(map, id))` (`regras/veiculo.ts`). O texto do motivo da recusa segue diferente do cartão do jogador (decisão do dono).
  - Sobra uma cópia do passageiro no pedido de andar: a recusa `a_bordo` do `token.move` em `hostSession.ts` lê `vehicleCarrying` + `driverOf` direto.
- **`filterMapForPlayer`** (`lib/fogFilter.ts:2724`) é chamada 34 vezes aqui, com até 14 argumentos posicionais opcionais. Cada chamada passa um pedaço diferente: umas sem `loansFor`, outras sem `seenRooms` ou `secretReveals`. Campo novo na vista tem de entrar em todas as chamadas certas, senão a vista muda conforme a mensagem.
- **Validação de tudo ou nada (só no pedido do jogador).** `parsePlayerMessage` devolve `null` e descarta o pedido inteiro por um campo ruim. O leitor do jogador já é tolerante (ver `player/CLAUDE.md`).
- **Rota protegida (Fase 2, 11/12/2026).** `createHostSession().handleMessage` roda `routeMessage`, a mochila, a troca e o `joinWithAccount` por `rodarRotaProtegida` (`lib/fio/rotaProtegida.ts`): rota que lança vira `console.warn` e a resposta vazia. Sem rollback: o que a rota já mudou antes de lançar fica mudado.
- **Validadores do fio num lugar só: `lib/fio/validar.ts`** (`isRecord`, `ehNumeroFinito`, `ehTextoAte`, `ehListaDeTextos`, `lerObjetoDoFio`). `net/` não tem mais cópia; `protocol.ts` e os `protocoloDaBatalha*.ts` importam por apelido (`isFiniteNumber`, `isBoundedString`, `textoAte`). Não crie outra cópia. Fora de `net/` e `player/` sobram 68 (Fase 2, depois).
- **Campo opcional novo no que o jogador lê:** use `leitorTolerante` (`lib/fio/leitorTolerante.ts`): torto sai sozinho com aviso, o resto do pacote vale.
  - Já seguem a regra (11/12): o recorte e os efeitos da batalha (`protocoloDaBatalha.ts`) e os leitores do mestre de `protocoloDoFogo`, `Documento`, `Objeto`, `Tiro`, `JogoDeMesa`, `Puzzle` (por sub-vista; o campo torto dentro de uma sub-vista ainda tira a sub-vista inteira) e `visaoDeTeste/protocoloDoCanal` (pedidos). Os `parse*PlayerMessage` seguem tudo ou nada.
- **Leitura**: o `hostSession.ts` não cabe numa leitura. Use `rg -n` e depois leia com `offset`/`limit`.
