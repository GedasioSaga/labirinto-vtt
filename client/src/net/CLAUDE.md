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
  - `sinaisNaSessao.ts`: `criarSinaisNaSessao(ctx)`, o `signal` (e o eco aos colegas), o `door.peek`, o `dice.roll`, o destino marcado (`destinationUpdateFor`), o laser do jogador (o contador `laserGestureCount` mora aqui), a medida mandada ao mestre e o `point.action`. O `corParaColegas` (a cor ao lado do nome do jogador, na tela dos colegas) sai daqui para as pistas.
  - `movimentoNaSessao.ts`: `criarMovimentoNaSessao(ctx)`, o `token.move` (caminhada pelo conhecido, paredes do esbarrão, veículo dirigido), quem fica para trás no pedido de passagem, `dropPendingTravel`, `dropFrozenTravels` e o desistir (`pin.travel.cancel`).
  - `entradaNaSessao.ts`: `criarEntradaNaSessao(ctx)`, a chegada do jogador: os assentos (`seatOptionsFor`, `seat.claim`), o `join` com nome e com conta (`handleAccountJoin`), o `entryOutbound`, as anotações guardadas (`my.notes.set`), o `forgetPlayer`, o `mergeInto` e a herança de memória. Nasce por último, logo antes do `routeMessage` (usa `forgetTravelsOf` e `puzzleNaVolta`). `ownershipRev`, `viewEpoch` e `waitsEndedInViews` são `let`: entram como funções (`avancar*`, `lerWaitsEndedInViews`, `zerarWaitsEndedInViews`).
  - `memoriaNaSessao.ts`: `criarMemoriaNaSessao(ctx)`, a memória por cena de cada jogador (`existingMemory`, `memoryFor`, `giftMemoryFor`, `nextPlaceId`) e de cada ficha (`recordTokenMemories`, `inheritFromTokens`), e o que se esquece (`esquecerForaDoChao`, `esquecerSalasQueAbriram`). Nasce no lugar antigo; o `ownsTokenIn` entra por uma seta.
  - `plantaLembradaNaSessao.ts`: `criarPlantaLembradaNaSessao(ctx)`, a planta que a aba de outro andar mostra (`vistaDoAndar`): guarda a de uma memória que o recorte principal ainda não recortou (mesa retomada, mapa de papel) e a leva junto quando a memória troca de tamanho ou de dono (`levarPlanta`, `somarPlantas`). Nasce antes da memória.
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
- `hostBridge.ts` (`createHostBridge`, 876 linhas em 11/12, era 5.933): a costura. Fala com o Rust (`invoke('net_send' | 'net_start_room' | 'net_kick'...)`, `listen('net:message')`), com as stores e com os toasts, quase tudo pelos módulos de `ponte/`. Reexporta tudo o que sai para `ponte/`: quem importa de `./hostBridge` não muda.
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
    - `tunelELaserNaPonte.ts`: o link público (`setTunnel`, `onTunnel`, `runTunnel`, `resetTunnel`, com o estado e o `TUNNEL_IDLE`) e o laser do mestre em lotes (`sendLaser`, `resetLaser`). Devolve também os métodos prontos em `metodosDoTunelEDoLaser` (`startTunnel`, `stopTunnel`, `tunnel`, `laserMove`, `laserOff`). Nasce cedo: o `dispatch` entra por uma seta.
    - `paineisDoMestreNaPonte.ts`: os avisos aos painéis do mestre só quando mudou (`notifyPlayersIfChanged`, `sendPartyIfChanged`, `playerList`, `notifyPinAudiencesIfChanged`, `notifyPinCluesIfChanged`, `notifySecretRevealsIfChanged`, `notifySecretChecksIfChanged`), com os `last*Key` dentro. O `dispatch`, os `reconciliar*` e o `registrarNomesVistos` entram por uma seta.
    - `entradasEQuedasNaPonte.ts`: quem entrou (`announceJoin`, pela conta, pelo nome, as fichas postas a quem chegou sem), os nomes vistos (`registrarNomesVistos`), o assento retomado (`announceReclaim`) e as quedas juntadas num aviso (`scheduleDropAnnounce`, `announceReturn`, `resetDrops`, com a fila e o timer dentro). O `isTauri` entra pelo contexto: `ponte/` não importa `@tauri-apps`.
    - Os pedidos do jogador que esperam o mestre (`ask*`/`answer*`, uma linha na caixa "Pedidos" cada), um arquivo por assunto:
      - `itensETrocasNaPonte.ts`: o assento pedido, o item, o pedido ao NPC, a compra e a troca (`completeItems`, `showOpenTrade`, `announceTrade`).
      - `portasEEsconderijosNaPonte.ts`: a porta trancada, o esconder-se, a disputa da barra, a doação, o ferrolho, a porta aplicada e o nível da água.
      - `chamadasEAcoesNaPonte.ts`: o chamado, a ação no ponto, a ação sobre a ficha, a carta e a faxina deles (`pruneCallToasts`, `pruneActionToasts`).
      - `passagensNaPonte.ts`: o pedido de passagem (`askTravel`, `answerTravel`, o Volto já, a passagem trancada, o "Não, porque…"), o que vai junto (`applyTransferAlong`, `completeTransfer`) e o aviso da porta (`announceDoor`). Os motivos recentes entram como `lerTravelDenyRecents`; o `rememberDenyReason` fica no `hostBridge.ts` (escreve o `let`).
      - `voltasEAvisosNaPonte.ts`: a volta ("é ela?", `askReturn`, `restoreStoredOf`), a aba velha (`dropReplaced`), a espiada, a passagem desistida, a fechadura, a marca e a cabine.
    - `mensagensNaPonte.ts`: o `onMessage` (o `net:message`), a entrada com conta (`conferirCredencial`, `entrarComConta`, que relê a sessão depois de cada `await`) e o `concludeMessage`. O contexto é o maior: lista cada aviso que o resultado da sessão pode pedir.
    - Os métodos do mestre (o objeto devolvido) saem em grupos, espalhados com `...criarMetodos*NaPonte(ctx)`; cada um devolve `Pick<HostBridge, ...>`, que dá o tipo dos parâmetros:
      - `metodosDasRevelacoesNaPonte.ts`: o raio e o fator da visão, quem vê o pino, o cenário e a fala, o segredo, a planta, a memória, a vista do grupo e os mapas dados.
      - `metodosDasPassagensEAvisosNaPonte.ts`: mandar e trazer, desfazer a viagem, a volta, a caravana, o `answerTravel`, a nota da cena, o alarme, a cena da mesa, a pausa e a nota ao jogador.
      - `metodosDaMesaNaPonte.ts`: a entrega do NPC, a troca proposta, o dado, o chat do mestre, o barulho e o teste secreto.
      - `metodosDosMinijogosNaPonte.ts`: os comandos e as leituras dos minijogos e o abalo.
      - `metodosDasFichasNaPonte.ts`: dar, tirar e emprestar a ficha, o `kick`, guardar, dispensar e passar o jogador, a lista, as telas e quem vê cada ficha.
    - O que roda por baixo de tudo (rodada 3), na ordem em que nasce no `createHostBridge`:
      - `diarioDeViagensNaPonte.ts`: o diário de viagens da sala (`setTravelLog`, `moveAndLog`, `returnAlong`, `lerTravelLog`), com o diário e o contador dentro. A passagem, a faxina, os painéis, o envio e o broadcast entram por uma seta.
      - `chatSalvoNaPonte.ts`: a tela do chat do mestre (`notifyMasterChat`), a linha gravada no fim do canal (`persistChat`, `persistChatLine`, um aviso só por sala), a conversa guardada lida ao abrir (`loadSavedChat`) e o `zerarAvisoDoChat` da sala nova.
      - `saidaNaPonte.ts`: o `net_send` em ordem por conexão (gzip, mídias liberadas, a tela perdida que volta inteira) e o `dispatch` (espelho, miras no chão, painel Pistas), mais o `forgetScreen`. O `isTauri` entra pelo contexto.
      - `largadaNaPonte.ts`: quem é TV na sala (`telasDaMesa`), o `anunciarBatalha` (em `metodosDaLargada`), a largada combinada e o aquecimento pela intenção, com as largadas no ar e os avisados dentro. Entrega o `largadasEmCurso` à mensagem do jogador.
      - `caravanasEVigiasNaPonte.ts`: a caravana do mapa-mundi (`followCaravans`, `disembark`, a oferta "Desembarcar") e os olhos do guarda (`announceGuardSightings`, `esquecerVigiasVistos` ao fechar).
      - `difusaoNaPonte.ts`: o broadcast (`broadcastNow`, `scheduleBroadcast`, `cancelPendingBroadcast`, `lerPendingBroadcast`), as telas adiadas, os avisos de gatilho e de perigo, o encontro marcado (`onWaitsChanged`, `clearWaitTimer`) e o prazo do ajudante (`armLoanTimer`, `clearLoanTimer`).
      - `faxinaDosPedidosNaPonte.ts`: o `pruneTravelToasts`, que tira da Caixa o aviso de todo pedido que já não espera o mestre.
      - `vigiaDasConexoesNaPonte.ts`: a conexão que cai (`dropClient`, `onPeer`), a varredura dos mudos e o repasse do fogo (`ligarVarredura`, `stopLivenessSweep`), com os relógios dentro.
      - `aberturaDaSalaNaPonte.ts`: o `openRoom` (a sala do Rust, a sessão nova, os ouvintes `net:*` e das stores) e o `removeListeners`. A sessão, a sala de agora e o registro da cutscene entram como `definir*`.
  - Ficam no `hostBridge.ts` por ora: o estado (os `let session`, `currentRoom`, `pendingStart`, `travelDenyRecents`, `tirarRegistroDaCutscene` e os Maps de avisos), os ajudantes pequenos (`pushJoinToast`, `pruneWaitingJoinToasts`, `releaseCabine`, `heldTokenIds`, `sendThenKick`, `announceTable`, `rememberDenyReason`), as chamadas dos `criar*NaPonte` na ordem certa, o `start`, o `stop` e os `notify*Changed` do objeto devolvido.
  - Testes: `hostBridge.textos.test.ts` (as linhas), `hostBridge.paineisDosMinijogos.test.ts` (fogo, bolha, alavanca, tiro, sala fechada), `ponte/desafiosNaPonte.test.ts` (o documento) e os 84 `hostBridge.<assunto>.test.ts`, que passam pelo `createHostBridge` e prendem todos os módulos de `ponte/` (foram a caracterização das rodadas 2 e 3).
- `protocol.ts` (29 linhas desde 12/12, eram 4.268): só reexporta o que mora em `protocolo/`, em listas com nome. Quem importa de `./protocol` não muda.
  - **Export novo de `protocolo/` que alguém lê por `./protocol` entra também na lista de reexport do `protocol.ts`**, senão o `tsc` acusa no chamador.
- `protocolo/`: os pedaços que saíram do `protocol.ts` (Fase 3). Importam só `lib/`, `types/`, os `protocoloDo*.ts` de `net/` e uns aos outros; nunca `../protocol` (é ele quem reexporta deles). Sem ciclo de valor: os leitores importam dos tipos e dos limites, nunca o contrário.
  - `versaoDoProtocolo.ts`: `PROTOCOL_VERSION` e o histórico de cada mensagem aditiva (o comentário grande que abria o `protocol.ts`). Mensagem nova ganha um parágrafo lá.
  - `limitesDoProtocolo.ts`: os tetos e intervalos (`PLAYER_MESSAGE_MAX_BYTES`, `REQ_ID_MAX_LENGTH`, `NOTE_MAX_LENGTH`...), `CALL_REASONS` e `CAMPOS_DA_TELA`.
  - `mensagensDoJogador.ts`: uma interface por mensagem do jogador e a união `PlayerMessage`.
  - `mensagensDoMestre.ts`: as mensagens do mestre ao jogador e as listas de recusa (`*_REJECTIONS`). A união `HostMessage` e os andares do snapshot (`FloorsWire`) ficam em `todasAsMensagensDoMestre.ts`.
  - `cutsceneEBatalha.ts`: a abertura da batalha (`lerBatalhaIniciada`), a largada combinada da cutscene e a cutscene em vídeo.
  - `somNaRede.ts`: os sons ao vivo (`parseSomHostMessage`, `parseSomFalhou`). `cortesDeTexto.ts`: os `clamp*` (corte no teto sem meia letra).
  - `leitorDoJogador.ts`: o `parsePlayerMessage` (o switch pelo `type`) e as partes dele (`parseJoin`, `parseTokenMove`...). Mensagem nova do jogador: a interface e a entrada na união em `mensagensDoJogador.ts`, o `case` aqui.
  - Os leitores do que o jogador recebe: `leitoresDosRecados.ts` (recado, alarme, abalo, caderno, teste secreto, grupo, assentos, `isRoomName`, a tela), `leitoresDoChatEDasPistas.ts` (chat, pistas, coleções, mapa passado, correio) e `leitoresDasAcoesEDoMapa.ts` (ação na ficha, encontro marcado, laser, destinos, dado, marca, rota, troca, chamado).
- `batalha/`: os pedaços que saíram do `protocoloDaBatalha.ts` (Fase 3, 12/12). O `protocoloDaBatalha.ts` só reexporta, em listas com nome; quem importa dele não muda. Export novo daqui que alguém lê por `./protocoloDaBatalha` entra também na lista de reexport dele. Os módulos nunca importam `../protocoloDaBatalha`. Sem ciclo, nesta ordem:
  - `mensagensDaBatalha.ts`: os tetos (`ID_DA_BATALHA_MAX`, `RODADA_MAX`...), uma interface por mensagem, as uniões (`BatalhaPlayerMessage`, `BatalhaHostMessage`), a mira no fio e o `motivoNoFio`.
  - `leitoresComunsDaBatalha.ts`: `inteiroAte`, `idOuNulo`, `lerLista`, `cheia`, `lerTexto`, `lerInteiro` (só entre os módulos de `batalha/`).
  - `pedidosDaBatalha.ts`: os `parseBatalha*` e `lerPedidoDe*` do jogador ao host.
  - `estadoDaBatalhaNoFio.ts`: o `lerEstadoParaJogador` (o recorte `batalha.estado`), o `parseBatalhaEstado` e o `parseBatalhaAliados`.
  - `efeitosEMiraDaBatalha.ts`: `parseBatalhaEfeitos`, `parseBatalhaResultado`, `parseBatalhaMira`, `parseBatalhaMiraNaMesa`.
  - Teste: `protocoloDaBatalha.caracterizacao.test.ts` prende a lista do que o `protocoloDaBatalha.ts` exporta em runtime, os tetos e a recusa da entrada torta.
  - `tiposDaBatalhaNoHost.ts`: os tipos do `batalhaNoHost.ts` (`ConexaoNaBatalha`, `LugarNaBatalha`, `FichasDaMesa`, `DepsDaBatalhaNoHost`, `RespostaDaBatalha`, o contrato `BatalhaNoHost`); o `batalhaNoHost.ts` reexporta e guarda o `criarBatalhaNoHost`.
- `sessao/opcoesDaSessao.ts` (Fase 3, 12/12): o `HostSessionOptions`, que saiu do `contratoDaSessao.ts` (ele reexporta; o `HostSession` fica lá). Opção nova de `createHostSession` entra aqui.
- Um par por assunto: `<assunto>NoHost.ts` (o lado do host) + `protocoloDo<assunto>.ts` (as mensagens). Exemplos: `batalhaNoHost.ts` + `protocoloDaBatalha.ts`, `dancaNoHost.ts` + `protocoloDaDanca.ts`, `puzzleNoHost.ts` + `protocoloDoPuzzle.ts`. **Esse é o molde para tudo que sair do `hostSession.ts`.**
- `viewPatch.ts`: o patch da vista (`view.patch`) contra o último `snapshot`.
  - O que muda a cada passo vai no patch (`contentOf`, em `telaEnviadaNoHost.ts`); o resto fica nos `extras` e manda a tela inteira quando muda. Campo novo da vista que muda com o andar dos colegas entra no patch, senão cada passo custa a tela inteira.
  - **Campo novo no patch precisa de aviso.** A página antiga ignora o campo e fica com o valor velho. Por isso o grupo (`partyTokens`, 14/12/2026) só vai no patch a quem mandou `view.patches` com `grupo: true` (`LeituraDoPatch`); os outros recebem a tela inteira. O próximo campo ganha o aviso dele no mesmo lugar.
  - **A gente de fundo (`vida`, R0.2a da rotina de NPC)** é o segundo campo com aviso: `LeituraDoPatch.vida`, de `view.patches` com `vida: true`. Mas ao contrário do grupo, quem não avisou não recebe a tela inteira: não recebe nada.
    - `vidaNoHost.ts` (`criarVidaNoHost`, nasce no `hostSession.ts` logo depois do `floorMapOf`) + `protocoloDaVida.ts` (`VidaNoFio`, `GENTE_NO_FIO_MAX`). O recorte é `genteParaJogador` (`lib/nevoa/`, pela fachada `lib/fogFilter`).
    - O único lugar que monta a `vida` de uma tela é o `snapshotFor` (`vidaDoJogador`): entrada, `view.switch`, broadcast e patch saem dele. Nenhum caminho monta a lista sozinho.
    - O passo da gente refaz o recorte só de quem lê a vida: `ViewInputs.gente` (`genteQueSegue`) é a gente da cena dele por referência, e `undefined` para quem não lê. A `vida` vai no patch (`contentOf`), nunca nos `extras`.
    - Lê a vida quem tem TODAS as conexões com o aviso: uma aba antiga aberta junto tira a gente das duas.
    - O número de cada figurante (`numerosDaGente`) é por jogador, registrado como `'conexao'`: some com a queda. O sorteio é `HostSessionOptions.sorteDaGente` (o teste passa semente).
    - A `vida` da ficha (`Token.vida`) nunca vai: `tokenForPlayer` é lista branca.
    - Prova: `hostSession.vidaSecreta.test.ts` (figurante em sala secreta, zona oculta, fora da vista e outra cena: as mesmas mensagens nos mesmos instantes da mesa sem ele, sem comparar `rev`/`base`; o número renovado; a página antiga; a TV conectada, que recebe o mesmo nos mesmos instantes). O `rev` global ainda conta que algo andou fora da vista: é o R0.2b (o `rev` por conexão), que acrescenta o caso do `rev` ao teste.
    - A tela da mesa (TV, `tableView`) não recebe gente no R0.2a.
    - **A TV só recebe a tela que mudou** (`telaDaMesaEnviada`, por conexão de TV, a última tela sem o `rev`). O tique da vida difunde 5 vezes por segundo: sem isso a vida escondida fazia a TV pulsar a tela inteira a cada tique. A resposta do `join` não conta (o primeiro broadcast depois manda de novo), e o `forgetView` (tela perdida no envio) apaga a dela. Teste que lê a TV num broadcast sem mudança não recebe nada.
    - O recorte do dono da ficha emprestada (`broadcast`, `snapshotFor(..., 'memoria')`) não monta a `vida`: os números e o que já foi da vida só mudam com a tela que sai.
  - **O patch não diz nada que a tela inteira do mesmo passo não diria.** O grupo viaja como a lista inteira já filtrada, nunca como "quem saiu". Quem confere, campo a campo e com página de verdade: `player/playerConnection.grupoNoPatch.test.ts` (campo desconhecido no patch reprova ali: some o novo na conferência).
  - **Tela inteira fora do `broadcast`** (o `entryOutbound` e o `view.switch`): suba o `rev` antes (`avancarRev`) se a conexão já tinha tela, senão a página a descarta como velha; e anote a tela com `seedSentView`, senão o patch seguinte parte de uma base que a página não tem. A tela inteira é rara: o que sai errado aqui não se conserta sozinho no passo seguinte.
  - `playerScreens.ts` (o espelho que o "Visto por" lê) aplica o patch como a página, só em cima da base dele. Campo novo do patch que o espelho guarda entra lá.
- `nuvem/` (o sincronizador com o Lobby) e `visaoDeTeste/` (a ponte da Visão de jogador).
  - Voltar no tempo (0.6.40): ao abrir, o Lobby vence o `rpg.json` (`acertarComAVista`). Quem troca o `rpg.json` por fora tem de deixar o `mudadas-no-disco.json` na pasta da campanha, senão a ficha nova volta por cima.
    - A ordem, em `nuvemNoApp.ts`: `fichasQueOLobbyRecusaria`, `pausarLobbyParaVoltar`, `gravarMudadasDaVolta`. Cancelou depois da pausa: `religar()`.
    - **Com a volta ainda marcada no disco (`voltaMarcada`, do Rust), o Lobby não liga**: nem no `religar`, nem na partida (`iniciarNuvem`). Ligado, ele daria as mudadas por feitas com as fichas de agora, e na abertura em que o disco volta a vista dele venceria. Fica parado, com um aviso que não some. Sem resposta do Rust, só para se houve uma volta há pouco (`religar`, ou mudadas da volta ainda esperando).
    - Com a origem `voltar-no-tempo`, a adoção é obrigatória: se falha, o sincronizador não abre (`tentarDeNovo`), não acerta nada e o app tenta de novo (rede, foco da janela, próxima abertura). Nas outras origens, avisa e segue.
    - A regra pura (`mudadasDaVolta`, `opsDaVolta`) fica em `mudadasNoDisco.ts`. Teste: `nuvem/sincronizador.voltarNoTempo.test.ts`.
  - `nuvem/mochila/` (Fase 3, 12/12): os ajudantes internos do `nuvem/mochilaPendente.ts`. `relatorioDosPendentes.ts` (os campos do relatório, `lerEstado`/`gravarEstado`, as marcas, a `impressaoDaFicha`) e `pastaDosPendentes.ts` (a pasta convertida do mapa, as cenas com as fichas donas, `osQueOBonecoAindaTem`). A fila das gravações (`emFila`) e todos os exports ficam no `mochilaPendente.ts`. Testes: `lib/mochila/mapaQueEntra.test.ts` e `nuvem/mochilaPendenteNoApp.test.ts`.

## O que NÃO mora aqui
- Tela React e desenho Pixi. Esses ficam em `components/` e `pixi/`.
- Estado do editor. Ele fica em `stores/`. Hoje leem store, de `ponte/`, `aberturaDaSalaNaPonte.ts`, `saidaNaPonte.ts`, `desafiosNaPonte.ts`, `cutsceneEmVideoNaPonte.ts` e `mensagensNaPonte.ts` (o `hostBridge.ts` já não importa store), `playerChanges.ts`, `pinPassageFromRequest.ts` e os avisos (`avisoDeChegada`, `avisosDaPonte`, `chamadoDeFundo`). `hostSession.ts` e os `*NoHost.ts` não leem.
- Regra do jogo que o jogador também calcula (alcance, passageiro, ajudante, congelado). Ela mora em `client/src/regras/`.

## Imports
- `hostSession.ts` e os `*NoHost.ts`: importam `lib/`, `types/`, `regras/` e os tipos dos jogos. Nunca `stores/`, `pixi/`, `components/`, React nem `@tauri-apps`.
- `hostBridge.ts` pode importar `stores/` e `@tauri-apps`. Além dele, só `nuvem/` importa `@tauri-apps`.
- Quem importa `net/`: o `App.tsx` e o `doApp/`, as stores (os tipos de `hostSession`), o `player/` (os protocolos) e as fachadas das telas (`servicos/` e `tipos/rede.ts`).
- Tela não importa rede direto (muro `tela-sem-rede` da guarda; zerado em 12/12). `components/` e `screens/` pegam o valor pela fachada do assunto em `servicos/` e o tipo por `tipos/rede.ts`. Export novo que uma tela precisa: some na fachada (ou em `tipos/rede.ts`), nunca import de `net/` na tela.

## Plano de corte (Fase 3, item 4)
1. Minijogos primeiro. **Feito (11/12):** os tipos do topo e os minijogos saíram para `sessao/`.
   - O ciclo de minijogo comum (no lugar das 6 cópias do convite) ainda não entrou: o corte só moveu, sem mudar comportamento.
2. Depois, um arquivo por assunto: puzzles, objeto e documento; portas e ferrolho; ficha e mochila; viagem; chat e pistas; assentos; batalha. **Feito (11/12):** o `hostSession.ts` ficou abaixo de 1.000 linhas (estado, contas auxiliares, rota e métodos do mestre em `sessao/`).
3. `hostBridge.ts` e `protocol.ts` (item 5). **Feito (11-12/12):** os dois ficaram abaixo de 1.000 linhas. Os validadores de mensagem já estão num lugar só (Fase 2, `lib/fio/validar.ts`).
   - `hostBridge.ts`, rodada 1 (11/12): de 5.933 para 3.937 linhas (tipos, textos, limites, leitores, minijogos, desafios, sons, vídeo e gravações em `ponte/`).
   - `hostBridge.ts`, rodada 2 (11/12): de 3.937 para 1.581 linhas (os pedidos do mestre, a mensagem do jogador, cinco grupos de métodos, as entradas e quedas, o túnel e o laser e os painéis em `ponte/`).
   - `hostBridge.ts`, rodada 3 (11/12): de 1.581 para 876 linhas, abaixo de 1.000 (o broadcast, as caravanas e os vigias, a conexão que cai, o chat salvo, a abertura da sala, a largada, a faxina dos pedidos, a saída e o diário em `ponte/`). Se precisar de mais: o `stop` (cerca de 70 linhas) num módulo próprio; os contextos das chamadas já somam ~350 linhas, e juntar os Maps de avisos num objeto só encurta todos.
   - `protocol.ts`, rodada 1 (12/12): de 4.268 para 29 linhas, em 12 módulos de `protocolo/` (o maior, `mensagensDoJogador.ts`, com 832). Os trechos foram copiados por declaração, com o comentário de cima; uma checagem diferencial (o arquivo antigo contra o novo, 256 mil chamadas) deu saída igual.

O passo a passo de cada pedaço:
1. Teste de caracterização da área.
2. Mover sem mudar o comportamento.
3. Rodar o teste da área, o `tsc` e o teste da campanha.
4. `git commit -- <caminhos>`.

## Como testar a área
- Há cerca de 370 arquivos de teste aqui. Os maiores grupos:
  - `hostSession.<assunto>.test.ts` (195);
  - `hostBridge.<assunto>.test.ts` (84);
  - `protocol*.test.ts` (17). O `protocol.caracterizacao.test.ts` prende a lista do que o `protocol.ts` exporta em runtime, os limites numéricos e os leitores que nenhum outro teste chama direto.
- Um assunto: `cd client; npx vitest run src/net/hostSession.chat.test.ts`.
- O vitest filtra por trecho do caminho: `npx vitest run src/net/hostSession.` roda os 195 arquivos (é pesado, uma suíte por vez na máquina).
- Mestre e jogador juntos (e2e): os 68 specs que usam `e2e/helpers/lanDeMentira.ts`. Exemplos: `comigo-bala-criada-pela-lan.spec.ts` e `alcance-no-site-ao-andar.spec.ts`.
- Rust da sala: `desktop/src-tauri/tests/net_server.rs`.

## Pegadinhas reais (auditoria de 10/12/2026)
- **Regra que o jogador também calcula: um lugar só, `client/src/regras/`** (o `CLAUDE.md` de lá diz quem chama cada uma). Importe de lá; não copie a conta para cá.
  - alcance até o pino: `alcancaPino` (`regras/alcance.ts`);
  - congelado: `estaCongelada` (`regras/congelado.ts`; `lib/congelar.ts` reexporta);
  - quem vai à frente com ajudante contratado: `quemPodeIrAFrente` (`regras/ajudante.ts`), com os empréstimos de `loansFor` injetados;
  - passageiro que não dirige: `vaiABordoSemDirigir(marcaABordo(map, id))` (`regras/veiculo.ts`). O texto do motivo da recusa segue diferente do cartão do jogador (decisão do dono).
  - Sobra uma cópia do passageiro no pedido de andar: a recusa `a_bordo` do `token.move` em `sessao/movimentoNaSessao.ts` lê `vehicleCarrying` + `driverOf` direto.
- **`filterMapForPlayer`** (`lib/fogFilter.ts:118`) é chamada 34 vezes nos módulos de `sessao/`, com até 14 argumentos posicionais opcionais. Cada chamada passa um pedaço diferente: umas sem `loansFor`, outras sem `seenRooms` ou `secretReveals`. Campo novo na vista tem de entrar em todas as chamadas certas, senão a vista muda conforme a mensagem.
- **A aba do outro andar (`floorsFor`) mostra a LEMBRANÇA**: `vistaDoAndar` (`sessao/plantaLembradaNaSessao.ts`) leva as mesmas opções de memória do `snapshotFor` (`remembered`, `seenMarks`, salas secretas e salas lidas). Opção de memória nova entra nos dois; sem ela a aba mostra o presente (`hostSession.andarLembrado.test.ts`).
  - Objeto de memória novo feito a partir de outro (`{ ...memory }`) chama `levarPlanta`: o `bitsAtLastCut` é pela referência, e sem ele o próximo recorte mostra o presente.
  - Explorado que cresce sem o jogador ver: no andar, só as células novas entram na planta (soma). Na cena em que ele está, o `snapshotFor` ainda manda o presente uma vez e guarda.
  - Mesa retomada: a planta não vai para o disco. O andar vale como estava quando a sala abriu (`verAVoltaDaMesa`, no primeiro `listPlayers`); o que o mestre mudou entre as sessões aparece.
- **Quem é de colega sai só com o rosto**: `partyTokens` e o `party.update` tiram as `fichasSemDono` do recorte (o vulto e a ficha com outro nome). Mensagem nova que ligue ficha a jogador segue a mesma regra (`hostSession.vultoSemDono.test.ts`). **A resposta também**: pedido que aponta uma ficha sem dono na tela (dar, pagar, usar item) responde o mesmo que a um NPC no mesmo lugar, sem aviso ao colega. Pedido novo que aponte ficha entra na lista de `hostSession.apontarFichaSemDono.test.ts`. O sinal, o eco e o laser leem só as fichas de rosto (`party`), e a cor ao lado do nome do jogador (marca de destino, caminho da régua) é `corParaColegas`. Exceção: o vulto é só distância, e na luta, nas duas batalhas, o aliado do mesmo lado recebe o "Usar" (`vultoDeAliadoNaLuta`).
- **Validação de tudo ou nada (só no pedido do jogador).** `parsePlayerMessage` devolve `null` e descarta o pedido inteiro por um campo ruim. O leitor do jogador já é tolerante (ver `player/CLAUDE.md`).
- **Rota protegida (Fase 2, 11/12/2026).** `createHostSession().handleMessage` roda `routeMessage`, a mochila, a troca e o `joinWithAccount` por `rodarRotaProtegida` (`lib/fio/rotaProtegida.ts`): rota que lança vira `console.warn` e a resposta vazia. Sem rollback: o que a rota já mudou antes de lançar fica mudado.
- **Validadores do fio num lugar só: `lib/fio/validar.ts`** (`isRecord`, `ehNumeroFinito`, `ehTextoAte`, `ehListaDeTextos`, `lerObjetoDoFio`). `net/` não tem mais cópia; os módulos de `protocolo/` e os `protocoloDaBatalha*.ts` importam por apelido (`isFiniteNumber`, `isBoundedString`, `textoAte`). Não crie outra cópia. Fora de `net/` e `player/` sobram 68 (Fase 2, depois).
- **Campo opcional novo no que o jogador lê:** use `leitorTolerante` (`lib/fio/leitorTolerante.ts`): torto sai sozinho com aviso, o resto do pacote vale.
  - Já seguem a regra (11/12): o recorte e os efeitos da batalha (`protocoloDaBatalha.ts`) e os leitores do mestre de `protocoloDoFogo`, `Documento`, `Objeto`, `Tiro`, `JogoDeMesa`, `Puzzle` (por sub-vista; o campo torto dentro de uma sub-vista ainda tira a sub-vista inteira) e `visaoDeTeste/protocoloDoCanal` (pedidos). Os `parse*PlayerMessage` seguem tudo ou nada.
- **Leitura**: nenhum arquivo daqui passa de 1.000 linhas (o `hostSession.ts` tem 770; os maiores são `protocolo/mensagensDoJogador.ts`, 832, `sessao/tiposDosPedidos.ts`, 825, e `ponte/tiposDaPonte.ts`, 824). Para achar um tratador, `rg -n` em `sessao/` e `ponte/` e depois `offset`/`limit`.
