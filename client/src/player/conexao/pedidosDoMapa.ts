/** Os pedidos do jogador sobre o mapa: andar, sinal, destino, porta, fechadura, estátua, ação no ponto, esconder, passagem, andar de prédio, veículo, viagem, cadeado e marca. Saiu do objeto que `createPlayerConnection` devolve. */
import { casaLeveNoPonto } from '../../regras/cidade/paredes'
import { parseTransicao, type TransicaoEscolhida } from '../../transicoes/catalogo'
import {
  isDoorRequestHow,
  DOOR_REQUEST_TEXT_MAX_LENGTH,
  type PinTravelRequestMessage,
  type PlayerMessage,
  type SomFalhouMessage,
  type CutsceneCarregandoMessage,
  type CutsceneProntaMessage,
  type CutsceneVideoDoJogador,
  type TrilhaNoFio,
} from '../../net/protocol'
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import { passageOf } from '../../lib/pins'
import { playerExitPassageOf } from '../../lib/pinTravel'
import { MARCA_TEXTO_MAX, normalizarTextoDaMarca } from '../../lib/marcas'
import { planejarCaminhada } from '../../lib/cliqueParaAndar'
import { mapaParaPlanejar } from '../objetosLembrados'
import { isPointInsideMap, type PointActionKind, type PointNotice } from '../../lib/pointActions'
import { LOCK_ANSWER_MAX_LENGTH } from '../../lib/pinLock'
import type { PuzzlePlayerMessage } from '../../net/protocoloDoPuzzle'
import { seloDaEstatua } from '../../puzzles/estatuas/estatuasQueAndam'
import { seloDaFechadura } from '../../lib/fechaduras/fechadura'
import { type DoorRequestPhase, LOCK_ANSWER_TIMEOUT_MS, MARK_PLACE_TIMEOUT_MS } from './avisos'
import type { PlayerState } from './estado'
import { type MoveNoticeReason, FREE_PASSAGE_BEAT_MS, SOCKET_OPEN } from './prazos'
import type { SocketLike } from './opcoes'
import type { PlayerConnection } from './contrato'

/** O que criarPedidosDoMapa usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDosPedidosDoMapa {
  readonly isTable: boolean
  readonly state: PlayerState
  readonly socket: SocketLike | null
  nextNoticeId: number
  readonly clearDoorNotice: () => void
  readonly showMoveNotice: (reason: MoveNoticeReason, texto?: string) => void
  readonly clearHideTimer: () => void
  readonly showDoorRequest: (phase: DoorRequestPhase) => void
  travelTimer: ReturnType<typeof setTimeout> | null
  transicaoDoPedido: TransicaoEscolhida | undefined
  readonly transicaoATocar: (escolha: TransicaoEscolhida) => NonNullable<PlayerState['transicao']>
  readonly clearTravelTimer: () => void
  readonly travelPaceDelay: (pinId: string) => number
  readonly sendTravel: (pedido: PinTravelRequestMessage) => boolean
  waitingPointActions: PointActionKind[]
  readonly waitingPointNotice: () => PointNotice | undefined
  readonly showPointNotice: (notice: PointNotice | undefined) => void
  lockTimer: ReturnType<typeof setTimeout> | null
  readonly clearLockTimer: () => void
  markTimer: ReturnType<typeof setTimeout> | null
  readonly clearMarkTimer: () => void
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly enviarPuzzle: (message: PuzzlePlayerMessage) => boolean
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
  readonly sendMove: (tokenId: string, x: number, y: number, caminhada?: boolean, trilha?: TrilhaNoFio) => string | null
  readonly stopWalk: () => void
  readonly startWalk: (tokenId: string, legs: readonly { x: number; y: number }[], arrasto?: boolean) => boolean
}

/** Os métodos de `PlayerConnection` que criarPedidosDoMapa monta. */
export type PedidosDoMapa = Pick<
  PlayerConnection,
  | 'requestMove'
  | 'requestWalk'
  | 'requestRota'
  | 'walkTo'
  | 'sendSignal'
  | 'markDestination'
  | 'clearDestination'
  | 'toggleDoor'
  | 'peekDoor'
  | 'jogarNaFechadura'
  | 'empurrarEstatua'
  | 'sairDaFechadura'
  | 'sendPointAction'
  | 'requestDoor'
  | 'requestHide'
  | 'useDoorKey'
  | 'dismissDoorNotice'
  | 'dismissDoorReply'
  | 'watchPassage'
  | 'callCabine'
  | 'changeFloor'
  | 'boardVehicle'
  | 'leaveVehicle'
  | 'barDoor'
  | 'barPin'
  | 'requestTravel'
  | 'cancelTravel'
  | 'answerLock'
  | 'resetLockAnswer'
  | 'placeMark'
  | 'resetMarkPlace'
>

export function criarPedidosDoMapa(ctx: ContextoDosPedidosDoMapa): PedidosDoMapa {
  /**
   * Ela mandou a ficha andar: a porta trancada ficou para trás, e o aviso dela sai. Só o pedido dela conta, e não cada
   * trecho da caminhada: o "Trancada" da porta tocada no meio do caminho fica o tempo de ler.
   */
  const andou = (foi: boolean): boolean => {
    if (foi && ctx.state.doorNotice?.reason === 'locked') {
      ctx.clearDoorNotice()
      ctx.setState({ doorNotice: undefined })
    }
    return foi
  }
  return {
    requestMove(tokenId, x, y, trilha) {
      // O dedo manda mais que o "Andar até aqui": arrastar a ficha para a caminhada.
      ctx.stopWalk()
      return andou(ctx.sendMove(tokenId, x, y, false, trilha) !== null)
    },
    requestWalk(tokenId, legs) {
      return andou(ctx.startWalk(tokenId, legs))
    },
    requestRota(tokenId, pontos) {
      return andou(ctx.startWalk(tokenId, pontos, true))
    },
    walkTo(tokenId, x, y) {
      const map = ctx.state.map
      const token = map?.tokens.find((t) => t.id === tokenId)
      if (ctx.state.status !== 'playing' || map === undefined || token === undefined || ctx.state.vision === undefined) return false
      if (!Number.isFinite(x) || !Number.isFinite(y)) return false
      // O recorte mais os objetos que barram já vistos e fora da visão (J5): o plano contorna o moinho que saiu da tela.
      const mapaDoPlano = mapaParaPlanejar(map, ctx.state.objetosLembrados)
      const plano = planejarCaminhada(mapaDoPlano, token, { x, y }, { explored: ctx.state.explored, vision: ctx.state.vision, concealed: ctx.state.concealed ?? [] })
      if (plano.tipo === 'aviso') {
        // Nada sai: a caminhada de antes para (o clique novo manda nela) e o aviso diz por quê.
        ctx.stopWalk()
        ctx.showMoveNotice(plano.motivo, plano.motivo === 'passagem_fechada' ? plano.texto : undefined)
        // Tocar na casa trancada também é bater: o mestre fica sabendo, e a tela não espera resposta.
        const casa = plano.motivo === 'casa_trancada' ? casaLeveNoPonto(mapaDoPlano, { x, y }) : null
        if (casa !== null) ctx.send({ type: 'casa.bater', casa: casa.lugar })
        return false
      }
      return andou(ctx.startWalk(tokenId, plano.trechos))
    },
    sendSignal(x, y, audience) {
      if (ctx.state.status !== 'playing' || !Number.isFinite(x) || !Number.isFinite(y)) return false
      const point = { x: Math.round(x), y: Math.round(y) }
      return ctx.send(audience === undefined ? { type: 'signal', ...point } : { type: 'signal', ...point, audience })
    },
    markDestination(x, y) {
      if (ctx.state.status !== 'playing' || !Number.isFinite(x) || !Number.isFinite(y)) return false
      return ctx.send({ type: 'destination', x: Math.round(x), y: Math.round(y) })
    },
    clearDestination() {
      if (ctx.state.status !== 'playing') return false
      return ctx.send({ type: 'destination', clear: true })
    },
    toggleDoor(wallId) {
      if (ctx.state.status !== 'playing' || wallId.length === 0) return false
      return ctx.send({ type: 'door.toggle', wallId })
    },
    peekDoor(wallId) {
      if (ctx.state.status !== 'playing' || wallId.length === 0) return false
      return ctx.send({ type: 'door.peek', wallId })
    },

    jogarNaFechadura(wallId, tokenId, jogada) {
      if (ctx.state.status !== 'playing' || wallId.length === 0) return false
      const desafioId = seloDaFechadura(wallId)
      if (jogada !== null) return ctx.enviarPuzzle({ type: 'puzzle.acao', desafioId, rev: 0, acao: { tipo: 'fechadura', jogada } })
      return ctx.enviarPuzzle(tokenId === undefined ? { type: 'puzzle.entrar', desafioId } : { type: 'puzzle.entrar', desafioId, tokenId })
    },

    empurrarEstatua(propId, tokenId, direcao, puxar) {
      if (ctx.state.status !== 'playing' || propId.length === 0) return false
      return ctx.enviarPuzzle({ type: 'puzzle.acao', desafioId: seloDaEstatua(propId), rev: 0, acao: { tipo: 'empurrarNoMapa', tokenId, direcao, ...(puxar ? { puxar: true } : {}) } })
    },

    sairDaFechadura(wallId) {
      if (ctx.state.status !== 'playing' || wallId.length === 0) return false
      return ctx.enviarPuzzle({ type: 'puzzle.sair', desafioId: seloDaFechadura(wallId) })
    },

    sendPointAction(action, x, y) {
      if (ctx.state.status !== 'playing' || ctx.state.map === undefined || !Number.isFinite(x) || !Number.isFinite(y)) return false
      const point = { x: Math.round(x), y: Math.round(y) }
      // Fora do mapa o host recusa: nem sai, para não mostrar "esperando o mestre".
      if (!isPointInsideMap(ctx.state.map, point.x, point.y)) return false
      if (!ctx.send({ type: 'point.action', action, x: point.x, y: point.y })) return false
      ctx.waitingPointActions = [...ctx.waitingPointActions, action]
      ctx.showPointNotice(ctx.waitingPointNotice())
      return true
    },

    requestDoor(wallId, how, texto) {
      if (ctx.state.status !== 'playing' || wallId.length === 0 || !isDoorRequestHow(how)) return false
      // O "o que você faz?", aparado e no teto do protocolo; vazio não vai (o host lê ausente como vazio).
      const oQueFaz = (texto ?? '').trim().slice(0, DOOR_REQUEST_TEXT_MAX_LENGTH)
      if (!ctx.send({ type: 'door.request', wallId, how, ...(oQueFaz !== '' ? { texto: oQueFaz } : {}) })) return false
      ctx.showDoorRequest('sent')
      return true
    },

    requestHide(tokenId) {
      if (ctx.state.status !== 'playing' || ctx.state.hide?.phase === 'waiting') return false
      if (!(ctx.state.ownTokens ?? []).includes(tokenId)) return false
      const token = ctx.state.map?.tokens.find((t) => t.id === tokenId)
      // Já escondida: não há o que pedir (só o mestre revela).
      if (token === undefined || token.secret === true) return false
      if (!ctx.send({ type: 'token.hide.request', tokenId })) return false
      ctx.clearHideTimer()
      ctx.setState({ hide: { id: ctx.nextNoticeId++, phase: 'waiting', tokenId } })
      return true
    },

    useDoorKey(wallId) {
      if (ctx.state.status !== 'playing' || wallId.length === 0) return false
      if (!ctx.send({ type: 'door.useKey', wallId })) return false
      // A porta aberta chega no snapshot; se não valer, a recusa do host reabre o aviso.
      ctx.clearDoorNotice()
      ctx.setState({ doorNotice: undefined })
      return true
    },

    dismissDoorNotice() {
      if (ctx.state.doorNotice === undefined) return
      ctx.clearDoorNotice()
      ctx.setState({ doorNotice: undefined })
    },

    dismissDoorReply() {
      if (ctx.state.doorReply !== undefined) ctx.setState({ doorReply: undefined })
    },

    watchPassage(pinId, on) {
      if (ctx.state.status !== 'playing') return false
      const watched = ctx.state.passageWatch ?? []
      if (!on) {
        const kept = watched.filter((id) => id !== pinId)
        ctx.setState({ passageWatch: kept.length === 0 ? undefined : kept })
        return true
      }
      const pin = ctx.state.map?.pins.find((p) => p.id === pinId)
      if (pin === undefined || pin.kind !== 'viagem' || passageOf(pin) !== 'trancada') return false
      if (!watched.includes(pinId)) ctx.setState({ passageWatch: [...watched, pinId] })
      return true
    },

    callCabine(pinId) {
      if (ctx.state.status !== 'playing' || pinId.length === 0) return false
      return ctx.send({ type: 'cabine.call', pinId })
    },

    changeFloor(tokenId, stairId) {
      if (ctx.state.status !== 'playing' || tokenId.length === 0 || stairId.length === 0) return false
      if (!ctx.send({ type: 'token.piso', tokenId, stairId })) return false
      // TRANSIÇÃO ESPECIAL da escada: toca no toque — a troca de piso é na
      // mesma cena e o host responde na hora, a animação cobre a virada.
      const escolha = parseTransicao(ctx.state.map?.stairs.find((s) => s.id === stairId)?.transicao)
      if (escolha !== undefined) ctx.setState({ transicao: ctx.transicaoATocar(escolha) })
      return true
    },
    boardVehicle(tokenId, vehicleId) {
      if (ctx.state.status !== 'playing' || tokenId.length === 0 || vehicleId.length === 0) return false
      return ctx.send({ type: 'vehicle.board', tokenId, vehicleId })
    },
    leaveVehicle(tokenId, cair) {
      if (ctx.state.status !== 'playing' || tokenId.length === 0) return false
      return ctx.send({ type: 'vehicle.leave', tokenId, ...(cair === true ? { cair } : {}) })
    },
    barDoor(wallId, on) {
      if (ctx.state.status !== 'playing' || wallId.length === 0) return false
      return ctx.send({ type: 'door.bar', wallId, on })
    },
    barPin(pinId, on) {
      if (ctx.state.status !== 'playing' || pinId.length === 0) return false
      return ctx.send({ type: 'pin.bar', pinId, on })
    },

    requestTravel(pinId, exitId, tokenIds) {
      // O pino livre agenda o envio (e o aviso "Passando…") antes de chamar `send`: a tela da mesa sai aqui.
      if (ctx.isTable || ctx.state.status !== 'playing' || pinId.length === 0 || ctx.state.travel?.phase === 'waiting') return false
      const pin = ctx.state.map?.pins.find((p) => p.id === pinId)
      // MODO POR SAÍDA: numa encruzilhada vale o modo da saída escolhida.
      const passagem = pin === undefined ? 'pede' : playerExitPassageOf(pin, exitId)
      // Livre, ou trancado que a chave da mochila abre (CHAVE ABRE PORTA): ninguém decide, a passagem é direta.
      const direct = pin !== undefined && (passagem === 'livre' || (passagem === 'trancada' && typeof pin.chave === 'string' && pin.chave !== ''))
      // Passe: quem tem o passe vai direto, como no livre. O cliente não sabe
      // quem tem, então trata todos igual: com a batida e com o aviso
      // "Conferindo o passe…", o mesmo do cartão.
      const passe = passagem === 'passe'
      // Sem saída escolhida, a mensagem sai idêntica à de antes: o mestre
      // antigo, que não conhece `exitId`, continua entendendo o pedido.
      const pedido: PinTravelRequestMessage = exitId === undefined ? { type: 'pin.travel.request', pinId } : { type: 'pin.travel.request', pinId, exitId }
      // ESCOLHER FICHAS NO PINO: a lista só vai quando o cartão ofereceu a escolha.
      if (tokenIds !== undefined && tokenIds.length > 0) pedido.tokenIds = [...tokenIds]
      // TRANSIÇÃO ESPECIAL: a deste pino, lida de novo (o recorte já validou;
      // aqui só confere a forma). Pino invisível de escada: vale a da escada,
      // que é onde o mestre escolhe.
      const escadaDoPino = pin?.escadaId === undefined ? undefined : ctx.state.map?.stairs.find((s) => s.id === pin.escadaId)
      ctx.transicaoDoPedido = parseTransicao(escadaDoPino?.transicao ?? pin?.transicao)
      // Pino livre não espera ninguém: o aviso diz "Passando…", não "Aguardando
      // o mestre". E o pedido sai depois de um instante, não no mesmo toque: a
      // resposta do host é quase imediata, e sem a pausa a tela trocava de cena
      // no mesmo quadro em que o cartão fechava — o jogador não via a passagem
      // acontecer, só um salto. Vale para quem tem o passe, que também passa na hora.
      // Pedir de novo logo depois do "Não" também espera: o que falta dos
      // limites do host, em vez de voltar "too_soon".
      const wait = Math.max(direct || passe ? FREE_PASSAGE_BEAT_MS : 0, ctx.travelPaceDelay(pinId))
      if (wait === 0) {
        if (!ctx.sendTravel(pedido)) return false
        ctx.clearTravelTimer()
        ctx.setState({ travel: { id: ctx.nextNoticeId++, phase: 'waiting', direct: false, passe: false } })
        return true
      }
      if (ctx.socket === null || ctx.socket.readyState !== SOCKET_OPEN) return false
      ctx.clearTravelTimer()
      ctx.setState({ travel: { id: ctx.nextNoticeId++, phase: 'waiting', direct, passe } })
      ctx.travelTimer = setTimeout(() => {
        ctx.travelTimer = null
        if (ctx.state.status !== 'playing') return
        // O socket caiu na pausa: sem pedido no ar, o aviso não pode ficar.
        if (!ctx.sendTravel(pedido)) ctx.setState({ travel: undefined })
      }, wait)
      return true
    },

    cancelTravel() {
      const travel = ctx.state.travel
      if (ctx.state.status !== 'playing' || travel?.phase !== 'waiting' || travel.direct || travel.cancelling === true) return false
      if (!ctx.send({ type: 'pin.travel.cancel' })) return false
      ctx.setState({ travel: { ...travel, cancelling: true } })
      return true
    },

    answerLock(pinId, tentativa) {
      if (ctx.state.status !== 'playing') return false
      const pin = ctx.state.map?.pins.find((p) => p.id === pinId)
      const texto = tentativa.trim()
      if (pin?.segredoPublico === undefined || texto.length === 0 || texto.length > LOCK_ANSWER_MAX_LENGTH) return false
      if (!ctx.send({ type: 'pin.answer', pinId, tentativa: texto })) return false
      ctx.clearLockTimer()
      ctx.setState({ lockAnswer: { pinId, phase: 'sending' } })
      ctx.lockTimer = setTimeout(() => {
        ctx.lockTimer = null
        // Ninguém respondeu (mestre antigo, rede lenta): libera o "Tentar".
        if (ctx.state.lockAnswer?.phase === 'sending') ctx.setState({ lockAnswer: undefined })
      }, LOCK_ANSWER_TIMEOUT_MS)
      return true
    },

    resetLockAnswer() {
      ctx.clearLockTimer()
      if (ctx.state.lockAnswer !== undefined) ctx.setState({ lockAnswer: undefined })
    },

    placeMark(intent) {
      if (ctx.state.status !== 'playing') return false
      const owned = new Set(ctx.state.ownTokens ?? [])
      const ficha = ctx.state.map?.tokens.find((t) => owned.has(t.id))
      if (ficha === undefined) return false
      const x = Math.round(ficha.x)
      const y = Math.round(ficha.y)
      let message: PlayerMessage
      if (intent.tipo === 'seta') {
        message = { type: 'mark.place', x, y, tipo: 'seta', rumo: intent.rumo }
      } else {
        const texto = normalizarTextoDaMarca(intent.texto)
        if (texto.length === 0 || texto.length > MARCA_TEXTO_MAX) return false
        message = { type: 'mark.place', x, y, tipo: 'bilhete', texto }
      }
      if (!ctx.send(message)) return false
      ctx.clearMarkTimer()
      ctx.setState({ markPlace: { phase: 'sending' } })
      ctx.markTimer = setTimeout(() => {
        ctx.markTimer = null
        // Ninguém respondeu (mestre antigo, rede lenta): libera o "Deixar".
        if (ctx.state.markPlace?.phase === 'sending') ctx.setState({ markPlace: undefined })
      }, MARK_PLACE_TIMEOUT_MS)
      return true
    },

    resetMarkPlace() {
      ctx.clearMarkTimer()
      if (ctx.state.markPlace !== undefined) ctx.setState({ markPlace: undefined })
    }
  }
}
