import { toWorld, sceneChangedFor, type HostScene, sceneKey, type HostWorld } from './mundoDaSessao'
import { type Outbound, type PlayerStatus, type FrozenTravel } from './tiposDosPedidos'
import { sceneNameForPlayer, type OwnTokenElsewhere } from '../../lib/fogFilter'
import { type PlayerInfo, type AreaTriggerEntryNotice, type HazardEntryNotice } from './resultadoDaSessao'
import { sameDestination } from '../../lib/pinTravel'
import { readSceneVisionCells } from '../../lib/sceneVision'
import { type PartyMember, PARTY_TOKEN_IDS_MAX, type FloorsWire, type HostMessage, type NoteEntry, type PartyWhere } from '../protocol'
import { type PlayerMemory } from '../memoriaNoHost'
import { type TelaMontada, type TelaSemRev, type ViewInputs } from '../telaEnviadaNoHost'
import { type RevPorConexao } from './revPorConexao'
import { type MapData, type TokenContract } from '../../types/map'
import { type PlayerWait, type PendingTravel, type PlayerRecord } from './registrosDaSessao'
import { type HostSession } from '../contratoDaSessao'
import { type AlquimiaNoHost } from '../alquimiaNoHost'
import { type CassinoNaSessao } from './cassinoNaSessao'
import { type JogoDeMesaNoHost } from '../jogoDeMesaNoHost'
import { type BatalhaNoHost, type ConexaoNaBatalha } from '../batalhaNoHost'
import { type BatalhaDBTNoHost, type ConexaoNaBatalhaDBT } from '../batalhaDBTNoHost'

// DIFUSÃO NA SESSÃO: o broadcast do mestre e as listas dos jogadores.
// O broadcast manda a vista de cada jogador depois de uma mudança no mapa (e os avisos
// que vão junto); listPlayers e partyUpdates dizem quem está na sala e onde.
// Saiu do objeto da sessão em hostSession.ts (Fase 3).

export interface ContextoDaDifusao {
  /** PRELÚDIO: os cartões revelados e ocultados de cada conexão (`preludioNaSessao.ts`). */
  syncPreludio: (world: HostWorld) => Outbound[]
  syncPecasDeUso: (world: HostWorld) => Outbound[]
  syncLojas: (world: HostWorld) => Outbound[]
  /** TREM: os vagões à vista da tela que acabou de sair (`trensNaSessao.ts`). */
  tremParaElas: (world: HostWorld) => Outbound[]
  podarFerrolhosDe: (world: HostWorld) => void
  verAsBatalhasDe: (world: HostWorld) => void
  expireDue: (world: HostWorld) => Outbound[]
  dropFrozenTravels: (world: HostWorld) => { outbound: Outbound[]; frozen: FrozenTravel[] }
  saidasDeMesaAEnviar: Outbound[]
  jogoDeMesaNoHost: JogoDeMesaNoHost
  alquimiaNoHost: AlquimiaNoHost
  cassinoNaSessao: Pick<CassinoNaSessao, 'contasQueMudaram' | 'verQuemEstaAceso'>
  cenaDaMesa: (propId: string, world: HostWorld) => HostScene | undefined
  byClient: Map<string, string>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  lastViews: Map<string, ViewInputs>
  unseenLetters: Map<string, Set<string>>
  carriedAway: (playerId: string, world: HostWorld) => boolean
  forgetSentView: (playerId: string) => void
  viajouNoVeiculo: Map<string, string>
  tellScene: (playerId: string, scene: HostScene) => void
  viewUnchanged: (playerId: string, world: HostWorld) => boolean
  /** A tela que mudou (vazia = a mesma) e o recado do avistamento, que sai na frente dela. */
  telaDela: (clientId: string, playerId: string, world: HostWorld) => { avistamento: HostMessage[]; tela: HostMessage[] }
  /** O mesmo recado para a tela da mesa. */
  avistamentoNaMesa: (world: HostWorld, tela: TelaMontada) => HostMessage[]
  withPendingSecretChecks: (playerId: string, clientId: string, view: HostMessage) => Outbound[]
  pendingNoteFor: (clientId: string, playerId: string, view: HostMessage | undefined) => Outbound[]
  arrivalNote: (playerId: string, sceneId: string | null, arrived: 'on_change' | 'always') => NoteEntry | null
  noteMessage: (note: NoteEntry) => HostMessage
  pausedUpdate: (clientId: string, playerId: string, world: HostWorld) => Outbound[]
  tableClients: Set<string>
  telaDaMesaEnviada: Map<string, string>
  tableView: (world: HostWorld) => TelaMontada
  syncAlarms: (world: HostWorld) => Outbound[]
  syncChatGlobal: () => Outbound[]
  syncChatScenes: (world: HostWorld) => Outbound[]
  syncPersonagens: (world: HostWorld) => Outbound[]
  syncPuzzles: (world: HostWorld) => Outbound[]
  batalhaNoHost: BatalhaNoHost
  conexoesNaBatalha: (world: HostWorld) => ConexaoNaBatalha[]
  batalhaDBTNoHost: BatalhaDBTNoHost
  conexoesNaBatalhaDBT: (world: HostWorld) => ConexaoNaBatalhaDBT[]
  destinationUpdates: (world: HostWorld) => Outbound[]
  loans: Map<string, { ownerId: string; borrowerId: string }>
  snapshotFor: (playerId: string, map: MapData, world: HostWorld, sceneName: string | undefined, andares: FloorsWire | undefined, elsewhere: OwnTokenElsewhere[], uso?: 'tela' | 'memoria') => { messages: [TelaSemRev, ...HostMessage[]]; settled: boolean }
  floorsFor: (playerId: string, scene: HostScene, world: HostWorld) => FloorsWire | undefined
  elsewhereFor: (playerId: string, world: HostWorld, here: HostScene) => OwnTokenElsewhere[]
  hazardEntriesIn: (world: HostWorld) => { outbound: Outbound[]; entries: HazardEntryNotice[] }
  avisosDepoisDaTela: Map<string, Outbound[]>
  triggerEntriesIn: (world: HostWorld) => AreaTriggerEntryNotice[]
  pruneDestinations: (world: HostWorld) => void
  players: Map<string, PlayerRecord>
  ownership: Record<string, string[]>
  baseRadiusFor: (playerId: string) => number
  factorFor: (playerId: string) => number
  pendingTravels: Map<string, PendingTravel>
  /** Algo dele, fora a passagem, espera a resposta do mestre? */
  pedeAlgo: (playerId: string) => boolean
  loansFor: (playerId: string) => Map<string, TokenContract>
  namesOf: (playerIds: readonly string[]) => string[]
  waits: Map<string, PlayerWait>
  awayPlayers: Set<string>
  destinations: Map<string, { scene: string; piso: number; x: number; y: number }>
  laserColorOf: (playerId: string, map: MapData) => string
  lastPartySent: Map<string, string>
  existingMemory: (playerId: string, map: MapData, piso?: number) => PlayerMemory | undefined
  avancarBroadcastsFeitos: () => void
  /** R0.2b: o número de versão de cada conexão. O broadcast não sobe número nenhum; cada tela que sai carimba o da sua. */
  revPorConexao: RevPorConexao
  lerWaitsEndedInViews: () => boolean
  zerarWaitsEndedInViews: () => void
  verAVoltaDaMesa: (world: HostWorld) => void
  /** R0.3 (`net/vidaNoHost.ts`): alguma tela levou a vida de antes para uma vista que mudou; lê e zera. */
  tirarVidaPorAcertar: () => boolean
}

export function criarDifusaoNaSessao(ctx: ContextoDaDifusao) {
  const {
    podarFerrolhosDe, verAsBatalhasDe, expireDue, dropFrozenTravels, saidasDeMesaAEnviar, jogoDeMesaNoHost, alquimiaNoHost, cassinoNaSessao, cenaDaMesa, byClient,
    statusOf, sceneFor, lastViews, unseenLetters, carriedAway, forgetSentView, viajouNoVeiculo, tellScene, viewUnchanged,
    telaDela, avistamentoNaMesa, withPendingSecretChecks, pendingNoteFor, arrivalNote, noteMessage, pausedUpdate, tableClients, telaDaMesaEnviada,
    tableView, syncAlarms, syncChatGlobal, syncChatScenes, syncPersonagens, syncPuzzles, batalhaNoHost, conexoesNaBatalha, batalhaDBTNoHost,
    conexoesNaBatalhaDBT, destinationUpdates, loans, snapshotFor, floorsFor, elsewhereFor, hazardEntriesIn, avisosDepoisDaTela,
    triggerEntriesIn, pruneDestinations, players, ownership, baseRadiusFor, factorFor, pendingTravels, pedeAlgo, loansFor, namesOf, waits,
    awayPlayers, destinations, laserColorOf, lastPartySent, existingMemory, avancarBroadcastsFeitos, revPorConexao,
    lerWaitsEndedInViews, zerarWaitsEndedInViews, verAVoltaDaMesa, tirarVidaPorAcertar, syncPreludio, syncPecasDeUso, syncLojas, tremParaElas,
  } = ctx

  const metodosDaDifusao: Pick<HostSession, 'broadcast' | 'listPlayers' | 'partyUpdates'> = {
    broadcast(source, partes) {
      const world = toWorld(source)
      avancarBroadcastsFeitos()
      zerarWaitsEndedInViews()
      // Antes dos recortes, e em toda cena: quem está longe da porta também não pode herdar ferrolho morto.
      podarFerrolhosDe(world)
      // G5 das fechaduras: a batalha que acabou (ou começou) desde o último envio, vista em toda cena.
      verAsBatalhasDe(world)
      // CASSINO: quem caiu ou foi expulsa deixa a máquina apagar já neste envio.
      cassinoNaSessao.verQuemEstaAceso()
      // Prazo vencido antes do mapa: o recado da volta chega e o snapshot já sai sem o ajudante.
      const outbound: Outbound[] = expireDue(world)
      // CONGELAR FICHA: o pedido que o mestre congelou sai da espera já neste envio.
      const congelados = dropFrozenTravels(world)
      outbound.push(...congelados.outbound)
      // JOGOS DE MESA: a mesa que saiu do mapa leva a partida junto (o Encerrar do mestre morava na ficha dela).
      outbound.push(...saidasDeMesaAEnviar.splice(0), ...jogoDeMesaNoHost.mesasQueSairam((propId) => cenaDaMesa(propId, world) !== undefined))
      // BROADCAST EM PARTES (O1): a cena de quem andou; os colegas dela esperam a vez, cada um na sua tarefa.
      const primeiro = partes?.primeiro
      const quemAndou = primeiro === undefined ? undefined : byClient.get(primeiro)
      const cenaDeQuemAndou = quemAndou === undefined || statusOf(quemAndou) !== 'playing' ? null : sceneFor(quemAndou, world)
      const adiados: string[] = []
      for (const [clientId, playerId] of byClient) {
        if (partes?.so !== undefined && clientId !== partes.so) continue
        if (
          cenaDeQuemAndou !== null &&
          clientId !== primeiro &&
          statusOf(playerId) === 'playing' &&
          sceneFor(playerId, world)?.sceneId === cenaDeQuemAndou.sceneId
        ) {
          adiados.push(clientId)
          continue
        }
        if (statusOf(playerId) !== 'playing') {
          // Fora de jogo a tela dele não tem recorte: quando voltar, o envio refaz.
          lastViews.delete(playerId)
          continue
        }
        // CORREIO: no ar e jogando, o ponto do Caderno já está na tela dele; o aviso passa a ser do cliente.
        unseenLetters.delete(playerId)
        // Levado a bordo de um veículo (ou por outro caminho que não passou pela
        // sessão): a troca ANTES do mapa, senão o movimento ainda sem resposta
        // (x/y da cena de antes) cai no mapa novo. O recorte da cena de antes
        // não vale para a nova: ela vai inteira.
        const landed = sceneFor(playerId, world)
        if (landed !== null && carriedAway(playerId, world)) {
          forgetSentView(playerId)
          lastViews.delete(playerId)
          const deVeiculo = viajouNoVeiculo.get(playerId)
          viajouNoVeiculo.delete(playerId)
          outbound.push({ clientId, msg: sceneChangedFor(landed.map, deVeiculo !== undefined && deVeiculo === landed.sceneId ? 'veiculo' : 'master') })
        }
        if (landed !== null) tellScene(playerId, landed)
        // SÓ A CENA QUE MUDOU: um passo no Salão não refaz o recorte de quem
        // está na Cripta. O recorte dele sairia igual ao que já está na tela.
        if (viewUnchanged(playerId, world)) continue
        // Cada um a SUA cena: quem ficou no Salão nunca recebe nada da Cripta.
        // Quem não está em cena nenhuma recebe a espera, e não a cena do editor.
        // Só para quem a tela mudou: o passo de um não reenvia o mapa aos outros.
        const { avistamento, tela: views } = telaDela(clientId, playerId, world)
        outbound.push(...avistamento.map((msg) => ({ clientId, msg })))
        if (views.length > 0) {
          const [msg, ...cards] = views
          // Quem volta da espera recebe, depois do mapa, o teste secreto pendente.
          outbound.push(...withPendingSecretChecks(playerId, clientId, msg))
          outbound.push(...cards.map((card) => ({ clientId, msg: card })))
          // O recado só para ele guardado, logo atrás do mapa — quem ganhou ficha agora o lê.
          outbound.push(...pendingNoteFor(clientId, playerId, msg))
        }
        // O recado da CENA (compartilhado): chegou (ou voltou) a uma cena com
        // recado, mesmo sem o recorte em si ter mudado.
        const scene = sceneFor(playerId, world)
        const note = arrivalNote(playerId, scene === null ? null : scene.sceneId, 'on_change')
        if (note !== null) outbound.push({ clientId, msg: noteMessage(note) })
        // Trocou de cena (pedido, "Mandar para…", reunir): a pausa é a da cena NOVA.
        outbound.push(...pausedUpdate(clientId, playerId, world))
      }
      // A tela da mesa DEPOIS dos jogadores: a memória de cada um já inclui a
      // visão deste broadcast. Um recorte só, igual para todas as telas.
      // Em partes (O1), ela sai quando a última tela adiada sair: antes, faltaria a memória dos adiados.
      const mesaAgora = partes === undefined || (partes.so === undefined ? adiados.length === 0 : partes.ultima === true)
      // TV que caiu: a última tela dela sai da conta (a queda da TV não passa pelo `porConexao`).
      for (const clientId of telaDaMesaEnviada.keys()) if (!tableClients.has(clientId)) telaDaMesaEnviada.delete(clientId)
      if (tableClients.size > 0 && mesaAgora) {
        const tela = tableView(world)
        // SÓ QUANDO MUDA: o tique da gente de fundo (R0.2a) difunde 5 vezes por segundo e a TV não recebe gente. Sem
        // isto, a vida escondida fazia a tela da mesa pulsar a cada tique, inteira. A tela montada ainda não tem `rev`
        // (R0.2b): cada TV recebe o seguinte dela, só quando a tela sai. TV nova (a resposta do `join` não conta) ou que
        // perdeu a tela (`forgetView`) recebe.
        const chave = JSON.stringify(tela)
        const avistamento = avistamentoNaMesa(world, tela)
        for (const clientId of tableClients) {
          if (telaDaMesaEnviada.get(clientId) === chave) continue
          telaDaMesaEnviada.set(clientId, chave)
          outbound.push(...avistamento.map((msg) => ({ clientId, msg })))
          outbound.push({ clientId, msg: revPorConexao.carimbarTela(clientId, tela) })
        }
      }
      // ALARME: quem chegou numa cena com alarme passa a ver; quem saiu de todas, o fim.
      outbound.push(...syncAlarms(world))
      // CHAT: quem ganhou a ficha recebe a história do global, e quem a perdeu,
      // a lista vazia; quem mudou de cena (ou ganhou, ou perdeu a ficha), a
      // história da cena de agora.
      outbound.push(...syncChatGlobal(), ...syncChatScenes(world))
      // FICHA DE PERSONAGEM: o mestre editou a ficha de alguém, ou alguém ganhou
      // ou perdeu ficha (token): só essa conexão recebe, e só o que mudou.
      outbound.push(...syncPersonagens(world))
      // PRELÚDIO: depois dos mapas — os cartões revelados a cada uma, o que foi ocultado, e a pista que saiu do caderno.
      outbound.push(...syncPreludio(world))
      // QUADRO DE INVESTIGAÇÃO E PÓRTICO COM METAL: depois do Prelúdio, porque o cartão preso mostra o que ela já sabe dele agora.
      outbound.push(...syncPecasDeUso(world))
      // A LOJA: a etiqueta que o mestre mudou, a última que outra pegou, e quem já não pode estar nela.
      outbound.push(...syncLojas(world))
      // PUZZLES: depois das fichas — a vista nova de quem está dentro (o colega pôs, o mestre mudou ou zerou).
      outbound.push(...syncPuzzles(world))
      // MISTURA LIVRE: a página que alguém abriu (ou que o mestre revelou) chega ao grupo, na mesa ou longe dela.
      outbound.push(...alquimiaNoHost.cadernosQueMudaram([...byClient.values()].filter((playerId) => statusOf(playerId) === 'playing')))
      // CASSINO: o prêmio que cresceu com a aposta de outra, e as fichas que o mestre deu ou tirou.
      outbound.push(...cassinoNaSessao.contasQueMudaram(world))
      // BATALHA F1: depois dos mapas e das fichas — o recorte da ordem só mostra fichas que a
      // tela de cada um já tem; a vez que andou, a ordem que o mestre arrastou e o fim da batalha.
      outbound.push(...batalhaNoHost.sync(conexoesNaBatalha(world), world.rpg))
      // BATALHA DBT: o recorte Dragon Ball pelas mensagens dele (cena One Piece nunca recebe `batalhaDBT.*`).
      outbound.push(...batalhaDBTNoHost.sync(conexoesNaBatalhaDBT(world), world.rpg))
      outbound.push(...tremParaElas(world))
      // Depois dos mapas: a visão nova decide que marca cada um já conhece, e
      // quem mudou de cena perde as da cena de antes.
      outbound.push(...destinationUpdates(world))
      // Empréstimo: o dono está fora, mas a ficha dele anda. O que ela vê entra
      // no explorado DELE — para ele voltar sabendo onde a ficha esteve —, e o
      // recorte montado para isso não sai pela rede.
      // Na tela adiada (O1) não: o passo que mexeu na ficha emprestada já fez isso na chamada de quem andou.
      // `'memoria'`: sem a `vida`, os números da gente de fundo do dono não mudam por uma tela que não sai.
      if (partes?.so === undefined) {
        for (const ownerId of new Set([...loans.values()].map((loan) => loan.ownerId))) {
          const scene = sceneFor(ownerId, world)
          if (scene !== null) snapshotFor(ownerId, scene.map, world, sceneNameForPlayer(scene), floorsFor(ownerId, scene, world), elsewhereFor(ownerId, world, scene), 'memoria')
        }
      }
      // ZONA DE PERIGO: o aviso vai DEPOIS do snapshot — a tela já desenha o
      // perigo quando o texto aparece. O de quem teve a tela adiada (O1) espera a tela dele sair.
      const hazards = hazardEntriesIn(world)
      for (const aviso of hazards.outbound) {
        if (!adiados.includes(aviso.clientId)) outbound.push(aviso)
        else avisosDepoisDaTela.set(aviso.clientId, [...(avisosDepoisDaTela.get(aviso.clientId) ?? []), aviso])
      }
      for (const [clientId, avisos] of [...avisosDepoisDaTela]) {
        if (adiados.includes(clientId) || (partes?.so !== undefined && clientId !== partes.so)) continue
        outbound.push(...avisos)
        avisosDepoisDaTela.delete(clientId)
      }
      // GATILHO DE ÁREA: nada vai para `outbound` — o aviso é só do mestre.
      const triggerEntries = triggerEntriesIn(world)
      return {
        outbound,
        ...(adiados.length === 0 ? {} : { recortesAdiados: adiados }),
        ...(congelados.frozen.length === 0 ? {} : { frozenTravels: congelados.frozen }),
        ...(hazards.entries.length === 0 ? {} : { hazardEntries: hazards.entries }),
        ...(triggerEntries.length === 0 ? {} : { triggerEntries }),
        // ENCONTRO MARCADO: a espera de alguém acabou no recorte (voltou ao lugar).
        ...(lerWaitsEndedInViews() ? { waitsChanged: true as const } : {}),
        ...(tirarVidaPorAcertar() ? { vidaPorAcertar: true as const } : {}),
      }
    },
    listPlayers(source) {
      const world = source === undefined ? null : toWorld(source)
      // Nome de cena só faz sentido com aventura: no mapa solto todo mundo está no mesmo lugar.
      const withScenes = world !== null && world.open.sceneId !== null
      if (world !== null) pruneDestinations(world)
      // MESA RETOMADA: a ponte pede a lista assim que a sala abre, antes de qualquer jogador; é o andar desse momento que eles lembram.
      if (world !== null) verAVoltaDaMesa(world)
      // FICHA DESFEITA (E10): o Ctrl+Z tira a ficha do mapa e a posse fica guardada, para o Ctrl+Y devolvê-la à mesma
      // pessoa. O painel só recebe a que existe em alguma cena: da que não existe, só haveria o id para mostrar.
      const noMundo = world === null ? null : new Set([world.open, ...world.background].flatMap((scene) => scene.map.tokens.map((t) => t.id)))
      return [...players.values()]
        .sort((a, b) => a.joinedAt - b.joinedAt)
        .map((p) => {
          const tokenIds = (ownership[p.playerId] ?? []).filter((id) => noMundo === null || noMundo.has(id))
          const info: PlayerInfo = {
            clientId: p.clientId,
            playerId: p.playerId,
            name: p.name,
            status: tokenIds.length > 0 ? 'playing' : 'waiting',
            connected: p.clientId !== null,
            tokenIds,
            visionRadius: baseRadiusFor(p.playerId),
            visionFactor: factorFor(p.playerId),
          }
          // No mapa solto todo mundo está (ou vai estar) no mapa aberto.
          let visionScene: HostScene | null = world !== null && !withScenes ? world.open : null
          // O selo da lista Cenas nasce e morre com o pedido: aprovar, recusar
          // e cair a conexão já tiram o jogador de `pendingTravels`.
          const pending = pendingTravels.get(p.playerId)
          if (pending !== undefined) {
            info.travelPending = true
            info.travelRequest = {
              requestId: pending.requestId,
              toSceneName: pending.request.toSceneName,
              tipo: pending.trancada === true ? 'trancada' : pending.barradaPorId !== undefined ? 'barrada' : 'comum',
            }
          }
          if (pedeAlgo(p.playerId)) info.pedindo = true
          // CABINE DE TRANSPORTE: o ocupante é quem embarcou E ainda tem a cabine
          // na parada do embarque (o mestre pode tê-la levado; sem o mundo, vale o embarque).
          const embarque = pending?.embarque
          if (embarque !== undefined) {
            const cabine = world?.cabines?.find((c) => c.id === embarque.cabineId)
            if (world === null || (cabine !== undefined && sameDestination(cabine.atual, embarque.parada))) info.naCabine = embarque.cabineId
          }
          if (p.disconnectedAt !== null) info.disconnectedAt = p.disconnectedAt
          const lent = loansFor(p.playerId)
          if (lent.size > 0) info.loans = Object.fromEntries([...lent].map(([tokenId, contrato]) => [tokenId, { ...contrato }]))
          const lentTo = namesOf([...loans.values()].filter((loan) => loan.ownerId === p.playerId).map((loan) => loan.borrowerId))
          if (lentTo.length > 0) info.lentTo = lentTo
          const borrowedFrom = namesOf([...loans.values()].filter((loan) => loan.borrowerId === p.playerId).map((loan) => loan.ownerId))
          if (borrowedFrom.length > 0) info.borrowedFrom = borrowedFrom
          const borrowedTokenIds = info.tokenIds.filter((tokenId) => loans.get(tokenId)?.borrowerId === p.playerId)
          if (borrowedTokenIds.length > 0) info.borrowedTokenIds = borrowedTokenIds
          const wait = waits.get(p.playerId)
          if (wait !== undefined) {
            info.waiting = { until: wait.until }
            if (wait.who !== undefined) info.waiting.who = wait.who
            if (wait.where !== undefined) info.waiting.where = wait.where
          }
          if (awayPlayers.has(p.playerId)) info.away = true
          if (withScenes && info.status === 'playing') {
            const scene = sceneFor(p.playerId, world)
            // Sem cena, o painel o mostra aguardando: é o que a tela dele diz, e
            // é o que leva o mestre a dar outra ficha a ele.
            if (scene === null) info.status = 'waiting'
            else {
              info.sceneName = scene.name
              if (scene.sceneId !== null) info.sceneId = scene.sceneId
              visionScene = scene
            }
          }
          // O mestre vê toda marca: é ele quem conduz. Depois do prune, a marca está na cena do dono.
          const mark = destinations.get(p.playerId)
          const markScene = world === null || mark === undefined ? null : sceneFor(p.playerId, world)
          if (mark !== undefined && markScene !== null) info.destination = { x: mark.x, y: mark.y, color: laserColorOf(p.playerId, markScene.map) }
          const cells = visionScene === null ? undefined : readSceneVisionCells(visionScene.map.visionCells)
          if (cells !== undefined) info.sceneVisionCells = cells
          return info
        })
    },

    partyUpdates(source) {
      const world = toWorld(source)
      const ordered = [...players.values()].sort((a, b) => a.joinedAt - b.joinedAt)
      // A cena de cada um, uma vez só (chave `sceneKey`). `null` = não está em
      // cena: ainda sem ficha, ou com a ficha fora de toda cena aberta. Esse
      // jogador fica 'longe' para todos — está na mesa, mas não ao lado de
      // ninguém. Sumir da lista seria justamente o "caiu, saiu ou está longe?"
      // que a lista existe para responder.
      const sceneOf = new Map<string, string | null>()
      for (const p of ordered) {
        const scene = statusOf(p.playerId) === 'playing' ? sceneFor(p.playerId, world) : null
        sceneOf.set(p.playerId, scene === null ? null : sceneKey(scene))
      }
      // Conexão que já caiu não recebe mais nada: a chave dela só ocuparia memória.
      for (const clientId of lastPartySent.keys()) {
        if (!byClient.has(clientId)) lastPartySent.delete(clientId)
      }
      const outbound: Outbound[] = []
      for (const [clientId, viewerId] of byClient) {
        const mine = sceneOf.get(viewerId) ?? null
        // As fichas de colegas que ESTE jogador recebeu no último recorte (`partyTokens`): só delas sai o id,
        // para o chat achar a foto de quem falou. Ficha no escuro, escondida ou de outra cena não entra.
        const viewerScene = statusOf(viewerId) === 'playing' ? sceneFor(viewerId, world) : null
        const seen = new Set(viewerScene === null ? [] : (existingMemory(viewerId, viewerScene.map)?.party ?? []))
        const members: PartyMember[] = ordered
          .filter((p) => p.playerId !== viewerId)
          .map((p) => {
            const member: PartyMember = { playerId: p.playerId, name: p.name, where: partyWhere(p, mine, sceneOf.get(p.playerId) ?? null) }
            const tokenIds = (ownership[p.playerId] ?? []).filter((id) => seen.has(id)).slice(0, PARTY_TOKEN_IDS_MAX)
            return tokenIds.length === 0 ? member : { ...member, tokenIds }
          })
        const key = JSON.stringify(members)
        if (lastPartySent.get(clientId) === key) continue
        lastPartySent.set(clientId, key)
        outbound.push({ clientId, msg: { type: 'party.update', members } })
      }
      return { outbound }
    },
  }

  return { metodosDaDifusao }
}

/**
 * Onde `other` está para quem vê da cena `viewerScene`. Desconectado vence
 * tudo: a ficha dele pode estar na mesma cena, mas ninguém a move. Sem cena
 * própria (`null`), ninguém está "aqui" com ele.
 */
function partyWhere(other: PlayerRecord, viewerScene: string | null, otherScene: string | null): PartyWhere {
  if (other.clientId === null) return 'fora'
  return viewerScene !== null && otherScene === viewerScene ? 'aqui' : 'longe'
}
