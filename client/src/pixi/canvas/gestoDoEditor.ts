import { criarTracoCurvo } from './ponteiro/tracoCurvo'
import { criarPorForma } from './ponteiro/porForma'
import { type ContextoDasReceitas, receitaDaForma } from './ponteiro/receitasDaForma'
import { buildFormaLivre } from '../../lib/floorTool'
import { useFormaDasFerramentas } from '../../stores/formaDasFerramentas'
import { useTracadoDaParede } from '../../stores/tracadoDaParede'
import type { DesenhoPorPontos } from '../../lib/pontosChave'
import { trilhoNoClique } from '../../lib/pisoEmEdicao'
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
import { escalaMinimaDoMapa, panBy, type Point, zoomAt } from '../world'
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
import { ligarAMaoDosPinos } from '../pinos/pinosNoMapa'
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
  const { activateLaserKey, arrastoDaEstacao, arrastoDoTrem, anelDoPincelGraphics, angleIndicatorContainer, angleIndicatorRenderer, applyCamera,
    areaMarqueeGraphics, carimboAlcaGesture, carimbos, cercaCurvaGesture, paredeCurvaGesture, comecarMuroDeFogo, computeViewport,
    contaGotasArmado, contaGotasGesture, dimensionLabelRenderer, doPisoEmEdicao, doorEndGesture, draftGraphics,
    escolhaNoCanvas, fitToContent, gestoDaAgua, gestoDosTrilhos, gestoDoBairro, gestoDaCaverna, gestoDasSoltas, gestoDasManchas, gestoDoRelevo, gestoDaNeblina, pocasNoEditor, gasNoEditor, gestoDoAbismo, gestoDoBarranco, gestoDoMuroDeFogo,
    glideDaCamera, guideLabels, guidesGraphics, hoverGraphics, judgeGesture, laserGesture, marqueeHint,
    measurementIndicatorRenderer, noiseGesture, nomesDosLugares, objetoPrendeOCliqueDePor, papelEscolhidoNoPiso,
    papelGesture, pinosDaCena, pinosNoToque, pinosNovos, redrawEditHandles, redrawShapes, releaseLaserKey, resetZoom,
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
    gesto,
    get camera() { return cena.camera },
  }
  const { endTextEditing, handleTextEditingKey, toWorldPoint, direitoApagaBlocos, snapLigado, applySnap, startPieceDrag, startAltCloneOnceDragging } = criarApoioDoGesto(contextoDoApoioDoGesto)
  tardias.applySnap = applySnap
  const contextoDasGuias: ContextoDasGuias = {
    app,
    angleIndicatorContainer,
    draftGraphics,
    guidesGraphics,
    tracosRetosGraphics,
    guideLabels,
    get camera() { return cena.camera },
    get laserPointer() { return cena.laserPointer },
    doPisoEmEdicao,
    pinosNoToque,
    computeViewport,
    angleIndicatorRenderer,
    gesto,
    applySnap,
  }
  const { showGuides, endGuides, hideAltMeasure, refreshAltMeasure, pararDeOuvirOAlt, guideReach, moveBodyWithGuides, startRoomGuideDrag, startWallGuideDrag, startStairGuideDrag, startDrawingGuideDrag, startPropGuideDrag, startFloorGuideDrag, startSelectionGuideDrag, startPointGuides, startTokenGuides, pointWithGuides, pontoComGrude, pontaComGuiaEGrude, strokeLabel, mostrarPontaPuxada, esconderPontaPuxada, assentarQuemChega, fecharArrastoDePonta } = criarGuiasDoArrasto(contextoDasGuias)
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
    gesto,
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
    gesto,
    applySnap,
    showGuides,
    guideReach,
    pontoComGrude,
  }
  const { vertexMagnetTolerance, draftGuideMode, drawingGuideBoxes, startStrokeDraft, startShapeDraft, draftPointWithGuides, strokeDraftEnd, tracoDaParede, pontaEncostada, pontasDaLinhaLivre, vizinhasDoContorno, vizinhasDaForma, shapeDraftEnd, showDraftGuides, addRoomWithNesting } = criarRascunhoComGuia(contextoDoRascunhoComGuia)
  const contextoDoAlvoDoClique: ContextoDoAlvoDoClique = {
    get camera() { return cena.camera },
    doPisoEmEdicao,
    pinosNoToque,
    selosDoPiso,
    pinosNovos,
    applyCamera,
    gesto,
  }
  const { tocarNosPinos, hitTestMap, seloAt, papelAt, marcarDesafioNoClique, marcarPapelNoClique, pinAt, abrirETalvezArrastarPino, itemDoTerrenoNoClique, clickSelectMap, selectionOnClick } = criarAlvoDoClique(contextoDoAlvoDoClique)
  tardias.pinAt = pinAt
  ligarAMaoDosPinos(app.canvas, pinosNovos)
  tardias.clickSelectMap = clickSelectMap
  const contextoDaBorracha: ContextoDaBorracha = {
    doPisoEmEdicao,
    pinosNoToque,
    hitTestMap,
    get passadaDaBorracha() { return passadaDaBorracha },
    get floorHitAt() { return floorHitAt },
  }
  const { eraseAt, haAlgoEm } = criarBorracha(contextoDaBorracha)

  const contextoDosGestosDoPincel: ContextoDosGestosDoPincel = {
    eraseAt,
    haAlgoEm,
    get gestoDaCaverna() { return gestoDaCaverna },
    get gestoDoRelevo() { return gestoDoRelevo },
    get draftGraphics() { return draftGraphics },
    get anelDoPincelGraphics() { return anelDoPincelGraphics },
    gesto,
    get gestoDaAgua() { return gestoDaAgua },
    get gestoDoAbismo() { return gestoDoAbismo },
    get camera() { return cena.camera },
    get texturas() { return texturas },
    get carimbos() { return carimbos },
    doPisoEmEdicao,
    raioDaForma: (tool) => porForma.raio(tool),
  }
  const { avisarSemRepetir, passadaDaBorracha, gestoDoPincelDeRevelar, gestoDoPenhasco, desenharAnelDoPincel, gestoDaTextura, gestoDoCarimbo, gestoDosBlocos, floorHitAt } = criarGestosDoPincel(contextoDosGestosDoPincel)
  const tracoCurvo = criarTracoCurvo({
    get camera() { return cena.camera },
    draftGraphics,
    doPisoEmEdicao,
    vertexMagnetTolerance,
    pontasDaLinhaLivre,
    mostrarRotulo: (texto, ponto) => {
      if (texto === null) dimensionLabelRenderer.hide()
      else dimensionLabelRenderer.show(angleIndicatorContainer, ponto, texto, computeViewport())
    },
  })
  // UM GESTO SÓ PARA AS FORMAS de toda ferramenta. As receitas chamam o que nasce logo abaixo, e só na hora de soltar.
  const contextoDasReceitas: ContextoDasReceitas = {
    commitFreeRoom: (pontos, ficaNaMao) => commitFreeRoom(pontos, ficaNaMao),
    commitFreeWalls: (pontos) => commitFreeWalls(pontos),
    commitRegion: (pontos) => commitRegion(pontos),
    commitFormaLivre: (pontos) => porPecaDeChao(buildFormaLivre(pontos)),
    avisar: (texto) => {
      if (texto !== null) avisarSemRepetir(texto)
    },
    doPisoEmEdicao,
    abismo: gestoDoAbismo,
  }
  const porForma = criarPorForma({
    rascunho: draftGraphics,
    escala: () => cena.camera.scale,
    applySnap,
    dizer: (texto, ponto) => {
      if (texto === null) dimensionLabelRenderer.hide()
      else dimensionLabelRenderer.show(angleIndicatorContainer, ponto, texto, computeViewport())
    },
    receita: (tool) => receitaDaForma(tool, contextoDasReceitas),
  })
  const contextoDosRascunhos: ContextoDosRascunhos = {
    tracoCurvo,
    porForma,
    onRoomCreatedRef,
    openNameEditor,
    hoverGraphics,
    draftGraphics,
    gestoDoBarranco,
    gestoDoAbismo,
    gestoDaNeblina,
    pocasNoEditor,
    gasNoEditor,
    gestoDaAgua,
    gestoDosTrilhos,
    gestoDoBairro,
    gestoDaCaverna,
    gestoDasSoltas,
    gestoDasManchas,
    gestoDoRelevo,
    gestoDoMuroDeFogo,
    anelDoPincelGraphics,
    angleIndicatorContainer,
    get camera() { return cena.camera },
    computeViewport,
    angleIndicatorRenderer,
    measurementIndicatorRenderer,
    tokenDragDistanceRenderer,
    dimensionLabelRenderer,
    gesto,
    usaTracadoPontoAPonto,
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
    pontasDaLinhaLivre,
    vizinhasDoContorno,
    gestoDoPincelDeRevelar,
    gestoDoPenhasco,
    gestoDaTextura,
    gestoDoCarimbo,
    gestoDosBlocos,
  }
  const { clearDrafts, floorDraftFromDrag, encherAreaFechada, drawCorridorDraft, acrescentarAoCaminho, finishRegion, commitRegion, commitFreeRoom, commitFreeWalls, porPecaDeChao, finishCorridor, finishPolygon, finishPath, drawPathPreview, addPathPoint, showPathPreview, forgetLastPathPoint, drawRegionDraftPreview, cantoDoTracado, mostrarPreviaDoTracado, hasPointDraft, fazTracadoPontoAPonto, fecharTracadoPontoAPonto } = criarRascunhosDoTracado(contextoDosRascunhos)
  tardias.clearDrafts = clearDrafts
  // Trocar de forma no meio do traço desiste dele, como trocar de ferramenta.
  const desligarTrocaDeForma = [
    useFormaDasFerramentas.subscribe((s, antes) => {
      if (s.forma !== antes.forma) clearDrafts()
    }),
    useTracadoDaParede.subscribe((s, antes) => {
      if (s.tracado !== antes.tracado && useMapStore.getState().activeTool === 'wall') clearDrafts()
    }),
  ]

  /**
   * Este `pointerdown` é o SEGUNDO toque de um duplo clique no mesmo
   * ponto? Mesma pergunta que o sistema operacional faz — pausa curta E
   * mesmo lugar —, só que com a régua do Windows em vez da do Chromium.
   */
  const contextoDoCursorERascunho: ContextoDoCursorERascunho = {
    gesto,
    get laserPointer() { return cena.laserPointer },
    applySnap,
    get draftGraphics() { return draftGraphics },
    drawRegionDraftPreview,
    esconderPontaPuxada,
    drawPathPreview,
    forgetLastPathPoint,
    drawCorridorDraft,
    get gestoDaAgua() { return gestoDaAgua },
    get gestoDosTrilhos() { return gestoDosTrilhos },
    get gestoDoBairro() { return gestoDoBairro },
    get gestoDaCaverna() { return gestoDaCaverna },
    get gestoDasManchas() { return gestoDasManchas },
    get gestoDoRelevo() { return gestoDoRelevo },
    porForma,
    get gestoDoMuroDeFogo() { return gestoDoMuroDeFogo },
    contaGotasArmado,
    el,
    get hoverGraphics() { return hoverGraphics },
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
    eSegundoToqueNoMesmoPonto, undoDraftPoint, updateCursor, unsubscribeLaserCursor, unsubscribeNoiseCursor, unsubscribeModoDoBairro, unsubscribeModoDaCaverna, unsubscribeModoDoRelevo,
    unsubscribeContaGotasCursor, resolveHoverAtIdle, unsubscribeActiveTool, unsubscribeFloorShape,
    unsubscribeCenaDoRascunho, unsubscribePisoDoRascunho, unsubscribeRascunhoDaZona,
  } = criarCursorERascunho(contextoDoCursorERascunho)
  tardias.updateCursor = updateCursor

  // As alças da seleção única moram em `canvas/ponteiro/alcasDaSelecao.ts` (Fase 3 da arrumação).
  // O estado do gesto que elas armam é o `gesto`, que o contexto leva inteiro.
  const alcasDaSelecao: ContextoDasAlcas = {
    gesto,
    get escala() { return cena.camera.scale },
    stairHandleGesture,
    roomRotateGesture,
    doorEndGesture,
    paredeCurvaGesture,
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
    pocasNoEditor,
    gasNoEditor,
    gestoDaAgua,
    gestoDosTrilhos,
    gestoDoBairro,
    gestoDaCaverna,
    gestoDasSoltas,
    gestoDasManchas,
    gestoDoRelevo,
    porForma,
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
    paredeCurvaGesture,
    doorEndGesture,
    carimboAlcaGesture,
    arrastoDaEstacao,
    arrastoDoTrem,
    papelGesture,
    seloGesture,
    seloEscolhidoNoPiso,
    redrawEditHandles,
    measurementIndicatorRenderer,
    tokenDragDistanceRenderer,
    tokensRenderer,
    dimensionLabelRenderer,
    glideDaCamera,
    gesto,
    usaTracadoPontoAPonto,
    arrastoDoRotulo,
    redrawHover,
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
    assentarQuemChega,
    passoDoArrastoDaFicha,
    pegarFichaDoApertoComCtrl,
    vertexMagnetTolerance,
    startStrokeDraft,
    startShapeDraft,
    draftPointWithGuides,
    strokeDraftEnd,
    tracoDaParede,
    tracoCurvo,
    pontaEncostada,
    vizinhasDaForma,
    shapeDraftEnd,
    showDraftGuides,
    addRoomWithNesting,
    hitTestMap,
    seloAt,
    papelAt,
    marcarDesafioNoClique,
    marcarPapelNoClique,
    pinAt,
    tocarNosPinos,
    pinosNovos,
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
    hasPointDraft,
    fecharTracadoPontoAPonto,
    eSegundoToqueNoMesmoPonto,
    updateCursor,
    resolveHoverAtIdle,
    alcasDaSelecao,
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
    const trilho = trilhoNoClique(state.map, state.pisoAtivo, ponto, pinosNoToque(state.map))
    if (trilho !== null) return selectionHas(state.selection, { kind: trilho.kind, id: trilho.id })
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
  // gesto vai inteiro (`gesto`): o ponteiro e o teclado leem e trocam sempre o mesmo valor.
  const { onKeyDown, onDraftKeyDown, onKeyUp, runShortcut } = criarTecladoDoCanvas({
    gesto,
    get laserKeyTimer() { return cena.laserKeyTimer },
    set laserKeyTimer(valor) { cena.laserKeyTimer = valor },
    get laserKeyTap() { return cena.laserKeyTap },
    set laserKeyTap(valor) { cena.laserKeyTap = valor },
    get laserPointer() { return cena.laserPointer },
    soltarGuiaECopiaDoArrasto: () => {
      gesto.bodyGuideDrag = null
      gesto.pendingAltClone = null
      // A ficha cancelada no meio do arrasto volta a assentar na mesa.
      tokensRenderer.levantar(null)
      gesto.tokenDragLifted = false
    },
    soltarComecoDoMarquee: () => {
      gesto.areaMarqueeStart = null
      gesto.casaNoClique = false
      gesto.ctrlTokenPress = null
    },
    aoEscolherFichaRef,
    onShowShortcutsRef,
    judgeGesture,
    doorEndGesture,
    cercaCurvaGesture,
    paredeCurvaGesture,
    tracoCurvo,
    stairHandleGesture,
    carimboAlcaGesture,
    arrastoDaEstacao,
    arrastoDoTrem,
    papelGesture,
    seloGesture,
    roomRotateGesture,
    gestoDaAgua,
    gestoDosTrilhos,
    gestoDoBairro,
    gestoDaCaverna,
    gestoDoRelevo,
    porForma,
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
      applyCamera(zoomAt(cena.camera, pointer, gesture.deltaY, escalaMinimaDoMapa(useMapStore.getState().map)), 'gesto')
      return
    }
    applyCamera(panBy(cena.camera, -gesture.dx, -gesture.dy), 'gesto')
  }
  el.addEventListener('wheel', onWheel, { passive: false })
  // O que a limpeza (`limpezaDoEditor.ts`) usa daqui.
  return { desligarMenuDaParede, desligarSinalDeGesto, desligarTrocaDeForma, onContextMenu, onDblClick, onDraftKeyDown, onKeyDown, onKeyUp,
    onWheel, pararDeOuvirOAlt, unsubscribeActiveTool, unsubscribeCenaDoRascunho, unsubscribeContaGotasCursor,
    unsubscribeFloorShape, unsubscribeLaserCursor, unsubscribeNoiseCursor, unsubscribeModoDoBairro, unsubscribeModoDaCaverna, unsubscribeModoDoRelevo, unsubscribePisoDoRascunho,
    unsubscribeRascunhoDaZona
  }
}

/** O gesto ligado: o que `ligarOGestoDoEditor` devolve para a limpeza. */
export type GestoLigado = ReturnType<typeof ligarOGestoDoEditor>
