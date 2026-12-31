import type { RegistroDeEstado, VidaPorJogador } from '../registroDeEstado'
import type { CenariosNaSessao } from '../cenariosNaSessao'
import type { DancaNoHost } from '../dancaNoHost'
import type { FogoNoHost } from '../fogoNoHost'
import type { BolhaNoHost } from '../bolhaNoHost'
import type { AlavancaNoHost } from '../alavancaNoHost'
import type { AlquimiaNoHost } from '../alquimiaNoHost'
import type { CassinoNaSessao } from './cassinoNaSessao'
import type { PescaNoHost } from '../pescaNoHost'
import type { TiroNoHost } from '../tiroNoHost'
import type { JogoDeMesaNoHost } from '../jogoDeMesaNoHost'
import type { BatalhaNoHost, ConexaoNaBatalha } from '../batalhaNoHost'
import type { BatalhaDBTNoHost, ConexaoNaBatalhaDBT } from '../batalhaDBTNoHost'
import { VISION_RADIUS_MAX, VISION_RADIUS_MIN, MAX_SCENE_MEMORIES_PER_PLAYER } from './limitesDaSessao'
import { type HostWorld, allScenes, sceneKey } from './mundoDaSessao'
import { type SeatOption, REQ_ID_MAX_LENGTH, SEAT_OPTIONS_MAX, clampSeatOptionName, type SeatClaimState, type MyNotesSetMessage, type HostMessage, type JoinMessage, type NoteEntry, type ClueEntry } from '../protocol'
import { claimableTokensForPlayer } from '../../lib/fogFilter'
import { type Outbound, type PlayerStatus } from './tiposDosPedidos'
import { type HostResult, type HeldTokens, type LoanReturn, type ReclaimedSeat, type FichasPeloNome, type CharacterTokensGiven, type EntradaComConta } from './resultadoDaSessao'
import { type PlayerRecord, type PendingLetter, type SecretCheckRecord, type PlayerWait } from './registrosDaSessao'
import { type SavedSeat, type SavedSeatExploration, type SavedSeatNotes } from '../../lib/savedTable'
import { normalizeName } from './utilidadesDaSessao'
import { type PlayerMemory, restoredMemoryOf, inheritMemory, sceneMemoryId } from '../memoriaNoHost'
import { type PlanMemory } from '../../lib/fogFilter'
import { salasFechadasSoPara, somarPlantasSemAsSalas } from './plantaLembradaNaSessao'
import { herdarAberturas, herdarLembrancaDeCima } from './lembrancaDeCima'
import { MY_NOTES_MIN_INTERVAL_MS, MY_NOTES_MAX, type PersonalNote } from '../../lib/minhasNotas'
import { personagensDoNome } from '../../lib/livros/jogadores'
import { type Personagem } from '../../lib/personagem'
import { type ContaNaSala } from '../../lib/contasDosJogadores'
import { type MotivoDoEsquecer } from '../registroDeEstado'
import { type HostSessionOptions } from '../contratoDaSessao'
import { type SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { type MarcaDaBase } from '../nuvem/emissor'
import { type CondicaoPropria, type TokenContract } from '../../types/map'
import { type PecaDeColecao } from '../../lib/colecao'
import { type SentView, type SnapshotMessage, type TelaMontada, type TelaSemRev } from '../telaEnviadaNoHost'
import { type RevPorConexao } from './revPorConexao'
import { type LeituraDoPatch } from '../viewPatch'
import type { NevoaDoGrupoNaSessao } from './nevoaDoGrupoNaSessao'

// ENTRADA NA SESSÃO: o jogador chega à mesa. As fichas para escolher (assentos), o join com
// nome ou com conta, o que ele recebe ao entrar, as anotações guardadas pelo nome, o esquecer
// e a fusão de dois registros do mesmo jogador. Saiu de hostSession.ts (Fase 3).

/** Como a ficha livre de nome em branco aparece na lista de quem chega. */
const SEAT_OPTION_UNNAMED = 'Ficha sem nome'
/** A chave da lista vazia: é o que a conexão tem antes do primeiro `seat.options` (e logo depois de um `welcome`, que a apaga no jogador). */
const NO_SEAT_OPTIONS_KEY = '[]'

export interface ContextoDaEntrada {
  /** PRELÚDIO: tira do caderno dela o que foi ocultado; os cartões que ela já pode ler (`preludioNaSessao.ts`). */
  limparCaderno: (playerId: string, world: HostWorld) => { sairam: string[]; mudou: boolean }
  preludioNaEntrada: (clientId: string, playerId: string) => Outbound[]
  tremNaEntrada: (clientId: string, world: HostWorld) => Outbound[]
  options: HostSessionOptions
  now: () => number
  randomId: () => string
  porJogador: RegistroDeEstado<VidaPorJogador, MotivoDoEsquecer>
  players: Map<string, PlayerRecord>
  byClient: Map<string, string>
  ownership: Record<string, string[]>
  memories: Map<string, Map<string, PlayerMemory>>
  currentScene: Map<string, string>
  awayPlayers: Set<string>
  personagensEnviados: Map<string, { sistema: SistemaDeRpg | null; personagens: readonly Personagem[]; tokens: string; marca: MarcaDaBase }>
  criadasEnviadas: Map<string, { personagens: readonly Personagem[]; criadas: readonly CondicaoPropria[] | undefined; texto: string }>
  visionOverrides: Map<string, number>
  notebooks: Map<string, NoteEntry[]>
  awayNotes: Map<string, NoteEntry[]>
  cluebooks: Map<string, { source: string; entry: ClueEntry; peca: PecaDeColecao | null }[]>
  pinAudiences: Map<string, Set<string>>
  tableClients: Set<string>
  pausedSent: Map<string, boolean>
  lastPartySent: Map<string, string>
  pendingReturns: Map<string, string>
  loans: Map<string, { ownerId: string; borrowerId: string }>
  pendingSeats: SavedSeat[]
  pendingExploration: Map<string, SavedSeatExploration>
  myNotes: Map<string, PersonalNote[]>
  lastMyNotesAt: Map<string, number>
  parkedMyNotes: Map<string, SavedSeatNotes>
  /** A VISTA DO JOGADOR: o último envio por jogador; a conexão nova a recebe de novo. */
  vistasEnviadas: Map<string, string>
  /** A VIAGEM: idem (`net/viagemNoHost.ts`). */
  viagensEnviadas: Map<string, string>
  claimedSeats: Map<string, { seat: SavedSeat; given: string[]; exploration: SavedSeatExploration | undefined; restoredMapIds: string[] }>
  helperLoans: Map<string, { playerId: string; contrato: TokenContract }>
  pendingLetters: Map<string, PendingLetter>
  chatSceneSent: Map<string, string | null>
  chatGlobalSent: Set<string>
  imagensSent: Map<string, boolean>
  sussurroSent: Set<string>
  sentDestinations: Map<string, string>
  pendingSeatClaims: Map<string, { requestId: string; tokenId: string }>
  lastSeatOptionsSent: Map<string, string>
  secretReveals: Map<string, Set<string>>
  pinReceived: Map<string, Set<string>>
  pinRead: Map<string, Set<string>>
  cenarios: CenariosNaSessao
  secretChecks: Map<string, SecretCheckRecord>
  dancaNoHost: DancaNoHost
  fogoNoHost: FogoNoHost
  bolhaNoHost: BolhaNoHost
  alavancaNoHost: AlavancaNoHost
  alquimiaNoHost: AlquimiaNoHost
  cassinoNaSessao: Pick<CassinoNaSessao, 'entrou'>
  loja: { entrou: (playerId: string, world: HostWorld) => Outbound[] }
  pescaNoHost: PescaNoHost
  tiroNoHost: TiroNoHost
  jogoDeMesaNoHost: JogoDeMesaNoHost
  batalhaNoHost: BatalhaNoHost
  batalhaDBTNoHost: BatalhaDBTNoHost
  lostSecretCheckCard: Set<string>
  sentViews: Map<string, SentView>
  patchClients: Map<string, LeituraDoPatch>
  /** R0.2b: a tela da entrada leva o `rev` seguinte da conexão, carimbado quando sai. */
  revPorConexao: RevPorConexao
  /** O `ownershipRev += 1` do closure (é `let`). */
  avancarOwnershipRev: () => void
  /** O `viewEpoch += 1` do closure (é `let`). */
  avancarViewEpoch: () => void
  waits: Map<string, PlayerWait>
  /** Lê e zera o `waitsEndedInViews` do closure (é `let`). */
  lerWaitsEndedInViews: () => boolean
  zerarWaitsEndedInViews: () => void
  statusOf: (playerId: string) => PlayerStatus
  nextPlaceId: (playerId: string) => string
  viewFor: (playerId: string, world: HostWorld, arrived: 'on_change' | 'always') => [TelaMontada, ...HostMessage[]]
  colecoesMessage: (playerId: string) => HostMessage | null
  notebookMessage: (book: NoteEntry[], unread: string[]) => HostMessage
  takeUnseenLetters: (playerId: string, book: NoteEntry[]) => string[]
  pausedUpdate: (clientId: string, playerId: string, world: HostWorld) => Outbound[]
  pendingNoteFor: (clientId: string, playerId: string, view: HostMessage | undefined) => Outbound[]
  dropPlanGrants: (playerId: string, sceneId: string | null) => void
  seedSentView: (clientId: string, playerId: string, world: HostWorld, snapshot: SnapshotMessage) => void
  /** CIDADE GRANDE (P35): a tela só com o pedaço da cidade que cabe nesta mensagem. */
  emPedacos: (clientId: string, playerId: string, world: HostWorld, tela: TelaSemRev, jaTem: null) => TelaSemRev
  forgetSentView: (playerId: string) => void
  waitStateOf: (wait: PlayerWait | undefined) => HostMessage
  reply: (clientId: string, msg: HostMessage) => HostResult
  awayMessage: (playerId: string) => HostMessage
  waitingIfLostLast: (playerId: string, wasPlaying: boolean) => Outbound[]
  withPendingSecretChecks: (playerId: string, clientId: string, view: HostMessage) => Outbound[]
  syncAlarms: (world: HostWorld) => Outbound[]
  uniqueName: (wanted: string, playerId: string) => string
  handleTableJoin: (clientId: string, msg: JoinMessage, world: HostWorld) => HostResult
  personagensUpdate: (clientId: string, playerId: string, world: HostWorld) => Outbound[]
  criadasUpdate: (clientId: string, playerId: string, world: HostWorld) => Outbound[]
  conexaoNaBatalha: (clientId: string, playerId: string, world: HostWorld) => ConexaoNaBatalha
  conexaoNaBatalhaDBT: (clientId: string, playerId: string, world: HostWorld) => ConexaoNaBatalhaDBT
  chatSceneUpdate: (clientId: string, playerId: string, world: HostWorld) => Outbound[]
  chatGlobalUpdate: (clientId: string, playerId: string) => Outbound[]
  pruneDestinations: (world: HostWorld) => void
  destinationUpdateFor: (clientId: string, playerId: string, world: HostWorld) => Outbound[]
  forgetPointActionsOf: (playerId: string) => void
  forgetTradesOf: (playerId: string) => void
  forgetTravelsOf: (playerId: string) => void
  puzzleNaVolta: (clientId: string, playerId: string, world: HostWorld) => Outbound[]
  /** NÉVOA DO GRUPO: quem entrou, e quando tinha saído. */
  nevoaDoGrupo: Pick<NevoaDoGrupoNaSessao, 'entrou'>
  voltouComAMesa: (memory: PlayerMemory, mapId: string, world: HostWorld) => void
  plantaEmDia: (memory: PlayerMemory) => boolean
  guardarPlanta: (memory: PlayerMemory, plan: PlanMemory) => void
  levarPlanta: (de: PlayerMemory, para: PlayerMemory) => void
}

export function criarEntradaNaSessao(ctx: ContextoDaEntrada) {
  const {
    limparCaderno, preludioNaEntrada, tremNaEntrada, options, now, randomId, porJogador, players, byClient, ownership, memories, currentScene, awayPlayers,
    personagensEnviados, criadasEnviadas, visionOverrides, notebooks, awayNotes, cluebooks, pinAudiences,
    tableClients, pausedSent, lastPartySent, pendingReturns, loans, pendingSeats, pendingExploration, myNotes,
    lastMyNotesAt, parkedMyNotes, vistasEnviadas, viagensEnviadas, claimedSeats, helperLoans, pendingLetters, chatSceneSent, chatGlobalSent, imagensSent, sussurroSent,
    sentDestinations, pendingSeatClaims, lastSeatOptionsSent, secretReveals, pinReceived, pinRead, cenarios,
    secretChecks, dancaNoHost, fogoNoHost, bolhaNoHost, alavancaNoHost, alquimiaNoHost, cassinoNaSessao, loja, pescaNoHost, tiroNoHost, jogoDeMesaNoHost,
    batalhaNoHost, batalhaDBTNoHost, lostSecretCheckCard, sentViews, patchClients, revPorConexao, avancarOwnershipRev, avancarViewEpoch, waits,
    lerWaitsEndedInViews, zerarWaitsEndedInViews, statusOf, nextPlaceId, viewFor, colecoesMessage, notebookMessage, takeUnseenLetters,
    pausedUpdate, pendingNoteFor, dropPlanGrants, seedSentView, emPedacos, forgetSentView, waitStateOf, reply, awayMessage,
    waitingIfLostLast, withPendingSecretChecks, syncAlarms, uniqueName, handleTableJoin, personagensUpdate,
    criadasUpdate, conexaoNaBatalha, conexaoNaBatalhaDBT, chatSceneUpdate, chatGlobalUpdate, pruneDestinations,
    destinationUpdateFor, forgetPointActionsOf, forgetTradesOf, forgetTravelsOf, puzzleNaVolta, nevoaDoGrupo,
    voltouComAMesa, plantaEmDia, guardarPlanta, levarPlanta,
  } = ctx

  const clampRadius = (radius: number): number => Math.min(VISION_RADIUS_MAX, Math.max(VISION_RADIUS_MIN, radius))

  /** Fichas que já têm dono, fora `playerId`. */
  const tokensOwnedByOthers = (playerId: string): Set<string> => {
    const taken = new Set<string>()
    for (const [owner, tokens] of Object.entries(ownership)) {
      if (owner !== playerId) for (const tokenId of tokens) taken.add(tokenId)
    }
    return taken
  }

  /**
   * QUEM CHEGA ESCOLHE A FICHA: as fichas livres, iguais para todo jogador sem
   * personagem. Entram as que o mestre marcou "Ficha de jogador" em qualquer
   * cena servida; saem as que já são de alguém — conectado ou fora — e as do
   * assento guardado de quem ainda não voltou. O que pode ir pela rede é o
   * recorte de `claimableTokensForPlayer`: id e nome, nada mais.
   */
  const seatOptionsFor = (world: HostWorld): SeatOption[] => {
    const taken = new Set<string>()
    for (const tokens of Object.values(ownership)) for (const tokenId of tokens) taken.add(tokenId)
    for (const seat of pendingSeats) for (const tokenId of seat.tokenIds) taken.add(tokenId)
    return claimableTokensForPlayer(
      allScenes(world).map((scene) => scene.map),
      taken,
    )
      // Id que o pedido não conseguiria devolver (`seat.claim` tem o teto de id) não é oferecido.
      .filter(({ tokenId }) => tokenId.length <= REQ_ID_MAX_LENGTH)
      .slice(0, SEAT_OPTIONS_MAX)
      // Nome em branco derrubaria a lista inteira no jogador (`parseSeatOptions`).
      .map(({ tokenId, name }) => ({ tokenId, name: name.trim() === '' ? SEAT_OPTION_UNNAMED : clampSeatOptionName(name) }))
  }

  /**
   * `seat.options` para esta conexão, só se a lista mudou desde o último envio
   * a ela. Nada enviado vale lista vazia (o jogador sem lista vê a espera de
   * sempre): mesa sem ficha de jogador marcada não manda nada a ninguém.
   */
  const seatOptionsIfChanged = (clientId: string, world: HostWorld): Outbound[] => {
    const tokens = seatOptionsFor(world)
    const key = JSON.stringify(tokens)
    if ((lastSeatOptionsSent.get(clientId) ?? NO_SEAT_OPTIONS_KEY) === key) return []
    lastSeatOptionsSent.set(clientId, key)
    return [{ clientId, msg: { type: 'seat.options', tokens } }]
  }

  const seatClaimReply = (clientId: string, state: SeatClaimState): HostResult => reply(clientId, { type: 'seat.claim.state', state })

  const findSeatClaim = (requestId: string): { playerId: string; tokenId: string } | undefined => {
    for (const [playerId, claim] of pendingSeatClaims) {
      if (claim.requestId === requestId) return { playerId, tokenId: claim.tokenId }
    }
    return undefined
  }

  /**
   * As fichas do assento de `playerId`: as do mapa e as que a ponte guardou
   * para ele. A emprestada não entra: é do assento do dono.
   */
  const seatTokensOf = (playerId: string, held: HeldTokens | undefined): string[] => [
    ...new Set([...(ownership[playerId] ?? []).filter((tokenId) => loans.get(tokenId)?.borrowerId !== playerId), ...(held?.get(playerId) ?? [])]),
  ]

  /**
   * Encerra os empréstimos das fichas de `ownerId`: cada uma sai de quem a
   * jogava e fica só com o dono. Quem ficou sem ficha nenhuma volta à espera.
   */
  const endLoansOf = (ownerId: string): { outbound: Outbound[]; returned: LoanReturn[] } => {
    const returned: LoanReturn[] = []
    // Por quem jogava: se jogava antes de perder a ficha (para o "volta à espera").
    const wasPlaying = new Map<string, boolean>()
    for (const [tokenId, loan] of loans) {
      if (loan.ownerId !== ownerId) continue
      loans.delete(tokenId)
      const held = ownership[loan.borrowerId]
      if (held === undefined) continue
      if (!wasPlaying.has(loan.borrowerId)) wasPlaying.set(loan.borrowerId, held.length > 0)
      ownership[loan.borrowerId] = held.filter((t) => t !== tokenId)
      returned.push({ ownerId, borrowerId: loan.borrowerId, tokenId })
    }
    // Troca de posse: nenhuma tela sai do cache (`SentView.ownershipRev`).
    if (returned.length > 0) avancarOwnershipRev()
    const outbound = [...wasPlaying].flatMap(([borrowerId, playing]) => waitingIfLostLast(borrowerId, playing))
    return { outbound, returned }
  }

  /** `loansReturned` só quando algo voltou: o integrador só refaz o mapa de todos quando precisa. */
  const loansReturnedField = (returned: LoanReturn[]): { loansReturned?: LoanReturn[] } => (returned.length === 0 ? {} : { loansReturned: returned })

  /** Nomes (sem repetir) de `playerIds`, na ordem; quem já saiu da lista não conta. */
  const namesOf = (playerIds: readonly string[]): string[] => [
    ...new Set(playerIds.flatMap((playerId) => {
      const name = players.get(playerId)?.name
      return name === undefined ? [] : [name]
    })),
  ]

  /** Quem ocupa assento na mesa gravada: os jogadores com ficha, na ordem em que entraram. */
  const seatedPlayers = (held: HeldTokens | undefined): PlayerRecord[] =>
    [...players.values()].sort((a, b) => a.joinedAt - b.joinedAt).filter((p) => seatTokensOf(p.playerId, held).length > 0)

  /**
   * O nome com que o jogador é gravado. Quem retomou grava com o nome do
   * assento, não com o "Ana (2)" que a sala lhe deu: na próxima retomada,
   * digitar "Ana" ainda o reencontra.
   */
  const seatNameOf = (p: PlayerRecord): string => claimedSeats.get(p.playerId)?.seat.name ?? keptNameOf(p)

  /**
   * O nome com que o que é DELE fica guardado (notas, assento). Com conta, o
   * da conta: a "Ana (2)" que a sala lhe deu, ao lado de uma Ana sem conta,
   * guardaria as notas num nome que a conta nunca reencontra.
   */
  const keptNameOf = (p: PlayerRecord): string => p.conta?.nome ?? p.name

  const buildSavedSeats = (held: HeldTokens | undefined): SavedSeat[] => {
    const seats: SavedSeat[] = []
    const owned = new Set<string>()
    const seated = new Set<string>()
    for (const p of seatedPlayers(held)) {
      const tokenIds = seatTokensOf(p.playerId, held)
      for (const tokenId of tokenIds) owned.add(tokenId)
      const name = seatNameOf(p)
      seated.add(normalizeName(name))
      const premioDaDanca = dancaNoHost.premioEsperando(p.playerId)
      seats.push({ name, tokenIds: [...tokenIds], visionRadius: visionOverrides.get(p.playerId) ?? null, sceneKey: currentScene.get(p.playerId) ?? null, ...(premioDaDanca === undefined ? {} : { premioDaDanca }) })
    }
    // Quem ainda não voltou continua na mesa, menos as fichas que o mestre já deu a outro.
    for (const seat of pendingSeats) {
      if (seated.has(normalizeName(seat.name))) continue
      const tokenIds = seat.tokenIds.filter((tokenId) => !owned.has(tokenId))
      if (tokenIds.length > 0) seats.push({ ...seat, tokenIds })
    }
    return seats
  }

  /**
   * Retomar a mesa: devolve a `playerId` o mapa explorado de cada cena do
   * assento, na ordem gravada (da usada há mais tempo à mais recente), até o
   * teto de cenas — mais as cenas de `withSeatTokens` (onde estão as fichas
   * devolvidas), que nunca ficam de fora, como em `memoryFor`. Cena com fio
   * torto fica de fora; as outras voltam. Os pisos de cima voltam antes, como os mais antigos: no teto, são os primeiros a sair.
   * Devolve as chaves das memórias restauradas (`sceneMemoryId`).
   */
  const restoreMemories = (playerId: string, exploration: SavedSeatExploration, withSeatTokens: ReadonlySet<string>, world: HostWorld): string[] => {
    const byScene = memories.get(playerId) ?? new Map<string, PlayerMemory>()
    const restored: string[] = []
    const firstNewest = exploration.scenes.length - MAX_SCENE_MEMORIES_PER_PLAYER
    const kept = exploration.scenes.filter((scene, index) => index >= firstNewest || withSeatTokens.has(scene.mapId))
    const pisosDeCima = (exploration.pisosDeCima ?? []).slice(-MAX_SCENE_MEMORIES_PER_PLAYER)
    for (const { piso, scene } of [...pisosDeCima.map((scene) => ({ piso: scene.piso, scene })), ...kept.map((scene) => ({ piso: 0, scene }))]) {
      const memory = restoredMemoryOf(scene)
      if (memory === null) continue
      const memoryId = sceneMemoryId({ id: scene.mapId }, piso)
      byScene.delete(memoryId)
      const daMesa: PlayerMemory = { ...memory, place: nextPlaceId(playerId) }
      byScene.set(memoryId, daMesa)
      voltouComAMesa(daMesa, scene.mapId, world)
      restored.push(memoryId)
    }
    if (byScene.size > 0) memories.set(playerId, byScene)
    return restored
  }

  /**
   * Retomar a mesa: quem entra (sem resume) com o nome de um assento guardado
   * reencontra as fichas dele — só as que ainda existem em alguma cena e não
   * têm outro dono —, o raio, a cena e o mapa explorado. Sem nenhuma ficha que sobre, o assento
   * continua esperando e a pessoa entra sem personagem, como hoje.
   *
   * `typedName` é o nome DIGITADO, antes do `uniqueName`: depois de um
   * "Desfazer", quem pegou o assento por engano continua na sala com o nome,
   * e a Ana de verdade entra "Ana (2)" — o assento continua sendo dela.
   */
  const reclaimSeat = (record: PlayerRecord, typedName: string, world: HostWorld): ReclaimedSeat | undefined => {
    const wanted = normalizeName(typedName)
    const index = pendingSeats.findIndex((seat) => normalizeName(seat.name) === wanted)
    if (index < 0) return undefined
    const seat = pendingSeats[index]
    const inWorld = new Set(allScenes(world).flatMap((scene) => scene.map.tokens.map((token) => token.id)))
    const taken = tokensOwnedByOthers(record.playerId)
    const given = seat.tokenIds.filter((tokenId) => inWorld.has(tokenId) && !taken.has(tokenId))
    if (given.length === 0) return undefined
    pendingSeats.splice(index, 1)
    const exploration = pendingExploration.get(wanted)
    pendingExploration.delete(wanted)
    const withSeatTokens = new Set(allScenes(world).filter((scene) => scene.map.tokens.some((token) => given.includes(token.id))).map(sceneKey))
    const restoredMapIds = exploration === undefined ? [] : restoreMemories(record.playerId, exploration, withSeatTokens, world)
    claimedSeats.set(record.playerId, { seat, given, exploration, restoredMapIds })
    ownership[record.playerId] = [...new Set([...(ownership[record.playerId] ?? []), ...given])]
    if (seat.visionRadius !== null) visionOverrides.set(record.playerId, clampRadius(seat.visionRadius))
    // Só desempate: `sceneFor` ignora a chave se ele não tiver ficha naquela cena.
    if (seat.sceneKey !== null) currentScene.set(record.playerId, seat.sceneKey)
    if (seat.premioDaDanca !== undefined) dancaNoHost.reporPremio(record.playerId, seat.name, seat.premioDaDanca)
    // O nome GUARDADO: o mestre lê "Ana voltou", não o "ana" que ela digitou agora.
    return { playerId: record.playerId, name: seat.name, tokenIds: given }
  }

  /**
   * MINHAS NOTAS: as guardadas com este nome (o DIGITADO, como o assento da
   * mesa retomada) passam a ser de quem entrou. Quem já tem notas fica com as dele.
   */
  const claimMyNotes = (playerId: string, typedName: string): void => {
    const key = normalizeName(typedName)
    const parked = parkedMyNotes.get(key)
    if (parked === undefined || myNotes.has(playerId)) return
    parkedMyNotes.delete(key)
    myNotes.set(playerId, parked.notes)
  }

  /**
   * Quem sai da lista deixa as notas guardadas pelo nome — voltando com ele, as
   * reencontra; nenhum outro jogador as herda. Já havendo notas guardadas com
   * o nome, ficam as que já estavam.
   */
  const parkMyNotes = (playerId: string): void => {
    const notes = myNotes.get(playerId)
    const record = players.get(playerId)
    myNotes.delete(playerId)
    lastMyNotesAt.delete(playerId)
    if (notes === undefined || notes.length === 0 || record === undefined) return
    const kept = keptNameOf(record)
    const key = normalizeName(kept)
    if (!parkedMyNotes.has(key)) parkedMyNotes.set(key, { name: kept, notes })
  }

  /**
   * MINHAS NOTAS: a lista inteira, de todos os mapas, só a quem as escreveu. O
   * host não confere ponto nem mapa — a nota é do jogador e só volta a ele —,
   * só a forma e os tetos (`parsePersonalNoteList`) e o ritmo: dentro do
   * intervalo a lista não é guardada e a tela ouve `too_soon` para mandar de novo.
   */
  function handleMyNotesSet(clientId: string, msg: MyNotesSetMessage): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const at = now()
    const last = lastMyNotesAt.get(playerId)
    if (last !== undefined && at - last < MY_NOTES_MIN_INTERVAL_MS) return reply(clientId, { type: 'mynotes.rejected', reason: 'too_soon' })
    lastMyNotesAt.set(playerId, at)
    myNotes.set(playerId, msg.notes.slice(0, MY_NOTES_MAX).map((note) => ({ ...note })))
    return { outbound: [], myNotesChanged: true }
  }

  /**
   * O que a conexão de quem entra, volta (resume) ou passa a ser outra pessoa
   * ("É ela") recebe logo depois do `welcome`: o mapa (ou a espera), o caderno
   * e as pistas dele, os cartões que vêm com o mapa, o recado só para ele que
   * ficou guardado, a pausa da cena e o alarme.
   */
  const entryOutbound = (clientId: string, playerId: string, world: HostWorld): Outbound[] => {
    // ENCONTRO MARCADO: quem chama lê `waitsEndedInViews` depois (a espera acabou no recorte da volta).
    zerarWaitsEndedInViews()
    const waiting: [TelaMontada] = [{ type: 'lobby.waiting' }]
    // `montada`: o snapshot (ou a espera); `cards`: os cartões que vêm atrás dele (texto da Sala, recado da cena).
    const [montada, ...cards] = statusOf(playerId) === 'playing' ? viewFor(playerId, world, 'always') : waiting
    // O CARIMBO (R0.2b): a tela sai agora com o `rev` seguinte DESTA conexão. Se ela já tinha tela (a "Ana (2)" que
    // virou Ana, a aba que volta na mesma conexão), o número segue o dela e a página não a descarta como velha.
    const next = revPorConexao.carimbarTela(clientId, montada.type === 'snapshot' ? emPedacos(clientId, playerId, world, montada, null) : montada)
    const outbound: Outbound[] = []
    // Retomada de quem está no Volto já: a tela sabe que está fora ANTES de o mapa chegar.
    if (awayPlayers.has(playerId)) outbound.push({ clientId, msg: awayMessage(playerId) })
    // TESTE SECRETO: o pedido que ficou aberto volta logo depois do mapa.
    outbound.push(...withPendingSecretChecks(playerId, clientId, next))
    if (next.type === 'snapshot') seedSentView(clientId, playerId, world, next)
    else sentViews.delete(clientId)
    // O caderno vem antes do cartão: o cliente já tem o recado guardado quando o cartão reabre.
    const book = notebooks.get(playerId) ?? []
    if (book.length > 0) outbound.push({ clientId, msg: notebookMessage(book, takeUnseenLetters(playerId, book)) })
    // MINHAS PISTAS: é o que faz a pista sobreviver a recarregar a página. Só a entrada, nunca a `source`.
    // PRELÚDIO: o que foi ocultado enquanto ela estava fora sai antes de o caderno ir.
    limparCaderno(playerId, world)
    const clues = cluebooks.get(playerId) ?? []
    if (clues.length > 0) outbound.push({ clientId, msg: { type: 'clues.book', clues: clues.map((item) => ({ ...item.entry })) } })
    // O QUE VOCÊS JÁ SABEM: os cartões do Prelúdio revelados a ela, sem abrir nenhum.
    outbound.push(...preludioNaEntrada(clientId, playerId))
    // COLEÇÃO DE PISTAS: depois do caderno, para a casa cheia já achar a pista que reabre.
    const colecoes = colecoesMessage(playerId)
    if (colecoes !== null) outbound.push({ clientId, msg: colecoes })
    // MINHAS NOTAS: é o que faz a nota sobreviver a recarregar a página e à sessão seguinte. A tela que mudou a lista
    // fora do ar a manda de novo depois do `welcome`. Vazia também vai: a que o "Desfazer" esvaziou com ele fora do ar
    // tem de sair da tela. Quem nunca anotou não tem lista, e nada sai.
    const notes = myNotes.get(playerId)
    if (notes !== undefined) outbound.push({ clientId, msg: { type: 'mynotes.book', notes: notes.map((note) => ({ ...note })) } })
    // FORA DO AR: a fila sai uma vez só, por último (é o cartão por cima). O
    // recado da cena que já está nela não abre um segundo cartão.
    const away = awayNotes.get(playerId) ?? []
    awayNotes.delete(playerId)
    const awayIds = new Set(away.map((entry) => entry.id))
    for (const msg of cards) {
      if (msg.type === 'scene.note' && awayIds.has(msg.id)) continue
      outbound.push({ clientId, msg })
    }
    if (away.length > 0) outbound.push({ clientId, msg: { type: 'notes.away', notes: away.map((entry) => ({ ...entry })) } })
    // ENCONTRO MARCADO: recarregou a página esperando — a espera volta com o que falta.
    const wait = waits.get(playerId)
    if (wait !== undefined) outbound.push({ clientId, msg: waitStateOf(wait) })
    // Conexão nova começa sem marca nenhuma na tela: a lista dele sai de novo, depois do mapa.
    sentDestinations.delete(playerId)
    pruneDestinations(world)
    outbound.push(...destinationUpdateFor(clientId, playerId, world))
    // Quem volta de uma queda recebe o recado só para ele que o mestre mandou enquanto ele estava fora.
    outbound.push(...pendingNoteFor(clientId, playerId, next))
    // Sem personagem: as fichas livres logo atrás da espera, para escolher uma.
    if (statusOf(playerId) !== 'playing') outbound.push(...seatOptionsIfChanged(clientId, world))
    outbound.push(...tremNaEntrada(clientId, world))
    // Depois do mapa: quem entra (ou volta) numa cena pausada já chega lendo o aviso.
    outbound.push(...pausedUpdate(clientId, playerId, world))
    // Quem volta (resume) para uma cena com alarme o recebe de novo, depois do mapa.
    outbound.push(...syncAlarms(world))
    // CHAT: o `welcome` começa as duas listas vazias no jogador; só sai a
    // história que tem linha, e só a quem joga com ficha: o global e o da
    // cena dele (só o que mudou). Quem aguarda não recebe nenhum dos dois.
    chatSceneSent.delete(clientId)
    chatGlobalSent.delete(clientId)
    imagensSent.delete(clientId)
    sussurroSent.delete(clientId)
    outbound.push(...chatGlobalUpdate(clientId, playerId))
    outbound.push(...chatSceneUpdate(clientId, playerId, world))
    // FICHA DE PERSONAGEM: a conexão nova não tem nada; numa aventura, o sistema e os personagens dele saem inteiros.
    personagensEnviados.delete(clientId)
    outbound.push(...personagensUpdate(clientId, playerId, world))
    // LINHA 6: as criadas que as fichas dele nomeiam, se houver (o `welcome` zera a lista dele).
    criadasEnviadas.delete(clientId)
    outbound.push(...criadasUpdate(clientId, playerId, world))
    // BATALHA F1: a conexão nova não tem faixa. Numa cena em batalha, os aliados e
    // o recorte da ordem saem já, depois do mapa (as cartas são fichas dele).
    outbound.push(...batalhaNoHost.entrou(conexaoNaBatalha(clientId, playerId, world), world.rpg))
    outbound.push(...batalhaDBTNoHost.entrou(conexaoNaBatalhaDBT(clientId, playerId, world), world.rpg))
    // DANÇA: no convite, o convite de novo; no meio da música, a aba nova perdeu a música e sai.
    outbound.push(...dancaNoHost.entrou(playerId))
    // FOGO: no convite, o convite de novo; no meio do jogo, a aba nova perdeu a partida e sai.
    outbound.push(...fogoNoHost.entrou(playerId))
    // BOLHA: igual ao fogo.
    outbound.push(...bolhaNoHost.entrou(playerId))
    // ALAVANCA: no convite, o convite de novo; no meio da rodada, a aba nova assiste à ponte.
    outbound.push(...alavancaNoHost.entrou(playerId))
    // ALQUIMIA: a bancada de novo, sem o preparo do meio (nada foi gasto); já entregue, o frasco que ela não ouviu.
    outbound.push(...alquimiaNoHost.entrou(playerId))
    // O caderno do grupo, longe da mesa: a conexão nova não o tem, e a difusão só sai quando o mestre mexe em algo.
    if (statusOf(playerId) === 'playing') outbound.push(...alquimiaNoHost.cadernosQueMudaram([playerId]))
    // CASSINO: a máquina de novo, com a última puxada (já paga).
    if (statusOf(playerId) === 'playing') outbound.push(...cassinoNaSessao.entrou(playerId, world))
    // LOJA: recarregou a página dentro dela: a vitrine e a mesa como estavam, com a pechincha aberta.
    if (statusOf(playerId) === 'playing') outbound.push(...loja.entrou(playerId, world))
    // PESCA: no convite, o convite de novo; no meio da pesca, a aba nova perdeu o jogo e sai.
    outbound.push(...pescaNoHost.entrou(playerId))
    // TIRO: o convite de novo, com as tentativas que já gastou; no meio da rodada, a aba nova perdeu a rodada.
    outbound.push(...tiroNoHost.entrou(playerId))
    // JOGOS DE MESA: o convite e a partida (de lugar ou assistindo) de novo; a partida esperou a volta.
    outbound.push(...jogoDeMesaNoHost.entrou(playerId))
    // PUZZLES: recarregou a página dentro de um puzzle: volta para dentro, com a vista de agora.
    outbound.push(...puzzleNaVolta(clientId, playerId, world))
    return outbound
  }

  /** DANÇA: o prêmio que a ficha não tinha guardado entra agora, atrás do mapa. Sem ficha em cena, segue à espera. */
  const premioNaEntrada = (playerId: string): { outbound: Outbound[]; campos: Pick<HostResult, 'dancaDesfecho' | 'premioQueEspera'> } => {
    const premio = statusOf(playerId) === 'playing' ? dancaNoHost.premioNaVolta(playerId) : null
    return premio === null ? { outbound: [], campos: {} } : { outbound: premio.outbound, campos: { dancaDesfecho: premio.sinal, premioQueEspera: dancaNoHost.guardarPremio } }
  }

  function handleJoin(clientId: string, msg: JoinMessage, world: HostWorld): HostResult {
    // Uma conexão é jogador OU tela da mesa, nunca as duas: a tela que mandasse
    // um `join` de jogador ganharia ficha e memória.
    if (byClient.has(clientId) || tableClients.has(clientId)) return reply(clientId, { type: 'error', reason: 'already_joined' })
    if (msg.role === 'table') return handleTableJoin(clientId, msg, world)
    if (msg.code !== options.code) return reply(clientId, { type: 'error', reason: 'bad_code' })
    // CONTAS: PIN, aparelho e o bilhete do Lobby só valem conferidos pela ponte (`joinWithAccount`).
    // Chegando aqui, ninguém conferiu: nunca viram entrada só pelo nome.
    if (msg.pin !== undefined || msg.device !== undefined || msg.ticket !== undefined) return reply(clientId, { type: 'account.refused', reason: 'unavailable' })

    const resumed = msg.resume === undefined ? undefined : [...players.values()].find((p) => p.resumeToken === msg.resume)
    const contas = options.contas?.()
    // SÓ COM CONTA: quem já está na sala (resume) segue; quem chega só com o nome, não.
    if (resumed === undefined && contas?.soComConta === true) return reply(clientId, { type: 'error', reason: 'account_required' })
    // O nome de uma conta, digitado sem ela: entra, mas o assento e as notas guardadas são da conta.
    const typedKey = normalizeName(msg.name)
    const nameOfAccount = contas?.nomes.some((nome) => normalizeName(nome) === typedKey) === true
    // Quem está FORA com o mesmo nome (mesmo esqueleto: `normalizeName`):
    // talvez seja a mesma pessoa, noutro aparelho. Só o mestre decide; até lá entra
    // como pessoa nova ("Ana (2)"), sem nada da Ana. A Ana da CONTA volta pela conta, não por aqui.
    const lookalike =
      resumed === undefined ? [...players.values()].find((p) => p.clientId === null && p.conta === undefined && normalizeName(p.name) === typedKey) : undefined
    const record: PlayerRecord = resumed ?? {
      playerId: randomId(),
      name: msg.name,
      resumeToken: randomId(),
      clientId: null,
      joinedAt: now(),
      disconnectedAt: null,
    }
    const { replaced, replacedOut } = attachConnection(record, clientId, msg.name)
    // Voltou pelo resume: a ficha que o mestre emprestou enquanto ele estava fora volta para ele.
    const loanBack = resumed === undefined ? { outbound: [], returned: [] } : endLoansOf(record.playerId)
    // Antes do `next`: quem reencontra a ficha já entra jogando, sem passar pela espera.
    const reclaimed = resumed === undefined && !nameOfAccount ? reclaimSeat(record, msg.name, world) : undefined
    // Quem reencontrou o assento da mesa guardada já é a Ana daquela mesa: a
    // "Ana" que está fora nesta sessão é outra pessoa (o mestre desfez a
    // retomada dela), e juntar as duas pelo "Ana voltou?" daria a ficha da Ana
    // a quem o mestre acabou de dizer que não é ela.
    const returnOf = reclaimed === undefined ? lookalike : undefined
    if (returnOf !== undefined) pendingReturns.set(record.playerId, returnOf.playerId)
    // MINHAS NOTAS: quem entra (sem resume) com o nome de notas guardadas as recebe de volta.
    if (resumed === undefined && !nameOfAccount) claimMyNotes(record.playerId, msg.name)
    // MUNDO DO LIVRO: as fichas ligadas ao nome digitado (D1: só sem conta). Antes do `welcome`, como a conta:
    // quem ganha ficha já entra jogando. Quem reencontrou a mesa guardada já tem as fichas dela.
    const named = resumed === undefined && !nameOfAccount && reclaimed === undefined ? giveNamedTokens(record.playerId, msg.name, world) : undefined
    const fichasPeloNome: FichasPeloNome | undefined =
      named === undefined || (named.tokenIds.length === 0 && named.jaComOutro.length === 0 && named.semToken.length === 0)
        ? undefined
        : { playerId: record.playerId, nome: msg.name, tokenIds: named.tokenIds, jaComOutro: named.jaComOutro, semToken: named.semToken }

    const entry = welcomeAndEntry(clientId, record, world)
    const premio = premioNaEntrada(record.playerId)
    return {
      outbound: [...entry, ...replacedOut, ...loanBack.outbound, ...(named?.outbound ?? []), ...premio.outbound],
      ...premio.campos,
      ...(fichasPeloNome === undefined ? {} : { fichasPeloNome }),
      // ENCONTRO MARCADO: a espera acabou no recorte da volta (o prazo passou enquanto ele estava fora): a marca sai dos colegas também.
      ...(lerWaitsEndedInViews() ? { waitsChanged: true as const } : {}),
      ...loansReturnedField(loanBack.returned),
      ...(replaced === null ? {} : { replacedClientId: replaced }),
      ...(returnOf === undefined ? {} : { returnCandidate: { playerId: record.playerId, previousId: returnOf.playerId, name: returnOf.name } }),
      ...(reclaimed === undefined ? {} : { reclaimed }),
    }
  }

  /**
   * Liga `record` à conexão nova. Reassumir derruba o vínculo com a conexão
   * antiga, se ainda existir: é a aba velha do mesmo aparelho (ou, com conta,
   * o outro aparelho). Ela fica sabendo e para, em vez de voltar pelo resume
   * e tomar a sessão de volta (cabo de guerra entre as abas).
   */
  const attachConnection = (record: PlayerRecord, clientId: string, wantedName: string): { replaced: string | null; replacedOut: Outbound[] } => {
    const replaced = record.clientId
    const replacedOut: Outbound[] = []
    if (replaced !== null) {
      byClient.delete(replaced)
      pausedSent.delete(replaced)
      chatSceneSent.delete(replaced)
      chatGlobalSent.delete(replaced)
      imagensSent.delete(replaced)
      sussurroSent.delete(replaced)
      lastPartySent.delete(replaced)
      lastSeatOptionsSent.delete(replaced)
      // Conexão antiga não fica com estado de patch de uma sessão que não é mais dela.
      patchClients.delete(replaced)
      replacedOut.push({ clientId: replaced, msg: { type: 'session.replaced' } })
    }
    // NÉVOA DO GRUPO: antes de apagar quando ele saiu, que é por onde se sabe o que perdeu. Troca de aparelho não é ausência.
    if (replaced === null) nevoaDoGrupo.entrou(record.playerId, wantedName, record.disconnectedAt)
    record.clientId = clientId
    record.disconnectedAt = null
    record.name = uniqueName(wantedName, record.playerId)
    players.set(record.playerId, record)
    byClient.set(clientId, record.playerId)
    // Voltou: a pergunta "voltou?" que alguém provocou com o nome dele já não vale.
    for (const [candidate, previous] of pendingReturns) {
      if (previous === record.playerId) pendingReturns.delete(candidate)
    }
    return { replaced, replacedOut }
  }

  /** O `welcome` e tudo o que a conexão que (re)entra recebe logo atrás dele. */
  const welcomeAndEntry = (clientId: string, record: PlayerRecord, world: HostWorld): Outbound[] => {
    // `name` é o nome já passado por `uniqueName`: é assim que o jogador
    // descobre que entrou como "Ana (2)" em vez da "Ana" que digitou.
    const welcome: HostMessage = { type: 'welcome', playerId: record.playerId, resumeToken: record.resumeToken, name: record.name, ...(options.mesa === undefined ? {} : { mesa: options.mesa }) }
    // Conexão nova começa sem tela: o que a antiga recebeu não vale para ela.
    forgetSentView(record.playerId)
    vistasEnviadas.delete(record.playerId)
    viagensEnviadas.delete(record.playerId)
    // A aba que (re)entra não tem cartão nenhum: com mapa na tela, o teste
    // secreto que ainda espera a resposta DELE chega de novo, depois do mapa.
    lostSecretCheckCard.add(record.playerId)
    return [{ clientId, msg: welcome }, ...entryOutbound(clientId, record.playerId, world)]
  }

  /**
   * CONTAS: as fichas (tokens) dos personagens que o mestre deu à conta, em
   * qualquer cena — só as que ninguém segura (dono, empréstimo ou ajudante de
   * outro jogador). Quem pedia uma delas ao mestre lê que ela não está mais livre.
   */
  const giveAccountTokens = (playerId: string, contaId: string, world: HostWorld): CharacterTokensGiven => {
    const daConta = (world.rpg?.personagens ?? []).filter((personagem) => personagem.dono === contaId)
    return giveCharacterTokens(playerId, daConta, world)
  }

  /**
   * MUNDO DO LIVRO (M1): quem entra SEM conta com um nome ligado a fichas
   * (`personagensDoNome`: ligadas pelo nome e sem conta, D1) recebe os tokens
   * delas, como a conta. Nome é fraco por natureza (qualquer um digita
   * "beto"): por isso só vale quando a sala não exige conta, e o mestre vê o
   * aviso de quem recebeu e do que ficou com outro.
   */
  const giveNamedTokens = (playerId: string, typedName: string, world: HostWorld): CharacterTokensGiven => {
    const doNome = personagensDoNome(world.rpg?.personagens ?? [], typedName)
    return giveCharacterTokens(playerId, doNome, world)
  }

  /**
   * As fichas (tokens) desses personagens, em qualquer cena — só as que
   * ninguém segura (dono, empréstimo ou ajudante de outro jogador); as que
   * outro segura voltam em `jaComOutro`, e o personagem sem token em cena
   * nenhuma, em `semToken` (D2: nada é criado sozinho). Quem pedia uma delas
   * ao mestre lê que ela não está mais livre.
   */
  const giveCharacterTokens = (playerId: string, personagens: readonly Personagem[], world: HostWorld): CharacterTokensGiven => {
    if (personagens.length === 0) return { tokenIds: [], jaComOutro: [], semToken: [], outbound: [] }
    const ids = new Set(personagens.map((personagem) => personagem.id))
    const taken = tokensOwnedByOthers(playerId)
    for (const [tokenId, loan] of helperLoans) if (loan.playerId !== playerId) taken.add(tokenId)
    const mine = ownership[playerId] ?? []
    const dosPersonagens = allScenes(world)
      .flatMap((scene) => scene.map.tokens)
      .filter((token) => token.characterId !== null && ids.has(token.characterId))
    const comToken = new Set(dosPersonagens.map((token) => token.characterId))
    const semToken = personagens.filter((personagem) => !comToken.has(personagem.id)).map((personagem) => ({ personagemId: personagem.id, nome: personagem.nome }))
    const jaComOutro = dosPersonagens.filter((token) => taken.has(token.id)).map((token) => token.id)
    const tokenIds = dosPersonagens.filter((token) => !taken.has(token.id) && !mine.includes(token.id)).map((token) => token.id)
    if (tokenIds.length === 0) return { tokenIds, jaComOutro, semToken, outbound: [] }
    // Troca de posse: nenhuma tela sai do cache (`SentView.ownershipRev`).
    avancarOwnershipRev()
    ownership[playerId] = [...mine, ...tokenIds]
    const outbound: Outbound[] = []
    for (const [claimant, claim] of pendingSeatClaims) {
      if (claimant !== playerId && !tokenIds.includes(claim.tokenId)) continue
      pendingSeatClaims.delete(claimant)
      const claimantClient = claimant === playerId ? null : (players.get(claimant)?.clientId ?? null) // null = ele mesmo, ou caiu
      if (claimantClient !== null) outbound.push({ clientId: claimantClient, msg: { type: 'seat.claim.state', state: 'unavailable' } })
    }
    return { tokenIds, jaComOutro, semToken, outbound }
  }

  function handleAccountJoin(clientId: string, entrada: EntradaComConta, world: HostWorld): HostResult {
    if (byClient.has(clientId) || tableClients.has(clientId)) return reply(clientId, { type: 'error', reason: 'already_joined' })
    if (entrada.code !== options.code) return reply(clientId, { type: 'error', reason: 'bad_code' })
    const conta: ContaNaSala = { id: entrada.conta.id, nome: entrada.conta.nome }
    // A conta já na sala (caída ou noutro aparelho) volta a ser o MESMO jogador, como pelo resume.
    const existing = [...players.values()].find((p) => p.conta?.id === conta.id)
    const record: PlayerRecord = existing ?? {
      playerId: randomId(),
      name: conta.nome,
      resumeToken: randomId(),
      clientId: null,
      joinedAt: now(),
      disconnectedAt: null,
      conta,
    }
    const { replaced, replacedOut } = attachConnection(record, clientId, conta.nome)
    const loanBack = existing === undefined ? { outbound: [], returned: [] } : endLoansOf(record.playerId)
    // Pelo nome DA CONTA, não pelo digitado: é ela que prova quem é a Ana da mesa guardada.
    const reclaimed = existing === undefined ? reclaimSeat(record, conta.nome, world) : undefined
    if (existing === undefined) claimMyNotes(record.playerId, conta.nome)
    // Antes do `welcome`: quem ganha ficha já entra jogando, sem passar pela espera.
    const given = giveAccountTokens(record.playerId, conta.id, world)
    const entry = welcomeAndEntry(clientId, record, world)
    const premio = premioNaEntrada(record.playerId)
    return {
      outbound: [...entry, ...replacedOut, ...loanBack.outbound, ...given.outbound, ...premio.outbound],
      ...premio.campos,
      ...(lerWaitsEndedInViews() ? { waitsChanged: true as const } : {}),
      ...loansReturnedField(loanBack.returned),
      ...(replaced === null ? {} : { replacedClientId: replaced }),
      ...(reclaimed === undefined ? {} : { reclaimed }),
      contaEntrou: { playerId: record.playerId, nome: conta.nome, tokenIds: given.tokenIds, ...(given.semToken.length === 0 ? {} : { semToken: given.semToken }) },
    }
  }

  /**
   * Esquece tudo do jogador: kick, Dispensar, "Passar para…", a "Ana (2)" que
   * virou Ana. Fora do kick não mexe em conexão (quem chama cuida de
   * `byClient`); no kick saem também o recorte e os tetos da tela dele.
   */
  function forgetPlayer(playerId: string, motivo: Exclude<MotivoDoEsquecer, 'queda'>): void {
    // Antes de apagar o registro: é pelo nome dele que as notas ficam guardadas.
    parkMyNotes(playerId)
    players.delete(playerId) // invalida o resumeToken
    delete ownership[playerId]
    // Todo Map/Set por playerId cuja vida acaba neste motivo (`registrar`). Entre
    // eles: o Volto já (o id não volta a existir); a disputa na porta (o ferrolho
    // e a barra que ele deixou ficam: são coisas do mundo, não da conexão); o
    // ritmo do chat (o que ele disse fica na história); o assento (quem foi
    // expulso entraria de novo com o mesmo nome e levaria a ficha); a pergunta
    // "voltou?" que ele provocou.
    porJogador.esquecer(playerId, motivo)
    // Esquecido, o ajudante volta ao mestre na hora (sem recado: não há a quem mandar).
    for (const [tokenId, loan] of [...helperLoans]) if (loan.playerId === playerId) helperLoans.delete(tokenId)
    forgetTravelsOf(playerId)
    forgetPointActionsOf(playerId)
    forgetTradesOf(playerId)
    // O bilhete PARA o esquecido não tem mais a quem chegar; o que ele mandou segue com o mestre.
    for (const [letterId, letter] of [...pendingLetters]) if (letter.toPlayerId === playerId) pendingLetters.delete(letterId)
    if (waits.delete(playerId)) avancarViewEpoch()
    for (const chosen of pinAudiences.values()) chosen.delete(playerId)
    for (const sets of [pinReceived, pinRead]) {
      for (const [pinId, who] of sets) {
        who.delete(playerId)
        if (who.size === 0) sets.delete(pinId)
      }
    }
    cenarios.esquecer(playerId)
    for (const [itemId, chosen] of secretReveals) {
      chosen.delete(playerId)
      if (chosen.size === 0) secretReveals.delete(itemId)
    }
    for (const check of secretChecks.values()) {
      check.asked.delete(playerId)
      check.answers.delete(playerId)
    }
    dropPlanGrants(playerId, null)
    // A pergunta "voltou?" que outro provocou apontando para ele também morre.
    for (const [candidate, previous] of pendingReturns) {
      if (previous === playerId) pendingReturns.delete(candidate)
    }
    // Dono esquecido: a ficha fica com quem a joga, sem empréstimo. Quem a
    // jogava esquecido: a posse dele já saiu acima, e a ficha fica com o dono.
    for (const [tokenId, loan] of loans) {
      if (loan.ownerId === playerId || loan.borrowerId === playerId) loans.delete(tokenId)
    }
  }

  /** A pergunta "voltou?" ainda faz sentido: os dois existem, quem entrou está conectado e a Ana continua fora. */
  function returnStillValid(playerId: string, previousId: string): boolean {
    if (pendingReturns.get(playerId) !== previousId) return false
    const current = players.get(playerId)
    const previous = players.get(previousId)
    return current !== undefined && current.clientId !== null && previous !== undefined && previous.clientId === null
  }

  /**
   * Junta `from` (quem entrou agora) na Ana `into`: a Ana fica com as fichas
   * dos dois, as cenas que só `from` tinha visto e, sem raio próprio, o dele.
   */
  function mergeInto(into: string, from: string): void {
    const owned = ownership[into] ?? []
    ownership[into] = [...owned, ...(ownership[from] ?? []).filter((id) => !owned.includes(id))]
    // AJUDANTE CONTRATADO: o acordo acompanha a ficha que passou à Ana.
    for (const loan of helperLoans.values()) if (loan.playerId === from) loan.playerId = into
    // A ficha que `from` jogava emprestada passa a ser jogada pela Ana; se era da própria Ana, deixa de ser empréstimo.
    for (const [tokenId, loan] of loans) {
      if (loan.borrowerId !== from) continue
      if (loan.ownerId === into) loans.delete(tokenId)
      else loan.borrowerId = into
    }
    const target = memories.get(into) ?? new Map<string, PlayerMemory>()
    for (const [key, memory] of memories.get(from) ?? []) {
      if (!target.has(key)) target.set(key, memory)
    }
    if (target.size > 0) memories.set(into, target)
    const radius = visionOverrides.get(from)
    if (!visionOverrides.has(into) && radius !== undefined) visionOverrides.set(into, radius)
    // MINHAS NOTAS: a Ana fica com as dela e as que `from` escreveu enquanto era "Ana (2)".
    const kept = myNotes.get(into) ?? []
    const keptIds = new Set(kept.map((note) => note.id))
    const merged = [...kept, ...(myNotes.get(from) ?? []).filter((note) => !keptIds.has(note.id))].slice(-MY_NOTES_MAX)
    myNotes.delete(from)
    if (merged.length > 0) myNotes.set(into, merged)
  }

  /**
   * "Passar fichas e mapa a…": `heirId` soma o que `fromId` lembra de cada
   * cena. Cena que só `fromId` conhecia chega com lugar novo DE `heirId`
   * (`place` é contador de cada jogador) e antes das de `heirId` na ordem de
   * uso, para o teto esquecer primeiro o que ele nunca viu. Cena dos dois com
   * a mesma planta soma células, portas e cômodos; planta diferente fica a de
   * `heirId`. A sala secreta que só um dos dois tinha aberta não entra na soma.
   */
  function inheritPlayerMemories(heirId: string, fromId: string): void {
    const inherited = memories.get(fromId)
    if (inherited === undefined) return
    const own = memories.get(heirId) ?? new Map<string, PlayerMemory>()
    const merged = new Map<string, PlayerMemory>()
    for (const [mapId, memory] of inherited) {
      const mine = own.get(mapId)
      if (mine === undefined) {
        const herdada: PlayerMemory = { ...memory, vision: [], seenRooms: new Set(memory.seenRooms), place: nextPlaceId(heirId) }
        merged.set(mapId, herdada)
        levarPlanta(memory, herdada)
        continue
      }
      if (mine.key !== memory.key) continue
      // A planta soma junto com as células: sem ela, o que só `fromId` viu chegaria como está agora no mapa do mestre.
      const asDuasEmDia = plantaEmDia(mine) && plantaEmDia(memory)
      inheritMemory(mine, memory, [...salasFechadasSoPara(memory, mine).values()])
      // FORA DO CHÃO (N6): a herdada que ainda não foi conferida leva a conferência junto.
      if (memory.chaoLimitava !== true) mine.chaoLimitava = memory.chaoLimitava
      const fechadasSoAMim = salasFechadasSoPara(mine, memory)
      if (asDuasEmDia) guardarPlanta(mine, somarPlantasSemAsSalas(mine.plan, memory.plan, fechadasSoAMim))
      for (const room of memory.seenRooms) if (!fechadasSoAMim.has(room)) mine.seenRooms.add(room)
      herdarLembrancaDeCima(mine, memory)
      herdarAberturas(mine, memory)
    }
    for (const [mapId, memory] of own) merged.set(mapId, memory)
    memories.set(heirId, merged)
  }

  return {
    seatClaimReply, seatOptionsFor, handleJoin, handleMyNotesSet, handleAccountJoin, seatOptionsIfChanged,
    findSeatClaim, endLoansOf, loansReturnedField, forgetPlayer, returnStillValid, mergeInto, entryOutbound,
    inheritPlayerMemories, clampRadius, buildSavedSeats, seatedPlayers, seatNameOf, namesOf,
  }
}
