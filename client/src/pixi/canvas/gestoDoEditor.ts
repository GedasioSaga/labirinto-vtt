import type { DesenhoPorPontos } from '../../lib/pontosChave'
import { findSelectableAt } from '../../lib/selectionHitTest'
import { selectionHas } from '../../lib/selectionModel'
import { ligarSinalDeGesto, useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'
import type { DrawingTool } from '../../types/tools'
import { drawHover } from '../drawHover'
import { gestoMexeNoMapa } from '../modoDoGesto'
import { criarArrastoDoRotulo } from '../rotuloDaSalaNoEditor'
import { ligarMenuDaParede } from '../wallGesture'
import { resolveMapWheel } from '../wheelGesture'
import { panBy, type Point, zoomAt } from '../world'
import type { ContextoDasAlcas } from './ponteiro/alcasDaSelecao'
import { type ContextoDoAlvoDoClique, criarAlvoDoClique } from './ponteiro/alvoDoClique'
import { apertarOPonteiro } from './ponteiro/apertar'
import { type ContextoDoApoioDoGesto, criarApoioDoGesto } from './ponteiro/apoioDoGesto'
import { type ContextoDaBorracha, criarBorracha } from './ponteiro/borracha'
import { cliqueDireitoNoMapa } from './ponteiro/cliqueDireito'
import type { ContextoDoPonteiro } from './ponteiro/contexto'
import { type ContextoDoCursorERascunho, criarCursorERascunho } from './ponteiro/cursorERascunho'
import { duploCliqueNoMapa } from './ponteiro/duploClique'
import { type ContextoDosGestosDoPincel, criarGestosDoPincel } from './ponteiro/gestosDoPincel'
import { type ContextoDasGuias, criarGuiasDoArrasto } from './ponteiro/guiasDoArrasto'
import { moverOPonteiro } from './ponteiro/mover'
import { type ContextoDoPassoDaFicha, criarPassoDaFicha } from './ponteiro/passoDaFicha'
import { type ContextoDoRascunhoComGuia, criarRascunhoComGuia } from './ponteiro/rascunhoComGuia'
import { type ContextoDosRascunhos, criarRascunhosDoTracado } from './ponteiro/rascunhosDoTracado'
import { soltarOPonteiro } from './ponteiro/soltar'
import { soltarForaDoCanvas } from './ponteiro/soltarFora'
import { criarTecladoDoCanvas } from './teclado'
import type { ContextoDoEditor } from './contextoDoEditor'
import type { EstadoDoGesto } from './estadoDoGesto'
import type { LigacoesTardias } from './ligacoesTardias'
import type { CenaDoEditor } from './montagemDoEditor'

/**
 * O GESTO do editor (`PixiCanvas.tsx`, Fase 3 da arrumação): o pedaço do
 * `setup` que vinha depois da montagem da cena. Monta as funções de apoio do
 * gesto (guias, passo da ficha, rascunhos, alvo do clique, borracha, pincéis,
 * cursor), o `contextoDoPonteiro` e liga o ponteiro, o duplo clique, o clique
 * direito, o menu da parede, o teclado e a roda, NA MESMA ORDEM de antes.
 *
 * O estado vivo do gesto é o `gesto` (`estadoDoGesto.ts`). O que vem da
 * montagem chega em `cena` (os `let` de lá como `cena.nome`, para ler o valor
 * de agora). Cada nome que a montagem cita antes de existir é entregue em
 * `tardias` logo depois de nascer. Devolve o que a limpeza usa daqui.
 */
export function ligarOGestoDoEditor(ctx: ContextoDoEditor, gesto: EstadoDoGesto, tardias: LigacoesTardias, cena: CenaDoEditor) {
  const { aoEscolherCasaRef, aoEscolherFichaRef, app, el, menuDoTokenRef, onRoomCreatedRef, onShowShortcutsRef,
    onTravelPinRef, openNameEditor, setDoorMenu, setMenuDaParede, setMenuDaSelecao } = ctx
  const { activateLaserKey, anelDoPincelGraphics, angleIndicatorContainer, angleIndicatorRenderer, applyCamera,
    areaMarqueeGraphics, carimboAlcaGesture, carimbos, cercaCurvaGesture, comecarMuroDeFogo, computeViewport,
    contaGotasArmado, contaGotasGesture, dimensionLabelRenderer, doPisoEmEdicao, doorEndGesture, draftGraphics,
    escolhaNoCanvas, fitToContent, gestoDaAgua, gestoDaNeblina, gestoDoAbismo, gestoDoBarranco, gestoDoMuroDeFogo,
    glideDaCamera, guideLabels, guidesGraphics, hoverGraphics, judgeGesture, laserGesture, marqueeHint,
    measurementIndicatorRenderer, noiseGesture, nomesDosLugares, objetoPrendeOCliqueDePor, papelEscolhidoNoPiso,
    papelGesture, pinosDaCena, pinosNoToque, redrawEditHandles, redrawShapes, releaseLaserKey, resetZoom,
    roomRotateGesture, sceneState, seloEscolhidoNoPiso, seloGesture, selosDoPiso, stairHandleGesture,
    syncTextResolution, texturas, tipoQueOCliquePoe, tokenComMenuEm, tokenDragDistanceRenderer, tokensRenderer,
    tracosRetosGraphics, zoomDaRoda } = cena
  // SINAL DE GESTO EM CURSO (análise de 18/11/2026): com o botão apertado num
  // arrasto, a store barra Ctrl+Z, Ctrl+Y, Delete, Ctrl+D e as setas — o
  // desfazer no meio do arrasto tirava a ação ANTERIOR e, ao soltar, o
  // arrasto empilhava o mapa de antes e zerava o refazer. Mover a vista
  // (`panning`) não mexe no mapa e não barra nada.
  const desligarSinalDeGesto = ligarSinalDeGesto(() => gestoMexeNoMapa(gesto.mode))
  /**
   * As duas ferramentas que desenham canto a canto com `regionDraftPoints`:
   * Região e Sala livre. A Sala livre reusa o MESMO rascunho de propósito —
   * a prévia até o cursor, o Enter/duplo clique que fecha e o
   * Backspace/Ctrl+Z que tira o último canto já moram nele, e duas receitas
   * de "traçado ponto a ponto" divergiriam na primeira correção. O que
   * muda entre as duas é só o que NASCE no fim (ver `finishRegion`).
   */
  const usaTracadoPontoAPonto = (tool: DrawingTool): boolean => tool === 'region' || tool === 'roomFree'
  // A4 — arrasto do nome da Sala (`rotuloDaSalaNoEditor.ts`): preso à sala, um Ctrl+Z por arrasto.
  const arrastoDoRotulo = criarArrastoDoRotulo()
  /**
   * O anel de hover no alvo de agora, com a espessura do zoom de agora (px
   * de tela, `drawHover`). Chamado no pointermove ocioso e quando a
   * geometria que depende da escala é refeita: a roda não dispara
   * pointermove, e sem isto o anel ficaria com a espessura do zoom antigo
   * até o mouse se mexer.
   */
  const redrawHover = () => {
    const map = doPisoEmEdicao(useMapStore.getState().map)
    drawHover(hoverGraphics, map, gesto.hoverTarget, cena.camera.scale, pinosNoToque(map))
    // CAMPO DE BATALHA: a vida da ficha sob o mouse aparece (na batalha, só na hora).
    tokensRenderer.mostrarVidaDe?.(gesto.hoverTarget?.kind === 'token' ? gesto.hoverTarget.id : null)
  }
  tardias.redrawHover = redrawHover
  const contextoDoApoioDoGesto: ContextoDoApoioDoGesto = {
    get textEditingId() { return gesto.textEditingId }, set textEditingId(valor) { gesto.textEditingId = valor },
    get textEditingReplacesAll() { return gesto.textEditingReplacesAll }, set textEditingReplacesAll(valor) { gesto.textEditingReplacesAll = valor },
    get camera() { return cena.camera },
    get bodyGuideDrag() { return gesto.bodyGuideDrag }, set bodyGuideDrag(valor) { gesto.bodyGuideDrag = valor },
    get pendingAltClone() { return gesto.pendingAltClone }, set pendingAltClone(valor) { gesto.pendingAltClone = valor },
  }
  const { endTextEditing, handleTextEditingKey, toWorldPoint, direitoApagaBlocos, snapLigado, applySnap, startPieceDrag, startAltCloneOnceDragging } = criarApoioDoGesto(contextoDoApoioDoGesto)
  tardias.applySnap = applySnap
  const contextoDasGuias: ContextoDasGuias = {
    app,
    angleIndicatorContainer,
    guidesGraphics,
    tracosRetosGraphics,
    guideLabels,
    get camera() { return cena.camera },
    get laserPointer() { return cena.laserPointer },
    doPisoEmEdicao,
    pinosNoToque,
    computeViewport,
    angleIndicatorRenderer,
    get mode() { return gesto.mode },
    get pointDragSnapshot() { return gesto.pointDragSnapshot }, set pointDragSnapshot(valor) { gesto.pointDragSnapshot = valor },
    get pointDragAnchors() { return gesto.pointDragAnchors }, set pointDragAnchors(valor) { gesto.pointDragAnchors = valor },
    get bodyGuideDrag() { return gesto.bodyGuideDrag }, set bodyGuideDrag(valor) { gesto.bodyGuideDrag = valor },
    get pointGuideBoxes() { return gesto.pointGuideBoxes }, set pointGuideBoxes(valor) { gesto.pointGuideBoxes = valor },
    get draftGuide() { return gesto.draftGuide }, set draftGuide(valor) { gesto.draftGuide = valor },
    get guidesShown() { return gesto.guidesShown }, set guidesShown(valor) { gesto.guidesShown = valor },
    get guidesShownScale() { return gesto.guidesShownScale }, set guidesShownScale(valor) { gesto.guidesShownScale = valor },
    get altMeasureShown() { return gesto.altMeasureShown }, set altMeasureShown(valor) { gesto.altMeasureShown = valor },
    get altMeasureShownScale() { return gesto.altMeasureShownScale }, set altMeasureShownScale(valor) { gesto.altMeasureShownScale = valor },
    get hoverTarget() { return gesto.hoverTarget },
    get hoverGroupPoint() { return gesto.hoverGroupPoint },
    applySnap,
  }
  const { showGuides, endGuides, hideAltMeasure, refreshAltMeasure, pararDeOuvirOAlt, guideReach, moveBodyWithGuides, startRoomGuideDrag, startWallGuideDrag, startStairGuideDrag, startDrawingGuideDrag, startPropGuideDrag, startFloorGuideDrag, startSelectionGuideDrag, startPointGuides, startTokenGuides, pointWithGuides, pontoComGrude, pontaComGuiaEGrude, strokeLabel, mostrarPontaPuxada, esconderPontaPuxada, fecharArrastoDePonta } = criarGuiasDoArrasto(contextoDasGuias)
  tardias.hideAltMeasure = hideAltMeasure
  const contextoDoPassoDaFicha: ContextoDoPassoDaFicha = {
    angleIndicatorContainer,
    areaMarqueeGraphics,
    marqueeHint,
    syncTextResolution,
    get laserPointer() { return cena.laserPointer },
    pinosDaCena,
    tokenDragDistanceRenderer,
    tokensRenderer,
    get mode() { return gesto.mode }, set mode(valor) { gesto.mode = valor },
    get draggingTokenId() { return gesto.draggingTokenId }, set draggingTokenId(valor) { gesto.draggingTokenId = valor },
    get tokenDragOrigin() { return gesto.tokenDragOrigin }, set tokenDragOrigin(valor) { gesto.tokenDragOrigin = valor },
    get tokenDragPegada() { return gesto.tokenDragPegada }, set tokenDragPegada(valor) { gesto.tokenDragPegada = valor },
    get tokenDragLastShown() { return gesto.tokenDragLastShown }, set tokenDragLastShown(valor) { gesto.tokenDragLastShown = valor },
    get tokenDragLifted() { return gesto.tokenDragLifted }, set tokenDragLifted(valor) { gesto.tokenDragLifted = valor },
    get pendingAltClone() { return gesto.pendingAltClone },
    get areaMarqueeStart() { return gesto.areaMarqueeStart }, set areaMarqueeStart(valor) { gesto.areaMarqueeStart = valor },
    get areaMarqueeClickItem() { return gesto.areaMarqueeClickItem }, set areaMarqueeClickItem(valor) { gesto.areaMarqueeClickItem = valor },
    get tokenDragSnapshot() { return gesto.tokenDragSnapshot }, set tokenDragSnapshot(valor) { gesto.tokenDragSnapshot = valor },
    applySnap,
    startTokenGuides,
    pointWithGuides,
    get updateCursor() { return updateCursor },
  }
  const { passoDoArrastoDaFicha, refazerPassoDaFichaPeloTeclado, pegarFichaDoApertoComCtrl } = criarPassoDaFicha(contextoDoPassoDaFicha)

  /**
   * Começa o arrasto de uma alça de ponto-chave (traço do Pincel, polígono).
   * `snapshot` é o mapa de antes do gesto, ou `null` quando o gesto começou
   * criando o ponto pela bolinha vazada (a criação já foi o passo de
   * desfazer). A base do arrasto é o mapa da store AGORA — depois da criação.
   */
  const startKeyPointDrag = (drawing: DesenhoPorPontos, chave: number, alca: Point, pegouEm: Point, snapshot: MapData | null): void => {
    gesto.mode = 'dragging-drawing-key-point'
    gesto.draggingKeyPointDrawingId = drawing.id
    gesto.draggingKeyPointIndex = chave
    gesto.keyPointDragBase = useMapStore.getState().map
    gesto.keyPointDragSnapshot = snapshot
    gesto.keyPointGrabOffset = { x: alca.x - pegouEm.x, y: alca.y - pegouEm.y }
    gesto.keyPointDragSnaps = drawing.kind === 'polygon'
    if (gesto.keyPointDragSnaps) gesto.pointGuideBoxes = startPointGuides({ drawings: [drawing.id] }, 'wall-ends')
  }
  const contextoDoRascunhoComGuia: ContextoDoRascunhoComGuia = {
    get camera() { return cena.camera },
    doPisoEmEdicao,
    get draftGuide() { return gesto.draftGuide }, set draftGuide(valor) { gesto.draftGuide = valor },
    applySnap,
    showGuides,
    guideReach,
    pontoComGrude,
  }
  const { vertexMagnetTolerance, draftGuideMode, drawingGuideBoxes, startStrokeDraft, startShapeDraft, draftPointWithGuides, strokeDraftEnd, shapeDraftEnd, showDraftGuides, addRoomWithNesting } = criarRascunhoComGuia(contextoDoRascunhoComGuia)
  const contextoDoAlvoDoClique: ContextoDoAlvoDoClique = {
    get camera() { return cena.camera },
    doPisoEmEdicao,
    pinosNoToque,
    selosDoPiso,
    get mode() { return gesto.mode }, set mode(valor) { gesto.mode = valor },
    get draggingPinId() { return gesto.draggingPinId }, set draggingPinId(valor) { gesto.draggingPinId = valor },
    get pinDragOffset() { return gesto.pinDragOffset }, set pinDragOffset(valor) { gesto.pinDragOffset = valor },
    get pinDragSnapshot() { return gesto.pinDragSnapshot }, set pinDragSnapshot(valor) { gesto.pinDragSnapshot = valor },
  }
  const { hitTestMap, seloAt, papelAt, marcarDesafioNoClique, marcarPapelNoClique, pinAt, abrirETalvezArrastarPino, itemDoTerrenoNoClique, clickSelectMap, selectionOnClick } = criarAlvoDoClique(contextoDoAlvoDoClique)
  tardias.pinAt = pinAt
  tardias.clickSelectMap = clickSelectMap
  const contextoDaBorracha: ContextoDaBorracha = {
    doPisoEmEdicao,
    pinosNoToque,
    hitTestMap,
    get passadaDaBorracha() { return passadaDaBorracha },
    get floorHitAt() { return floorHitAt },
  }
  const { eraseAt } = criarBorracha(contextoDaBorracha)

  const contextoDosGestosDoPincel: ContextoDosGestosDoPincel = {
    eraseAt,
    get draftGraphics() { return draftGraphics },
    get anelDoPincelGraphics() { return anelDoPincelGraphics },
    get mode() { return gesto.mode },
    get gestoDaAgua() { return gestoDaAgua },
    get gestoDoAbismo() { return gestoDoAbismo },
    get camera() { return cena.camera },
    get texturas() { return texturas },
    get carimbos() { return carimbos },
    doPisoEmEdicao,
  }
  const { passadaDaBorracha, gestoDoPincelDeRevelar, gestoDoPenhasco, desenharAnelDoPincel, gestoDaTextura, gestoDoCarimbo, gestoDosBlocos, floorHitAt } = criarGestosDoPincel(contextoDosGestosDoPincel)
  const contextoDosRascunhos: ContextoDosRascunhos = {
    onRoomCreatedRef,
    openNameEditor,
    hoverGraphics,
    draftGraphics,
    gestoDoBarranco,
    gestoDoAbismo,
    gestoDaNeblina,
    gestoDaAgua,
    gestoDoMuroDeFogo,
    anelDoPincelGraphics,
    angleIndicatorContainer,
    get camera() { return cena.camera },
    computeViewport,
    angleIndicatorRenderer,
    measurementIndicatorRenderer,
    tokenDragDistanceRenderer,
    dimensionLabelRenderer,
    get mode() { return gesto.mode }, set mode(valor) { gesto.mode = valor },
    get wallDraftStart() { return gesto.wallDraftStart }, set wallDraftStart(valor) { gesto.wallDraftStart = valor },
    get regionDraftPoints() { return gesto.regionDraftPoints }, set regionDraftPoints(valor) { gesto.regionDraftPoints = valor },
    usaTracadoPontoAPonto,
    get regionDraftStart() { return gesto.regionDraftStart }, set regionDraftStart(valor) { gesto.regionDraftStart = valor },
    get regionDraftRawStart() { return gesto.regionDraftRawStart }, set regionDraftRawStart(valor) { gesto.regionDraftRawStart = valor },
    get freehandDraftPoints() { return gesto.freehandDraftPoints }, set freehandDraftPoints(valor) { gesto.freehandDraftPoints = valor },
    get lineDraftStart() { return gesto.lineDraftStart }, set lineDraftStart(valor) { gesto.lineDraftStart = valor },
    get circleDraftCenter() { return gesto.circleDraftCenter }, set circleDraftCenter(valor) { gesto.circleDraftCenter = valor },
    get rectDraftStart() { return gesto.rectDraftStart }, set rectDraftStart(valor) { gesto.rectDraftStart = valor },
    get ellipseDraftCenter() { return gesto.ellipseDraftCenter }, set ellipseDraftCenter(valor) { gesto.ellipseDraftCenter = valor },
    get polygonDraftPoints() { return gesto.polygonDraftPoints }, set polygonDraftPoints(valor) { gesto.polygonDraftPoints = valor },
    get pathDraftPoints() { return gesto.pathDraftPoints }, set pathDraftPoints(valor) { gesto.pathDraftPoints = valor },
    get pathGuide() { return gesto.pathGuide }, set pathGuide(valor) { gesto.pathGuide = valor },
    get lightDraftCenter() { return gesto.lightDraftCenter }, set lightDraftCenter(valor) { gesto.lightDraftCenter = valor },
    get lightDraftRawStart() { return gesto.lightDraftRawStart }, set lightDraftRawStart(valor) { gesto.lightDraftRawStart = valor },
    get curveDraftPoints() { return gesto.curveDraftPoints }, set curveDraftPoints(valor) { gesto.curveDraftPoints = valor },
    get roomDraftStart() { return gesto.roomDraftStart }, set roomDraftStart(valor) { gesto.roomDraftStart = valor },
    get concealDraftStart() { return gesto.concealDraftStart }, set concealDraftStart(valor) { gesto.concealDraftStart = valor },
    get concealDraftRawStart() { return gesto.concealDraftRawStart }, set concealDraftRawStart(valor) { gesto.concealDraftRawStart = valor },
    get polygonDraftCenter() { return gesto.polygonDraftCenter }, set polygonDraftCenter(valor) { gesto.polygonDraftCenter = valor },
    get stairDraftStart() { return gesto.stairDraftStart }, set stairDraftStart(valor) { gesto.stairDraftStart = valor },
    get floorDraftStart() { return gesto.floorDraftStart }, set floorDraftStart(valor) { gesto.floorDraftStart = valor },
    get corridorDraftPoints() { return gesto.corridorDraftPoints }, set corridorDraftPoints(valor) { gesto.corridorDraftPoints = valor },
    get caminhoArrastando() { return gesto.caminhoArrastando }, set caminhoArrastando(valor) { gesto.caminhoArrastando = valor },
    get caminhoPontosNoArrasto() { return gesto.caminhoPontosNoArrasto }, set caminhoPontosNoArrasto(valor) { gesto.caminhoPontosNoArrasto = valor },
    get measureDraftStart() { return gesto.measureDraftStart }, set measureDraftStart(valor) { gesto.measureDraftStart = valor },
    get tokenDragOrigin() { return gesto.tokenDragOrigin }, set tokenDragOrigin(valor) { gesto.tokenDragOrigin = valor },
    get tokenDragLastShown() { return gesto.tokenDragLastShown }, set tokenDragLastShown(valor) { gesto.tokenDragLastShown = valor },
    get draftGuide() { return gesto.draftGuide },
    get hoverTarget() { return gesto.hoverTarget }, set hoverTarget(valor) { gesto.hoverTarget = valor },
    get hoverGroupPoint() { return gesto.hoverGroupPoint }, set hoverGroupPoint(valor) { gesto.hoverGroupPoint = valor },
    applySnap,
    showGuides,
    endGuides,
    pontoComGrude,
    strokeLabel,
    mostrarPontaPuxada,
    esconderPontaPuxada,
    vertexMagnetTolerance,
    draftGuideMode,
    drawingGuideBoxes,
    addRoomWithNesting,
    gestoDoPincelDeRevelar,
    gestoDoPenhasco,
    gestoDaTextura,
    gestoDoCarimbo,
    gestoDosBlocos,
  }
  const { clearDrafts, floorDraftFromDrag, encherAreaFechada, drawCorridorDraft, acrescentarAoCaminho, finishRegion, commitRegion, finishCorridor, finishPolygon, finishPath, drawPathPreview, addPathPoint, showPathPreview, forgetLastPathPoint, drawRegionDraftPreview, cantoDoTracado, mostrarPreviaDoTracado, hasPointDraft, fazTracadoPontoAPonto, fecharTracadoPontoAPonto } = criarRascunhosDoTracado(contextoDosRascunhos)
  tardias.clearDrafts = clearDrafts

  /**
   * Este `pointerdown` é o SEGUNDO toque de um duplo clique no mesmo
   * ponto? Mesma pergunta que o sistema operacional faz — pausa curta E
   * mesmo lugar —, só que com a régua do Windows em vez da do Chromium.
   */
  const contextoDoCursorERascunho: ContextoDoCursorERascunho = {
    get ultimoToqueDoTracado() { return gesto.ultimoToqueDoTracado },
    get laserPointer() { return cena.laserPointer },
    applySnap,
    get draftGraphics() { return draftGraphics },
    get regionDraftPoints() { return gesto.regionDraftPoints }, set regionDraftPoints(valor) { gesto.regionDraftPoints = valor },
    drawRegionDraftPreview,
    esconderPontaPuxada,
    get polygonDraftPoints() { return gesto.polygonDraftPoints }, set polygonDraftPoints(valor) { gesto.polygonDraftPoints = valor },
    get pathDraftPoints() { return gesto.pathDraftPoints }, set pathDraftPoints(valor) { gesto.pathDraftPoints = valor },
    drawPathPreview,
    forgetLastPathPoint,
    get corridorDraftPoints() { return gesto.corridorDraftPoints }, set corridorDraftPoints(valor) { gesto.corridorDraftPoints = valor },
    drawCorridorDraft,
    get gestoDaAgua() { return gestoDaAgua },
    get gestoDoMuroDeFogo() { return gestoDoMuroDeFogo },
    contaGotasArmado,
    get mode() { return gesto.mode },
    get spaceHeld() { return gesto.spaceHeld },
    el,
    get hoverKind() { return gesto.hoverKind },
    get hoverCorner() { return gesto.hoverCorner },
    get hoverGraphics() { return hoverGraphics },
    get hoverTarget() { return gesto.hoverTarget }, set hoverTarget(valor) { gesto.hoverTarget = valor },
    get hoverGroupPoint() { return gesto.hoverGroupPoint }, set hoverGroupPoint(valor) { gesto.hoverGroupPoint = valor },
    papelEscolhidoNoPiso,
    get camera() { return cena.camera },
    seloEscolhidoNoPiso,
    papelAt,
    seloAt,
    pinosNoToque,
    clearDrafts,
    endTextEditing,
    redrawShapes,
    finishCorridor,
    hasPointDraft,
  }
  const {
    eSegundoToqueNoMesmoPonto, undoDraftPoint, updateCursor, unsubscribeLaserCursor, unsubscribeNoiseCursor,
    unsubscribeContaGotasCursor, resolveHoverAtIdle, unsubscribeActiveTool, unsubscribeFloorShape,
    unsubscribeCenaDoRascunho, unsubscribePisoDoRascunho,
  } = criarCursorERascunho(contextoDoCursorERascunho)
  tardias.updateCursor = updateCursor

  // As alças da seleção única moram em `canvas/ponteiro/alcasDaSelecao.ts` (Fase 3 da arrumação).
  // O estado do gesto que elas armam continua aqui; o contexto o expõe por get/set.
  const alcasDaSelecao: ContextoDasAlcas = {
    get mode() { return gesto.mode }, set mode(valor) { gesto.mode = valor },
    get resizingDrawingId() { return gesto.resizingDrawingId }, set resizingDrawingId(valor) { gesto.resizingDrawingId = valor },
    get resizingDrawingCorner() { return gesto.resizingDrawingCorner }, set resizingDrawingCorner(valor) { gesto.resizingDrawingCorner = valor },
    get resizingDrawingSnapshot() { return gesto.resizingDrawingSnapshot }, set resizingDrawingSnapshot(valor) { gesto.resizingDrawingSnapshot = valor },
    get draggingCurveId() { return gesto.draggingCurveId }, set draggingCurveId(valor) { gesto.draggingCurveId = valor },
    get draggingCurvePointIndex() { return gesto.draggingCurvePointIndex }, set draggingCurvePointIndex(valor) { gesto.draggingCurvePointIndex = valor },
    get curveDragSnapshot() { return gesto.curveDragSnapshot }, set curveDragSnapshot(valor) { gesto.curveDragSnapshot = valor },
    get draggingLineId() { return gesto.draggingLineId }, set draggingLineId(valor) { gesto.draggingLineId = valor },
    get draggingLinePointIndex() { return gesto.draggingLinePointIndex }, set draggingLinePointIndex(valor) { gesto.draggingLinePointIndex = valor },
    get pointGuideBoxes() { return gesto.pointGuideBoxes }, set pointGuideBoxes(valor) { gesto.pointGuideBoxes = valor },
    get draggingLightId() { return gesto.draggingLightId }, set draggingLightId(valor) { gesto.draggingLightId = valor },
    get lightRadiusDragSnapshot() { return gesto.lightRadiusDragSnapshot }, set lightRadiusDragSnapshot(valor) { gesto.lightRadiusDragSnapshot = valor },
    get draggingWallPointId() { return gesto.draggingWallPointId }, set draggingWallPointId(valor) { gesto.draggingWallPointId = valor },
    get draggingWallPointIndex() { return gesto.draggingWallPointIndex }, set draggingWallPointIndex(valor) { gesto.draggingWallPointIndex = valor },
    get pointDragSnapshot() { return gesto.pointDragSnapshot }, set pointDragSnapshot(valor) { gesto.pointDragSnapshot = valor },
    get pointDragAnchors() { return gesto.pointDragAnchors }, set pointDragAnchors(valor) { gesto.pointDragAnchors = valor },
    get resizingTokenId() { return gesto.resizingTokenId }, set resizingTokenId(valor) { gesto.resizingTokenId = valor },
    get resizingTokenSnapshot() { return gesto.resizingTokenSnapshot }, set resizingTokenSnapshot(valor) { gesto.resizingTokenSnapshot = valor },
    get resizingRoomId() { return gesto.resizingRoomId }, set resizingRoomId(valor) { gesto.resizingRoomId = valor },
    get resizingCorner() { return gesto.resizingCorner }, set resizingCorner(valor) { gesto.resizingCorner = valor },
    get roomCornerDragSnapshot() { return gesto.roomCornerDragSnapshot }, set roomCornerDragSnapshot(valor) { gesto.roomCornerDragSnapshot = valor },
    get draggingRegionId() { return gesto.draggingRegionId }, set draggingRegionId(valor) { gesto.draggingRegionId = valor },
    get draggingRegionPointIndex() { return gesto.draggingRegionPointIndex }, set draggingRegionPointIndex(valor) { gesto.draggingRegionPointIndex = valor },
    get escala() { return cena.camera.scale },
    stairHandleGesture,
    roomRotateGesture,
    doorEndGesture,
    carimboAlcaGesture,
    startKeyPointDrag,
    startPointGuides,
    pinosDaCena,
    updateCursor,
    redrawEditHandles,
  }

  const contextoDoPonteiro: ContextoDoPonteiro = {
    onTravelPinRef,
    menuDoTokenRef,
    aoEscolherFichaRef,
    aoEscolherCasaRef,
    onRoomCreatedRef,
    setDoorMenu,
    setMenuDaSelecao,
    openNameEditor,
    el,
    app,
    nomesDosLugares,
    hoverGraphics,
    draftGraphics,
    gestoDoBarranco,
    gestoDoAbismo,
    gestoDaNeblina,
    gestoDaAgua,
    gestoDoMuroDeFogo,
    angleIndicatorContainer,
    areaMarqueeGraphics,
    marqueeHint,
    get camera() { return cena.camera },
    applyCamera,
    get laserPointer() { return cena.laserPointer }, set laserPointer(valor) { cena.laserPointer = valor },
    get laserKeyTimer() { return cena.laserKeyTimer },
    laserGesture,
    noiseGesture,
    judgeGesture,
    contaGotasGesture,
    contaGotasArmado,
    activateLaserKey,
    doPisoEmEdicao,
    pinosDaCena,
    pinosNoToque,
    tokenComMenuEm,
    objetoPrendeOCliqueDePor,
    comecarMuroDeFogo,
    tipoQueOCliquePoe,
    sceneState,
    computeViewport,
    roomRotateGesture,
    stairHandleGesture,
    cercaCurvaGesture,
    doorEndGesture,
    carimboAlcaGesture,
    papelGesture,
    seloGesture,
    seloEscolhidoNoPiso,
    redrawEditHandles,
    measurementIndicatorRenderer,
    tokenDragDistanceRenderer,
    tokensRenderer,
    dimensionLabelRenderer,
    glideDaCamera,
    get mode() { return gesto.mode }, set mode(valor) { gesto.mode = valor },
    get lastPoint() { return gesto.lastPoint }, set lastPoint(valor) { gesto.lastPoint = valor },
    get draggingTokenId() { return gesto.draggingTokenId }, set draggingTokenId(valor) { gesto.draggingTokenId = valor },
    get draggingPinId() { return gesto.draggingPinId }, set draggingPinId(valor) { gesto.draggingPinId = valor },
    get pinDragOffset() { return gesto.pinDragOffset }, set pinDragOffset(valor) { gesto.pinDragOffset = valor },
    get travelPress() { return gesto.travelPress }, set travelPress(valor) { gesto.travelPress = valor },
    get wallDraftStart() { return gesto.wallDraftStart }, set wallDraftStart(valor) { gesto.wallDraftStart = valor },
    get regionDraftPoints() { return gesto.regionDraftPoints }, set regionDraftPoints(valor) { gesto.regionDraftPoints = valor },
    usaTracadoPontoAPonto,
    get regionDraftStart() { return gesto.regionDraftStart }, set regionDraftStart(valor) { gesto.regionDraftStart = valor },
    get regionDraftRawStart() { return gesto.regionDraftRawStart }, set regionDraftRawStart(valor) { gesto.regionDraftRawStart = valor },
    get freehandDraftPoints() { return gesto.freehandDraftPoints }, set freehandDraftPoints(valor) { gesto.freehandDraftPoints = valor },
    get lineDraftStart() { return gesto.lineDraftStart }, set lineDraftStart(valor) { gesto.lineDraftStart = valor },
    get circleDraftCenter() { return gesto.circleDraftCenter }, set circleDraftCenter(valor) { gesto.circleDraftCenter = valor },
    get rectDraftStart() { return gesto.rectDraftStart }, set rectDraftStart(valor) { gesto.rectDraftStart = valor },
    get ellipseDraftCenter() { return gesto.ellipseDraftCenter }, set ellipseDraftCenter(valor) { gesto.ellipseDraftCenter = valor },
    get polygonDraftPoints() { return gesto.polygonDraftPoints }, set polygonDraftPoints(valor) { gesto.polygonDraftPoints = valor },
    get lightDraftCenter() { return gesto.lightDraftCenter }, set lightDraftCenter(valor) { gesto.lightDraftCenter = valor },
    get lightDraftRawStart() { return gesto.lightDraftRawStart }, set lightDraftRawStart(valor) { gesto.lightDraftRawStart = valor },
    get curveDraftPoints() { return gesto.curveDraftPoints }, set curveDraftPoints(valor) { gesto.curveDraftPoints = valor },
    get draggingCurveId() { return gesto.draggingCurveId }, set draggingCurveId(valor) { gesto.draggingCurveId = valor },
    get draggingCurvePointIndex() { return gesto.draggingCurvePointIndex },
    get curveDragSnapshot() { return gesto.curveDragSnapshot }, set curveDragSnapshot(valor) { gesto.curveDragSnapshot = valor },
    get draggingKeyPointDrawingId() { return gesto.draggingKeyPointDrawingId }, set draggingKeyPointDrawingId(valor) { gesto.draggingKeyPointDrawingId = valor },
    get draggingKeyPointIndex() { return gesto.draggingKeyPointIndex },
    get keyPointDragBase() { return gesto.keyPointDragBase }, set keyPointDragBase(valor) { gesto.keyPointDragBase = valor },
    get keyPointDragSnapshot() { return gesto.keyPointDragSnapshot }, set keyPointDragSnapshot(valor) { gesto.keyPointDragSnapshot = valor },
    get keyPointGrabOffset() { return gesto.keyPointGrabOffset },
    get keyPointDragSnaps() { return gesto.keyPointDragSnaps },
    get roomDraftStart() { return gesto.roomDraftStart }, set roomDraftStart(valor) { gesto.roomDraftStart = valor },
    get tokenPlacementPoint() { return gesto.tokenPlacementPoint }, set tokenPlacementPoint(valor) { gesto.tokenPlacementPoint = valor },
    get concealDraftStart() { return gesto.concealDraftStart }, set concealDraftStart(valor) { gesto.concealDraftStart = valor },
    get concealDraftRawStart() { return gesto.concealDraftRawStart }, set concealDraftRawStart(valor) { gesto.concealDraftRawStart = valor },
    get polygonDraftCenter() { return gesto.polygonDraftCenter }, set polygonDraftCenter(valor) { gesto.polygonDraftCenter = valor },
    get polygonDraftSides() { return gesto.polygonDraftSides }, set polygonDraftSides(valor) { gesto.polygonDraftSides = valor },
    get stairDraftStart() { return gesto.stairDraftStart }, set stairDraftStart(valor) { gesto.stairDraftStart = valor },
    get floorDraftStart() { return gesto.floorDraftStart }, set floorDraftStart(valor) { gesto.floorDraftStart = valor },
    get corridorDraftPoints() { return gesto.corridorDraftPoints }, set corridorDraftPoints(valor) { gesto.corridorDraftPoints = valor },
    get caminhoArrastando() { return gesto.caminhoArrastando }, set caminhoArrastando(valor) { gesto.caminhoArrastando = valor },
    get caminhoPontosNoArrasto() { return gesto.caminhoPontosNoArrasto }, set caminhoPontosNoArrasto(valor) { gesto.caminhoPontosNoArrasto = valor },
    get resizingRoomId() { return gesto.resizingRoomId }, set resizingRoomId(valor) { gesto.resizingRoomId = valor },
    get resizingCorner() { return gesto.resizingCorner }, set resizingCorner(valor) { gesto.resizingCorner = valor },
    get roomCornerDragSnapshot() { return gesto.roomCornerDragSnapshot }, set roomCornerDragSnapshot(valor) { gesto.roomCornerDragSnapshot = valor },
    get measureDraftStart() { return gesto.measureDraftStart }, set measureDraftStart(valor) { gesto.measureDraftStart = valor },
    get tokenDragOrigin() { return gesto.tokenDragOrigin }, set tokenDragOrigin(valor) { gesto.tokenDragOrigin = valor },
    get tokenDragPegada() { return gesto.tokenDragPegada }, set tokenDragPegada(valor) { gesto.tokenDragPegada = valor },
    get tokenDragLastShown() { return gesto.tokenDragLastShown }, set tokenDragLastShown(valor) { gesto.tokenDragLastShown = valor },
    get tokenDragLifted() { return gesto.tokenDragLifted }, set tokenDragLifted(valor) { gesto.tokenDragLifted = valor },
    get draggingWallPointId() { return gesto.draggingWallPointId }, set draggingWallPointId(valor) { gesto.draggingWallPointId = valor },
    get draggingWallPointIndex() { return gesto.draggingWallPointIndex },
    get draggingRegionId() { return gesto.draggingRegionId }, set draggingRegionId(valor) { gesto.draggingRegionId = valor },
    get draggingRegionPointIndex() { return gesto.draggingRegionPointIndex },
    get pointDragAnchors() { return gesto.pointDragAnchors },
    get draggingWallBodyId() { return gesto.draggingWallBodyId }, set draggingWallBodyId(valor) { gesto.draggingWallBodyId = valor },
    get draggingRegionBodyId() { return gesto.draggingRegionBodyId }, set draggingRegionBodyId(valor) { gesto.draggingRegionBodyId = valor },
    get altDragRegionSource() { return gesto.altDragRegionSource }, set altDragRegionSource(valor) { gesto.altDragRegionSource = valor },
    get pendingAltClone() { return gesto.pendingAltClone }, set pendingAltClone(valor) { gesto.pendingAltClone = valor },
    get bodyGuideDrag() { return gesto.bodyGuideDrag }, set bodyGuideDrag(valor) { gesto.bodyGuideDrag = valor },
    get draggingLineId() { return gesto.draggingLineId }, set draggingLineId(valor) { gesto.draggingLineId = valor },
    get draggingLinePointIndex() { return gesto.draggingLinePointIndex },
    get draggingLightId() { return gesto.draggingLightId }, set draggingLightId(valor) { gesto.draggingLightId = valor },
    get lightRadiusDragSnapshot() { return gesto.lightRadiusDragSnapshot }, set lightRadiusDragSnapshot(valor) { gesto.lightRadiusDragSnapshot = valor },
    get resizingDrawingId() { return gesto.resizingDrawingId }, set resizingDrawingId(valor) { gesto.resizingDrawingId = valor },
    get resizingDrawingCorner() { return gesto.resizingDrawingCorner }, set resizingDrawingCorner(valor) { gesto.resizingDrawingCorner = valor },
    get resizingDrawingSnapshot() { return gesto.resizingDrawingSnapshot }, set resizingDrawingSnapshot(valor) { gesto.resizingDrawingSnapshot = valor },
    get resizingTokenId() { return gesto.resizingTokenId }, set resizingTokenId(valor) { gesto.resizingTokenId = valor },
    get resizingTokenSnapshot() { return gesto.resizingTokenSnapshot }, set resizingTokenSnapshot(valor) { gesto.resizingTokenSnapshot = valor },
    get resizingPropId() { return gesto.resizingPropId }, set resizingPropId(valor) { gesto.resizingPropId = valor },
    get resizingPropCorner() { return gesto.resizingPropCorner }, set resizingPropCorner(valor) { gesto.resizingPropCorner = valor },
    get resizingPropSnapshot() { return gesto.resizingPropSnapshot }, set resizingPropSnapshot(valor) { gesto.resizingPropSnapshot = valor },
    get areaMarqueeStart() { return gesto.areaMarqueeStart }, set areaMarqueeStart(valor) { gesto.areaMarqueeStart = valor },
    get areaMarqueeClickItem() { return gesto.areaMarqueeClickItem }, set areaMarqueeClickItem(valor) { gesto.areaMarqueeClickItem = valor },
    get ctrlTokenPress() { return gesto.ctrlTokenPress }, set ctrlTokenPress(valor) { gesto.ctrlTokenPress = valor },
    get areaSelectionDragBefore() { return gesto.areaSelectionDragBefore }, set areaSelectionDragBefore(valor) { gesto.areaSelectionDragBefore = valor },
    arrastoDoRotulo,
    get tokenDragSnapshot() { return gesto.tokenDragSnapshot }, set tokenDragSnapshot(valor) { gesto.tokenDragSnapshot = valor },
    get propDragSnapshot() { return gesto.propDragSnapshot }, set propDragSnapshot(valor) { gesto.propDragSnapshot = valor },
    get bodyDragSnapshot() { return gesto.bodyDragSnapshot }, set bodyDragSnapshot(valor) { gesto.bodyDragSnapshot = valor },
    get pinDragSnapshot() { return gesto.pinDragSnapshot }, set pinDragSnapshot(valor) { gesto.pinDragSnapshot = valor },
    get hoverKind() { return gesto.hoverKind }, set hoverKind(valor) { gesto.hoverKind = valor },
    get hoverCorner() { return gesto.hoverCorner }, set hoverCorner(valor) { gesto.hoverCorner = valor },
    get hoverTarget() { return gesto.hoverTarget }, set hoverTarget(valor) { gesto.hoverTarget = valor },
    get hoverGroupPoint() { return gesto.hoverGroupPoint }, set hoverGroupPoint(valor) { gesto.hoverGroupPoint = valor },
    redrawHover,
    get spaceHeld() { return gesto.spaceHeld },
    get panPathLearned() { return gesto.panPathLearned }, set panPathLearned(valor) { gesto.panPathLearned = valor },
    get textEditingId() { return gesto.textEditingId }, set textEditingId(valor) { gesto.textEditingId = valor },
    get textEditingReplacesAll() { return gesto.textEditingReplacesAll }, set textEditingReplacesAll(valor) { gesto.textEditingReplacesAll = valor },
    endTextEditing,
    toWorldPoint,
    direitoApagaBlocos,
    snapLigado,
    applySnap,
    startPieceDrag,
    startAltCloneOnceDragging,
    showGuides,
    endGuides,
    refreshAltMeasure,
    moveBodyWithGuides,
    startRoomGuideDrag,
    startWallGuideDrag,
    startStairGuideDrag,
    startDrawingGuideDrag,
    startPropGuideDrag,
    startFloorGuideDrag,
    startSelectionGuideDrag,
    startTokenGuides,
    pointWithGuides,
    pontaComGuiaEGrude,
    mostrarPontaPuxada,
    esconderPontaPuxada,
    fecharArrastoDePonta,
    passoDoArrastoDaFicha,
    pegarFichaDoApertoComCtrl,
    vertexMagnetTolerance,
    startStrokeDraft,
    startShapeDraft,
    draftPointWithGuides,
    strokeDraftEnd,
    shapeDraftEnd,
    showDraftGuides,
    addRoomWithNesting,
    hitTestMap,
    seloAt,
    papelAt,
    marcarDesafioNoClique,
    marcarPapelNoClique,
    pinAt,
    abrirETalvezArrastarPino,
    itemDoTerrenoNoClique,
    clickSelectMap,
    selectionOnClick,
    passadaDaBorracha,
    gestoDoPincelDeRevelar,
    gestoDoPenhasco,
    desenharAnelDoPincel,
    gestoDaTextura,
    gestoDoCarimbo,
    gestoDosBlocos,
    floorHitAt,
    floorDraftFromDrag,
    encherAreaFechada,
    drawCorridorDraft,
    acrescentarAoCaminho,
    commitRegion,
    finishCorridor,
    drawPathPreview,
    addPathPoint,
    showPathPreview,
    drawRegionDraftPreview,
    cantoDoTracado,
    mostrarPreviaDoTracado,
    fazTracadoPontoAPonto,
    fecharTracadoPontoAPonto,
    get ultimoToqueDoTracado() { return gesto.ultimoToqueDoTracado }, set ultimoToqueDoTracado(valor) { gesto.ultimoToqueDoTracado = valor },
    get fechadoPorDoisToquesEmMs() { return gesto.fechadoPorDoisToquesEmMs }, set fechadoPorDoisToquesEmMs(valor) { gesto.fechadoPorDoisToquesEmMs = valor },
    eSegundoToqueNoMesmoPonto,
    updateCursor,
    resolveHoverAtIdle,
    alcasDaSelecao,
    get portaDoCliqueDireito() { return gesto.portaDoCliqueDireito }, set portaDoCliqueDireito(valor) { gesto.portaDoCliqueDireito = valor },
    get tokenDoCliqueDireito() { return gesto.tokenDoCliqueDireito }, set tokenDoCliqueDireito(valor) { gesto.tokenDoCliqueDireito = valor },
    get selecaoDoCliqueDireito() { return gesto.selecaoDoCliqueDireito }, set selecaoDoCliqueDireito(valor) { gesto.selecaoDoCliqueDireito = valor },
    get cliqueNaSelecao() { return cliqueNaSelecao },
  }

  app.stage.on('pointerdown', (event) => apertarOPonteiro(contextoDoPonteiro, event))

  app.stage.on('pointerup', (event) => soltarOPonteiro(contextoDoPonteiro, event))

  app.stage.on('pointerupoutside', () => soltarForaDoCanvas(contextoDoPonteiro))

  app.stage.on('pointermove', (event) => moverOPonteiro(contextoDoPonteiro, event))

  const onDblClick = (event: MouseEvent) => duploCliqueNoMapa(contextoDoPonteiro, event)
  el.addEventListener('dblclick', onDblClick)
  /** O clique direito caiu num item da seleção (o mesmo alvo do clique de selecionar) ou no pino aberto. */
  const cliqueNaSelecao = (ponto: Point): boolean => {
    const state = useMapStore.getState()
    if (state.selectedPinId !== null && pinAt(state.map, ponto)?.id === state.selectedPinId) return true
    if (state.selection.length === 0) return false
    const alvo = findSelectableAt(clickSelectMap(state.map), ponto, pinosNoToque(state.map)) ?? floorHitAt(state.map, ponto)
    return alvo !== null && selectionHas(state.selection, { kind: alvo.kind, id: alvo.id })
  }
  const onContextMenu = (event: MouseEvent) => cliqueDireitoNoMapa(contextoDoPonteiro, event)
  el.addEventListener('contextmenu', onContextMenu)
  // Clique direito: no pincel de blocos ele APAGA e o menu do navegador
  // some; em cima de parede, em qualquer outra ferramenta, abre o menu
  // Abrir vão / Desabar; fora disso é o do navegador (wallGesture.ts).
  // Se o mesmo clique já abriu o menu da porta ou do token (ouvinte acima), cede.
  const desligarMenuDaParede = ligarMenuDaParede(el, {
    estado: useMapStore.getState,
    paraMundo: toWorldPoint,
    escala: () => cena.camera.scale,
    abrir: (menu) => {
      if (gesto.portaDoCliqueDireito !== null || gesto.tokenDoCliqueDireito || gesto.selecaoDoCliqueDireito) return
      setMenuDaParede(menu)
    },
  })

  // O teclado do editor mora em `canvas/teclado.ts` (Fase 3 da arrumação). O estado vivo do
  // closure vai por get/set: o ponteiro e o teclado leem e trocam sempre o mesmo valor.
  const { onKeyDown, onDraftKeyDown, onKeyUp, runShortcut } = criarTecladoDoCanvas({
    get mode() { return gesto.mode },
    set mode(valor) { gesto.mode = valor },
    get spaceHeld() { return gesto.spaceHeld },
    set spaceHeld(valor) { gesto.spaceHeld = valor },
    get propDragSnapshot() { return gesto.propDragSnapshot },
    set propDragSnapshot(valor) { gesto.propDragSnapshot = valor },
    get laserKeyTimer() { return cena.laserKeyTimer },
    set laserKeyTimer(valor) { cena.laserKeyTimer = valor },
    get laserKeyTap() { return cena.laserKeyTap },
    set laserKeyTap(valor) { cena.laserKeyTap = valor },
    get laserPointer() { return cena.laserPointer },
    get textEditingId() { return gesto.textEditingId },
    get corridorDraftPoints() { return gesto.corridorDraftPoints },
    get polygonDraftPoints() { return gesto.polygonDraftPoints },
    get pathDraftPoints() { return gesto.pathDraftPoints },
    soltarGuiaECopiaDoArrasto: () => {
      gesto.bodyGuideDrag = null
      gesto.pendingAltClone = null
    },
    soltarComecoDoMarquee: () => {
      gesto.areaMarqueeStart = null
      gesto.ctrlTokenPress = null
    },
    aoEscolherFichaRef,
    onShowShortcutsRef,
    judgeGesture,
    doorEndGesture,
    cercaCurvaGesture,
    stairHandleGesture,
    carimboAlcaGesture,
    papelGesture,
    seloGesture,
    roomRotateGesture,
    gestoDaAgua,
    gestoDoMuroDeFogo,
    gestoDoBarranco,
    escolhaNoCanvas,
    dimensionLabelRenderer,
    marqueeHint,
    areaMarqueeGraphics,
    angleIndicatorContainer,
    refazerPassoDaFichaPeloTeclado,
    updateCursor,
    redrawEditHandles,
    computeViewport,
    endGuides,
    endTextEditing,
    handleTextEditingKey,
    activateLaserKey,
    releaseLaserKey,
    hasPointDraft,
    clearDrafts,
    undoDraftPoint,
    finishCorridor,
    finishPolygon,
    finishPath,
    finishRegion,
    fecharTracadoPontoAPonto,
    fitToContent,
    resetZoom,
    hitTestMap,
  })
  tardias.runShortcut = runShortcut
  window.addEventListener('keydown', onKeyDown)
  // Fase de CAPTURA: roda antes do Ctrl+Z global de App.tsx e do Backspace=apagar seleção de `onKeyDown`.
  window.addEventListener('keydown', onDraftKeyDown, true)
  window.addEventListener('keyup', onKeyUp)

  const onWheel = (event: WheelEvent) => {
    event.preventDefault()
    // A roda é do mestre: o "Ir até lá" em curso para e não disputa a câmera.
    glideDaCamera.parar()
    const rect = el.getBoundingClientRect()
    const pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top }
    const gesture = resolveMapWheel({
      deltaX: event.deltaX,
      deltaY: event.deltaY,
      deltaMode: event.deltaMode,
      ctrlKey: event.ctrlKey,
      shiftKey: event.shiftKey,
    })
    if (gesture.kind === 'zoom') {
      // Antes de mover a câmera: a assinatura de escala dispara dentro do applyCamera.
      zoomDaRoda.rodaGirou()
      applyCamera(zoomAt(cena.camera, pointer, gesture.deltaY), 'gesto')
      return
    }
    applyCamera(panBy(cena.camera, -gesture.dx, -gesture.dy), 'gesto')
  }
  el.addEventListener('wheel', onWheel, { passive: false })
  // O que a limpeza (`limpezaDoEditor.ts`) usa daqui.
  return { desligarMenuDaParede, desligarSinalDeGesto, onContextMenu, onDblClick, onDraftKeyDown, onKeyDown, onKeyUp,
    onWheel, pararDeOuvirOAlt, unsubscribeActiveTool, unsubscribeCenaDoRascunho, unsubscribeContaGotasCursor,
    unsubscribeFloorShape, unsubscribeLaserCursor, unsubscribeNoiseCursor, unsubscribePisoDoRascunho
  }
}

/** O gesto ligado: o que `ligarOGestoDoEditor` devolve para a limpeza. */
export type GestoLigado = ReturnType<typeof ligarOGestoDoEditor>
