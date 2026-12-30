/** A tela que o mestre manda ao jogador: a vista cheia (`snapshot`), o remendo (`view.patch`), a recusa (`view.rejected`) e o pedido de tela nova. Saiu da closure de `createPlayerConnection`. */
import type { MapData, RegionPoint } from '../../types/map'
import { type Exploration, type ExploredWire, decodeExploration } from '../../lib/exploration'
import { type CaminhosDaBatalha, lerCaminhosDaBatalha } from '../../lib/batalha/caminhoAndado'
import type { PlayerHazard } from '../../lib/hazards'
import { type SnapshotPlaces, type OwnTokenElsewhere, type CampoDaTela, VIEW_REJECTED_MIN_INTERVAL_MS, VIEW_RESYNC_MIN_INTERVAL_MS, type PlayerMessage, type SomFalhouMessage, type CutsceneProntaMessage, type CutsceneCarregandoMessage, type CutsceneVideoDoJogador } from '../../net/protocol'
import type { PlayerAreaTrigger } from '../../lib/areaTriggers'
import type { PlayerFloors } from './partesDoEstado'
import type { LuzDoJogador } from '../../lib/periodo'
import type { CorpoNaTela } from '../../regras/corpoNaTela'
import type { RoofPeek, OlharDaVisao } from '../../lib/fogFilter'
import type { TerrenoAlto } from '../../lib/terrenoAlto'
import { comCamadasDoJogadorLidas } from '../../lib/camadas/doJogador'
import { withTokenAt } from './ajudantesDoEstado'
import { rememberPlace } from '../playerPlaces'
import { isRecord, ehNumeroFinito as isFiniteNumber, ehListaDeTextos as isStringList } from '../../lib/fio/validar'
import { lembrar } from '../objetosLembrados'
import { QUEDA_TTL_MS, caiuAgora, textoDaQueda } from '../quedaNaTela'
import { isMapPatchShape, isMapShape, isExploredEdits, isVision, lerOlhares, lerOndas, aplicarPatchDoAlto, lerGenteDaVida, lerAvisosDaVida, avisosQueValemNaTela } from './leitoresDaVista'
import type { AvisosDaVidaNaTela, FiguranteNoFio } from '../../net/protocoloDaVida'
import { lerRastrosNoFio, type RastrosRecebidos } from '../../regras/rastrosNoFio'
import { applyMapPatch, applyExploredEdits } from '../../net/viewPatch'
import { leitorTolerante, comoLeitor } from '../../lib/fio/leitorTolerante'
import { lerPortasPorAtravessar } from '../../lib/portasPorAtravessar'
import type { PlayerState } from './estado'
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import type { criarNotasAcoesELaser } from './notasAcoesELaser'
import type { criarAvisosDoMapa } from './avisosDoMapa'
import type { criarSegredoPassagemEViagem } from './segredoPassagemEViagem'
import type { VariaveisDaConexao } from './variaveis'

/** O que criarTelaDoMestre usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDaTela extends Pick<VariaveisDaConexao, 'pending' | 'state' | 'received' | 'arrivalFromMapId' | 'arrivalTokenId' | 'lastViewRejectedAt' | 'lastResyncAt'> {
  readonly clearSignalTimers: () => void
  readonly clearLaserTimer: ReturnType<typeof criarNotasAcoesELaser>['clearLaserTimer']
  readonly clearPlayerLasers: ReturnType<typeof criarNotasAcoesELaser>['clearPlayerLasers']
  readonly resetOwnLaser: ReturnType<typeof criarNotasAcoesELaser>['resetOwnLaser']
  readonly clearDoorNotice: ReturnType<typeof criarAvisosDoMapa>['clearDoorNotice']
  readonly clearMoveNotice: ReturnType<typeof criarAvisosDoMapa>['clearMoveNotice']
  readonly showMoveNotice: ReturnType<typeof criarAvisosDoMapa>['showMoveNotice']
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly stopWalk: () => void
  readonly walkMovedByOthers: (map: MapData) => boolean
  readonly clearHideTimer: ReturnType<typeof criarAvisosDoMapa>['clearHideTimer']
  readonly avisoDosCaminhosZerados: ReturnType<typeof criarAvisosDoMapa>['avisoDosCaminhosZerados']
  readonly passageWatchAfter: ReturnType<typeof criarSegredoPassagemEViagem>['passageWatchAfter']
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
}

export function criarTelaDoMestre(ctx: ContextoDaTela) {
  /**
   * A cena na tela vai trocar (o mestre deixou passar, ou o jogador vai olhar
   * por outra ficha): tudo o que era dela perde o sentido — movimento ainda sem
   * resposta (o `x`/`y` dele é do outro mapa e seria reaplicado em cima do
   * novo), sinais, laser, avisos e a lista de "Mostrar para…", que era de quem
   * estava na cena de antes.
   */
  function forgetSceneLocals(): void {
    ctx.pending.clear()
    ctx.clearSignalTimers()
    ctx.clearLaserTimer()
    ctx.clearPlayerLasers()
    ctx.resetOwnLaser()
    ctx.clearDoorNotice()
    ctx.clearMoveNotice()
    ctx.setState({ signals: undefined, laser: undefined, playerLasers: undefined, doorNotice: undefined, moveNotice: undefined, cluePeers: undefined, clueShow: undefined })
  }

  function applySnapshot(
    rev: number,
    mapaRecebido: MapData,
    vision: RegionPoint[][],
    explored: Exploration | undefined,
    ownTokens: string[],
    concealed: RegionPoint[][],
    batalha: boolean,
    caminhos: CaminhosDaBatalha | undefined,
    partyTokens: string[],
    hazards: PlayerHazard[],
    sceneName: string | undefined,
    where: SnapshotPlaces,
    gatilhos: PlayerAreaTrigger[],
    andares: PlayerFloors | undefined,
    luz: LuzDoJogador | undefined,
    glimpses: RegionPoint[][],
    elsewhere: OwnTokenElsewhere[],
    peek: RoofPeek | undefined,
    waitingTokens: string[],
    porAtravessar: readonly string[],
    olhares: OlharDaVisao[] | undefined,
    alto: TerrenoAlto | undefined,
    ondas: RegionPoint[] | undefined,
    gente: FiguranteNoFio[] | undefined,
    avisosDaVida: AvisosDaVidaNaTela | undefined,
    corpoNaTela: CorpoNaTela | undefined,
    rastros: RastrosRecebidos | undefined,
    exploredWire?: ExploredWire,
  ): void {
    if (rev <= ctx.state.rev) return
    // CAMADAS (aditivo, `isMapShape` não muda): `camadasDoJogador` torto vira
    // ausente, a ordem padrão; ausente é tolerado (mapa antigo, host antigo).
    const map = comCamadasDoJogadorLidas(mapaRecebido)
    // Outra cena: o resto do caminho era do mapa de antes.
    if (ctx.state.map !== undefined && ctx.state.map.id !== map.id) ctx.stopWalk()
    else if (ctx.walkMovedByOthers(map)) ctx.stopWalk()
    // Base para o próximo `patch` (view.patch): sempre a última tela CHEIA do mestre.
    ctx.received = { rev, map, vision, explored, exploredWire, ownTokens, concealed, alto }
    let next = map
    // Reaplica, em ordem, só os movimentos ainda não confirmados pelo mestre.
    for (const [reqId, move] of ctx.pending) {
      const token = next.tokens.find((t) => t.id === move.tokenId)
      if (!token) {
        ctx.pending.delete(reqId)
        continue
      }
      move.prevX = token.x
      move.prevY = token.y
      move.antes = next
      next = withTokenAt(next, move.tokenId, move.x, move.y, move.rumo)
    }
    // LUGARES: o desenho sai do recorte do MESTRE (`map`), não do `next` com os
    // movimentos otimistas — e nem leva ficha nenhuma (`placeSketch`).
    const { place, places: remembered } = where
    const places = place === undefined ? ctx.state.places : rememberPlace(ctx.state.places ?? [], place, map, explored, concealed, remembered)
    // Chegada pelo atalho na MESMA cena: o mapa é o mesmo, então a câmera não
    // reenquadra sozinha — a tela centra a ficha quando chega um pedido novo.
    const atalho = ctx.arrivalFromMapId !== null && ctx.arrivalFromMapId === map.id
    ctx.arrivalFromMapId = null
    const arrivalFocus = atalho ? { seq: (ctx.state.arrivalFocus?.seq ?? 0) + 1, tokenId: arrivedToken(next, ownTokens) } : ctx.state.arrivalFocus
    ctx.arrivalTokenId = null
    // `sceneName` entra SEMPRE, inclusive `undefined`: snapshot sem nome apaga o selo da cena anterior.
    // ESCONDER-SE: o mestre deixou — a ficha PEDIDA chega oculta para jogadores, e a espera acaba.
    // Só ela conta: outra ficha própria que o mestre já ocultou chega com `secret` em todo snapshot.
    const hide = ctx.state.hide
    const hideDone =
      hide?.phase === 'waiting' && ownTokens.includes(hide.tokenId) && next.tokens.some((t) => t.id === hide.tokenId && t.secret === true)
    // A ficha pedida mudou de dono: o pedido não tem mais a quem valer, e a espera travaria o botão.
    const hideLost = hide?.phase === 'waiting' && !ownTokens.includes(hide.tokenId)
    if (hideDone || hideLost) ctx.clearHideTimer()
    // PORTAS POR ATRAVESSAR: só id de porta do mapa que chegou (mestre com bug ou mensagem forjada não marca parede).
    // `isMapShape` não confere `walls`: recorte sem o campo chega aqui sem ele, e aí não há porta a marcar.
    const walls: readonly unknown[] = Array.isArray(map.walls) ? map.walls : []
    const doorIds = new Set(walls.flatMap((w) => (isRecord(w) && w.door !== null && w.door !== undefined && typeof w.id === 'string' ? [w.id] : [])))
    const doorsToCross = porAtravessar.filter((id) => doorIds.has(id))
    // OBJETOS LEMBRADOS (J5): do recorte do MESTRE (`map`); outra cena zera, e o
    // lembrado cujo centro ele vê agora sem o objeto vir no recorte é esquecido.
    const objetosLembrados = lembrar(ctx.state.objetosLembrados, map, vision)
    // AVISTAMENTO: quem voltou ao mapa pode deixar o contorno de novo na próxima vez que sair. Outra cena começa sem lista.
    const semMarca = ctx.state.map?.id === map.id ? ctx.state.semMarca?.filter((id) => !map.tokens.some((t) => t.id === id)) : undefined
    const caiu = caiuAgora(ctx.state.map, next, ownTokens)
    // O mapa chegou: quem pedia ficha já tem uma, e o pedido termina aqui.
    ctx.setState({
      status: 'playing',
      rev,
      map: next,
      objetosLembrados,
      vision,
      explored,
      ownTokens,
      partyTokens,
      concealed,
      glimpses,
      hazards,
      gatilhos,
      andares,
      luz,
      corpoNaTela,
      porAtravessar: doorsToCross,
      olhares,
      ondas,
      alto,
      // GENTE DE FUNDO (R0.2a): guardada, ainda sem desenho; lista vazia é o mesmo que ninguém.
      gente: gente !== undefined && gente.length > 0 ? gente : undefined,
      avisosDaVida: avisosQueValemNaTela(avisosDaVida),
      // RASTROS: lista vazia é o mesmo que nenhuma.
      rastros: rastros !== undefined && rastros.fio.m.length > 0 ? rastros : undefined,
      semMarca: semMarca !== undefined && semMarca.length > 0 ? semMarca : undefined,
      batalha: batalha ? true : undefined,
      // MODO BATALHA (B6): fora da batalha não há caminho; o aviso do zerar só dentro da mesma batalha.
      caminhos: batalha ? caminhos : undefined,
      caminhosZerados: ctx.avisoDosCaminhosZerados(ctx.state.caminhos, batalha ? caminhos : undefined),
      sceneName,
      place,
      places,
      elsewhere,
      peek,
      waitingTokens,
      error: undefined,
      seatClaim: undefined,
      arrivalFocus,
      ...ctx.passageWatchAfter(next),
      ...(hideDone || hideLost ? { hide: undefined } : {}),
    })
    if (caiu !== null) ctx.showMoveNotice('voce_caiu', textoDaQueda(caiu), QUEDA_TTL_MS)
  }

  /**
   * A ficha que atravessou o atalho: a que o host disse, se for dele e estiver
   * no mapa; senão (host antigo, sem `tokenId`) a primeira dele no mapa.
   */
  function arrivedToken(map: MapData, ownTokens: readonly string[]): string | null {
    const noMapa = (id: string) => ownTokens.includes(id) && map.tokens.some((t) => t.id === id)
    if (ctx.arrivalTokenId !== null && noMapa(ctx.arrivalTokenId)) return ctx.arrivalTokenId
    return ownTokens.find(noMapa) ?? null
  }

  /**
   * TELA RECUSADA (análise 18/11/2026, 2.2): o snapshot veio com `campo` torto e
   * foi descartado inteiro; a tela fica na de antes. Diz ao mestre QUAL campo
   * (só o nome), no máximo uma vez por `VIEW_REJECTED_MIN_INTERVAL_MS`. Não
   * pede a tela de novo: o mesmo host mandaria o mesmo campo torto, em laço.
   */
  function recusarTela(campo: CampoDaTela): void {
    const at = Date.now()
    if (at - ctx.lastViewRejectedAt < VIEW_REJECTED_MIN_INTERVAL_MS) return
    if (ctx.send({ type: 'view.rejected', campo })) ctx.lastViewRejectedAt = at
  }

  /** Pede a tela inteira ao mestre, no máximo uma vez por `VIEW_RESYNC_MIN_INTERVAL_MS` (o limite dele). */
  function askResync(): void {
    const at = Date.now()
    if (at - ctx.lastResyncAt < VIEW_RESYNC_MIN_INTERVAL_MS) return
    if (ctx.send({ type: 'view.resync' })) ctx.lastResyncAt = at
  }

  /**
   * Só o que mudou, em cima da última tela do mestre (`received`). Base que
   * não é a nossa (mensagem perdida no caminho) ou patch que não encaixa: a
   * tela fica como está e pede a inteira. O patch só cobre mapa/visão/memória/
   * fichas próprias/oculto/grupo: o resto (vez, perigo, nome da cena, lugares,
   * gatilhos, andares, relógio, vãos) segue com o que já está em `state`.
   */
  function applyPatch(data: Record<string, unknown>): void {
    const { rev, base } = data
    if (!isFiniteNumber(rev) || !isFiniteNumber(base) || rev <= ctx.state.rev) return
    if (ctx.received === null || ctx.received.rev !== base) {
      askResync()
      return
    }
    const map = data.map === undefined ? ctx.received.map : isMapPatchShape(data.map) ? applyMapPatch(ctx.received.map, data.map) : null
    if (map === null || !isMapShape(map)) {
      askResync()
      return
    }
    // Fase 2 da arrumação: opcional torto sai sozinho com aviso e vale o de antes (como ausente); só obrigatório torto
    // (`map`, `vision`) ou o que não encaixa na base pede a inteira.
    const opcional = leitorTolerante('jogador:view.patch')
    let explored = ctx.received.explored
    let exploredWire = ctx.received.exploredWire
    const decoded = opcional('explored', data.explored, decodeExploration)
    const edits = data.explored === undefined ? opcional('exploredEdits', data.exploredEdits, comoLeitor(isExploredEdits)) : undefined
    if (decoded !== undefined) {
      explored = decoded
      exploredWire = data.explored as ExploredWire // as: `decodeExploration` acabou de validar o formato inteiro
    } else if (edits !== undefined) {
      // Só os trechos que mudaram, em cima do último explorado que veio no fio; sem base, ou sem encaixe, pede a inteira.
      const wire = exploredWire === undefined ? null : applyExploredEdits(exploredWire, edits)
      const editado = wire === null ? null : decodeExploration(wire)
      if (wire === null || editado === null) return askResync()
      explored = editado
      exploredWire = wire
    }
    const vision = data.vision === undefined ? ctx.received.vision : isVision(data.vision) ? data.vision : null
    if (vision === null) return askResync()
    const ownTokens = opcional('ownTokens', data.ownTokens, comoLeitor(isStringList)) ?? ctx.received.ownTokens
    const concealed = opcional('concealed', data.concealed, comoLeitor(isVision)) ?? ctx.received.concealed
    // GRUPO no patch: ausente (mestre antigo, ou sem troca) ou torto = o de antes; `[]` = nenhum colega com rosto.
    const partyTokens = opcional('partyTokens', data.partyTokens, comoLeitor(isStringList)) ?? ctx.state.partyTokens ?? []
    // PORTAS POR ATRAVESSAR no patch (caça 12/11, O2): ausente (ou torta) = as mesmas de antes; `[]` = nenhuma.
    const porAtravessar = opcional('porAtravessar', data.porAtravessar, lerPortasPorAtravessar) ?? ctx.state.porAtravessar ?? []
    // QUEDA DO ALCANCE no patch: ausente = os mesmos de antes (conferidos de novo contra a visão nova); `[]` = nenhum.
    const olhares = lerOlhares(data.olhares === undefined ? ctx.state.olhares : data.olhares, vision.length)
    // CEGUEIRA no patch: ausente = as mesmas de antes; `[]` = nenhuma.
    const ondas = lerOndas(data.ondas === undefined ? ctx.state.ondas : data.ondas)
    // TERRENO ALTO no patch: ausente = o mesmo de antes; torto ou de outra tela = pede a inteira.
    const alto = data.alto === undefined ? ctx.received.alto : aplicarPatchDoAlto(ctx.received.alto, data.alto)
    if (alto === null) return askResync()
    // MODO BATALHA no patch (análise 18/11, 2.2): ausente (ou torto) = o mesmo de antes; `null` = nenhum.
    const caminhos = data.caminhos === null ? undefined : (opcional('caminhos', data.caminhos, lerCaminhosDaBatalha) ?? ctx.state.caminhos)
    // GENTE DE FUNDO no patch (R0.2a): a lista inteira de agora; ausente (ou torta) = a mesma de antes; vazia = ninguém.
    const gente = opcional('vida', data.vida, lerGenteDaVida) ?? ctx.state.gente
    // R0.3: os avisos vêm na mesma `vida`; ausente (ou torta) = os de antes.
    const avisosDaVida = data.vida === undefined ? ctx.state.avisosDaVida : (opcional('vida', data.vida, lerAvisosDaVida) ?? ctx.state.avisosDaVida)
    // RASTROS no patch: as marcas inteiras de agora; ausente (ou torto) = as de antes, com a mesma chegada; `null` = nenhuma.
    const fioDosRastros = data.rastros === null ? undefined : opcional('rastros', data.rastros, lerRastrosNoFio)
    const rastros = data.rastros === null ? undefined : fioDosRastros === undefined ? ctx.state.rastros : { fio: fioDosRastros, recebidoEm: Date.now() }
    applySnapshot(
      rev,
      map,
      vision,
      explored,
      ownTokens,
      concealed,
      ctx.state.batalha === true,
      caminhos,
      partyTokens,
      ctx.state.hazards ?? [],
      ctx.state.sceneName,
      // LUGARES: o lugar é o mesmo (trocar de lugar vai na tela inteira). Sem ele o remendo apagaria o "você está aqui"
      // e a miniatura de "Lugares" só andaria na próxima tela inteira, que agora é rara.
      { place: ctx.state.place },
      ctx.state.gatilhos ?? [],
      ctx.state.andares,
      ctx.state.luz,
      ctx.state.glimpses ?? [],
      ctx.state.elsewhere ?? [],
      ctx.state.peek,
      ctx.state.waitingTokens ?? [],
      porAtravessar,
      olhares,
      alto,
      ondas,
      gente,
      avisosDaVida,
      // O CORPO NA TELA fica fora do patch (`extrasOf`): mudou, o mestre manda a tela inteira.
      ctx.state.corpoNaTela,
      rastros,
      exploredWire,
    )
  }

  return { forgetSceneLocals, applySnapshot, arrivedToken, recusarTela, askResync, applyPatch }
}
