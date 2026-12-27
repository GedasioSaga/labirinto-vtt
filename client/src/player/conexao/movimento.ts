/** O movimento das fichas do jogador: o passo otimista (`sendMove`), a caminhada perna a perna, a resposta do mestre (aceito ou recusado) e a edição da própria ficha. Saiu da closure de `createPlayerConnection`. */
import { previaDoPassoEmBatalha } from '../../lib/batalha/previaDoPasso'
import { withTokenAt, type PendingMove, withTokenPatch } from './ajudantesDoEstado'
import { cliqueParaAndarLigado } from '../../lib/cliqueParaAndar'
import { WALK_LEG_PAUSE_MS, isMoveRejection } from './prazos'
import type { MapData, Token } from '../../types/map'
import { estaCongelada } from '../../regras/congelado'
import { comoEstava } from '../../regras/veiculo/naTela'
import { ateOndeOFolegoDeixa } from '../../regras/vida/folego'
import { folegoDaFicha } from './folegoDaFicha'
import { aguaDoRecorteQueBarra } from '../../lib/agua/regra'
import type { PlayerMessage, SomFalhouMessage, CutsceneProntaMessage, CutsceneCarregandoMessage, CutsceneVideoDoJogador, TrilhaNoFio } from '../../net/protocol'
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import { conhecidoDaJogadora } from '../playerTokenDrag'
import type { PlayerState } from './estado'
import type { criarSegredoPassagemEViagem } from './segredoPassagemEViagem'
import type { criarAvisosDoMapa } from './avisosDoMapa'
import type { VariaveisDaConexao } from './variaveis'

/** O que criarMovimento usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDoMovimento extends Pick<VariaveisDaConexao, 'state' | 'nextReqId' | 'pending' | 'walk'> {
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
  readonly clearTravelTimer: ReturnType<typeof criarSegredoPassagemEViagem>['clearTravelTimer']
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly showMoveNotice: ReturnType<typeof criarAvisosDoMapa>['showMoveNotice']
}

export function criarMovimento(ctx: ContextoDoMovimento) {
  /**
   * Move otimista: aplica local e envia. Devolve o `reqId` do pedido, ou
   * `null` se o token não existe ou o socket não está aberto. `trilha`: por onde
   * o veículo andou na mão de quem dirige; a última pose diz o rumo dele.
   */
  function sendMove(tokenId: string, pedidoX: number, pedidoY: number, caminhada = false, trilha?: TrilhaNoFio): string | null {
    const map = ctx.state.map
    const token = map?.tokens.find((t) => t.id === tokenId)
    if (!map || !token) return null
    // O FÔLEGO (23/12/2026): vai até onde ele deixa, a conta do mestre; sem nenhuma casa, nada sai e a ficha fica.
    const { x, y } = ateOndeOFolegoDeixa(map, token, { x: pedidoX, y: pedidoY }, folegoDaFicha(ctx.state, ctx.pending, tokenId, performance.now()))
    if (x === token.x && y === token.y && (x !== pedidoX || y !== pedidoY)) return null
    const reqId = `m${ctx.nextReqId++}`
    // MODO BATALHA (B6): a prévia sobre o recorte, ANTES do movimento otimista (é de onde a ficha sai).
    // L7 (MUR): com a Muralha de pé que o host mandou, a mesma parede que ele conta.
    const previa = ctx.state.batalha === true ? previaDoPassoEmBatalha(map, tokenId, { x, y }, ctx.state.batalhaEstado?.muralhas, conhecidoDaJogadora(ctx.state)) : null
    const previstos = previa !== null && previa.ok && previa.blocos !== undefined ? { previstos: previa.blocos } : {}
    // CLICAR PARA ANDAR: o trecho de caminhada vai marcado; o arrasto, sem a marca.
    if (!ctx.send(caminhada ? { type: 'token.move', reqId, tokenId, x, y, caminhada: true } : { type: 'token.move', reqId, tokenId, x, y, ...(trilha === undefined ? {} : { trilha }) })) return null
    const rumo = trilha?.[trilha.length - 1]?.[2]
    ctx.pending.set(reqId, { tokenId, x, y, ...(rumo === undefined ? {} : { rumo }), prevX: token.x, prevY: token.y, antes: map, ...previstos })
    // Mexeu a ficha depois de mudar de lugar (chegou, foi levado ou
    // reunido): já viu onde está, o aviso sai.
    const phase = ctx.state.travel?.phase
    if (phase === 'gathered' || phase === 'arrived' || phase === 'moved' || phase === 'rode') {
      ctx.clearTravelTimer()
      ctx.setState({ map: withTokenAt(map, tokenId, x, y, rumo), fichaDoFolego: tokenId, travel: undefined })
      return reqId
    }
    ctx.setState({ map: withTokenAt(map, tokenId, x, y, rumo), fichaDoFolego: tokenId })
    return reqId
  }

  /** A caminhada acabou (chegou ou parou): a marca do destino sai da tela. */
  function endWalk(): void {
    ctx.walk = null
    if (ctx.state.caminhada !== undefined) ctx.setState({ caminhada: undefined })
  }

  function stopWalk(): void {
    if (ctx.walk !== null && ctx.walk.timer !== null) clearTimeout(ctx.walk.timer)
    endWalk()
  }

  /** Manda o próximo trecho da caminhada; sem trecho, ou sem jogo, ela acaba. */
  function stepWalk(): void {
    const current = ctx.walk
    if (current === null) return
    const next = current.legs.shift()
    if (next === undefined || ctx.state.status !== 'playing') {
      endWalk()
      return
    }
    const reqId = sendMove(current.tokenId, next.x, next.y, current.arrasto !== true)
    if (reqId === null) {
      endWalk()
      return
    }
    current.reqId = reqId
    // O fôlego acabou no meio do trecho: a caminhada termina ali, e a marca do destino vem junto.
    const foi = ctx.pending.get(reqId)
    if (foi !== undefined && (foi.x !== next.x || foi.y !== next.y)) {
      current.legs.length = 0
      ctx.setState({ caminhada: { tokenId: current.tokenId, destino: { x: foi.x, y: foi.y } } })
    }
  }

  /**
   * Começa a caminhada pelos `legs` (fins de trecho, já validados); a marca vai
   * no último. Chave da cena desligada: nada sai e o aviso diz por quê.
   * `arrasto`: a rota com paradas; a chave é do clique e não a segura.
   */
  function startWalk(tokenId: string, legs: readonly { x: number; y: number }[], arrasto = false): boolean {
    stopWalk()
    if (ctx.state.status !== 'playing' || legs.length === 0) return false
    if (!legs.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) return false
    const map = ctx.state.map
    if (map === undefined || !map.tokens.some((t) => t.id === tokenId)) return false
    if (!arrasto && !cliqueParaAndarLigado(map)) {
      ctx.showMoveNotice('caminhada_desligada')
      return false
    }
    const rounded = legs.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) }))
    const destino = rounded[rounded.length - 1]
    if (destino === undefined) return false
    ctx.walk = { tokenId, destino, legs: rounded, reqId: null, timer: null, at: null, ...(arrasto ? { arrasto: true } : {}) }
    ctx.setState({ caminhada: { tokenId, destino } })
    stepWalk()
    return ctx.walk !== null
  }

  /** O host aceitou o trecho: o próximo sai depois de a ficha deslizar até a esquina. */
  function continueWalk(reqId: string, x: number, y: number): void {
    const current = ctx.walk
    if (current === null || current.reqId !== reqId) return
    current.reqId = null
    current.at = { x, y }
    current.timer = setTimeout(() => {
      current.timer = null
      if (ctx.walk === current) stepWalk()
    }, WALK_LEG_PAUSE_MS)
  }

  /**
   * Entre trechos, a ficha que anda saiu da última esquina aceita (ou sumiu do
   * mapa)? Foi o mestre: seguir puxaria a ficha de volta e desfaria a ação dele.
   * Com trecho em voo não dá para saber (o snapshot pode ser de antes do trecho).
   */
  function walkMovedByOthers(map: MapData): boolean {
    if (ctx.walk === null) return false
    const { tokenId, at, arrasto } = ctx.walk
    const token = map.tokens.find((t) => t.id === tokenId)
    // O mestre congelou ou segurou a ficha (ou desligou a caminhada): o trecho seguinte nem sai — para no que já estava no ar.
    if (token !== undefined && (estaCongelada(token) || token.locked === true || (arrasto !== true && !cliqueParaAndarLigado(map)))) return true
    if (ctx.walk.reqId !== null || at === null) return false
    return token === undefined || token.x !== at.x || token.y !== at.y
  }

  function hasNewerPending(reqId: string, tokenId: string): PendingMove | null {
    let seen = false
    for (const [id, move] of ctx.pending) {
      if (id === reqId) seen = true
      else if (seen && move.tokenId === tokenId) return move
    }
    return null
  }

  /** Desfaz o movimento recusado. `false` = pedido desconhecido (já resolvido, ou de antes de trocar de cena). */
  /** LAVA: a água que barrou este passo (a primeira do trecho, entre as que ele vê) é lava? */
  function lavaNoPasso(move: PendingMove): boolean {
    const map = ctx.state.map
    if (!map) return false
    const token = map.tokens.find((t) => t.id === move.tokenId)
    const piso = token?.piso ?? 0
    return aguaDoRecorteQueBarra(map.aguas, map.grid, piso, { x: move.prevX, y: move.prevY }, { x: move.x, y: move.y })?.liquido === 'lava'
  }

  function handleRejected(reqId: string, reason: unknown): boolean {
    const move = ctx.pending.get(reqId)
    if (!move) return false
    // Trecho recusado: a caminhada para na última esquina aceita.
    if (ctx.walk?.reqId === reqId) stopWalk()
    const newer = hasNewerPending(reqId, move.tokenId)
    ctx.pending.delete(reqId)
    // Motivo que esta versão não conhece: desfaz igual, só não inventa frase.
    if (isMoveRejection(reason)) ctx.showMoveNotice(reason === 'agua' && lavaNoPasso(move) ? 'lava' : reason)
    if (newer) {
      // Um movimento mais novo do mesmo token parte desta posição: herda o "anterior".
      newer.prevX = move.prevX
      newer.prevY = move.prevY
      newer.antes = move.antes
      return true
    }
    if (ctx.state.map) ctx.setState({ map: comoEstava(ctx.state.map, move.antes, move.tokenId) })
    return true
  }

  /** `parou`: por que o veículo ficou antes de onde ela o soltou. Motivo que esta versão não conhece: anda igual, só não inventa frase. */
  function handleAccepted(reqId: string, x: number, y: number, rumo?: number, parou?: unknown): void {
    const move = ctx.pending.get(reqId)
    if (!move) return
    const newer = hasNewerPending(reqId, move.tokenId)
    ctx.pending.delete(reqId)
    // Este passo passou: o motivo da recusa de antes já não vale, e ficava na tela com a ficha do outro lado.
    if (ctx.state.moveNotice !== undefined) ctx.setState({ moveNotice: undefined })
    if (isMoveRejection(parou)) ctx.showMoveNotice(parou === 'agua' && lavaNoPasso(move) ? 'lava' : parou)
    // ROTA COM PARADAS: a mesa parou a ficha antes da parada (passo máximo, parede que ela não via). O resto da rota foi
    // medido de lá, e seguir cortaria caminho.
    if (ctx.walk?.arrasto === true && ctx.walk.reqId === reqId && (x !== move.x || y !== move.y)) stopWalk()
    continueWalk(reqId, x, y)
    if (newer) {
      newer.prevX = x
      newer.prevY = y
      newer.antes = withTokenAt(move.antes, move.tokenId, x, y, rumo ?? move.rumo)
      return
    }
    // De onde o passo saiu, e não de onde a tela o pôs: o giro do veículo é o do caminho inteiro.
    if (ctx.state.map) ctx.setState({ map: withTokenAt(comoEstava(ctx.state.map, move.antes, move.tokenId), move.tokenId, x, y, rumo ?? move.rumo) })
  }

  /**
   * Edita o próprio token: valida a posse aqui, envia e aplica LOCAL na hora.
   *
   * Otimista igual ao movimento (`requestMove`), e pelo mesmo motivo: a tela
   * precisa responder ao gesto sem esperar a volta do mestre. O snapshot
   * seguinte é a autoridade e sobrescreve — se o mestre recusar, a tela volta
   * sozinha no próximo `rev`.
   */
  function editOwnToken(tokenId: string, message: PlayerMessage, patch: Partial<Token>, fichaDePersonagem = false): boolean {
    const map = ctx.state.map
    if (ctx.state.status !== 'playing' || !map) return false
    if (!(ctx.state.ownTokens ?? []).includes(tokenId)) return false
    // Ficha emprestada (ajudante contratado, com `contrato`, ou NPC emprestado,
    // com `emprestada`) é do mestre: o host recusa, e a tela nem tenta.
    // `fichaDePersonagem`: a peça do acervo (NPC) ligada a personagem do tipo
    // Jogador chega `emprestada`, mas é dele para quem o host já a aceita.
    if (!map.tokens.some((t) => t.id === tokenId && t.contrato === undefined && (fichaDePersonagem || t.emprestada !== true))) return false
    if (!ctx.send(message)) return false
    ctx.setState({ map: withTokenPatch(map, tokenId, patch) })
    return true
  }

  return { sendMove, endWalk, stopWalk, stepWalk, startWalk, continueWalk, walkMovedByOthers, hasNewerPending, lavaNoPasso, handleRejected, handleAccepted, editOwnToken }
}
