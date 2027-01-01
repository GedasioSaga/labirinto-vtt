import { useFechaduraDoMestreStore } from '../../../stores/fechaduraDoMestreStore'
import { useMapStore } from '../../../stores/mapStore'
import { encostarTochaArrastadaNaParede } from '../../../stores/mobiliaNoPonto'
import { andarDoMestreNaBatalha, segurarNoArrasto } from './arrastoDaFicha'
import type { ContextoDoPonteiro } from './contexto'
import { acabarACurva } from './passoDaFicha'
import { soltarPincelDaZona } from './pincelDaZona'
import { soltarPincelDoConjunto } from './pincelDoConjunto'

/**
 * O POINTERUPOUTSIDE DO EDITOR (`PixiCanvas.tsx`, Fase 3 da arrumação): o botão
 * solto fora do canvas fecha o gesto em curso como o pointerup (um Ctrl+Z só) e
 * descarta o rascunho em curso, sem o ponto de fora. Saiu do `useEffect`
 * gigante sem mudar o comportamento; o que ele usava do closure chega pelo
 * `ContextoDoPonteiro`. Teste: `PixiCanvas.soltarFora.test.tsx`.
 */
export function soltarForaDoCanvas(ctx: ContextoDoPonteiro): void {
  ctx.gesto.tokenPlacementPoint = null
  // Soltou fora do canvas: não é clique no pino, não atravessa.
  ctx.gesto.travelPress = null
  // O toque terminou FORA do canvas: ele não é mais a primeira metade de
  // um duplo clique, e o próximo toque dentro do mapa é um toque novo.
  ctx.gesto.ultimoToqueDoTracado = null
  if (ctx.contaGotasGesture.pointerUp()) return
  if (ctx.noiseGesture.pointerUp()) return
  if (ctx.laserGesture.pointerUp()) return
  if (ctx.judgeGesture.pointerUp()) return
  // Mesmo fechamento de gesto do pointerup acima — o mouse pode sair do
  // canvas no meio de um arrasto de Curva, e o gesto ainda precisa virar
  // uma entrada de undo só (senão as mudanças aplicadas via *Live ficam
  // sem NENHUMA entrada de histórico, e um Ctrl+Z pula direto pra antes
  // do gesto ainda mais anterior).
  if ((ctx.gesto.mode === 'dragging-curve-point' || ctx.gesto.mode === 'dragging-curve-body') && ctx.gesto.curveDragSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.gesto.curveDragSnapshot)
  }
  if (ctx.gesto.mode === 'dragging-drawing-key-point' && ctx.gesto.keyPointDragSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.gesto.keyPointDragSnapshot)
  }
  if ((ctx.gesto.mode === 'dragging-light-radius' || ctx.gesto.mode === 'rotating-light') && ctx.gesto.lightRadiusDragSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.gesto.lightRadiusDragSnapshot)
  }
  if (ctx.gesto.mode === 'resizing-room-corner' && ctx.gesto.roomCornerDragSnapshot) {
    // Canto arrastado pode tirar a aresta de cima da parede da mãe (ou afastar a mãe das filhas).
    if (ctx.gesto.resizingRoomId !== null) useMapStore.getState().reparentAfterMoveLive(ctx.gesto.roomCornerDragSnapshot, [ctx.gesto.resizingRoomId])
    ctx.assentarQuemChega()
    useMapStore.getState().commitDragHistory(ctx.gesto.roomCornerDragSnapshot)
  }
  ctx.fecharArrastoDePonta()
  // Giro da sala solto fora do canvas: fecha igual ao pointerup.
  if (ctx.gesto.mode === 'rotating-room') {
    ctx.roomRotateGesture.finish()
    ctx.gesto.mode = 'idle'
    ctx.redrawEditHandles()
  }
  // Alça da escada: o arrasto inteiro vira um Ctrl+Z (`stairHandleGesture.finish`).
  if (ctx.gesto.mode === 'resizing-stair') {
    ctx.stairHandleGesture.finish()
    ctx.gesto.mode = 'idle'
  }
  // Alça de curvar da cerca: o arrasto inteiro vira um Ctrl+Z (`cercaCurvaGesture.finish`).
  if (ctx.gesto.mode === 'curving-fence') {
    ctx.cercaCurvaGesture.finish()
    ctx.gesto.mode = 'idle'
  }
  // Alça de curvar da parede: idem (`paredeCurvaGesture.finish`).
  if (ctx.gesto.mode === 'curving-wall') {
    ctx.paredeCurvaGesture.finish()
    ctx.gesto.mode = 'idle'
    ctx.redrawEditHandles()
  }
  // Alça de ponta da porta solta fora do canvas: fecha igual ao pointerup.
  if (ctx.gesto.mode === 'resizing-door') {
    ctx.doorEndGesture.finish()
    ctx.gesto.mode = 'idle'
  }
  // Chip de canto do carimbo solto fora do canvas: fecha igual ao pointerup.
  if (ctx.gesto.mode === 'resizing-carimbo') {
    ctx.carimboAlcaGesture.finish()
    ctx.gesto.mode = 'idle'
  }
  // Papel no chão solto fora do canvas: o arrasto fecha igual; o toque fora não abre nada.
  if (ctx.gesto.mode === 'resizing-papel') {
    ctx.papelGesture.soltarAlca()
    ctx.gesto.mode = 'idle'
  }
  if (ctx.gesto.mode === 'dragging-papel') {
    ctx.papelGesture.soltar()
    ctx.gesto.mode = 'idle'
  }
  // Trem solto fora do canvas: o arrasto fecha igual; o toque fora não abre nada.
  if (ctx.gesto.mode === 'dragging-trem') {
    ctx.arrastoDoTrem.soltar()
    ctx.gesto.mode = 'idle'
  }
  if (ctx.gesto.mode === 'dragging-estacao') {
    ctx.arrastoDaEstacao.soltar()
    ctx.gesto.mode = 'idle'
  }
  // Selo do desafio solto fora do canvas: o arrasto fecha igual; o toque fora não abre nada.
  if (ctx.gesto.mode === 'resizing-selo') {
    ctx.seloGesture.soltarAlca()
    ctx.gesto.mode = 'idle'
  }
  if (ctx.gesto.mode === 'rotating-selo') {
    ctx.seloGesture.soltarGiro()
    ctx.gesto.mode = 'idle'
    ctx.redrawEditHandles()
  }
  if (ctx.gesto.mode === 'dragging-selo') {
    ctx.seloGesture.soltar()
    ctx.gesto.mode = 'idle'
  }
  // B3/N3 — mesmo padrão de commit acima, ver comentário no pointerup.
  if ((ctx.gesto.mode === 'resizing-drawing-corner' || ctx.gesto.mode === 'resizing-drawing-radius') && ctx.gesto.resizingDrawingSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.gesto.resizingDrawingSnapshot)
  }
  if (ctx.gesto.mode === 'resizing-token' && ctx.gesto.resizingTokenSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.gesto.resizingTokenSnapshot)
  }
  if (ctx.gesto.mode === 'resizing-prop-corner' && ctx.gesto.resizingPropSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.gesto.resizingPropSnapshot)
  }
  if (ctx.gesto.mode === 'dragging-area-selection' && ctx.gesto.areaSelectionDragBefore) {
    useMapStore.getState().reparentAfterMoveLive(ctx.gesto.areaSelectionDragBefore)
    useMapStore.getState().commitDragHistory(ctx.gesto.areaSelectionDragBefore)
  }
  // Soltar o botão fora do canvas no meio de um traço do pincel: o que já
  // foi pintado vira peça, em vez de sumir sem explicação. Precisa vir
  // ANTES do `mode = 'idle'` lá embaixo, como os commits vizinhos.
  if (ctx.gesto.mode === 'painting-floor-blocks') ctx.gestoDosBlocos.soltar()
  // CAMINHO arrastado e solto fora do canvas: o que já foi traçado vira caminho.
  if (ctx.gesto.caminhoArrastando) {
    ctx.gesto.caminhoArrastando = false
    if (ctx.gesto.caminhoPontosNoArrasto >= 2) ctx.finishCorridor()
  }
  // Pincel de revelar solto fora do canvas: o que já foi pintado vale,
  // como no pincel de blocos acima (o ponto de fora não entra no traço).
  if (ctx.gesto.mode === 'painting-reveal-brush') ctx.gestoDoPincelDeRevelar.soltar(null)
  if (ctx.gesto.mode === 'painting-penhasco') ctx.gestoDoPenhasco.soltar(null)
  if (ctx.gesto.mode === 'painting-barranco') ctx.gestoDoBarranco.soltar(null)
  if (ctx.gesto.mode === 'painting-abismo') ctx.gestoDoAbismo.soltar(null)
  if (ctx.gesto.mode === 'painting-agua') ctx.gestoDaAgua.soltar(null)
  if (ctx.gesto.mode === 'painting-trilhos') ctx.gestoDosTrilhos.soltar(null, false)
  if (ctx.gesto.mode === 'painting-bairro') ctx.gestoDoBairro.soltar(null)
  if (ctx.gesto.mode === 'painting-caverna') ctx.gestoDaCaverna.soltar(null)
  if (ctx.gesto.mode === 'painting-solta') ctx.gestoDasSoltas.soltar(null)
  if (ctx.gesto.mode === 'painting-mancha') ctx.gestoDasManchas.soltar(null)
  if (ctx.gesto.mode === 'painting-relevo') ctx.gestoDoRelevo.soltar(null)
  if (ctx.gesto.mode === 'painting-forma') ctx.porForma.soltar(null, { altKey: false, shiftKey: false })
  if (ctx.gesto.mode === 'painting-muro-de-fogo') ctx.gestoDoMuroDeFogo.soltar(null, null)
  if (ctx.gesto.mode === 'painting-textura') ctx.gestoDaTextura.soltar(null)
  if (ctx.gesto.mode === 'painting-neblina') ctx.gestoDaNeblina.soltar(null)
  if (ctx.gesto.mode === 'painting-poca') ctx.pocasNoEditor.soltar(null)
  if (ctx.gesto.mode === 'painting-gas') ctx.gasNoEditor.soltar(null)
  // Zona solta fora do canvas: as salas e as casas que a pincelada já tocou valem.
  if (ctx.gesto.mode === 'painting-zona') soltarPincelDaZona(ctx, null)
  // Conjunto solto fora do canvas: o que a pincelada já pôs vale.
  if (ctx.gesto.mode === 'painting-conjunto') soltarPincelDoConjunto(ctx, null)
  // Carimbos soltos fora do canvas: o que o spray já espalhou vale.
  if (ctx.gesto.mode === 'painting-carimbo') ctx.gestoDoCarimbo.soltar(null)
  // Onda 1, item 3 (Frente F) — mesmo padrão de commit acima, ver
  // comentário completo no pointerup.
  if (ctx.gesto.mode === 'dragging-token' && ctx.gesto.tokenDragSnapshot) {
    acabarACurva(ctx.gesto)
    ctx.gestoDoRelevo.dizerAQueda(null)
    useMapStore.getState().commitDragHistory(ctx.gesto.tokenDragSnapshot)
    andarDoMestreNaBatalha(ctx.gesto.tokenDragSnapshot, ctx.gesto.draggingTokenId)
  }
  // Mesmo assentar do pointerup: soltar fora do canvas também larga a ficha.
  if (ctx.gesto.mode === 'dragging-token') {
    if (ctx.gesto.tokenDragLifted && ctx.gesto.draggingTokenId !== null) useFechaduraDoMestreStore.getState().mexeu(ctx.gesto.draggingTokenId)
    ctx.tokensRenderer.levantar(null)
    ctx.gesto.tokenDragLifted = false
  }
  if (ctx.gesto.mode === 'dragging-prop' && ctx.gesto.propDragSnapshot) {
    // O mesmo encaixe da tocha de parede do pointerup (caça V5 b): soltar fora do canvas também é soltar.
    encostarTochaArrastadaNaParede(ctx.gesto.propDragSnapshot)
    useMapStore.getState().commitDragHistory(ctx.gesto.propDragSnapshot)
  }
  // Mesmo par do Token: arrastar o pino inteiro vira UM Ctrl+Z.
  if (ctx.gesto.mode === 'dragging-pin' && ctx.gesto.pinDragSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.gesto.pinDragSnapshot)
  }
  if (
    (ctx.gesto.mode === 'dragging-wall-body' || ctx.gesto.mode === 'dragging-region-body' ||
      ctx.gesto.mode === 'dragging-stair-body' || ctx.gesto.mode === 'dragging-line-body' || ctx.gesto.mode === 'dragging-floor-body') &&
    ctx.gesto.bodyDragSnapshot
  ) {
    // Sala arrastada (pelo corpo ou por uma parede dela) recalcula a sala de fora antes de fechar o Ctrl+Z.
    if (ctx.gesto.mode === 'dragging-region-body' && ctx.gesto.draggingRegionBodyId !== null) {
      const sources = ctx.gesto.altDragRegionSource === null ? undefined : { [ctx.gesto.draggingRegionBodyId]: ctx.gesto.altDragRegionSource }
      useMapStore.getState().reparentAfterMoveLive(ctx.gesto.bodyDragSnapshot, [ctx.gesto.draggingRegionBodyId], sources)
    }
    if (ctx.gesto.mode === 'dragging-wall-body' && ctx.gesto.draggingWallBodyId !== null) {
      const movedRegionId = useMapStore.getState().map.walls.find((w) => w.id === ctx.gesto.draggingWallBodyId)?.regionId
      if (movedRegionId !== undefined) useMapStore.getState().reparentAfterMoveLive(ctx.gesto.bodyDragSnapshot, [movedRegionId])
    }
    useMapStore.getState().commitDragHistory(ctx.gesto.bodyDragSnapshot)
  }
  // Passada de borracha: um Ctrl+Z desfaz o gesto inteiro (ver
  // `passadaDaBorracha.cortar`). Vale igual no pointerupoutside — soltar o
  // botão fora do canvas encerra a passada do mesmo jeito.
  if (ctx.gesto.mode === 'erasing') ctx.passadaDaBorracha.fechar()
  ctx.gesto.curveDragSnapshot = null
  ctx.gesto.keyPointDragSnapshot = null
  ctx.gesto.keyPointDragBase = null
  ctx.gesto.draggingKeyPointDrawingId = null
  ctx.gesto.lightRadiusDragSnapshot = null
  ctx.gesto.roomCornerDragSnapshot = null
  ctx.gesto.resizingRoomId = null
  ctx.gesto.resizingCorner = null
  ctx.gesto.resizingDrawingId = null
  ctx.gesto.resizingDrawingCorner = null
  ctx.gesto.resizingDrawingSnapshot = null
  ctx.gesto.resizingTokenId = null
  ctx.gesto.resizingTokenSnapshot = null
  ctx.gesto.resizingPropId = null
  ctx.gesto.resizingPropCorner = null
  ctx.gesto.resizingPropSnapshot = null
  ctx.gesto.areaSelectionDragBefore = null
  ctx.gesto.tokenDragSnapshot = null
  ctx.gesto.propDragSnapshot = null
  ctx.gesto.bodyDragSnapshot = null
  ctx.gesto.pinDragSnapshot = null
  ctx.gesto.mode = 'idle'
  ctx.gesto.draggingTokenId = null
  segurarNoArrasto([])
  ctx.gesto.draggingPinId = null
  ctx.gesto.pinDragOffset = null
  ctx.gesto.draggingCurveId = null
  ctx.gesto.draggingWallPointId = null
  ctx.gesto.draggingRegionId = null
  ctx.gesto.draggingWallBodyId = null
  ctx.gesto.draggingRegionBodyId = null
  // Soltou dentro da folga: o Alt+clique não deixa cópia armada para o próximo gesto.
  ctx.gesto.pendingAltClone = null
  ctx.gesto.draggingLineId = null
  ctx.gesto.draggingLightId = null
  ctx.endGuides()
  ctx.arrastoDoRotulo.terminar()
  ctx.updateCursor()
  // N3: o mouse saiu do canvas no meio de um marquee ainda ABERTO —
  // cancela sem fechar a seleção (mesmo padrão de wallDraftStart/
  // roomDraftStart abaixo: um draft "solto fora do canvas" descarta, não
  // commita com o último ponto conhecido).
  ctx.gesto.ctrlTokenPress = null
  ctx.gesto.casaNoClique = false
  if (ctx.gesto.areaMarqueeStart) {
    ctx.gesto.areaMarqueeStart = null
    ctx.areaMarqueeGraphics.clear()
    ctx.marqueeHint.hide()
  }
  if (ctx.gesto.wallDraftStart) {
    ctx.gesto.wallDraftStart = null
    ctx.tracoCurvo.cancelar()
    ctx.draftGraphics.clear()
  }
  if (ctx.gesto.stairDraftStart) {
    ctx.gesto.stairDraftStart = null
    ctx.draftGraphics.clear()
  }
  // Arrasto de Região que terminou fora do canvas: descarta o retângulo
  // em curso e NÃO deixa o ponto virar vértice — mesma regra dos drafts
  // vizinhos. O traçado ponto a ponto já fechado (regionDraftPoints)
  // continua vivo de propósito: ele não é um gesto em curso.
  if (ctx.gesto.regionDraftStart) {
    ctx.gesto.regionDraftStart = null
    ctx.gesto.regionDraftRawStart = null
    if (ctx.gesto.regionDraftPoints.length === 0) ctx.draftGraphics.clear()
  }
  if (ctx.gesto.measureDraftStart) {
    ctx.measurementIndicatorRenderer.hide()
    ctx.gesto.measureDraftStart = null
  }
  if (ctx.gesto.roomDraftStart) {
    ctx.gesto.roomDraftStart = null
    ctx.draftGraphics.clear()
  }
  if (ctx.gesto.concealDraftStart) {
    ctx.gesto.concealDraftStart = null
    ctx.gesto.concealDraftRawStart = null
    ctx.draftGraphics.clear()
  }
  if (ctx.gesto.polygonDraftCenter) {
    ctx.gesto.polygonDraftCenter = null
    ctx.draftGraphics.clear()
  }
  if (ctx.gesto.rectDraftStart) {
    ctx.gesto.rectDraftStart = null
    ctx.draftGraphics.clear()
  }
  if (ctx.gesto.ellipseDraftCenter) {
    ctx.gesto.ellipseDraftCenter = null
    ctx.draftGraphics.clear()
  }
  if (ctx.gesto.floorDraftStart) {
    ctx.gesto.floorDraftStart = null
    ctx.draftGraphics.clear()
  }
  if (
    ctx.gesto.freehandDraftPoints.length > 0 ||
    ctx.gesto.lineDraftStart ||
    ctx.gesto.circleDraftCenter ||
    ctx.gesto.lightDraftCenter ||
    ctx.gesto.curveDraftPoints.length > 0 ||
    ctx.gesto.polygonDraftPoints.length > 0
  ) {
    ctx.draftGraphics.clear()
  }
  ctx.gesto.freehandDraftPoints = []
  ctx.gesto.lineDraftStart = null
  ctx.gesto.circleDraftCenter = null
  ctx.gesto.lightDraftCenter = null
  ctx.gesto.lightDraftRawStart = null
  ctx.gesto.curveDraftPoints = []
  ctx.gesto.polygonDraftPoints = []
  ctx.esconderPontaPuxada()
  // Soltar a ficha fora do canvas encerra o arrasto do mesmo jeito: o
  // número não pode ficar grudado na tela.
  ctx.tokenDragDistanceRenderer.hide()
  ctx.gesto.tokenDragOrigin = null
  ctx.gesto.tokenDragParadas = []
  ctx.gesto.tokenDragLastShown = null
  // Onda 2, item 16 (Frente C) — mesmo choke point acima: o mouse saiu
  // do canvas no meio de um arrasto de forma, o rótulo não pode ficar
  // "grudado" na tela.
  ctx.dimensionLabelRenderer.hide()
}
