import { useMapStore } from '../../../stores/mapStore'
import { encostarTochaArrastadaNaParede } from '../../../stores/mobiliaNoPonto'
import { andarDoMestreNaBatalha, segurarNoArrasto } from './arrastoDaFicha'
import type { ContextoDoPonteiro } from './contexto'

/**
 * O POINTERUPOUTSIDE DO EDITOR (`PixiCanvas.tsx`, Fase 3 da arrumação): o botão
 * solto fora do canvas fecha o gesto em curso como o pointerup (um Ctrl+Z só) e
 * descarta o rascunho em curso, sem o ponto de fora. Saiu do `useEffect`
 * gigante sem mudar o comportamento; o que ele usava do closure chega pelo
 * `ContextoDoPonteiro`. Teste: `PixiCanvas.soltarFora.test.tsx`.
 */
export function soltarForaDoCanvas(ctx: ContextoDoPonteiro): void {
  ctx.tokenPlacementPoint = null
  // Soltou fora do canvas: não é clique no pino, não atravessa.
  ctx.travelPress = null
  // O toque terminou FORA do canvas: ele não é mais a primeira metade de
  // um duplo clique, e o próximo toque dentro do mapa é um toque novo.
  ctx.ultimoToqueDoTracado = null
  if (ctx.contaGotasGesture.pointerUp()) return
  if (ctx.noiseGesture.pointerUp()) return
  if (ctx.laserGesture.pointerUp()) return
  if (ctx.judgeGesture.pointerUp()) return
  // Mesmo fechamento de gesto do pointerup acima — o mouse pode sair do
  // canvas no meio de um arrasto de Curva, e o gesto ainda precisa virar
  // uma entrada de undo só (senão as mudanças aplicadas via *Live ficam
  // sem NENHUMA entrada de histórico, e um Ctrl+Z pula direto pra antes
  // do gesto ainda mais anterior).
  if ((ctx.mode === 'dragging-curve-point' || ctx.mode === 'dragging-curve-body') && ctx.curveDragSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.curveDragSnapshot)
  }
  if (ctx.mode === 'dragging-drawing-key-point' && ctx.keyPointDragSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.keyPointDragSnapshot)
  }
  if (ctx.mode === 'dragging-light-radius' && ctx.lightRadiusDragSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.lightRadiusDragSnapshot)
  }
  if (ctx.mode === 'resizing-room-corner' && ctx.roomCornerDragSnapshot) {
    // Canto arrastado pode tirar a aresta de cima da parede da mãe (ou afastar a mãe das filhas).
    if (ctx.resizingRoomId !== null) useMapStore.getState().reparentAfterMoveLive(ctx.roomCornerDragSnapshot, [ctx.resizingRoomId])
    useMapStore.getState().commitDragHistory(ctx.roomCornerDragSnapshot)
  }
  ctx.fecharArrastoDePonta()
  // Giro da sala solto fora do canvas: fecha igual ao pointerup.
  if (ctx.mode === 'rotating-room') {
    ctx.roomRotateGesture.finish()
    ctx.mode = 'idle'
    ctx.redrawEditHandles()
  }
  // Alça da escada: o arrasto inteiro vira um Ctrl+Z (`stairHandleGesture.finish`).
  if (ctx.mode === 'resizing-stair') {
    ctx.stairHandleGesture.finish()
    ctx.mode = 'idle'
  }
  // Alça de curvar da cerca: o arrasto inteiro vira um Ctrl+Z (`cercaCurvaGesture.finish`).
  if (ctx.mode === 'curving-fence') {
    ctx.cercaCurvaGesture.finish()
    ctx.mode = 'idle'
  }
  // Alça de ponta da porta solta fora do canvas: fecha igual ao pointerup.
  if (ctx.mode === 'resizing-door') {
    ctx.doorEndGesture.finish()
    ctx.mode = 'idle'
  }
  // Chip de canto do carimbo solto fora do canvas: fecha igual ao pointerup.
  if (ctx.mode === 'resizing-carimbo') {
    ctx.carimboAlcaGesture.finish()
    ctx.mode = 'idle'
  }
  // Papel no chão solto fora do canvas: o arrasto fecha igual; o toque fora não abre nada.
  if (ctx.mode === 'resizing-papel') {
    ctx.papelGesture.soltarAlca()
    ctx.mode = 'idle'
  }
  if (ctx.mode === 'dragging-papel') {
    ctx.papelGesture.soltar()
    ctx.mode = 'idle'
  }
  // Selo do desafio solto fora do canvas: o arrasto fecha igual; o toque fora não abre nada.
  if (ctx.mode === 'resizing-selo') {
    ctx.seloGesture.soltarAlca()
    ctx.mode = 'idle'
  }
  if (ctx.mode === 'rotating-selo') {
    ctx.seloGesture.soltarGiro()
    ctx.mode = 'idle'
    ctx.redrawEditHandles()
  }
  if (ctx.mode === 'dragging-selo') {
    ctx.seloGesture.soltar()
    ctx.mode = 'idle'
  }
  // B3/N3 — mesmo padrão de commit acima, ver comentário no pointerup.
  if ((ctx.mode === 'resizing-drawing-corner' || ctx.mode === 'resizing-drawing-radius') && ctx.resizingDrawingSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.resizingDrawingSnapshot)
  }
  if (ctx.mode === 'resizing-token' && ctx.resizingTokenSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.resizingTokenSnapshot)
  }
  if (ctx.mode === 'resizing-prop-corner' && ctx.resizingPropSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.resizingPropSnapshot)
  }
  if (ctx.mode === 'dragging-area-selection' && ctx.areaSelectionDragBefore) {
    useMapStore.getState().reparentAfterMoveLive(ctx.areaSelectionDragBefore)
    useMapStore.getState().commitDragHistory(ctx.areaSelectionDragBefore)
  }
  // Soltar o botão fora do canvas no meio de um traço do pincel: o que já
  // foi pintado vira peça, em vez de sumir sem explicação. Precisa vir
  // ANTES do `mode = 'idle'` lá embaixo, como os commits vizinhos.
  if (ctx.mode === 'painting-floor-blocks') ctx.gestoDosBlocos.soltar()
  // CAMINHO arrastado e solto fora do canvas: o que já foi traçado vira caminho.
  if (ctx.caminhoArrastando) {
    ctx.caminhoArrastando = false
    if (ctx.caminhoPontosNoArrasto >= 2) ctx.finishCorridor()
  }
  // Pincel de revelar solto fora do canvas: o que já foi pintado vale,
  // como no pincel de blocos acima (o ponto de fora não entra no traço).
  if (ctx.mode === 'painting-reveal-brush') ctx.gestoDoPincelDeRevelar.soltar(null)
  if (ctx.mode === 'painting-penhasco') ctx.gestoDoPenhasco.soltar(null)
  if (ctx.mode === 'painting-barranco') ctx.gestoDoBarranco.soltar(null)
  if (ctx.mode === 'painting-abismo') ctx.gestoDoAbismo.soltar(null)
  if (ctx.mode === 'painting-agua') ctx.gestoDaAgua.soltar(null)
  if (ctx.mode === 'painting-muro-de-fogo') ctx.gestoDoMuroDeFogo.soltar(null, null)
  if (ctx.mode === 'painting-textura') ctx.gestoDaTextura.soltar(null)
  if (ctx.mode === 'painting-neblina') ctx.gestoDaNeblina.soltar(null)
  // Carimbos soltos fora do canvas: o que o spray já espalhou vale.
  if (ctx.mode === 'painting-carimbo') ctx.gestoDoCarimbo.soltar(null)
  // Onda 1, item 3 (Frente F) — mesmo padrão de commit acima, ver
  // comentário completo no pointerup.
  if (ctx.mode === 'dragging-token' && ctx.tokenDragSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.tokenDragSnapshot)
    andarDoMestreNaBatalha(ctx.tokenDragSnapshot, ctx.draggingTokenId)
  }
  // Mesmo assentar do pointerup: soltar fora do canvas também larga a ficha.
  if (ctx.mode === 'dragging-token') {
    ctx.tokensRenderer.levantar(null)
    ctx.tokenDragLifted = false
  }
  if (ctx.mode === 'dragging-prop' && ctx.propDragSnapshot) {
    // O mesmo encaixe da tocha de parede do pointerup (caça V5 b): soltar fora do canvas também é soltar.
    encostarTochaArrastadaNaParede(ctx.propDragSnapshot)
    useMapStore.getState().commitDragHistory(ctx.propDragSnapshot)
  }
  // Mesmo par do Token: arrastar o pino inteiro vira UM Ctrl+Z.
  if (ctx.mode === 'dragging-pin' && ctx.pinDragSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.pinDragSnapshot)
  }
  if (
    (ctx.mode === 'dragging-wall-body' || ctx.mode === 'dragging-region-body' ||
      ctx.mode === 'dragging-stair-body' || ctx.mode === 'dragging-line-body' || ctx.mode === 'dragging-floor-body') &&
    ctx.bodyDragSnapshot
  ) {
    // Sala arrastada (pelo corpo ou por uma parede dela) recalcula a sala de fora antes de fechar o Ctrl+Z.
    if (ctx.mode === 'dragging-region-body' && ctx.draggingRegionBodyId !== null) {
      const sources = ctx.altDragRegionSource === null ? undefined : { [ctx.draggingRegionBodyId]: ctx.altDragRegionSource }
      useMapStore.getState().reparentAfterMoveLive(ctx.bodyDragSnapshot, [ctx.draggingRegionBodyId], sources)
    }
    if (ctx.mode === 'dragging-wall-body' && ctx.draggingWallBodyId !== null) {
      const movedRegionId = useMapStore.getState().map.walls.find((w) => w.id === ctx.draggingWallBodyId)?.regionId
      if (movedRegionId !== undefined) useMapStore.getState().reparentAfterMoveLive(ctx.bodyDragSnapshot, [movedRegionId])
    }
    useMapStore.getState().commitDragHistory(ctx.bodyDragSnapshot)
  }
  // Passada de borracha: um Ctrl+Z desfaz o gesto inteiro (ver
  // `passadaDaBorracha.cortar`). Vale igual no pointerupoutside — soltar o
  // botão fora do canvas encerra a passada do mesmo jeito.
  if (ctx.mode === 'erasing') ctx.passadaDaBorracha.fechar()
  ctx.curveDragSnapshot = null
  ctx.keyPointDragSnapshot = null
  ctx.keyPointDragBase = null
  ctx.draggingKeyPointDrawingId = null
  ctx.lightRadiusDragSnapshot = null
  ctx.roomCornerDragSnapshot = null
  ctx.resizingRoomId = null
  ctx.resizingCorner = null
  ctx.resizingDrawingId = null
  ctx.resizingDrawingCorner = null
  ctx.resizingDrawingSnapshot = null
  ctx.resizingTokenId = null
  ctx.resizingTokenSnapshot = null
  ctx.resizingPropId = null
  ctx.resizingPropCorner = null
  ctx.resizingPropSnapshot = null
  ctx.areaSelectionDragBefore = null
  ctx.tokenDragSnapshot = null
  ctx.propDragSnapshot = null
  ctx.bodyDragSnapshot = null
  ctx.pinDragSnapshot = null
  ctx.mode = 'idle'
  ctx.draggingTokenId = null
  segurarNoArrasto([])
  ctx.draggingPinId = null
  ctx.pinDragOffset = null
  ctx.draggingCurveId = null
  ctx.draggingWallPointId = null
  ctx.draggingRegionId = null
  ctx.draggingWallBodyId = null
  ctx.draggingRegionBodyId = null
  // Soltou dentro da folga: o Alt+clique não deixa cópia armada para o próximo gesto.
  ctx.pendingAltClone = null
  ctx.draggingLineId = null
  ctx.draggingLightId = null
  ctx.endGuides()
  ctx.arrastoDoRotulo.terminar()
  ctx.updateCursor()
  // N3: o mouse saiu do canvas no meio de um marquee ainda ABERTO —
  // cancela sem fechar a seleção (mesmo padrão de wallDraftStart/
  // roomDraftStart abaixo: um draft "solto fora do canvas" descarta, não
  // commita com o último ponto conhecido).
  ctx.ctrlTokenPress = null
  if (ctx.areaMarqueeStart) {
    ctx.areaMarqueeStart = null
    ctx.areaMarqueeGraphics.clear()
    ctx.marqueeHint.hide()
  }
  if (ctx.wallDraftStart) {
    ctx.wallDraftStart = null
    ctx.draftGraphics.clear()
  }
  if (ctx.stairDraftStart) {
    ctx.stairDraftStart = null
    ctx.draftGraphics.clear()
  }
  // Arrasto de Região que terminou fora do canvas: descarta o retângulo
  // em curso e NÃO deixa o ponto virar vértice — mesma regra dos drafts
  // vizinhos. O traçado ponto a ponto já fechado (regionDraftPoints)
  // continua vivo de propósito: ele não é um gesto em curso.
  if (ctx.regionDraftStart) {
    ctx.regionDraftStart = null
    ctx.regionDraftRawStart = null
    if (ctx.regionDraftPoints.length === 0) ctx.draftGraphics.clear()
  }
  if (ctx.measureDraftStart) {
    ctx.measurementIndicatorRenderer.hide()
    ctx.measureDraftStart = null
  }
  if (ctx.roomDraftStart) {
    ctx.roomDraftStart = null
    ctx.draftGraphics.clear()
  }
  if (ctx.concealDraftStart) {
    ctx.concealDraftStart = null
    ctx.concealDraftRawStart = null
    ctx.draftGraphics.clear()
  }
  if (ctx.polygonDraftCenter) {
    ctx.polygonDraftCenter = null
    ctx.draftGraphics.clear()
  }
  if (ctx.rectDraftStart) {
    ctx.rectDraftStart = null
    ctx.draftGraphics.clear()
  }
  if (ctx.ellipseDraftCenter) {
    ctx.ellipseDraftCenter = null
    ctx.draftGraphics.clear()
  }
  if (ctx.floorDraftStart) {
    ctx.floorDraftStart = null
    ctx.draftGraphics.clear()
  }
  if (
    ctx.freehandDraftPoints.length > 0 ||
    ctx.lineDraftStart ||
    ctx.circleDraftCenter ||
    ctx.lightDraftCenter ||
    ctx.curveDraftPoints.length > 0 ||
    ctx.polygonDraftPoints.length > 0
  ) {
    ctx.draftGraphics.clear()
  }
  ctx.freehandDraftPoints = []
  ctx.lineDraftStart = null
  ctx.circleDraftCenter = null
  ctx.lightDraftCenter = null
  ctx.lightDraftRawStart = null
  ctx.curveDraftPoints = []
  ctx.polygonDraftPoints = []
  ctx.esconderPontaPuxada()
  // Soltar a ficha fora do canvas encerra o arrasto do mesmo jeito: o
  // número não pode ficar grudado na tela.
  ctx.tokenDragDistanceRenderer.hide()
  ctx.tokenDragOrigin = null
  ctx.tokenDragLastShown = null
  // Onda 2, item 16 (Frente C) — mesmo choke point acima: o mouse saiu
  // do canvas no meio de um arrasto de forma, o rótulo não pode ficar
  // "grudado" na tela.
  ctx.dimensionLabelRenderer.hide()
}
