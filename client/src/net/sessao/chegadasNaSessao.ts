import { type HostScene, type HostWorld, sceneKey, sceneChangedFor, noLadoDeChegada, allScenes, travelLookup } from './mundoDaSessao'
import { type AppliedTransfer, type Outbound, type EntourageSeat, type LockAttempt, type TransferCompanion, type PlayerStatus } from './tiposDosPedidos'
import { type HostResult } from './resultadoDaSessao'
import { carriedBy } from '../../lib/carry'
import { type Token, type MapData, type Pin, type MarcaNoLugar, type RegionPoint, type TokenContract } from '../../types/map'
import { companionArrivals } from '../../lib/carryArrival'
import { type AwayMessage, type PinAnswerMessage, type MarkPlaceMessage, type MarkPlaceRefusal, type PinPeekRequestMessage, type PinPeekRejection, type HostMessage } from '../protocol'
import { type ValidTravel, type PlayerRecord, type PendingTravel, type Barra } from './registrosDaSessao'
import { pisoDe, type LugarNoPiso } from '../../lib/pisos'
import { passengerIdsOf } from '../../lib/vehicle'
import { veiculoDaPorta } from '../../lib/veiculo/mapaDeDentro'
import { veiculoQuePassa } from '../../regras/veiculo/passagem'
import { casaDeSaida } from '../../regras/veiculo/saida'
import { arrivalSpot, arrivalSpotWithoutPin, isArrivalOnly, resolvePinTravel, SAIDA_PRINCIPAL } from '../../lib/pinTravel'
import { semAsCongeladas } from '../../lib/congelar'
import { type Seat, entourageNear, entourageSeats } from '../../lib/travelTogether'
import { fichasNaCamadaDoJogador, filterMapForPlayer, espiadaPeloPino } from '../../lib/fogFilter'
import { casasJuntoDe, chaoDaChegada, type ChaoDaChegada, type QuemChega } from '../../lib/nevoa/chegadaDela'
import { esbarradasNoLugar } from '../../lib/nevoa/esbarraoNaSecreta'
import { pousoDela, type PousoDela } from '../../lib/nevoa/pousoDela'
import { escondidosDosJogadores } from '../../lib/nevoa/escondidoDosJogadores'
import { pinClearance, gatherSpots, seatIsTaken } from '../../lib/gatherParty'
import { LOCK_ANSWER_MIN_INTERVAL_MS } from './limitesDaSessao'
import { isLockClosed, lockAccepts } from '../../lib/pinLock'
import { pinSummary } from '../../lib/pins'
import { MARCA_INTERVALO_MS, fichaAlcancaPonto, MARCAS_POR_JOGADOR_POR_CENA, MARCAS_POR_CENA } from '../../lib/marcas'
import { tokenSizeInSquares } from '../../lib/tokenSize'
import { ESPIAR_INTERVALO_MIN_MS, isDaVista, espiadaCabe, ESPIAR_DURACAO_MS } from '../../lib/espiar'
import { alcancePeloObjeto } from '../../lib/obstaculosDeObjeto'
import { alcancaPino } from '../../regras/alcance'
import { quemSenta } from '../../regras/assentoDoCorpo'
import { type ViewInputs } from '../telaEnviadaNoHost'
import { type PlayerMemory } from '../memoriaNoHost'
import { quemPisaNoChao, semQuemVaiNoTunel } from '../../regras/ferrovia/naCena'

// CHEGADAS NA SESSÃO: o que vai junto com quem passa pelo pino (a bordo, a comitiva, quem
// segue), a resposta do mestre ao pedido, o Volto já, a marca no lugar e a espiada
// pelo pino. Saiu de hostSession.ts (Fase 3).

export interface ContextoDasChegadas {
  now: () => number
  randomId: () => string
  players: Map<string, PlayerRecord>
  byClient: Map<string, string>
  ownership: Record<string, string[]>
  currentScene: Map<string, string>
  viajouNoVeiculo: Map<string, string>
  pendingTravels: Map<string, PendingTravel>
  awayPlayers: Set<string>
  lastPeekAt: Map<string, number>
  lastLockAnswerAt: Map<string, number>
  lastMarkAt: Map<string, number>
  pinAudiences: Map<string, Set<string>>
  secretReveals: Map<string, Set<string>>
  lastViews: Map<string, ViewInputs>
  loansFor: (playerId: string) => Map<string, TokenContract>
  mudarBarra: (mapId: string, pinId: string, barra: Barra | null) => void
  radiusIn: (playerId: string, map: MapData) => number
  tokenRadiusIn: (playerId: string, map: MapData) => ((tokenId: string) => number)
  statusOf: (playerId: string) => PlayerStatus
  tokenPisoOf: (tokenId: string, map: MapData) => number
  existingMemory: (playerId: string, map: MapData, piso?: number) => PlayerMemory | undefined
  memoryFor: (playerId: string, map: MapData, world: HostWorld) => PlayerMemory
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  tellScene: (playerId: string, scene: HostScene) => void
  inPausedScene: (scene: HostScene | null) => boolean
  backgroundSceneId: (scene: HostScene, world: HostWorld) => { sceneId?: string }
  forgetSentView: (playerId: string) => void
  reply: (clientId: string, msg: HostMessage) => HostResult
  awayMessage: (playerId: string) => HostMessage
}

export function criarChegadasNaSessao(ctx: ContextoDasChegadas) {
  const {
    now, randomId, players, byClient, ownership, currentScene, viajouNoVeiculo, pendingTravels, awayPlayers,
    lastPeekAt, lastLockAnswerAt, lastMarkAt, pinAudiences, secretReveals, lastViews, loansFor, mudarBarra, radiusIn,
    tokenRadiusIn, statusOf, tokenPisoOf, existingMemory, memoryFor, sceneFor, tellScene, inPausedScene,
    backgroundSceneId, forgetSentView, reply, awayMessage,
  } = ctx

  /**
   * LEVAR FICHA JUNTO na travessia: as fichas que `carrierId` leva na cena de
   * origem vão junto, assentadas em volta de `spot` (`companionArrivals`). O
   * vínculo é lido do mapa do MESTRE (`from.map`), nunca do recorte do jogador,
   * que não o carrega. Ficha levada que é de OUTRO jogador leva a cena dele
   * junto (`cenaDasDonas`; `by`: 'master' no pino e no "Mandar para…", 'gather' na reunião).
   * Ninguém levado: `transfer` vazio, e o `applyTransfer` fica como sempre foi.
   * `chegada`: a cena como ela a vê ao chegar (`seenOnArrival`), em que se procura a casa de cada um. A cortada por uma parede que
   * ela não vê é pulada.
   */
  function carriedAlong(
    carrierPlayerId: string,
    carrierId: string,
    from: HostScene,
    to: HostScene,
    spot: LugarNoPiso,
    world: HostWorld,
    by: 'master' | 'gather',
    chegada: ChaoDaChegada,
  ): { transfer: Pick<AppliedTransfer, 'junto'>; outbound: Outbound[]; lost: Pick<HostResult, 'lostTravels'> } {
    const carrier = from.map.tokens.find((t) => t.id === carrierId)
    const carried = carriedBy(from.map, carrierId)
    if (carrier === undefined || carried.length === 0) return { transfer: {}, outbound: [], lost: {} }
    const donas = cenaDasDonas(carrierPlayerId, carried, new Set(carried.map((t) => t.id)), from, to, world, by)
    // TAMANHO AO ENTRAR: quem leva e quem é levado já no lado com que entram (no atalho, o de sempre).
    const muda = from.sceneId !== to.sceneId
    const chegando = (t: Token): Token => noLadoDeChegada(t, to.map, muda)
    return { transfer: { junto: companionArrivals(chegada.mapa, chegando(carrier), spot, carried.map(chegando), (casa) => !chegada.cortada(spot, casa)) }, ...donas }
  }

  /**
   * A cena de quem é dono das `levadas` por outro jogador muda com elas, na travessia e no "Desfazer": ele recebe o mesmo aviso de quem
   * foi movido pelo mestre, porque não foi ele quem pediu, e o pedido de passagem que ele tinha perde o pino. Só quando ele ESTAVA na
   * cena de origem e não deixa ficha lá (`saem`, todas as que vão agora): dono de duas fichas que fica com a principal para trás continua
   * onde está, mandando nela, com o pedido que tinha. Um aviso por dono, mesmo levando duas dele.
   */
  function cenaDasDonas(
    carrierPlayerId: string,
    levadas: readonly Token[],
    saem: ReadonlySet<string>,
    from: HostScene,
    to: HostScene,
    world: HostWorld,
    by: 'master' | 'gather',
  ): { outbound: Outbound[]; lost: Pick<HostResult, 'lostTravels'> } {
    const moved = new Set<string>()
    const outbound: Outbound[] = []
    const lostTravels: Outbound[] = []
    for (const token of levadas) {
      const owner = Object.entries(ownership).find(([, ids]) => ids.includes(token.id))?.[0]
      if (owner === undefined || owner === carrierPlayerId || moved.has(owner) || statusOf(owner) !== 'playing') continue
      if (!leavesWithCarried(owner, from, saem, world)) continue
      moved.add(owner)
      currentScene.set(owner, sceneKey(to))
      // O `scene.changed` sai daqui: o broadcast seguinte não o repete.
      tellScene(owner, to)
      const hadPending = pendingTravels.delete(owner)
      const clientId = players.get(owner)?.clientId ?? null // null = caiu: reconecta já na cena nova
      if (clientId === null) continue
      outbound.push({ clientId, msg: sceneChangedFor(to.map, by) })
      // Se a ficha de quem leva não passar, o `scene.changed` não sai e o
      // pedido que ele esperava já morreu: sem esta recusa ficaria
      // "Aguardando o mestre" para sempre.
      if (hadPending) lostTravels.push({ clientId, msg: { type: 'pin.travel.rejected', reason: 'unavailable' } })
    }
    return { outbound, lost: lostTravels.length === 0 ? {} : { lostTravels } }
  }

  /**
   * O dono de uma ficha levada sai da cena junto? Só se é nela que ele está
   * AGORA (`sceneFor`, a mesma regra do broadcast) e se todas as fichas dele
   * ali estão entre as levadas. Senão a cena dele não muda.
   */
  function leavesWithCarried(owner: string, from: HostScene, carriedIds: ReadonlySet<string>, world: HostWorld): boolean {
    const here = sceneFor(owner, world)
    if (here === null || sceneKey(here) !== sceneKey(from)) return false
    const owned = ownership[owner] ?? []
    return !from.map.tokens.some((t) => owned.includes(t.id) && !carriedIds.has(t.id))
  }

  /**
   * VOLTO JÁ: liga ou desliga a ausência declarada. A resposta é o estado que
   * o host guarda. Ao voltar, o "Deixar ir" que o mestre deu com ele fora volta
   * a ser pergunta: a passagem não acontece sem ninguém olhando a tela.
   */
  function handleAway(clientId: string, msg: AwayMessage): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    if (msg.away) {
      awayPlayers.add(playerId)
      return reply(clientId, awayMessage(playerId))
    }
    awayPlayers.delete(playerId)
    const result = reply(clientId, awayMessage(playerId))
    const pending = pendingTravels.get(playerId)
    if (pending === undefined || pending.heldApproval !== true) return result
    delete pending.heldApproval
    return { ...result, travelRequest: { ...pending.request, heldWhileAway: true } }
  }

  /**
   * A passagem acontece: `scene.changed` ao dono e `applyTransfer` para o
   * integrador mover a ficha. Vale para o "Deixar ir" e para o pino livre.
   *
   * ATALHO NA MESMA CENA: `fromSceneId === toSceneId`. A chave de cena não
   * muda (a memória do jogador é a mesma), e o integrador move a ficha dentro
   * do mapa em vez de trocá-la de cena. O `scene.changed` vai igual: é o
   * "Você chegou", e ele descarta movimento ainda sem resposta, que partiria
   * do ponto de antes do atalho.
   */
  function transferResult(playerId: string, clientId: string, playerName: string, travel: ValidTravel, world: HostWorld): HostResult {
    // Quem sai pela passagem barrada do LADO DELE tira a barra para passar; e
    // quem chega por uma barrada do outro lado (o mestre deixou) a quebrou.
    mudarBarra(sceneKey(travel.from), travel.pin.id, null)
    mudarBarra(sceneKey(travel.to), travel.partner.id, null)
    // Casa livre junto do par: quem passou antes pelo mesmo pino já está no
    // mapa (o integrador aplica cada passagem antes da próxima), então o
    // "Deixar todos" e o pino livre põem cada um numa casa.
    // A procura só enxerga as fichas que ele verá ali (o recorte, com a ficha
    // em cima do pino par): a casa pulada não pode contar o NPC da zona oculta.
    const pisoDoPar = pisoDe(travel.partner) === 0 ? undefined : pisoDe(travel.partner)
    // VEÍCULO: a motorista não passa sozinha — quem atravessa é o VEÍCULO, e
    // `adventureStore.transferToken` leva todos a bordo no afastamento de cada
    // um. A casa de chegada é a do veículo; a visão que a escolhe, a dela.
    // Pela porta do PRÓPRIO veículo ela vai para dentro dele, e só a ficha passa.
    const veiculo = veiculoQuePassa(travel.from.map, travel.pin, travel.token.id)
    const lead = veiculo ?? travel.token
    const aBordo = veiculo === null ? [] : passengerIdsOf(travel.from.map, veiculo.id)
    const going = new Set([travel.token.id, lead.id, ...aBordo])
    const chegada = soOndeServe(seenOnArrival(playerId, travel.to.map, travel.token, { x: travel.partner.x, y: travel.partner.y, piso: pisoDoPar }, going), travel.serve)
    const { mapa: seen } = chegada
    // TAMANHO AO ENTRAR: a casa da frente (e de quem vai junto) no lado com que ela entra na outra cena.
    const mudaDeCena = travel.from.sceneId !== travel.to.sceneId
    const leadNaChegada = noLadoDeChegada(lead, travel.to.map, mudaDeCena)
    // Saindo de um veículo, primeiro uma casa fora da água; sem nenhuma, o mestre deixou assim mesmo.
    const noChao = veiculoDaPorta(travel.to.map, travel.partner) === null ? null : casaDeSaida(seen, travel.partner, leadNaChegada, leadNaChegada.size, escondidosDosJogadores(seen), (casa) => !chegada.cortada(travel.partner, casa))
    const spot: LugarNoPiso = { ...(noChao ?? casaNoPino(chegada, travel.partner, leadNaChegada)), piso: pisoDoPar }
    // A cena dele passa a ser a de destino a partir daqui: é ela que o
    // próximo broadcast manda, com a memória que ele tem DELA.
    currentScene.set(playerId, sceneKey(travel.to))
    // O `scene.changed` sai daqui: o broadcast seguinte não o repete.
    tellScene(playerId, travel.to)
    forgetSentView(playerId)
    lastViews.delete(playerId)
    // No atalho o mapa do jogador é o mesmo: ele só sabe qual das fichas dele
    // centrar se o aviso disser. A ficha é dele (`validTravel`): nada vaza.
    const atalho = travel.from.sceneId === travel.to.sceneId
    const changed = sceneChangedFor(travel.to.map)
    // CONGELAR FICHA: a passagem é pedido do jogador (o "Deixar ir" só o
    // aprova), então quem só acompanha — ajudante e séquito — e está congelado
    // fica. A da frente e quem vai preso a ela já passaram por `validTravel`.
    // VEÍCULO: quem vai a bordo (e o próprio veículo) chega com ele, não como
    // ajudante nem séquito — senão sairia do veículo para sentar ao lado.
    const levados = new Set([...going].filter((id) => id !== travel.token.id))
    const portaDe = veiculoDaPorta(travel.from.map, travel.pin)
    if (portaDe !== null) levados.add(portaDe.id)
    const acompanham = semAsFichas(semAsCongeladas(travel.from.map), levados)
    const companions = loanedFollowers(playerId, acompanham, chegada, leadNaChegada, spot, mudaDeCena)
    const along = carriedAlong(playerId, travel.token.id, travel.from, travel.to, spot, world, 'master', chegada)
    const applyTransfer: AppliedTransfer = {
      ...along.transfer,
      tokenId: lead.id,
      playerId,
      playerName,
      fromSceneId: travel.from.sceneId,
      toSceneId: travel.to.sceneId,
      toSceneName: travel.to.name,
      x: spot.x,
      y: spot.y,
      // PISOS: chega no piso do pino par; térreo não leva o campo.
      ...(pisoDe(travel.partner) === 0 ? {} : { piso: pisoDe(travel.partner) }),
      ...(companions.length > 0 ? { companions } : {}),
      ...(veiculo === null ? {} : { veiculo: { motoristaId: travel.token.id, nome: veiculo.name } }),
    }
    // VEÍCULO: quem vai a bordo e é de OUTRO jogador lê "Você viajou no
    // veículo" quando o broadcast avisar a troca — não foi o mestre que levou.
    // Sem nome de quem dirigiu: a tela dele não sabe quem vai no veículo
    // (`aBordo` não diz), e nomear a motorista contaria isso.
    if (veiculo !== null && !atalho && travel.to.sceneId !== null) {
      for (const id of aBordo) {
        const owner = Object.entries(ownership).find(([, ids]) => ids.includes(id))?.[0]
        if (owner !== undefined && owner !== playerId) viajouNoVeiculo.set(owner, travel.to.sceneId)
      }
    }
    // O veículo já ocupa a casa de chegada inteira: o séquito senta em volta dele.
    const vehicleSeat: Seat[] = veiculo === null ? [] : [{ x: spot.x, y: spot.y, size: leadNaChegada.size }]
    withEntourage(applyTransfer, acompanham, travel.token, travel.to.map, [...vehicleSeat, ...carriedSeats(applyTransfer, travel.from.map, travel.to.map)], travel.partner, travel.chosen, travel.serve)
    withoutCarriedInEntourage(applyTransfer)
    return {
      outbound: [{ clientId, msg: atalho ? { ...changed, tokenId: travel.token.id } : changed }, ...along.outbound],
      ...along.lost,
      applyTransfer,
      ...(travel.cabine === null ? {} : { applyCabine: travel.cabine }),
    }
  }

  /** A chegada que pula também as casas que esta passagem não serve (`ValidTravel.serve`). */
  const soOndeServe = (chegada: ChaoDaChegada, serve: ValidTravel['serve']): ChaoDaChegada =>
    serve === undefined ? chegada : { ...chegada, cortada: (de, casa) => !serve(casa) || chegada.cortada(de, casa) }

  /** `map` sem as fichas `ids` (VEÍCULO: quem atravessa a bordo não acompanha de novo). Nenhuma: o mesmo mapa. */
  const semAsFichas = (map: MapData, ids: ReadonlySet<string>): MapData =>
    map.tokens.some((t) => ids.has(t.id)) ? { ...map, tokens: map.tokens.filter((t) => !ids.has(t.id)) } : map

  /** As fichas do mapa que estão no tabuleiro para os jogadores: fora camada oculta e o que o mestre escondeu. */
  const onBoardTokens = (map: MapData): Token[] => fichasNaCamadaDoJogador(map).filter((t) => t.hidden !== true)

  /**
   * PISOS NA MESMA CENA: das `tokens`, só as do piso de `lead` em `map`. Os
   * pisos estão empilhados no mesmo x/y: a ficha "colada" no andar de cima
   * está em outro lugar, e não viaja junto (séquito nem companheiro).
   */
  const doPisoDe = (lead: Token, map: MapData, tokens: readonly Token[]): Token[] => {
    const piso = tokenPisoOf(lead.id, map)
    return tokens.filter((t) => pisoDe(t) === piso)
  }

  /**
   * MONTARIA E FAMILIAR: põe em `transfer.entourage` as outras fichas do dono
   * a até 2 casas de `lead` no mapa de partida, cada uma numa casa livre em
   * volta da chegada. A regra de quem conta é a do "viajar junto": ficha que
   * o mestre escondeu não está no tabuleiro e fica. `taken` são as casas já
   * dadas nesta viagem a outros. `pin` é o pino por onde chegam (`null` =
   * sem pino): o séquito não senta nele nem cobre a cabeça, que o jogador
   * precisa tocar para voltar. Ficha que não coube fica onde estava.
   * Devolve as casas que o séquito ocupou.
   *
   * ESCOLHER FICHAS NO PINO: com `chosen` (as fichas que o jogador escolheu,
   * já conferidas pelo `validTravel`), o séquito é só as escolhidas — sem
   * olhar a distância até `lead`, que o grupo do pino já conferiu — e as não
   * escolhidas ficam, mesmo coladas.
   */
  function withEntourage(transfer: AppliedTransfer, from: MapData, lead: Token, to: MapData, taken: readonly Seat[], pin: Pin | null, chosen?: readonly Token[], serve?: ValidTravel['serve']): Seat[] {
    // AJUDANTE CONTRATADO: quem já vai por `transfer.companions` (emprestado a
    // este jogador) não entra de novo como séquito — senão a mesma ficha
    // atravessaria duas vezes (`applyTransferAlong` aplicaria os dois laços).
    // O "Desfazer" já pôs em `transfer.entourage` quem volta ao lugar exato: também fica fora da procura.
    const jaSentadas = transfer.entourage ?? []
    const companionIds = new Set([...(transfer.companions ?? []), ...jaSentadas].map((c) => c.tokenId))
    const owned = new Set((ownership[transfer.playerId] ?? []).filter((id) => !companionIds.has(id)))
    const mine = doPisoDe(lead, from, onBoardTokens(semQuemVaiNoTunel(from))).filter((t) => owned.has(t.id))
    const chosenIds = chosen === undefined ? null : new Set(chosen.map((t) => t.id))
    const near = chosenIds === null ? entourageNear(lead, mine, from.grid) : mine.filter((t) => t.id !== lead.id && chosenIds.has(t.id))
    if (near.length === 0) return []
    const keepClear = pin === null ? [] : pinClearance(pin)
    const going = new Set([lead.id, ...near.map((t) => t.id)])
    const chegada = soOndeServe(seenOnArrival(transfer.playerId, to, lead, transfer, going), serve)
    // TAMANHO AO ENTRAR: dono e séquito no lado com que chegam (no atalho, o de sempre).
    const lado = (t: Token): number => noLadoDeChegada(t, to, transfer.fromSceneId !== transfer.toSceneId).size
    // O dono que volta pelo Desfazer chega com o lado de antes (`transfer.tamanho`): o séquito assenta em volta dele.
    const seats = casasJuntoDe(chegada, transfer, (serve) => entourageSeats(chegada.mapa, transfer, [{ x: transfer.x, y: transfer.y, size: transfer.tamanho ?? lado(lead) }, ...taken], near.map(lado), keepClear, serve))
    const entourage: EntourageSeat[] = [...jaSentadas]
    const used: Seat[] = []
    near.forEach((token, index) => {
      const seat = seats[index] ?? null
      if (seat === null) return
      entourage.push({ tokenId: token.id, x: seat.x, y: seat.y })
      used.push({ x: seat.x, y: seat.y, size: lado(token) })
    })
    if (entourage.length > 0) transfer.entourage = entourage
    return used
  }

  /**
   * `to` como `playerId` o encontra ao chegar: só com as fichas que o recorte
   * dele mostra (`filterMapForPlayer`), com `lead` já em `at` (a casa de
   * chegada, ou o pino par enquanto ela não foi escolhida) — é a visão dela
   * que conta. Ficha oculta, secreta, na camada
   * escondida, em zona oculta, sob teto fechado ou fora da visão não ocupa
   * casa: se empurrasse quem chega, a casa pulada (sem parede, sem ficha à
   * vista) contaria ao jogador que tem algo ali. A parede que a tela dele não
   * mostra também não conta, pelo mesmo motivo; do outro lado dela ninguém
   * chega (`cortada`, em `lib/nevoa/chegadaDela.ts`). O recorte é a fonte única;
   * um filtro próprio aqui cobriria só parte das regras. `going` (quem viaja
   * agora) sai do mapa: no pino par da mesma cena, a casa de onde a ficha sai
   * não é obstáculo para ela mesma.
   */
  function seenOnArrival(playerId: string, to: MapData, lead: Token, at: { x: number; y: number; piso?: number }, going: ReadonlySet<string>): ChaoDaChegada {
    const others = to.tokens.filter((t) => !going.has(t.id))
    const landed: Token = { ...lead, x: at.x, y: at.y, piso: at.piso }
    const view = filterMapForPlayer(
      { ...to, tokens: [...others, landed] },
      playerId,
      ownership,
      tokenRadiusIn(playerId, to),
      undefined,
      undefined,
      pinAudiences,
      undefined,
      loansFor(playerId),
      undefined,
      secretReveals,
    )
    const inView = new Set(view.map.tokens.map((t) => t.id))
    const chao = chaoDeQuemChega(playerId, to, landed)
    return { ...chao, mapa: { ...chao.mapa, tokens: others.filter((t) => inView.has(t.id)) } }
  }

  /**
   * A casa da `ficha`, já com o lado com que ela entra, junto do `pino` da `chegada`. A que fica do outro lado de uma parede que ela não
   * vê é pulada: a do pino é só para quando nenhuma em volta serve.
   */
  const casaNoPino = ({ mapa, cortada }: ChaoDaChegada, pino: Pin, ficha: Token): RegionPoint =>
    arrivalSpot(mapa, pino, quemSenta(ficha, ficha.size), ficha.id, (casa) => !cortada(pino, casa))

  /**
   * "Mandar para…" SEM PINO: a casa da `ficha` no meio da cena `to`, com as paredes e as fichas da tela dela. Nunca dentro de uma sala
   * secreta fechada, que a chegada abriria, nem de uma coluna fechada (`presa`): quem quer isso escolhe o pino, ou a própria sala na busca. Ocupa casa a ficha que ela vê da
   * casa achada, e não do centro da cena, que pode ser a própria sala: dali não se vê quem chegou antes.
   */
  function casaSemPino(playerId: string, to: MapData, ficha: Token): RegionPoint {
    const { mapa, naSecreta, presa } = chaoDeQuemChega(playerId, to, null)
    const aVista = new Set<Token>()
    for (;;) {
      const casa = arrivalSpotWithoutPin({ ...mapa, tokens: [...aVista] }, quemSenta(ficha, ficha.size), ficha.id, (p) => !naSecreta(p) && !presa(p))
      const novas = seenOnArrival(playerId, to, ficha, casa, new Set([ficha.id])).mapa.tokens.filter((t) => !aVista.has(t))
      // Cada volta conhece ao menos mais uma ficha: a procura acaba.
      if (!seatIsTaken({ ...mapa, tokens: novas }, casa, ficha.size)) return casa
      for (const t of novas) aVista.add(t)
    }
  }

  /** O chão de `to` para `playerId`, com a `ficha` dele já no lugar em que chega (`null` = ainda sem lugar): só com as paredes da tela dele. */
  function chaoDeQuemChega(playerId: string, to: MapData, ficha: Token | null): ChaoDaChegada {
    return chaoDaChegada(to, ficha, oQueElaConhece(playerId, to, ficha === null ? 0 : pisoDe(ficha)))
  }

  function oQueElaConhece(playerId: string, to: MapData, piso: number): QuemChega {
    const memory = existingMemory(playerId, to, piso)
    return { playerId, secretReveals, salasDescobertas: memory?.secretRooms, paredesEsbarradas: esbarradasNoLugar(to.walls, memory?.paredesReveladas), portasVistas: memory?.doors, fichasDela: ownership[playerId] ?? [] }
  }

  /** O chão embaixo do veículo que voa, como a tela de quem o pilota mostra (`lib/nevoa/pousoDela.ts`). */
  const pousoDe = (playerId: string, map: MapData, veiculo: Token): PousoDela => pousoDela(map, veiculo, oQueElaConhece(playerId, map, pisoDe(veiculo)))

  /**
   * O séquito da reunião, nas casas que o plano já escolheu. O plano vem do
   * painel do mestre, montado antes: só passa a ficha que AINDA é séquito pela
   * mesma regra do `withEntourage` — do dono, no tabuleiro, a até 2 casas de
   * `lead` no mapa de partida. Ficha de outro jogador ou escondida não vai de carona.
   */
  function withPlannedEntourage(transfer: AppliedTransfer, from: MapData, lead: Token, planned: readonly EntourageSeat[]): void {
    // AJUDANTE CONTRATADO: mesma exclusão do `withEntourage` — quem já vai por
    // `transfer.companions` não entra de novo pelo plano do séquito.
    const companionIds = new Set((transfer.companions ?? []).map((c) => c.tokenId))
    const owned = new Set((ownership[transfer.playerId] ?? []).filter((id) => !companionIds.has(id)))
    const near = new Set(entourageNear(lead, onBoardTokens(semQuemVaiNoTunel(from)).filter((t) => owned.has(t.id)), from.grid).map((t) => t.id))
    const entourage = planned.filter((seat) => near.delete(seat.tokenId)).map((seat) => ({ tokenId: seat.tokenId, x: seat.x, y: seat.y }))
    if (entourage.length > 0) transfer.entourage = entourage
  }

  /**
   * LEVAR FICHA JUNTO + MONTARIA: as casas que a travessia já deu às fichas
   * levadas (`transfer.junto`). O séquito senta em volta sem cobri-las.
   */
  function carriedSeats(transfer: AppliedTransfer, from: MapData, to: MapData): Seat[] {
    const muda = transfer.fromSceneId !== transfer.toSceneId
    return (transfer.junto ?? []).map((carried) => {
      const token = from.tokens.find((t) => t.id === carried.tokenId)
      // TAMANHO AO ENTRAR: a casa no lado com que a levada chega a `to`.
      return { x: carried.x, y: carried.y, size: token === undefined ? 1 : noLadoDeChegada(token, to, muda).size }
    })
  }

  /**
   * A ficha levada já vai em `transfer.junto`, na casa dela: se ela também é
   * do dono e estava perto, no séquito ela iria duas vezes (e a segunda casa
   * venceria). Fica só no `junto`.
   */
  function withoutCarriedInEntourage(transfer: AppliedTransfer): void {
    if (transfer.entourage === undefined || transfer.junto === undefined) return
    const carried = new Set(transfer.junto.map((c) => c.tokenId))
    const rest = transfer.entourage.filter((seat) => !carried.has(seat.tokenId))
    if (rest.length > 0) transfer.entourage = rest
    else delete transfer.entourage
  }

  /**
   * FECHADURA COM SEGREDO — o jogador tentou a combinação do pino `pinId`. A
   * autoridade é aqui, no molde da passagem (`validTravel`): o pino existe NA
   * CENA DO JOGADOR, saiu no recorte dele AGORA (a névoa, a zona oculta, o
   * "quem vê" e o segredo do mestre valem), tem fechadura fechada, e o jogador
   * tem ficha na cena. Qualquer falha responde o mesmo "não abre" da
   * combinação errada: o jogador não descobre que o pino existe, nem que já
   * foi aberto. A resposta certa nunca entra em mensagem nenhuma.
   */
  function handlePinAnswer(clientId: string, msg: PinAnswerMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    const naoAbre = reply(clientId, { type: 'pin.answer.result', pinId: msg.pinId, ok: false })
    if (record === undefined || statusOf(playerId) !== 'playing') return naoAbre
    const espere = reply(clientId, { type: 'pin.answer.result', pinId: msg.pinId, ok: false, reason: 'too_soon' })
    // Cena pausada: nada se abre. Responde "espere", e não o "não abre" da combinação errada (ela pode ser a certa), e
    // antes do limite: tentar de novo depois de despausar não esbarra num "cedo demais".
    if (inPausedScene(sceneFor(playerId, world))) return espere
    // O limite vem ANTES do resto, como o da passagem: barato, por jogador, e
    // segura quem tenta varrer as combinações em laço.
    const at = now()
    const last = lastLockAnswerAt.get(playerId)
    if (last !== undefined && at - last < LOCK_ANSWER_MIN_INTERVAL_MS) return espere
    lastLockAnswerAt.set(playerId, at)
    const scene = sceneFor(playerId, world)
    if (scene === null) return naoAbre
    const pin = scene.map.pins.find((p) => p.id === msg.pinId)
    const lock = pin?.segredo
    if (pin === undefined || lock === undefined || !isLockClosed(pin)) return naoAbre
    const memory = memoryFor(playerId, scene.map, world)
    // Luz L3: o raio do período da cena, o mesmo do snapshot (`tokenRadiusIn`).
    const view = filterMapForPlayer(scene.map, playerId, ownership, tokenRadiusIn(playerId, scene.map), memory.exp, memory.doors, pinAudiences)
    if (!view.map.pins.some((p) => p.id === pin.id)) return naoAbre
    const owned = new Set(ownership[playerId] ?? [])
    // Tokens do recorte do jogador: respeita camada oculta e token escondido pelo mestre.
    if (!view.map.tokens.some((t) => owned.has(t.id))) return naoAbre
    const ok = lockAccepts(lock, msg.tentativa)
    const description = pin.description.trim()
    const lockAttempt: LockAttempt = { playerName: record.name, pinLabel: description === '' ? pinSummary(pin) : description, tentativa: msg.tentativa, ok }
    const outbound: Outbound[] = [{ clientId, msg: { type: 'pin.answer.result', pinId: pin.id, ok } }]
    if (!ok) return { outbound, lockAttempt }
    return { outbound, lockAttempt, applyLock: { pinId: pin.id, ...backgroundSceneId(scene, world) } }
  }

  /**
   * BILHETE NO LUGAR — o jogador quer cravar uma marca no ponto. A autoridade
   * é aqui: o ponto está no mapa da cena DELE, encostado numa ficha dele que
   * o recorte mostra (`fichaAlcancaPonto`), e o próprio recorte deixaria a
   * marca sair para ele agora — a marca de prova passa pelo MESMO
   * `filterMapForPlayer`, então zona oculta ativa, sala secreta, teto fechado
   * e ponto que ele não conhece recusam sem regra paralela. Toda recusa de
   * lugar é `unavailable`: o motivo exato diria o que existe ali. Aceita, volta
   * `applyMark` com autor e hora para o integrador gravar; quem mais a recebe
   * é decidido pelo recorte do broadcast seguinte.
   */
  function handleMarkPlace(clientId: string, msg: MarkPlaceMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    const recusa = (reason: MarkPlaceRefusal): HostResult => reply(clientId, { type: 'mark.place.result', ok: false, reason })
    if (record === undefined || statusOf(playerId) !== 'playing') return recusa('unavailable')
    // O limite vem antes de tudo: barato, por jogador, e segura quem manda em laço.
    const at = now()
    const last = lastMarkAt.get(playerId)
    if (last !== undefined && at - last < MARCA_INTERVALO_MS) return recusa('too_soon')
    lastMarkAt.set(playerId, at)
    const scene = sceneFor(playerId, world)
    if (scene === null) return recusa('unavailable')
    const map = scene.map
    const point = { x: Math.round(msg.x), y: Math.round(msg.y) }
    if (point.x < 0 || point.y < 0 || point.x > map.width * map.grid || point.y > map.height * map.grid) return recusa('unavailable')
    const base = msg.tipo === 'bilhete' ? { tipo: msg.tipo, texto: msg.texto } : { tipo: msg.tipo, rumo: msg.rumo }
    const prova: MarcaNoLugar = { id: randomId(), ...point, ...base }
    const memory = memoryFor(playerId, map, world)
    // Luz L3: o raio do período da cena, o mesmo do snapshot (`tokenRadiusIn`).
    const view = filterMapForPlayer({ ...map, marcas: [prova] }, playerId, ownership, tokenRadiusIn(playerId, map), memory.exp, memory.doors, pinAudiences)
    const owned = quemPisaNoChao(map, ownership[playerId])
    // Fichas do recorte: ficha escondida pelo mestre (ou na camada oculta) não crava nada.
    // Ficha SECRETA também não: o dono a recebe, mas os outros não — a marca
    // nascendo ali contaria a eles onde está a ficha que o mestre esconde.
    const secretas = new Set(map.tokens.filter((t) => t.secret === true).map((t) => t.id))
    const alcanca = view.map.tokens.some((t) => owned.has(t.id) && !secretas.has(t.id) && fichaAlcancaPonto(t, point, map.grid))
    if (!alcanca || !(view.map.marcas ?? []).some((m) => m.id === prova.id)) return recusa('unavailable')
    const marcas = map.marcas ?? []
    const minhas = marcas.filter((m) => m.autor === record.name).length
    if (minhas >= MARCAS_POR_JOGADOR_POR_CENA || marcas.length >= MARCAS_POR_CENA) return recusa('full')
    const marca: MarcaNoLugar = { ...prova, autor: record.name, em: at }
    return {
      outbound: [{ clientId, msg: { type: 'mark.place.result', ok: true } }],
      applyMark: { marca, playerName: record.name, sceneName: scene.name, ...backgroundSceneId(scene, world) },
    }
  }

  /**
   * AJUDANTE CONTRATADO: "a ficha segue o jogador". Toda ficha EMPRESTADA a
   * `playerId` que está na cena de partida (`fromMap`) atravessa junto com
   * `traveler`, na casa livre mais perto de onde ele chega. Sem isto o
   * ajudante ficaria na cena velha: ainda na posse dele, com o prazo correndo,
   * mas fora da cena que o jogador vê — uma ficha que ele não pode mais mover.
   * Não coube em volta (sala cheia, parede em tudo)? Assenta na casa de quem
   * viaja: empilhado ainda é melhor que perdido em outra cena. A casa `cortada`
   * por uma parede que ela não vê é pulada.
   */
  function loanedFollowers(playerId: string, fromMap: MapData, chegada: ChaoDaChegada, traveler: Token, spot: LugarNoPiso, mudaDeCena: boolean): TransferCompanion[] {
    const toMap = chegada.mapa
    const loaned = loansFor(playerId)
    const following = fromMap.tokens.filter((t) => t.id !== traveler.id && loaned.has(t.id))
    if (following.length === 0) return []
    // A ficha principal ainda não está no destino: entra no cálculo já assentada, para ninguém cair em cima dela.
    // `traveler` já vem no lado com que chega; os ajudantes também (TAMANHO AO ENTRAR).
    const withTraveler: MapData = { ...toMap, tokens: [...toMap.tokens, { ...traveler, x: spot.x, y: spot.y }] }
    const seats = gatherSpots(withTraveler, spot, following.map((t) => tokenSizeInSquares(noLadoDeChegada(t, toMap, mudaDeCena))), new Set(), [], (casa) => !chegada.cortada(spot, casa))
    return following.map((t, index) => {
      const seat = seats[index] ?? spot
      return { tokenId: t.id, x: seat.x, y: seat.y }
    })
  }

  /**
   * ESPIAR PELA PASSAGEM. Autoridade é aqui, no molde do pedido de passagem
   * (`validTravel`): o pino existe na cena do jogador e está no RECORTE dele
   * agora (névoa, "quem vê", secreto), é de viagem, dá vista, não é chegada
   * oculta e a saída principal está ligada; e uma ficha dele, do recorte, está
   * ENCOSTADA no pino (`alcancaPino`, a regra de sempre). Trancada
   * deixa espiar: é olhar pela grade, não passar.
   *
   * O recorte do outro lado sai de `espiadaPeloPino` (a mesma névoa de
   * sempre, com o olho no pino par) e vai SÓ a quem pediu. Nenhuma memória é
   * lida nem escrita para a cena de lá: chegar depois é chegar pela primeira vez.
   * Qualquer falha responde o mesmo `unavailable`.
   */
  function handlePeek(clientId: string, msg: PinPeekRequestMessage, world: HostWorld): HostResult {
    const playerId = byClient.get(clientId)
    if (playerId === undefined) return reply(clientId, { type: 'error', reason: 'not_joined' })
    const record = players.get(playerId)
    const reject = (reason: PinPeekRejection): HostResult => reply(clientId, { type: 'pin.peek.rejected', pinId: msg.pinId, reason })
    // Quem está no Volto, ou numa cena pausada, não espia: o mesmo filtro do
    // pedido de passagem, antes do limite (despausar não esbarra num "cedo demais").
    if (record === undefined || statusOf(playerId) !== 'playing' || awayPlayers.has(playerId)) return reject('unavailable')
    if (inPausedScene(sceneFor(playerId, world))) return reject('unavailable')
    // Limite ANTES de validar, como o da passagem: o recorte da névoa é a
    // parte cara, e o mapa fica do tamanho do número de jogadores.
    const at = now()
    const last = lastPeekAt.get(playerId)
    if (last !== undefined && at - last < ESPIAR_INTERVALO_MIN_MS) return reject('too_soon')
    lastPeekAt.set(playerId, at)

    const from = sceneFor(playerId, world)
    if (from === null || from.sceneId === null) return reject('unavailable')
    const pin = from.map.pins.find((p) => p.id === msg.pinId)
    if (pin === undefined || pin.kind !== 'viagem' || !isDaVista(pin.daVista) || isArrivalOnly(pin)) return reject('unavailable')
    // Memória só LIDA, e só se já existe: espiar não cria nem reordena lembrança nenhuma.
    // O resto é o recorte de `validTravel`: raio por ficha, empréstimos, salas e segredos.
    const memory = existingMemory(playerId, from.map)
    const view = filterMapForPlayer(
      from.map,
      playerId,
      ownership,
      tokenRadiusIn(playerId, from.map),
      memory?.exp,
      memory?.doors,
      pinAudiences,
      undefined,
      loansFor(playerId),
      memory?.seenRooms,
      secretReveals,
      undefined,
      undefined,
      memory?.plan,
    )
    // MARCO visto de longe não dá vista: a mesma recusa da passagem (`validTravel`).
    const seen = view.map.pins.find((p) => p.id === pin.id)
    if (seen === undefined || seen.soMarco === true) return reject('unavailable')
    const owned = quemPisaNoChao(from.map, ownership[playerId])
    // Espiar é VER: só ficha que é olho do jogador serve. Ajudante emprestado
    // "sem visão" anda, mas não enxerga (a regra de `playerEyeTokens`).
    const loans = loansFor(playerId)
    // "Encostado" é a regra de sempre do pino (`alcancaPino`), a mesma do
    // pedido de passagem e do cartão ("Chegue mais perto"), com o alcance pelo objeto (J9).
    const pelosObjetos = alcancePeloObjeto(view.map)
    const olhoEncostado = view.map.tokens.some((t) => owned.has(t.id) && loans.get(t.id)?.visao !== false && alcancaPino(t, pin, from.map.grid, pelosObjetos))
    if (!olhoEncostado) return reject('unavailable')
    const scenes = allScenes(world)
    const travel = resolvePinTravel(pin, from.sceneId, travelLookup(scenes), SAIDA_PRINCIPAL)
    if (travel.status !== 'ligado') return reject('unavailable')
    const to = scenes.find((s) => s.sceneId === travel.sceneId)
    if (to === undefined || to.sceneId === null) return reject('unavailable')

    // A visão de LÁ limita a espiada: o raio que este jogador teria chegando
    // ("Visão nesta cena", fator dele, noite na cena externa — `radiusIn`).
    // Ficha de jogador (qualquer dono) não vai: seria a posição de quem está
    // em outra cena. Raio zero é não ver nada: recusa, como o jogador faria.
    const comDono = new Set(Object.values(ownership).flat())
    const espiada = espiadaPeloPino(to.map, travel.partner, pin.daVista, { visao: radiusIn(playerId, to.map), comDono })
    // Recorte acima do que o jogador aceita (pincel muito picado, parede demais)
    // seria jogado fora lá, com o mestre avisado de uma espiada que não houve.
    if (espiada.raio <= 0 || !espiadaCabe(espiada)) return reject('unavailable')

    const description = pin.description.trim()
    return {
      outbound: [{ clientId, msg: { type: 'pin.peek.view', pinId: pin.id, durationMs: ESPIAR_DURACAO_MS, view: espiada } }],
      pinPeek: {
        playerId,
        playerName: record.name,
        pinLabel: description === '' ? pinSummary(pin) : description,
        toSceneId: to.sceneId,
        toSceneName: to.name,
      },
    }
  }

  return {
    doPisoDe, onBoardTokens, transferResult, handlePeek, handlePinAnswer, handleMarkPlace, handleAway, withEntourage,
    loanedFollowers, carriedAlong, cenaDasDonas, carriedSeats, withPlannedEntourage, withoutCarriedInEntourage, chaoDeQuemChega,
    seenOnArrival, casaNoPino, casaSemPino, pousoDe,
  }
}
