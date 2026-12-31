import type { RefObject } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import type { HostBridgeDeps } from '../net/hostBridge'
import { hostPlayerChanges } from '../net/playerChanges'
import { imagensDaMesaDoApp } from './imagensDaMesaDoApp'
import { mundoQueMudaNoApp } from './mundoQueMudaNoApp'
import { automacaoNoApp } from './automacaoNoApp'
import { ecoNoApp } from './ecoNoApp'
import { furtividadeNoApp } from './furtividadeNoApp'
import { canhaoNoApp } from './canhaoNoApp'
import { setPinPassageFromRequest } from '../net/pinPassageFromRequest'
import { createSignalRouter } from '../net/chamadoDeFundo'
import type { SalaNoLobby } from '../net/nuvem/salaNoLobby'
import type { ChatStore } from '../lib/chatStore'
import * as mapFactory from '../lib/mapFactory'
import { playSignalSound } from '../lib/signalSound'
import { comSomDePassagem } from '../lib/sons/sonsDoMestre'
import { passengerIdsOf } from '../lib/vehicle'
import {
  applyItemsInScene,
  bonecoQueVoltaDaGuarda,
  bonecoVaiSerGuardado,
  hostWorldOf,
  periodoDaSessao,
  useAdventureStore,
} from '../stores/adventureStore'
import { alquimiaDoGrupo, guardarAlquimiaDoGrupo } from '../stores/alquimiaDoGrupoStore'
import { useLivroDaMesaStore } from '../stores/livroDaMesaStore'
import { usePreludioNaMesa } from '../stores/preludioNaMesaStore'
import { mapOfScene } from '../stores/aventura/seletores'
import { avisarCorpoNaParede } from '../stores/avisoDoCorpoNaParede'
import { avisarOQueHaEmbaixo } from '../stores/avisoDoPouso'
import { avisarQueda } from '../stores/avisoDaQueda'
import { useAwayTokensStore } from '../stores/awayTokensStore'
import { andarDoJogadorNaBatalha } from '../stores/batalha/passoDoJogador'
import { ponteDaBatalha, useBatalhaStore } from '../stores/batalhaStore'
import { ponteDaBatalhaDBT, useBatalhaDBTStore } from '../stores/batalhaDBTStore'
import { mundoComAsCondicoesCriadas } from '../stores/condicoesPropriasStore'
import { corpoNaTelaQueVale } from '../stores/corpoNaTelaPadraoStore'
import { mundoComAGenteDaVida } from '../stores/vidaStore'
import { mundoComOsRastros } from '../stores/rastrosStore'
import { mundoComAViagem } from '../stores/viagemStore'
import { mundoComOsTrens } from '../stores/trensStore'
import { portaDasContasDoApp } from '../stores/contasStore'
import { useDiceStore } from '../stores/diceStore'
import { useDonosDasFichasStore } from '../stores/donosDasFichasStore'
import { useJogoDeMesaDoMestreStore } from '../stores/jogoDeMesaDoMestreStore'
import { useCassinoDoMestreStore } from '../stores/cassinoDoMestreStore'
import { useLojaAoVivoStore } from '../stores/lojaAoVivoStore'
import { semMapaAberto } from '../stores/mapaNaMemoria'
import { useMapStore } from '../stores/mapStore'
import { horaDoSolDaAventura } from '../regras/calendario/horaDaSessao'
import { pedirCartasNoApp } from '../stores/cartas/pedidoDaJogadora'
import { useConexaoDosJogadoresStore } from '../stores/conexaoDosJogadoresStore'
import { passagemDaCena } from '../stores/passagemDaLuz'
import { useMedidasDosJogadoresStore } from '../stores/medidasDosJogadoresStore'
import { usePatrulhaAndandoStore } from '../stores/patrulhaAndandoStore'
import { mundoComAsFichasNaMao } from '../stores/mapa/naMaoDoMestre'
import { portasDaMesaGuardada } from '../stores/mesaDaSalaNoApp'
import { useMesaDoPino } from '../stores/mesaDoPino'
import { usePlayerLaserStore } from '../stores/playerLaserStore'
import { goToPointAction } from '../stores/pointActionGo'
import { useRpgStore } from '../stores/rpgStore'
import { useSignalStore } from '../stores/signalStore'
import { useToastStore } from '../stores/toastStore'
import { usarItemForaNaMesa } from '../stores/usoDoItemFora'
import { useVisaoDosJogadoresStore } from '../stores/visaoDosJogadoresStore'
import { currentTableId } from './ajudantesDoEditor'
import { casasNoApp } from './casasNoApp'
import { applyCaravanMoves, hideTokenFromRequest, unlockAndOpenDoorFromRequest } from './pedidosDoJogador'

/** Um aviso da sessão que o App guarda no estado dele (o setter do `useState`). */
type Aviso<Nome extends keyof HostBridgeDeps> = NonNullable<HostBridgeDeps[Nome]>

/** O que a ponte da sala lê do App: a mesa desta sala, o Lobby, o chat salvo e os setters do estado. */
export interface ContextoDaPonteDaSala {
  /** A mesa da sala aberta (a da aventura em que ela abriu). */
  roomTableIdRef: RefObject<string | null>
  salaNoLobby: () => SalaNoLobby
  roomChatStore: () => ChatStore
  setRoomPlayers: Aviso<'onPlayersChange'>
  setPinAudiences: Aviso<'onPinAudiencesChange'>
  setTravelLog: Parameters<typeof comSomDePassagem>[0]
  setPinClues: Aviso<'onPinCluesChange'>
  setSecretReveals: Aviso<'onSecretRevealsChange'>
  setSecretChecks: Aviso<'onSecretChecksChange'>
  setDanca: Aviso<'onDancaChange'>
  setPescas: Aviso<'onPescaChange'>
  setTiros: Aviso<'onTiroChange'>
  setFogo: Aviso<'onFogoChange'>
  setBolha: Aviso<'onBolhaChange'>
  setAlavanca: Aviso<'onAlavancaChange'>
  /** Abre o livro da mesa; a página é a de `useLivroDaMesaStore`. */
  setRightOpen: (aberto: boolean) => void
  setPuzzles: Aviso<'onPuzzlesChange'>
  setTunnel: Aviso<'onTunnelChange'>
  setTableScreens: Aviso<'onTableScreensChange'>
  setMasterChat: Aviso<'onMasterChatChange'>
}

/** As ligações da ponte da sala (`createHostBridge`): o que a sessão lê do editor e onde cada aviso dela cai. */
export function depsDaPonteDaSala(ctx: ContextoDaPonteDaSala): HostBridgeDeps {
  const {
    roomTableIdRef,
    salaNoLobby,
    roomChatStore,
    setRoomPlayers,
    setPinAudiences,
    setTravelLog,
    setPinClues,
    setSecretReveals,
    setSecretChecks,
    setDanca,
    setPescas,
    setTiros,
    setFogo,
    setBolha,
    setAlavanca,
    setRightOpen,
    setPuzzles,
    setTunnel,
    setTableScreens,
    setMasterChat,
  } = ctx
  return {
    invoke,
    listen,
    // A MESA DA SALA (donos, explorado, notas): no arquivo da aventura, gravada pelo Salvar (`stores/mesaDaSalaNoApp.ts`).
    ...portasDaMesaGuardada(() => roomTableIdRef.current ?? currentTableId()),
    // CONTAS DOS JOGADORES: nome + PIN e o aparelho lembrado (`net/entradaComConta.ts`). Só a sala de verdade as tem.
    contas: portaDasContasDoApp(),
    // ENTRAR PELO LOBBY: o bilhete confere com a chave, o código e o relógio da sala publicada agora.
    regrasDoBilhete: () => salaNoLobby().regrasDoBilhete(),
    loadChat: () => roomChatStore().load(),
    appendChat: (sceneKey, entry) => roomChatStore().append(sceneKey, entry),
    deleteChat: (sceneKey, id) => roomChatStore().remove(sceneKey, id),
    imagensDoChat: imagensDaMesaDoApp(() => roomTableIdRef.current ?? currentTableId()),
    getMap: () => useMapStore.getState().map,
    // Cada jogador vê a cena do token dele: a sessão precisa da aventura inteira, não só da cena aberta.
    // Com a biblioteca de sistemas, a FICHA DE PERSONAGEM de cada um vai junto (`HostWorld.rpg`).
    // GENTE DE FUNDO (R0.2a): os figurantes de cada cena vão no mundo; a sessão recorta para cada um.
    getWorld: () => {
      const deVerdade = mundoComAViagem(mundoComOsTrens(mundoComOsRastros(mundoComAGenteDaVida(mundoComAsCondicoesCriadas(hostWorldOf(useAdventureStore.getState(), useMapStore.getState().map, useRpgStore.getState().biblioteca))))))
      const mundo = mundoComAsFichasNaMao(deVerdade, usePatrulhaAndandoStore.getState().fixas)
      // O mestre apagou o mapa em jogo: os jogadores esperam, avisados, em vez de ver o vazio.
      return semMapaAberto() ? { ...mundo, semMapa: true } : mundo
    },
    // Movimento, porta e nome/foto da ficha que o JOGADOR mudou, já validados
    // pela sessão: entram no mapa sem virar passo do Ctrl+Z do mestre (ver
    // `net/playerChanges.ts`), na cena aberta ou numa de fundo.
    ...hostPlayerChanges,
    applyVehicle: (change) => {
      hostPlayerChanges.applyVehicle(change)
      // O VOLANTE: a jogadora pegou o veículo que patrulhava sozinho. Quem o leva agora é ela.
      if (change.op === 'leme' && change.tokenId !== null) usePatrulhaAndandoStore.getState().desligar(change.vehicleId)
      if (change.op !== 'altura' && change.op !== 'leave' && change.op !== 'guindaste') return
      const cena = change.sceneId === undefined ? useMapStore.getState().map : mapOfScene(useAdventureStore.getState(), useMapStore.getState().map, change.sceneId)
      if (change.op === 'leave' && change.cair !== undefined) avisarQueda(cena, { tokenId: change.tokenId, ...change.cair })
      if (change.embaixo !== undefined) {
        const fez = change.op === 'altura' ? 'pousou' : change.op === 'leave' ? 'desceu' : change.propId === null ? 'soltou a carga' : 'ergueu um objeto'
        avisarOQueHaEmbaixo(cena, change.op === 'leave' ? change.tokenId : change.vehicleId, fez, change.embaixo)
      }
    },
    // CARAVANA: os seguidores andam sem desfazer (`applyCaravanMoves`, em `doApp/pedidosDoJogador.ts`).
    applyCaravanMoves,
    // "Destrancar e abrir" do mestre ao pedido da porta trancada (passo do Ctrl+Z dele).
    unlockAndOpenDoor: unlockAndOpenDoorFromRequest,
    casas: casasNoApp,
    // O MUNDO QUE MUDA (ideia 8): o gatilho acionado muda o estado da aventura, como o painel de estados.
    ...mundoQueMudaNoApp,
    // A AUTOMAÇÃO DOS ACIONÁVEIS (fatia e): o toque do jogador roda a lista do acionável.
    ...automacaoNoApp,
    // O ECO DO MECANISMO: a poeira na tela do mestre e o susto dos NPCs.
    ...ecoNoApp,
    ...furtividadeNoApp,
    ...canhaoNoApp,
    // "Deixar" do mestre ao pedido de esconder-se (passo do Ctrl+Z dele).
    hideToken: hideTokenFromRequest,
    // "Passar para pede" do pedido pelo pino trancado: o pino muda de modo
    // na cena dele (de fundo quando o jogador estava lá), como o painel faria.
    // MODO POR SAÍDA: com `exitId`, só aquela saída extra passa a pedir
    // (`net/pinPassageFromRequest.ts`, provado em `hostBridge.modoPorSaida.test.ts`).
    setPinPassage: setPinPassageFromRequest,
    // ITEM PEGÁVEL: o pino pego sai e as mochilas mudam, já validados pela
    // sessão. Vale para TODO passo do desfazer da cena, aberta ou de fundo
    // (`applyItemsInScene`): um Ctrl+Z do mestre não devolve a chave ao
    // chão com ela ainda na mochila de alguém.
    applyItems: (change) => {
      // CASSINO: o prêmio entra no mapa já; o painel do mestre só o conta quando os rolos dela pararem, ou a última bola cair.
      const cena = change.sceneId ?? useAdventureStore.getState().activeSceneId
      const mostrarJa = (change.cassino?.noAr ?? []).map((puxada) => useCassinoDoMestreStore.getState().esconder(puxada, cena))
      if (!applyItemsInScene(change)) {
        for (const mostrar of mostrarJa) mostrar()
        return false
      }
      // ITENS REFEITOS, E6b (decisão 9): o "Dar" do jogador na batalha recarrega o pente vazio de quem recebeu munição.
      useBatalhaStore.getState().recebeuNaLuta({ tokenIds: change.mochilas.map((mudanca) => mudanca.tokenId) }, { tipo: 'mestre' }, null)
      return true
    },
    // "Deixar ir": o token troca de cena fora do desfazer das duas (ver `transferToken`).
    // `tamanho`: o Desfazer de uma viagem devolve a ficha com o lado de antes.
    applyTransfer: ({ tokenId, fromSceneId, toSceneId, x, y, piso, hold, tamanho }) => {
      const de = mapOfScene(useAdventureStore.getState(), useMapStore.getState().map, fromSceneId)
      const foi = useAdventureStore.getState().transferToken(tokenId, fromSceneId, toSceneId, x, y, piso, hold, tamanho)
      // FICHA GRANDE: a que não coube inteira, ou a de quem ia a bordo, é avisada ao mestre. No Desfazer não: ela está onde estava.
      if (foi && tamanho === undefined) avisarCorpoNaParede(toSceneId, [tokenId, ...(de === null ? [] : passengerIdsOf(de, tokenId))])
      return foi
    },
    // O atalho na mesma cena não passa pelo `applyTransfer`: a ponte chama a mesma conferência depois do salto.
    avisarCorpoNaParede,
    // CABINE DE TRANSPORTE: quem passou pela parada levou a cabine junto.
    applyCabine: ({ cabineId, parada }) => {
      useAdventureStore.getState().moverCabine(cabineId, parada)
    },
    // CABINE DE TRANSPORTE: um jogador chamou a cabine — a chamada entra na fila da aventura.
    applyChamadaDeCabine: (chamada) => useAdventureStore.getState().chamarCabine(chamada),
    // "Ir lá" do aviso de chegada: o editor vai à cena, com a ficha no centro
    // (mesmo caminho do "Ir lá" do painel Grupo, que também serve à cena já aberta).
    // PISOS: no piso onde ela chegou (o do pino par).
    onGoToScene: (sceneId, x, y, piso) => {
      useAdventureStore.getState().goToPointNoPiso(sceneId, { x, y }, piso)
    },
    // "Ir lá" da ação no ponto: centra no ponto e o marca com o anel do jogador.
    onPointActionGo: goToPointAction,
    onPlayersChange: (players) => {
      setRoomPlayers(players)
      // VOLTO JÁ: o canvas põe o selo de ausente nas fichas de quem saiu da mesa.
      useAwayTokensStore.getState().setFromPlayers(players)
      // MAPA DE CONTINENTE: o canvas desenha a ficha de jogador como pino, na cor do dono.
      useDonosDasFichasStore.getState().setFromPlayers(players)
      // VISÃO DOS JOGADORES: o ajudante "sem visão" não ganha anel no editor.
      useVisaoDosJogadoresStore.getState().setFromPlayers(players)
    },
    onPinAudiencesChange: setPinAudiences,
    // SONS: linha nova no diário é ficha que trocou de cena na sessão, e toca a passagem.
    // O pino de viagem do editor (`handleTravelPin`) só move a vista do mestre: não entra aqui.
    onTravelLogChange: comSomDePassagem(setTravelLog),
    onPinCluesChange: setPinClues,
    onLeiturasDosCenariosChange: (leituras) => useMesaDoPino.setState({ leituras }),
    onFalasDitasChange: (ditas) => useMesaDoPino.setState({ ditas }),
    onSecretRevealsChange: setSecretReveals,
    onSecretChecksChange: setSecretChecks,
    onDancaChange: setDanca,
    onPescaChange: setPescas,
    onTiroChange: setTiros,
    onJogosDeMesaChange: (jogos) => useJogoDeMesaDoMestreStore.getState().trocar(jogos),
    onCassinoChange: (pecas) => useCassinoDoMestreStore.getState().trocar(pecas),
    onLojasChange: (lojas) => useLojaAoVivoStore.getState().trocar(lojas),
    // PINO NOVO: "começar uma batalha" só abre a página de sempre; quem começa é o mestre.
    escolherABatalha: () => {
      useLivroDaMesaStore.getState().abrirPagina('batalha')
      setRightOpen(true)
    },
    onFestaDoCassino: (festa) => useCassinoDoMestreStore.getState().festejar(festa),
    onFogoChange: setFogo,
    onBolhaChange: setBolha,
    onAlavancaChange: setAlavanca,
    onPuzzlesChange: setPuzzles,
    // ENTRAR PELO LOBBY: o link público pronto (ou caído) muda os endereços que o site oferece.
    onTunnelChange: (estado) => {
      setTunnel(estado)
      void salaNoLobby().trocarTunel(estado.kind === 'ready' ? estado.url : null)
    },
    // MODO BATALHA: só a sessão do mestre sabe quais cenas estão em batalha; o jogador recebe `batalha: true`.
    // BATALHA DBT: a cena em batalha Dragon Ball também conta (o caminho andado é infra das duas).
    getBatalha: (sceneKey) => useBatalhaStore.getState().ligada(sceneKey) || useBatalhaDBTStore.getState().ligada(sceneKey),
    onBatalhaAndou: (sceneKey, tokenId, blocos, casas, jogador) =>
      andarDoJogadorNaBatalha(sceneKey, tokenId, blocos, casas, jogador, { batalha: useBatalhaStore.getState, dbt: useBatalhaDBTStore.getState }),
    // B6: o caminho andado vai a cada jogador recortado pelo host (o dele inteiro, o do colega só à vista).
    getCaminhosDaBatalha: (sceneKey) => useBatalhaStore.getState().cenas[sceneKey] ?? useBatalhaDBTStore.getState().cenas[sceneKey] ?? null,
    // BATALHA F1 (S1): a ordem dos turnos, o registro e as regras; o host recorta para cada jogador.
    ponteDaBatalha,
    // BATALHA DBT: a mesma coisa para a batalha Dragon Ball (`batalhaDBT.*`); cada cena está numa store só.
    ponteDaBatalhaDBT,
    // Fase 8: o "Usar" fora da batalha do jogador, na mesa do mestre; o mestre vê o aviso com Desfazer (o chat o host manda).
    usarItemFora: (pedido) => {
      const feito = usarItemForaNaMesa(pedido)
      if (!feito.ok) return feito
      useToastStore.getState().push('info', feito.texto, undefined, { actions: [{ label: 'Desfazer', run: () => void feito.desfazer() }] })
      return { ok: true, texto: feito.texto }
    },
    // Itens refeitos (decisão 9): o "Dar a…" do jogador pela LAN, na batalha, só vai para aliado (a mesma conferência do mestre).
    motivoDoDarNaLuta: (deId, paraId) => useBatalhaStore.getState().motivoDoDarNaLuta(deId, paraId),
    // Regra de 27/10: esbarrar em parede invisível REVELA (só para ele) e AVISA o mestre (o nome vem do registro do host, não do jogador).
    onEsbarrouNaParede: (nome, invisivel) =>
      useToastStore.getState().push('info', invisivel ? `${nome} esbarrou na parede invisível` : `${nome} esbarrou numa parede que ainda estava na névoa`),
    // O período vai no snapshot recortado (`luzParaJogador`): só o da cena de cada jogador, nunca hora.
    getPeriodo: () => periodoDaSessao(useAdventureStore.getState()),
    // A TROCA DE PERÍODO AOS POUCOS e o SOL DO CALENDÁRIO: só o andamento e a hora solar da cena externa saem daqui.
    getPassagem: passagemDaCena,
    getHoraDoSol: () => horaDoSolDaAventura(useAdventureStore.getState().adventure),
    getAtmosferaDoGrupo: () => useAdventureStore.getState().adventure?.atmosfera,
    pedirCartas: pedirCartasNoApp,
    // O CORPO NA TELA: só a configuração viaja; o efeito sai da ficha de cada jogadora na página dela.
    getCorpoNaTela: () => corpoNaTelaQueVale(useAdventureStore.getState().adventure) ?? null,
    getPreludio: () => usePreludioNaMesa.getState().mesa,
    getAlquimiaDoGrupo: alquimiaDoGrupo,
    getDiaDoMapa: () => useAdventureStore.getState().adventure?.agenda?.agora.dia,
    definirAlquimiaDoGrupo: guardarAlquimiaDoGrupo,
    getNevoaDoGrupo: () => useAdventureStore.getState().adventure?.nevoaDoGrupo ?? null,
    onTableScreensChange: setTableScreens,
    // B1 — sinal do jogador: o canvas desenha pela store e o bipe avisa quem não está olhando.
    // G6 — sinal de cena de FUNDO não vira ping aqui (as coordenadas são de
    // outro mapa): vira o aviso "chamou em", com "Ir lá" (`net/chamadoDeFundo.ts`).
    onSignal: createSignalRouter({
      drawPing: (signal) => useSignalStore.getState().push(signal),
      beep: playSignalSound,
      goTo: (sceneId, x, y) => {
        useAdventureStore.getState().goToPoint(sceneId, { x, y })
      },
    }),
    // Laser do jogador: o canvas desenha pela store, só o da cena aberta.
    onPlayerLaser: (laser) => usePlayerLaserStore.getState().receive(laser),
    onMedidaDoJogador: (medida) => useMedidasDosJogadoresStore.getState().receive(medida),
    onConexaoDoJogador: (playerId, ms) => useConexaoDosJogadoresStore.getState().definir(playerId, ms),
    // Chamar o mestre: a linha na caixa "Chamados" a ponte já põe; aqui só o bipe.
    onCall: () => playSignalSound(),
    // "Ir lá" do chamado: a cena de quem chamou (ou a aberta, no mapa solto) com a ficha no centro.
    onGoToPoint: (sceneId, x, y) => {
      useAdventureStore.getState().goToPoint(sceneId, { x, y })
    },
    // "Guardar ficha" de quem foi embora: a ficha sai do mapa (na cena aberta, pelo desfazer de sempre).
    removeToken: (tokenId, sceneId) => {
      // MOCHILA NA FICHA: o boneco que mostrava a ficha volta sem a cópia de agora (`bonecoQueVoltaDaGuarda`).
      bonecoVaiSerGuardado(tokenId, sceneId)
      // Veículo com mapa de dentro: quem está lá sai antes, e a porta é guardada com ele.
      useAdventureStore.getState().guardarAPortaDoVeiculo(tokenId, sceneId)
      if (sceneId === undefined) useMapStore.getState().removeToken(tokenId)
      else useAdventureStore.getState().updateBackgroundScene(sceneId, (m) => mapFactory.removeToken(m, tokenId))
    },
    // A ficha guardada volta. Já no mapa (o mestre desfez a retirada): não entra de novo, com o mesmo id.
    restoreToken: (guardado, sceneId) => {
      const token = bonecoQueVoltaDaGuarda(guardado)
      if (sceneId === undefined) {
        const store = useMapStore.getState()
        if (!store.map.tokens.some((t) => t.id === token.id)) store.addToken(token)
      } else useAdventureStore.getState().updateBackgroundScene(sceneId, (m) => (m.tokens.some((t) => t.id === token.id) ? m : mapFactory.addToken(m, token)))
      useAdventureStore.getState().devolverAPortaDoVeiculo(token.id, sceneId)
    },
    // Dado rolado na sala: toda rolagem da mesa (e a do mestre, escondida ou não) entra na lista dele.
    onDiceRoll: (roll) => useDiceStore.getState().push(roll),
    onMasterChatChange: setMasterChat,
  }
}
