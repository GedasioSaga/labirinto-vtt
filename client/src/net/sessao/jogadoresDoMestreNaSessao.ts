import { contractFromTerms } from '../../lib/tokenLoan'
import { toWorld, type HostWorld, type HostScene } from './mundoDaSessao'
import { type MiraNaMesaNoFio } from '../protocoloDaBatalha'
import { type HostMessage } from '../protocol'
import { type Outbound, type PlayerStatus } from './tiposDosPedidos'
import { normalizeName } from './utilidadesDaSessao'
import { type SavedSeatNotes, type SavedSeatExploration, type SavedSeat } from '../../lib/savedTable'
import { pisoOfMemory, savedSceneOf, type PlayerMemory } from '../memoriaNoHost'
import { clampVisionFactor } from '../../lib/sceneVision'
import { type SentView, type ViewInputs } from '../telaEnviadaNoHost'
import { type RevPorConexao } from './revPorConexao'
import { type TokenContract } from '../../types/map'
import { MY_NOTES_MAX, type PersonalNote } from '../../lib/minhasNotas'
import { type HostResult, type LoanReturn, type HeldTokens } from './resultadoDaSessao'
import { type PendingTravel, type PlayerRecord } from './registrosDaSessao'
import { type HostSession } from '../contratoDaSessao'
import { type BatalhaNoHost, type ConexaoNaBatalha } from '../batalhaNoHost'
import { type BatalhaDBTNoHost } from '../batalhaDBTNoHost'
import { type RegistroDeEstado, type MotivoDoEsquecerConexao, type VidaPorJogador, type MotivoDoEsquecer } from '../registroDeEstado'
import { type DancaNoHost } from '../dancaNoHost'
import { type AlquimiaNoHost } from '../alquimiaNoHost'
import { type CassinoNoHost } from '../cassinoNoHost'
import { type PescaNoHost } from '../pescaNoHost'
import { type TiroNoHost } from '../tiroNoHost'
import { type FogoNoHost } from '../fogoNoHost'
import { type BolhaNoHost } from '../bolhaNoHost'
import { type JogoDeMesaNoHost } from '../jogoDeMesaNoHost'
import { type AlavancaNoHost } from '../alavancaNoHost'

// JOGADORES DO MESTRE NA SESSÃO: o que o mestre faz com cada jogador e as fichas dele.
// Dar e tirar a ficha (assignToken, unassignToken), o empréstimo (lendToken, lendTokens,
// expireLoans, endLoans), a conexão que caiu (sendFailed, disconnect), o kick, a volta
// (confirmReturn, denyReturn), dispensar e passar o jogador, fechar a sala, o raio e o
// fator da visão, e o que se guarda da mesa (savedSeats, savedMyNotes, savedExploration).
// Saiu do objeto da sessão em hostSession.ts (Fase 3).

export interface ContextoDosJogadoresDoMestre {
  loans: Map<string, { ownerId: string; borrowerId: string }>
  helperLoans: Map<string, { playerId: string; contrato: TokenContract }>
  giveToken: (playerId: string, tokenId: string) => Outbound[]
  pendingSeatClaims: Map<string, { requestId: string; tokenId: string }>
  players: Map<string, PlayerRecord>
  ownership: Record<string, string[]>
  waitingIfLostLast: (playerId: string, wasPlaying: boolean) => Outbound[]
  now: () => number
  expireDue: (world: HostWorld) => Outbound[]
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  endLoansOf: (ownerId: string) => { outbound: Outbound[]; returned: LoanReturn[] }
  loansReturnedField: (returned: LoanReturn[]) => { loansReturned?: LoanReturn[] | undefined }
  byClient: Map<string, string>
  lastViews: Map<string, ViewInputs>
  sentViews: Map<string, SentView>
  batalhaNoHost: BatalhaNoHost
  batalhaDBTNoHost: BatalhaDBTNoHost
  conexoesNaBatalha: (world: HostWorld) => ConexaoNaBatalha[]
  tableClients: Set<string>
  porConexao: RegistroDeEstado<"conexao", MotivoDoEsquecerConexao>
  awayPlayers: Set<string>
  pendingTravels: Map<string, PendingTravel>
  porJogador: RegistroDeEstado<VidaPorJogador, MotivoDoEsquecer>
  forgetTradesOf: (playerId: string) => void
  comDesfechoDaDanca: (result: HostResult) => HostResult
  dancaNoHost: DancaNoHost
  alquimiaNoHost: AlquimiaNoHost
  cassinoNoHost: CassinoNoHost
  pescaNoHost: PescaNoHost
  tiroNoHost: TiroNoHost
  fogoNoHost: FogoNoHost
  bolhaNoHost: BolhaNoHost
  jogoDeMesaNoHost: JogoDeMesaNoHost
  apagarMedidaNoMestre: (playerId: string) => Pick<HostResult, "medidaDoJogador">
  forgetSentView: (playerId: string) => void
  forgetPlayer: (playerId: string, motivo: "kick" | "esquecido") => void
  alavancaNoHost: AlavancaNoHost
  returnStillValid: (playerId: string, previousId: string) => boolean
  pendingReturns: Map<string, string>
  mergeInto: (into: string, from: string) => void
  lastSeatOptionsSent: Map<string, string>
  entryOutbound: (clientId: string, playerId: string, world: HostWorld) => Outbound[]
  /** R0.2b: o número de versão de cada conexão; a TV que cai leva o dela (a queda da TV não passa pelo `porConexao`). */
  revPorConexao: RevPorConexao
  saidasDeMesaAEnviar: Outbound[]
  inheritPlayerMemories: (heirId: string, fromId: string) => void
  visionOverrides: Map<string, number>
  clampRadius: (radius: number) => number
  claimedSeats: Map<string, { seat: SavedSeat; given: string[]; exploration: SavedSeatExploration | undefined; restoredMapIds: string[] }>
  pendingSeats: SavedSeat[]
  memories: Map<string, Map<string, PlayerMemory>>
  pendingExploration: Map<string, SavedSeatExploration>
  buildSavedSeats: (held: HeldTokens | undefined) => SavedSeat[]
  myNotes: Map<string, PersonalNote[]>
  parkedMyNotes: Map<string, SavedSeatNotes>
  seatedPlayers: (held: HeldTokens | undefined) => PlayerRecord[]
  seatNameOf: (p: PlayerRecord) => string
  visionFactors: Map<string, number>
  avancarOwnershipRev: () => void
  avancarViewEpoch: () => void
}

export function criarJogadoresDoMestreNaSessao(ctx: ContextoDosJogadoresDoMestre) {
  const {
    loans, helperLoans, giveToken, pendingSeatClaims, players, ownership, waitingIfLostLast, now, expireDue, statusOf, sceneFor,
    endLoansOf, loansReturnedField, byClient, lastViews, sentViews, batalhaNoHost, batalhaDBTNoHost, conexoesNaBatalha,
    tableClients, porConexao, awayPlayers, pendingTravels, porJogador, forgetTradesOf, comDesfechoDaDanca, dancaNoHost,
    pescaNoHost, tiroNoHost, fogoNoHost, bolhaNoHost, jogoDeMesaNoHost, apagarMedidaNoMestre, forgetSentView, forgetPlayer,
    alavancaNoHost, alquimiaNoHost, cassinoNoHost, returnStillValid, pendingReturns, mergeInto, lastSeatOptionsSent, entryOutbound, saidasDeMesaAEnviar,
    inheritPlayerMemories, visionOverrides, clampRadius, claimedSeats, pendingSeats, memories, pendingExploration, buildSavedSeats,
    myNotes, parkedMyNotes, seatedPlayers, seatNameOf, visionFactors, avancarOwnershipRev, avancarViewEpoch,
    revPorConexao,
  } = ctx

  // MINHAS NOTAS da mesa guardada, como chegaram (ninguém entrou ainda): diz quais são da dona quando o "Desfazer" as
  // devolve, e traz de volta a que quem pegou o nome dela por engano apagou.
  const notasDaMesaGuardada = new Map(parkedMyNotes)

  /**
   * "Desfazer" a ficha devolvida: as notas que vieram com o nome voltam a esperar a dona, e quem estava com elas fica só
   * com as que escreveu. O texto volta como está agora: quem o mexeu pode ser a própria dona, com o Desfazer clicado por
   * engano, e o que ela editou não se perde. Devolve a lista dele, ou `null` se não foi ele que as levou.
   */
  const devolverNotas = (playerId: string, seatName: string): PersonalNote[] | null => {
    const key = normalizeName(seatName)
    const daDona = notasDaMesaGuardada.get(key)
    if (daDona === undefined || parkedMyNotes.has(key)) return null
    const ids = new Set(daDona.notes.map((note) => note.id))
    const comOutro = [...myNotes].some(([outro, notes]) => outro !== playerId && notes.some((note) => ids.has(note.id)))
    if (comOutro) return null
    const comEle = myNotes.get(playerId) ?? []
    const deAgora = new Map(comEle.map((note) => [note.id, note]))
    const devolvida: SavedSeatNotes = { ...daDona, notes: daDona.notes.map((note) => deAgora.get(note.id) ?? note) }
    parkedMyNotes.set(key, devolvida)
    notasDaMesaGuardada.set(key, devolvida)
    const dele = comEle.filter((note) => !ids.has(note.id))
    // Vazia também se guarda: diz que a lista dele mudou, e não que ele nunca anotou.
    myNotes.set(playerId, dele)
    return dele
  }

  const metodosDosJogadores: Pick<HostSession, 'assignToken' | 'unassignToken' | 'lendToken' | 'expireLoans' | 'nextLoanDeadline' | 'lendTokens' | 'endLoans' | 'sendFailed' | 'faixaDaBatalhaPerdida' | 'miraDoMestre' | 'mirasDosJogadores' | 'disconnect' | 'kick' | 'confirmReturn' | 'denyReturn' | 'isReturnPending' | 'dismissPlayer' | 'handOverPlayer' | 'closeRoom' | 'setVisionRadius' | 'undoReclaim' | 'savedSeats' | 'savedMyNotes' | 'savedExploration' | 'setVisionFactor'> = {
    assignToken(playerId, tokenId) {
      // Dono novo pelo mestre: o empréstimo daquela ficha acabou.
      loans.delete(tokenId)
      // Posse de verdade: se a ficha estava emprestada (ajudante), o acordo acaba aqui.
      helperLoans.delete(tokenId)
      const outbound = giveToken(playerId, tokenId)
      // Pedidos de ficha: quem ganhou ficha já não pede; quem pedia ESTA ficha
      // lê que ela não está mais livre, e o pedido dele sai da caixa do mestre.
      for (const [claimant, claim] of pendingSeatClaims) {
        if (claimant !== playerId && claim.tokenId !== tokenId) continue
        pendingSeatClaims.delete(claimant)
        if (claimant === playerId) continue
        const claimantClient = players.get(claimant)?.clientId ?? null // null = caiu: o pedido morre calado
        if (claimantClient !== null) outbound.push({ clientId: claimantClient, msg: { type: 'seat.claim.state', state: 'unavailable' } })
      }
      return { outbound }
    },

    unassignToken(playerId, tokenId) {
      if (helperLoans.get(tokenId)?.playerId === playerId) helperLoans.delete(tokenId)
      const current = ownership[playerId]
      if (current === undefined) return { outbound: [] }
      // Tirada do dono ou de quem a jogava: deixa de ser empréstimo, e fica com o outro.
      const loan = loans.get(tokenId)
      if (loan !== undefined && (loan.ownerId === playerId || loan.borrowerId === playerId)) loans.delete(tokenId)
      avancarOwnershipRev()
      ownership[playerId] = current.filter((t) => t !== tokenId)
      return { outbound: waitingIfLostLast(playerId, current.length > 0) }
    },

    lendToken(playerId, tokenId, terms) {
      if (!players.has(playerId)) return { outbound: [] }
      const contrato = contractFromTerms(terms, now())
      if (contrato === null) return { outbound: [] }
      const outbound = giveToken(playerId, tokenId)
      helperLoans.set(tokenId, { playerId, contrato })
      return { outbound }
    },

    expireLoans(source) {
      return { outbound: expireDue(toWorld(source)) }
    },

    nextLoanDeadline() {
      let next: number | null = null
      for (const { contrato } of helperLoans.values()) {
        if (contrato.ate !== null && (next === null || contrato.ate < next)) next = contrato.ate
      }
      return next
    },

    lendTokens(ownerId, borrowerId, source) {
      const owner = players.get(ownerId)
      const borrower = players.get(borrowerId)
      // Só de quem está FORA (ficha de quem joga não se empresta), para quem
      // está na mesa agora (quem caiu não a moveria).
      if (owner === undefined || borrower === undefined || ownerId === borrowerId || owner.clientId !== null || borrower.clientId === null) {
        return { outbound: [], lent: [] }
      }
      const world = toWorld(source)
      // UMA cena: a de quem recebe, se ele já está numa (a ficha de outra cena
      // ficaria parada, e ele não pode ver duas); senão, a do dono.
      const scene = (statusOf(borrowerId) === 'playing' ? sceneFor(borrowerId, world) : null) ?? sceneFor(ownerId, world)
      if (scene === null) return { outbound: [], lent: [] }
      const inScene = new Set(scene.map.tokens.map((t) => t.id))
      const lent = (ownership[ownerId] ?? []).filter((tokenId) => inScene.has(tokenId) && !loans.has(tokenId))
      const held = ownership[borrowerId] ?? []
      ownership[borrowerId] = [...held, ...lent.filter((tokenId) => !held.includes(tokenId))]
      for (const tokenId of lent) loans.set(tokenId, { ownerId, borrowerId })
      // Troca de posse: nenhuma tela sai do cache (`SentView.ownershipRev`).
      if (lent.length > 0) avancarOwnershipRev()
      return { outbound: [], lent }
    },

    endLoans(ownerId) {
      const { outbound, returned } = endLoansOf(ownerId)
      return { outbound, ...loansReturnedField(returned) }
    },

    sendFailed(clientId) {
      const playerId = byClient.get(clientId)
      if (playerId !== undefined) lastViews.delete(playerId)
      // O próximo broadcast refaz e reenvia: a conexão não tem a tela que o host guardou.
      sentViews.delete(clientId)
    },

    faixaDaBatalhaPerdida(clientId, como) {
      batalhaNoHost.perdeuAFaixa(clientId, como)
      batalhaDBTNoHost.perdeuAFaixa(clientId, como)
    },

    miraDoMestre(mira: MiraNaMesaNoFio | null, world: HostWorld) {
      if (!batalhaNoHost.miraDoMestre(mira)) return { outbound: [] }
      return { outbound: batalhaNoHost.mirasNaMesa(conexoesNaBatalha(world)) }
    },

    mirasDosJogadores() {
      return batalhaNoHost.mirasDosJogadores()
    },

    disconnect(clientId, at) {
      // A TV que caiu leva o número dela; a da jogadora sai abaixo, com o `porConexao`.
      if (tableClients.delete(clientId)) revPorConexao.delete(clientId)
      const playerId = byClient.get(clientId)
      if (playerId === undefined) return { outbound: [] }
      byClient.delete(clientId)
      // O que só valia para esta conexão: pausa e chat enviados, patch, lista de fichas livres.
      porConexao.esquecer(clientId, 'queda')
      sentViews.delete(clientId)
      // BATALHA F1: a faixa morreu com a tela; a volta recebe o recorte inteiro de novo (`entrou`).
      // Fase D do alcance: a mira dele sai da tela de quem a via (o `off` vai junto com a queda).
      const offDaMira = batalhaNoHost.caiu(clientId)
      batalhaDBTNoHost.caiu(clientId)
      const record = players.get(playerId)
      if (record !== undefined) {
        record.clientId = null // mantém o registro para permitir resume
        // Nunca no futuro: o "fora há" não pode começar negativo.
        record.disconnectedAt = at === undefined ? now() : Math.min(at, now())
      }
      // O pedido pendente morre com a conexão: quem voltar não tem mais o
      // "Aguardando o mestre…" na tela, e o aviso do mestre fica inofensivo.
      // Menos no Volto já: aí a queda é esperada, o pedido fica suspenso e a
      // retomada devolve o "Aguardando o mestre…" (`awayMessage`).
      if (!awayPlayers.has(playerId)) pendingTravels.delete(playerId)
      // Vidas `conexao` e `recorte`: o que morre com a conexão. O pedido de ação
      // (a tela de quem volta não tem mais o "Aguardando"); a disputa na porta
      // (quem forçava já não está lá); o gesto (quem o via apaga a ponta sozinho,
      // REMOTE_LASER_IDLE_MS); os pedidos de porta, esconder-se, item e loja
      // ("Deixar", "Vender" depois da queda não fazem nada); a mão (quem volta
      // chega sem mão acesa); a pergunta "voltou?" que ele provocou; a lista de
      // marcas que a tela tinha (a marca DELE fica; a volta recebe a lista de
      // novo); o pedido de ficha ("Aceitar" daria ficha a quem não olha a tela);
      // e o recorte (a conexão nova começa do zero).
      porJogador.esquecer(playerId, 'queda')
      // E a troca: o cartão da oferta morre com a tela; "Aceitar" do mestre não troca nada.
      forgetTradesOf(playerId)
      // DANÇA: quem dançava e caiu não passou; se era o último na pista, sai o desfecho.
      // PESCA: quem pescava e caiu sai; quem estava só convidado recebe o convite de novo ao voltar.
      // TIRO: quem atirava e caiu perde a rodada (a tentativa já contou).
      // ALAVANCA: quem gira continua na rodada; sozinho no convite, ele fecha e a alavanca fica livre.
      // ALQUIMIA: o preparo do meio se perde sem gastar nada, e a bancada espera a volta.
      alquimiaNoHost.caiu(playerId)
      // COMPARTILHAR COM O MESTRE: a medida de quem caiu some da tela do mestre.
      return comDesfechoDaDanca({
        // JOGOS DE MESA: o convite dele fecha para todos; a partida espera a volta.
        outbound: [...offDaMira, ...dancaNoHost.caiu(playerId), ...pescaNoHost.caiu(playerId), ...tiroNoHost.caiu(playerId), ...fogoNoHost.caiu(playerId), ...bolhaNoHost.caiu(playerId), ...alavancaNoHost.caiu(playerId), ...jogoDeMesaNoHost.caiu(playerId)],
        ...apagarMedidaNoMestre(playerId),
      })
    },

    kick(clientId) {
      const playerId = byClient.get(clientId)
      if (playerId === undefined) return { outbound: [] }
      byClient.delete(clientId)
      porConexao.esquecer(clientId, 'kick')
      avancarOwnershipRev()
      forgetSentView(playerId)
      // No kick saem também o recorte e os tetos da tela (vidas `recorte` e `kick`), e as fichas da tela da batalha.
      forgetPlayer(playerId, 'kick')
      // BATALHA F1: o expulso não recebe mais recorte, e o teto de pedidos e a tela dele saem (e a mira dele, da tela dos outros).
      const offDaMira = batalhaNoHost.caiu(clientId)
      batalhaNoHost.esquecer(playerId)
      batalhaDBTNoHost.caiu(clientId)
      batalhaDBTNoHost.esquecer(playerId)
      // As listas de "Quem vê" mudaram: todos refazem no próximo broadcast.
      avancarViewEpoch()
      // DANÇA: o expulso sai da dança (do convite, ou da pista como quem não passou).
      // PESCA: o expulso sai da pesca (do convite, ou da água).
      // ALQUIMIA: a bancada do expulso fecha, sem gastar nada.
      alquimiaNoHost.esquecer(playerId)
      // CASSINO: a máquina do expulso fecha; as fichas ficam no mapa, na conta do personagem.
      cassinoNoHost.esquecer(playerId)
      // TIRO: o expulso sai da barraca (do convite, ou da rodada, que conta como perdida).
      return comDesfechoDaDanca({
        outbound: [{ clientId, msg: { type: 'kicked' } }, ...offDaMira, ...dancaNoHost.esquecer(playerId), ...pescaNoHost.esquecer(playerId), ...tiroNoHost.esquecer(playerId), ...fogoNoHost.esquecer(playerId), ...bolhaNoHost.esquecer(playerId), ...alavancaNoHost.esquecer(playerId), ...jogoDeMesaNoHost.esquecer(playerId)],
        ...apagarMedidaNoMestre(playerId),
      })
    },

    confirmReturn(playerId, previousId, source) {
      if (!returnStillValid(playerId, previousId)) {
        pendingReturns.delete(playerId)
        return { outbound: [] }
      }
      const current = players.get(playerId)
      const previous = players.get(previousId)
      // `returnStillValid` já garantiu os dois registros e a conexão de quem entrou.
      if (current === undefined || previous === undefined || current.clientId === null) return { outbound: [] }
      const clientId = current.clientId
      // A Ana voltou: a ficha dela que outro jogava volta antes de juntar as duas.
      const loanBack = endLoansOf(previousId)
      mergeInto(previousId, playerId)
      // A conexão passa para a Ana; quem entrou agora deixa de existir.
      byClient.set(clientId, previousId)
      current.clientId = null
      forgetPlayer(playerId, 'esquecido')
      previous.clientId = clientId
      previous.disconnectedAt = null
      // A mesma pessoa: o lugar que "Ana (2)" tinha no jogo de mesa passa à Ana, sem desistência.
      const daMesa = jogoDeMesaNoHost.juntar(playerId, { playerId: previousId, nome: previous.name })
      const world = toWorld(source)
      // O `welcome` de novo: é por ele que o aparelho passa a guardar o resume
      // da Ana e a mostrar o nome dela, sem o "(2)".
      const welcome: HostMessage = { type: 'welcome', playerId: previousId, resumeToken: previous.resumeToken, name: previous.name }
      // O `welcome` apaga a lista no jogador: a chave volta a "nada enviado", e quem segue na espera a recebe de novo.
      lastSeatOptionsSent.delete(clientId)
      // A conexão é a mesma: a página já tem a tela da "Ana (2)" que o mestre pôs em jogo. A tela da Ana sai com o
      // `rev` seguinte DESTA conexão (`entryOutbound` carimba, R0.2b), e a página não a descarta como velha.
      return comDesfechoDaDanca({
        outbound: [{ clientId, msg: welcome }, ...entryOutbound(clientId, previousId, world), ...loanBack.outbound, ...daMesa],
        ...loansReturnedField(loanBack.returned),
      })
    },

    denyReturn(playerId) {
      pendingReturns.delete(playerId)
    },

    isReturnPending(playerId) {
      const previousId = pendingReturns.get(playerId)
      return previousId !== undefined && returnStillValid(playerId, previousId)
    },

    dismissPlayer(playerId) {
      const record = players.get(playerId)
      if (record === undefined || record.clientId !== null) return false
      // Dispensar conta como desistência no jogo de mesa (PLANO §5).
      saidasDeMesaAEnviar.push(...jogoDeMesaNoHost.esquecer(playerId))
      forgetPlayer(playerId, 'esquecido')
      return true
    },

    handOverPlayer(playerId, heirId) {
      const record = players.get(playerId)
      if (record === undefined || record.clientId !== null || heirId === playerId || !players.has(heirId)) return null
      // A ficha que ele jogava emprestada é do dono: o `forgetPlayer` a devolve.
      const borrowed = new Set([...loans].filter(([, loan]) => loan.borrowerId === playerId).map(([tokenId]) => tokenId))
      const handedTokens = (ownership[playerId] ?? []).filter((tokenId) => !borrowed.has(tokenId))
      // Emprestada a quem recebe, ela já está na mão dele: só deixa de ser
      // empréstimo, sem ele passar pela espera.
      for (const [tokenId, loan] of [...loans]) if (loan.ownerId === playerId && loan.borrowerId === heirId) loans.delete(tokenId)
      // Emprestada a outro, volta antes de passar: quem recebe joga como dono.
      const loanBack = endLoansOf(playerId)
      const held = ownership[heirId] ?? []
      ownership[heirId] = [...held, ...handedTokens.filter((tokenId) => !held.includes(tokenId))]
      // AJUDANTE CONTRATADO: o acordo acompanha a ficha.
      for (const loan of helperLoans.values()) if (loan.playerId === playerId) loan.playerId = heirId
      // Quem ganhou ficha já não pede uma.
      if (handedTokens.length > 0) pendingSeatClaims.delete(heirId)
      inheritPlayerMemories(heirId, playerId)
      // Quem recebe é outra pessoa: o lugar dele no jogo de mesa não passa, conta como desistência.
      const daMesa = jogoDeMesaNoHost.esquecer(playerId)
      forgetPlayer(playerId, 'esquecido')
      return { outbound: [...loanBack.outbound, ...daMesa], ...loansReturnedField(loanBack.returned), handedTokens }
    },

    closeRoom() {
      const outbound: Outbound[] = []
      for (const clientId of [...byClient.keys(), ...tableClients]) {
        outbound.push({ clientId, msg: { type: 'room.closed' } })
      }
      return { outbound }
    },

    setVisionRadius(playerId, radius) {
      if (!players.has(playerId)) return
      if (radius === null) {
        visionOverrides.delete(playerId)
        return
      }
      if (!Number.isFinite(radius)) return
      visionOverrides.set(playerId, clampRadius(radius))
    },

    undoReclaim(playerId) {
      const claim = claimedSeats.get(playerId)
      if (claim === undefined) return { outbound: [] }
      claimedSeats.delete(playerId)
      // O assento volta a esperar: a Ana de verdade, chegando depois, ainda o reencontra, com o prêmio que a ficha não guardou.
      const { name, tokenIds, visionRadius, sceneKey } = claim.seat
      const premioDaDanca = dancaNoHost.tirarPremio(playerId)
      pendingSeats.push({ name, tokenIds, visionRadius, sceneKey, ...(premioDaDanca === undefined ? {} : { premioDaDanca }) })
      // A memória também: quem pegou por engano esquece as cenas que vieram do
      // assento, e a Ana de verdade recebe a de ontem, intacta.
      const byScene = memories.get(playerId)
      for (const mapId of claim.restoredMapIds) byScene?.delete(mapId)
      if (claim.exploration !== undefined) {
        const key = normalizeName(claim.seat.name)
        if (!pendingExploration.has(key)) pendingExploration.set(key, claim.exploration)
      }
      const current = ownership[playerId] ?? []
      ownership[playerId] = current.filter((tokenId) => !claim.given.includes(tokenId))
      visionOverrides.delete(playerId)
      // As notas também: são dela, só ela as lê. A lista que sobra (vazia, quase sempre) apaga as da tela dele.
      const notas = devolverNotas(playerId, claim.seat.name)
      const clientId = players.get(playerId)?.clientId ?? null
      const semAsNotas: Outbound[] = notas === null || clientId === null ? [] : [{ clientId, msg: { type: 'mynotes.book', notes: notas.map((note) => ({ ...note })) } }]
      return { outbound: [...semAsNotas, ...waitingIfLostLast(playerId, current.length > 0)] }
    },

    savedSeats(held) {
      return buildSavedSeats(held)
    },

    savedMyNotes() {
      // Uma linha por nome, porque o arquivo só lê a primeira: quem está na lista vem antes, e as guardadas de quem não
      // voltou, depois. O nome é o do assento, como em `savedSeats`: a dona que entrou como "Ana (2)" se reencontra.
      const porNome = new Map<string, SavedSeatNotes>()
      const guardar = (name: string, notes: readonly PersonalNote[], daDona: boolean) => {
        if (notes.length === 0) return
        const key = normalizeName(name)
        const copias = notes.map((note) => ({ ...note }))
        const antes = porNome.get(key)
        if (antes === undefined) porNome.set(key, { name, notes: copias })
        // Dois com o mesmo nome (a dona e quem entrou por engano): nenhum perde nota, e no teto valem as dela.
        else if (daDona) porNome.set(key, { name, notes: [...copias, ...antes.notes].slice(0, MY_NOTES_MAX) })
        else porNome.set(key, { name: antes.name, notes: [...antes.notes, ...copias].slice(0, MY_NOTES_MAX) })
      }
      for (const record of players.values()) guardar(seatNameOf(record), myNotes.get(record.playerId) ?? [], claimedSeats.has(record.playerId))
      for (const seat of parkedMyNotes.values()) guardar(seat.name, seat.notes, true)
      return [...porNome.values()]
    },

    savedExploration(held) {
      const saved: SavedSeatExploration[] = []
      const written = new Set<string>()
      for (const p of seatedPlayers(held)) {
        const byScene = memories.get(p.playerId)
        if (byScene === undefined || byScene.size === 0) continue
        const name = seatNameOf(p)
        written.add(normalizeName(name))
        // PISOS: o térreo de cada cena em `scenes`, e os outros à parte, com o número: o app de antes leria a memória do 1º piso
        // gravada ali como a do térreo, e abriria no térreo o que o jogador só viu lá em cima.
        const memorias = [...byScene].map(([memoryId, memory]) => ({ piso: pisoOfMemory(memoryId), cena: savedSceneOf(memory) }))
        const scenes = memorias.flatMap(({ piso, cena }) => (piso === 0 ? [cena] : []))
        const pisosDeCima = memorias.flatMap(({ piso, cena }) => (piso === 0 ? [] : [{ ...cena, piso }]))
        saved.push({ name, scenes, ...(pisosDeCima.length === 0 ? {} : { pisosDeCima }) })
      }
      // Quem ainda não voltou guarda a memória de ontem, se o assento dele continua na mesa.
      const seated = new Set(buildSavedSeats(held).map((seat) => normalizeName(seat.name)))
      for (const [key, exploration] of pendingExploration) {
        if (!written.has(key) && seated.has(key)) saved.push(exploration)
      }
      return saved
    },

    setVisionFactor(playerId, factor) {
      if (!players.has(playerId)) return
      if (factor === null) {
        visionFactors.delete(playerId)
        return
      }
      if (!Number.isFinite(factor)) return
      visionFactors.set(playerId, clampVisionFactor(factor))
    },
  }

  return { metodosDosJogadores }
}
