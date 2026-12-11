import { useDocumentosDoMestreStore } from '../../../components/documentos/documentosDoMestreStore'
import { STAIR_CLICK_WITHOUT_DRAG_TEXT } from '../../../components/labels'
import { type AreaRect, classifyMarqueeGesture } from '../../../lib/areaSelection'
import { findConcealZoneAt } from '../../../lib/concealZones'
import { buildCircleDrawing, buildCurveDrawing, buildEllipseDrawing, buildFreehandDrawing, buildLineDrawing, buildRectDrawing, buildRegularPolygonRoomFromDraft, buildRoomFromDraft, buildWallFromDraft, isValidCircleDraft, isValidCurveDraft, isValidEllipseDraft, isValidFreehandDraft, isValidLineDraft, isValidRectDraft, isValidRegularPolygonDraft, isValidRoomDraft, isValidWallDraft } from '../../../lib/drawingFactory'
import { buildConcealZoneFromDraft, nextTokenName } from '../../../lib/mapFactory'
import { selecaoDoLacoNoPiso } from '../../../lib/pisoEmEdicao'
import { luzSolta } from '../../../lib/presetsDeLuz'
import { rectFromCorners } from '../../../lib/roomOps'
import { EMPTY_SELECTION, selectionFromItems } from '../../../lib/selectionModel'
import { buildStairFromDraft, isValidStairDraft, stairStepWidthForPreset } from '../../../lib/stairs'
import { comTerreno } from '../../../lib/terrenoDoChao'
import { useDesafiosStore } from '../../../stores/desafiosStore'
import { useLivroDoMestreStore } from '../../../stores/livroDoMestreStore'
import { useMapStore } from '../../../stores/mapStore'
import { encostarTochaArrastadaNaParede } from '../../../stores/mobiliaNoPonto'
import { useTerrenoStore } from '../../../stores/terrenoStore'
import { useToastStore } from '../../../stores/toastStore'
import { andarDoMestreNaBatalha, segurarNoArrasto } from './arrastoDaFicha'
import { LIGHT_CLICK_THRESHOLD, REGION_DRAG_THRESHOLD, TRAVEL_CLICK_SLOP_PX } from './folgas'
import type { FederatedPointerEvent } from 'pixi.js'
import type { ContextoDoPonteiro } from './contexto'

/**
 * O POINTERUP DO EDITOR (`PixiCanvas.tsx`, Fase 3 da arrumação): fecha o gesto
 * que o pointerdown abriu (traço, arrasto, alça, rascunho de forma) num Ctrl+Z
 * só e devolve o modo a `idle`. Saiu do `useEffect` gigante sem mudar o
 * comportamento: o corpo é o de antes, e o que ele usava do closure chega pelo
 * `ContextoDoPonteiro` (`ctx.nome`). Teste: os `PixiCanvas.*.test.tsx` que
 * arrastam e soltam (alças, guias, movimento, objetos...).
 */
export function soltarOPonteiro(ctx: ContextoDoPonteiro, event: FederatedPointerEvent): void {
  // O soltar do clique do ruído (e da pipeta) também é dele: a ferramenta não viu o apertar.
  if (ctx.contaGotasGesture.pointerUp()) return
  if (ctx.noiseGesture.pointerUp()) return
  // B2 — fim do traço do laser; o App manda `laser {off}` na transição.
  if (ctx.laserGesture.pointerUp()) return
  // BATALHA F3: soltou o Judge (encaixa na casa).
  if (ctx.judgeGesture.pointerUp()) return

  // Guarda ONDE e QUANDO este toque foi solto, para o toque seguinte
  // poder se medir contra ele e virar (ou não) um fechamento — ver
  // `eSegundoToqueNoMesmoPonto` no pointerdown. Só com a ferramenta de
  // traçado na mão e só com o botão esquerdo: o botão do meio pana e o
  // direito apaga blocos, nenhum dos dois é toque de vértice.
  if (event.button === 0 && ctx.fazTracadoPontoAPonto(useMapStore.getState().activeTool)) {
    ctx.ultimoToqueDoTracado = { x: event.global.x, y: event.global.y, soltoEmMs: performance.now() }
  } else {
    ctx.ultimoToqueDoTracado = null
  }
  if (ctx.tokenPlacementPoint) {
    ctx.openNameEditor({ kind: 'token', at: ctx.tokenPlacementPoint, value: nextTokenName(useMapStore.getState().map.tokens) })
    ctx.tokenPlacementPoint = null
  }
  if (ctx.mode === 'drawing-wall' && ctx.wallDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { addWall } = useMapStore.getState()
    // Ímã, trava de ângulo, grade e guia: a MESMA conta do preview em
    // pointermove (`strokeDraftEnd`), então o que se viu é o que fica.
    const { end } = ctx.strokeDraftEnd(ctx.wallDraftStart, worldPoint, event)
    if (isValidWallDraft(ctx.wallDraftStart, end)) {
      addWall(buildWallFromDraft(crypto.randomUUID(), ctx.wallDraftStart, end, useMapStore.getState().wallKind))
    }
    ctx.wallDraftStart = null
    ctx.draftGraphics.clear()
  }

  if (ctx.mode === 'drawing-freehand') {
    const { addDrawing, drawColor, drawWidth, drawCap, drawTexture } = useMapStore.getState()
    if (isValidFreehandDraft(ctx.freehandDraftPoints)) {
      addDrawing(buildFreehandDrawing(crypto.randomUUID(), ctx.freehandDraftPoints, drawColor, drawWidth, drawCap, drawTexture))
    }
    ctx.freehandDraftPoints = []
    ctx.draftGraphics.clear()
  }

  if (ctx.mode === 'drawing-line' && ctx.lineDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { addDrawing, drawColor, drawWidth, drawCap, drawDash } = useMapStore.getState()
    // Mesma conta do preview — ver o bloco de Parede acima.
    const { end } = ctx.strokeDraftEnd(ctx.lineDraftStart, worldPoint, event)
    if (isValidLineDraft(ctx.lineDraftStart, end)) {
      addDrawing(buildLineDrawing(crypto.randomUUID(), ctx.lineDraftStart, end, drawColor, drawWidth, drawCap, drawDash))
    }
    ctx.lineDraftStart = null
    ctx.draftGraphics.clear()
  }

  if (ctx.mode === 'drawing-circle' && ctx.circleDraftCenter) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { addDrawing, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
    // O ponto do raio passa pela guia, como no preview. Ele nunca teve
    // grade (`null`): com a grade ligada a guia encaixa do mesmo jeito.
    const { end } = ctx.draftPointWithGuides(worldPoint, null, event)
    const radius = Math.hypot(end.x - ctx.circleDraftCenter.x, end.y - ctx.circleDraftCenter.y)
    if (isValidCircleDraft(radius)) {
      addDrawing(buildCircleDrawing(crypto.randomUUID(), ctx.circleDraftCenter, radius, drawColor, drawWidth, drawFilled, drawFillAlpha))
    }
    ctx.circleDraftCenter = null
    ctx.draftGraphics.clear()
  }

  if (ctx.mode === 'drawing-rect' && ctx.rectDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, addDrawing, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
    // Onda 2, item 14 (Frente E) — Shift trava em quadrado, depois da
    // grade e da guia (`shapeDraftEnd`, a mesma conta do preview).
    const { end } = ctx.shapeDraftEnd(ctx.rectDraftStart, ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), 'rect', event)
    if (isValidRectDraft(ctx.rectDraftStart, end)) {
      addDrawing(buildRectDrawing(crypto.randomUUID(), ctx.rectDraftStart, end, drawColor, drawWidth, drawFilled, drawFillAlpha))
    }
    ctx.rectDraftStart = null
    ctx.draftGraphics.clear()
  }

  if (ctx.mode === 'drawing-ellipse' && ctx.ellipseDraftCenter) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, addDrawing, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
    // Onda 2, item 14 (Frente E) — Shift trava em círculo (rx===ry), depois da grade e da guia.
    const { end } = ctx.shapeDraftEnd(ctx.ellipseDraftCenter, ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), 'ellipse', event)
    const rx = Math.abs(end.x - ctx.ellipseDraftCenter.x)
    const ry = Math.abs(end.y - ctx.ellipseDraftCenter.y)
    if (isValidEllipseDraft(rx, ry)) {
      addDrawing(buildEllipseDrawing(crypto.randomUUID(), ctx.ellipseDraftCenter, rx, ry, drawColor, drawWidth, drawFilled, drawFillAlpha))
    }
    ctx.ellipseDraftCenter = null
    ctx.draftGraphics.clear()
  }

  if (ctx.mode === 'drawing-light' && ctx.lightDraftCenter) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, addLight } = useMapStore.getState()
    // Compara contra o ponto bruto do pointerdown (lightDraftRawStart), nao
    // contra lightDraftCenter (que pode estar snapado) — senao, com "Travar
    // na grade" ativo, um clique simples ja nasce com dragDistance inflado
    // pelo proprio offset de snap e perde o raio padrao por engano.
    // O "??" aqui é só pra TS aceitar o tipo (lightDraftRawStart é sempre
    // setado junto com lightDraftCenter no mesmo pointerdown, nunca um sem
    // o outro) — não é fallback pra ausência real; se algum dia divergirem,
    // cair no centro snapado no pior caso ainda é o comportamento antigo.
    const dragOrigin = ctx.lightDraftRawStart ?? ctx.lightDraftCenter
    const dragDistance = Math.hypot(worldPoint.x - dragOrigin.x, worldPoint.y - dragOrigin.y)
    // Clique simples (sem arrasto de verdade): o alcance da luz solta
    // (4 casas, proporcional ao grid; a tocha, o lampião e a fogueira
    // acendem pelo objeto desde a Fase 6). Arrasto real: usa a distancia
    // arrastada como raio novo.
    const light = dragDistance < LIGHT_CLICK_THRESHOLD
      ? luzSolta(crypto.randomUUID(), ctx.lightDraftCenter, map.grid)
      : luzSolta(crypto.randomUUID(), ctx.lightDraftCenter, map.grid, dragDistance)
    addLight(light)
    ctx.lightDraftCenter = null
    ctx.lightDraftRawStart = null
    ctx.draftGraphics.clear()
  }

  if (ctx.mode === 'drawing-curve') {
    const { addDrawing, drawColor, drawWidth, drawCap, drawDash } = useMapStore.getState()
    if (isValidCurveDraft(ctx.curveDraftPoints)) {
      addDrawing(buildCurveDrawing(crypto.randomUUID(), ctx.curveDraftPoints, drawColor, drawWidth, drawCap, drawDash))
    }
    ctx.curveDraftPoints = []
    ctx.draftGraphics.clear()
  }

  if (ctx.mode === 'drawing-room' && ctx.roomDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, roomFillColor, regionFillPattern } = useMapStore.getState()
    // Onda 2, item 14 (Frente E) — Shift trava em quadrado, depois da grade e da guia.
    const { end } = ctx.shapeDraftEnd(ctx.roomDraftStart, ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), 'room', event)
    if (isValidRoomDraft(ctx.roomDraftStart, end)) {
      const wallIds: [string, string, string, string] = [
        crypto.randomUUID(),
        crypto.randomUUID(),
        crypto.randomUUID(),
        crypto.randomUUID(),
      ]
      const result = buildRoomFromDraft(crypto.randomUUID(), wallIds, ctx.roomDraftStart, end, roomFillColor, regionFillPattern)
      ctx.addRoomWithNesting(result)
      // A3 — a Sala nova já nasce selecionada e pede o nome sobre ela
      // mesma (o mesmo campo do duplo clique), com o texto selecionado.
      // Caça 12/11 (E7, decisão 15): nada é selecionado ao pôr; o painel fica na ferramenta.
      ctx.onRoomCreatedRef.current?.(result.region.id)
      if (result.region.room) ctx.openNameEditor({ kind: 'room', regionId: result.region.id, value: result.region.room.name })
    }
    ctx.roomDraftStart = null
    ctx.draftGraphics.clear()
  }

  if (ctx.mode === 'drawing-conceal-zone' && ctx.concealDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const store = useMapStore.getState()
    const end = ctx.applySnap(worldPoint, store.map.grid, 'wall', event.altKey)
    if (isValidRoomDraft(ctx.concealDraftStart, end)) {
      // Retângulo sem paredes: a zona esconde conteúdo, não bloqueia a visão.
      const zone = buildConcealZoneFromDraft(crypto.randomUUID(), ctx.concealDraftStart, end)
      store.addConcealZone(zone)
      // Caça 12/11 (E7, decisão 15): nada é selecionado ao pôr; o painel fica na ferramenta.
    } else {
      // Clique sem arrasto abre no painel a zona sob o cursor (ou fecha, no vazio).
      const hit = findConcealZoneAt(ctx.doPisoEmEdicao(store.map).concealZones, ctx.concealDraftRawStart ?? worldPoint)
      store.setSelectedConcealZone(hit?.id ?? null)
    }
    ctx.concealDraftStart = null
    ctx.concealDraftRawStart = null
    ctx.draftGraphics.clear()
  }

  if (ctx.mode === 'painting-reveal-brush') ctx.gestoDoPincelDeRevelar.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.mode === 'painting-penhasco') ctx.gestoDoPenhasco.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.mode === 'painting-barranco') ctx.gestoDoBarranco.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.mode === 'painting-abismo') ctx.gestoDoAbismo.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.mode === 'painting-agua') ctx.gestoDaAgua.soltar(ctx.toWorldPoint(event.global.x, event.global.y), { shift: event.shiftKey, ctrl: event.ctrlKey })
  if (ctx.mode === 'painting-muro-de-fogo') {
    const pontoDoMuro = ctx.toWorldPoint(event.global.x, event.global.y)
    ctx.gestoDoMuroDeFogo.soltar(pontoDoMuro, ctx.applySnap(pontoDoMuro, useMapStore.getState().map.grid, 'prop', event.altKey))
  }
  if (ctx.mode === 'painting-textura') ctx.gestoDaTextura.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.mode === 'painting-neblina') ctx.gestoDaNeblina.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.mode === 'painting-carimbo') ctx.gestoDoCarimbo.soltar({ world: ctx.toWorldPoint(event.global.x, event.global.y), screen: { x: event.global.x, y: event.global.y } })

  if (ctx.mode === 'drawing-polygon-room' && ctx.polygonDraftCenter) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, roomFillColor, regionFillPattern } = useMapStore.getState()
    const { end } = ctx.shapeDraftEnd(ctx.polygonDraftCenter, ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), null, event)
    if (isValidRegularPolygonDraft(ctx.polygonDraftCenter, end)) {
      const wallIds = Array.from({ length: ctx.polygonDraftSides }, () => crypto.randomUUID())
      const result = buildRegularPolygonRoomFromDraft(
        crypto.randomUUID(),
        wallIds,
        ctx.polygonDraftCenter,
        end,
        ctx.polygonDraftSides,
        roomFillColor,
        regionFillPattern,
      )
      ctx.addRoomWithNesting(result)
      // Caça 12/11 (E7, decisão 15): nada é selecionado ao pôr; o painel fica na ferramenta.
      ctx.onRoomCreatedRef.current?.(result.region.id)
      if (result.region.room) ctx.openNameEditor({ kind: 'room', regionId: result.region.id, value: result.region.room.name })
    }
    ctx.polygonDraftCenter = null
    ctx.draftGraphics.clear()
  }

  if (ctx.mode === 'drawing-stair' && ctx.stairDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, addStair, stairSizePreset } = useMapStore.getState()
    // Mesma conta do preview — ver o bloco de Parede acima.
    const { end } = ctx.strokeDraftEnd(ctx.stairDraftStart, worldPoint, event)
    if (isValidStairDraft(ctx.stairDraftStart, end)) {
      // Fase 5, N1 "escada P/M/G": stepWidth da PRÓXIMA escada vem da
      // preferência de sessão `stairSizePreset` (default 'medium' ===
      // 1×grid, byte a byte o `map.grid` que este call site sempre usou
      // antes desta fase — nenhuma mudança de comportamento pra quem
      // não mexer na setinha).
      const stairId = crypto.randomUUID()
      addStair(buildStairFromDraft(stairId, ctx.stairDraftStart, end, stairStepWidthForPreset(stairSizePreset, map.grid)))
      // A escada recém-desenhada nasce SELECIONADA, como a Sala (ver o
      // bloco 'drawing-room' acima). Sem isto ela nascia órfã: o painel
      // não mostrava nada e não havia como trocar o sentido nem mover
      // sem antes acertar um clique em cima dela — o passeio cego de
      // 16/09/2026 gastou 4 tentativas e não conseguiu.
      // Caça 12/11 (E7, decisão 15): nada é selecionado ao pôr; o painel fica na ferramenta.
    } else {
      // Rascunho recusado = clique parado (início e fim no mesmo ponto).
      // Antes daqui a ferramenta simplesmente emudecia, e o relato de
      // 18/09/2026 é exatamente esse: nada nasceu e nada foi dito. Mesmo
      // caminho de fala que a Porta já usa no pointerdown deste arquivo
      // quando o clique erra a parede.
      useToastStore.getState().push('info', STAIR_CLICK_WITHOUT_DRAG_TEXT)
    }
    ctx.stairDraftStart = null
    ctx.draftGraphics.clear()
  }

  if (ctx.mode === 'painting-floor-blocks') {
    // Clique parado também conta: uma célula pintada é uma peça válida
    // (ao contrário do arrasto de retângulo, que precisa de área).
    ctx.gestoDosBlocos.soltar()
  }

  // CAMINHO arrastado: soltar termina o traço; o clique parado só deixou um ponto.
  if (ctx.caminhoArrastando) {
    ctx.caminhoArrastando = false
    if (ctx.caminhoPontosNoArrasto >= 2) ctx.finishCorridor()
  }

  if (ctx.mode === 'drawing-floor' && ctx.floorDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const draft = ctx.floorDraftFromDrag(ctx.floorDraftStart, worldPoint, event.shiftKey, event.altKey)
    // Clique sem arrasto dá `piece: null` — nada nasce. A peça leva o terreno da ferramenta (material, borda).
    if (draft?.piece) useMapStore.getState().addFloorPiece(comTerreno({ ...draft.piece, id: crypto.randomUUID() }, useTerrenoStore.getState()))
    ctx.floorDraftStart = null
    ctx.draftGraphics.clear()
  }

  // Região e Sala livre — o gesto só ganha significado aqui (ver
  // `regionDraftStart`). Não mexe em `mode` de propósito: as duas são
  // feitas de cliques soltos, mesmo padrão da régua logo abaixo.
  const toolDoTracado = useMapStore.getState().activeTool
  if (ctx.usaTracadoPontoAPonto(toolDoTracado) && ctx.regionDraftStart && ctx.regionDraftRawStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map } = useMapStore.getState()
    const dragged = Math.hypot(worldPoint.x - ctx.regionDraftRawStart.x, worldPoint.y - ctx.regionDraftRawStart.y)
    const start = ctx.regionDraftStart
    const rawStart = ctx.regionDraftRawStart
    ctx.regionDraftStart = null
    ctx.regionDraftRawStart = null

    // Arrasto com o traçado vazio: retângulo inteiro num gesto só, do
    // jeito que Sala, Retângulo e Chão já se comportam. Com traçado
    // aberto, um arrasto continua valendo como mais um ponto — misturar
    // as duas coisas no meio de um polígono não tem leitura possível.
    //
    // Atalho SÓ da Região: na Sala livre o retângulo de um arrasto já é
    // a ferramenta Sala (tecla N), e um arrasto sem querer viraria uma
    // sala retangular no lugar do primeiro canto do polígono — aqui o
    // arrasto sempre vale como mais um canto.
    if (toolDoTracado === 'region' && ctx.regionDraftPoints.length === 0 && dragged >= REGION_DRAG_THRESHOLD) {
      const end = ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey)
      if (isValidRoomDraft(start, end)) ctx.commitRegion(rectFromCorners(start, end))
      ctx.draftGraphics.clear()
    } else {
      // O canto gruda na reta do anterior, como a prévia mostrou (`cantoDoTracado`).
      ctx.regionDraftPoints = [...ctx.regionDraftPoints, ctx.cantoDoTracado(start, rawStart, event)]
      ctx.drawRegionDraftPreview(null)
    }
  }

  if (useMapStore.getState().activeTool === 'measure' && ctx.measureDraftStart) {
    ctx.measurementIndicatorRenderer.hide()
    ctx.measureDraftStart = null
  }

  // Fecha o gesto de arrasto de Curva (ponto ou corpo) num Ctrl+Z só:
  // curveDragSnapshot é o `map` de ANTES do gesto (capturado no
  // pointerdown), e os pointermoves do meio usaram updateCurvePointLive/
  // moveCurveLive, que não tocam `past`. Fica null quando o gesto na
  // verdade já teve seu snapshot commitado pelo insertCurvePoint do
  // pointerdown (midpoint) — nesse caso não commita de novo.
  if ((ctx.mode === 'dragging-curve-point' || ctx.mode === 'dragging-curve-body') && ctx.curveDragSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.curveDragSnapshot)
  }
  // Alça de ponto-chave (traço do Pincel, polígono): mesmo par da Curva.
  // Sem snapshot quando o gesto começou criando o ponto — já é um passo.
  if (ctx.mode === 'dragging-drawing-key-point' && ctx.keyPointDragSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.keyPointDragSnapshot)
  }
  // Fecha o arrasto da alça de raio da Luz no mesmo padrão de Curva acima:
  // lightRadiusDragSnapshot é o `map` de ANTES do gesto (pointerdown); os
  // pointermoves do meio usaram updateLightRadiusLive, sem histórico.
  if (ctx.mode === 'dragging-light-radius' && ctx.lightRadiusDragSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.lightRadiusDragSnapshot)
  }
  // Fecha o arrasto de canto de Sala retangular no mesmo padrão de Luz
  // acima: roomCornerDragSnapshot é o `map` de ANTES do gesto
  // (pointerdown); os pointermoves do meio usaram resizeRoomCornerLive,
  // sem histórico.
  if (ctx.mode === 'resizing-room-corner' && ctx.roomCornerDragSnapshot) {
    // Canto arrastado pode tirar a aresta de cima da parede da mãe (ou afastar a mãe das filhas).
    if (ctx.resizingRoomId !== null) useMapStore.getState().reparentAfterMoveLive(ctx.roomCornerDragSnapshot, [ctx.resizingRoomId])
    useMapStore.getState().commitDragHistory(ctx.roomCornerDragSnapshot)
  }
  ctx.fecharArrastoDePonta()
  // Giro da sala: sala de fora + ordem dos cantos, e o arrasto vira UM
  // Ctrl+Z. `mode` sai já aqui para a alça voltar a ser desenhada solta.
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
  // Alça de ponta da porta: o arrasto inteiro vira um Ctrl+Z (`doorEndGesture.finish`).
  if (ctx.mode === 'resizing-door') {
    ctx.doorEndGesture.finish()
    ctx.mode = 'idle'
  }
  // Chip de canto do carimbo: o arrasto inteiro vira um Ctrl+Z (`carimboAlcaGesture.finish`).
  if (ctx.mode === 'resizing-carimbo') {
    ctx.carimboAlcaGesture.finish()
    ctx.mode = 'idle'
  }
  // PAPEL NO CHÃO: o chip de canto vira um Ctrl+Z só; o corpo solto sem andar
  // é o toque, que abre a ficha do documento; arrastado, um Ctrl+Z só e nada abre.
  if (ctx.mode === 'resizing-papel') {
    ctx.papelGesture.soltarAlca()
    ctx.mode = 'idle'
  }
  if (ctx.mode === 'dragging-papel') {
    const solto = ctx.papelGesture.soltar()
    if (solto?.tipo === 'toque') {
      useDocumentosDoMestreStore.getState().abrir(solto.docId)
      useLivroDoMestreStore.getState().abrirPagina('documentos')
    }
    ctx.mode = 'idle'
  }
  // SELO DO DESAFIO: o mesmo do papel — o chip e o arrasto viram um Ctrl+Z só;
  // o corpo solto sem andar é o toque, que abre a ficha na página Jogos.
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
    const solto = ctx.seloGesture.soltar()
    if (solto?.tipo === 'toque') {
      useDesafiosStore.getState().abrir(solto.id)
      useLivroDoMestreStore.getState().abrirPagina('jogos')
    }
    ctx.mode = 'idle'
  }
  // B3 (bug3 "mover e redimensionar") — mesmo padrão de Sala acima,
  // pros 3 resizes novos desta fase (Drawing rect/ellipse/polygon,
  // Token, Prop). Onda 3, item 18 — 'resizing-drawing-radius' (alça de
  // raio do circle) reusa o MESMO par mode/snapshot do corner-resize.
  if ((ctx.mode === 'resizing-drawing-corner' || ctx.mode === 'resizing-drawing-radius') && ctx.resizingDrawingSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.resizingDrawingSnapshot)
  }
  if (ctx.mode === 'resizing-token' && ctx.resizingTokenSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.resizingTokenSnapshot)
  }
  if (ctx.mode === 'resizing-prop-corner' && ctx.resizingPropSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.resizingPropSnapshot)
  }
  // Fecha o gesto do vazio com a ferramenta Selecionar. Um gesto só,
  // três significados, decididos aqui por `classifyMarqueeGesture`
  // (lib/areaSelection.ts, puro e testado) porque só agora o gesto tem
  // tamanho:
  //
  //  'click'   — quase parado: foi um clique no vazio, e clique no
  //              vazio larga a seleção (e2e/task4-select-delete.spec.ts
  //              #6). Com Shift, não larga nada: Shift é sempre
  //              "construir conjunto", e um Shift+clique que erra o
  //              alvo por 2 px não pode destruir o conjunto.
  //  'replace' — arrasto sem Shift: a área SUBSTITUI a seleção, mesmo
  //              quando não pega nada (arrastar no nada é o jeito
  //              natural de dizer "nada selecionado"). Convenção de
  //              Figma/Inkscape/Dungeon Scrawl.
  //  'add'     — arrasto com Shift: SOMA ao conjunto já selecionado
  //              (comportamento original desta ferramenta;
  //              `selectionFromItems` dedupica quem já estava nos dois).
  if (ctx.mode === 'area-marquee-drag' && ctx.areaMarqueeStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const rect: AreaRect = { x1: ctx.areaMarqueeStart.x, y1: ctx.areaMarqueeStart.y, x2: worldPoint.x, y2: worldPoint.y }
    const gesture = classifyMarqueeGesture(rect, ctx.camera.scale, event.shiftKey)
    const store = useMapStore.getState()
    if (gesture === 'click' && ctx.areaMarqueeClickItem !== null) {
      const item = ctx.areaMarqueeClickItem
      if (event.shiftKey) store.alternarNaSelecao(item)
      else store.setSelection(ctx.selectionOnClick(store.map, item))
    } else if (gesture === 'click') {
      if (!event.shiftKey && store.selection.length > 0) store.setSelection(EMPTY_SELECTION)
      // A zona aberta pelo Selecionar (ver `findConcealZoneForSelect` no
      // pointerdown) fecha no clique no vazio, como fecha na ferramenta Zona.
      if (!event.shiftKey && store.selectedConcealZoneId !== null) store.setSelectedConcealZone(null)
    } else {
      // Só o piso em edição: o laço não leva o que está no mesmo lugar em outro piso.
      const encontrados = selecaoDoLacoNoPiso(store.map, store.pisoAtivo, rect, ctx.pinosNoToque(store.map))
      if (gesture === 'add') store.somarNaSelecao(encontrados)
      else store.setSelection(selectionFromItems(encontrados))
    }
    ctx.areaMarqueeGraphics.clear()
  }
  if (ctx.mode === 'dragging-area-selection' && ctx.areaSelectionDragBefore) {
    useMapStore.getState().reparentAfterMoveLive(ctx.areaSelectionDragBefore)
    useMapStore.getState().commitDragHistory(ctx.areaSelectionDragBefore)
  }
  // Onda 1, item 3 (Frente F) — fecha mover-corpo de Token/Prop/Wall/
  // Region/Stair/Drawing num Ctrl+Z só, mesmo padrão dos commits acima:
  // snapshot de ANTES do gesto (pointerdown), pointermoves do meio
  // usaram as variantes *Live (sem histórico).
  if (ctx.mode === 'dragging-token' && ctx.tokenDragSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.tokenDragSnapshot)
    andarDoMestreNaBatalha(ctx.tokenDragSnapshot, ctx.draggingTokenId)
  }
  // Soltou a ficha: ela assenta na mesa. Sem arrasto de verdade, nada levantou e nada anima.
  if (ctx.mode === 'dragging-token') {
    ctx.tokensRenderer.levantar(null)
    ctx.tokenDragLifted = false
  }
  if (ctx.mode === 'dragging-prop' && ctx.propDragSnapshot) {
    // Tocha de parede solta perto de uma parede se prende nela (caça V5 b).
    // Ao vivo e ANTES de fechar o Ctrl+Z: o encaixe entra no passo do arrasto.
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
  ctx.areaMarqueeStart = null
  ctx.areaMarqueeClickItem = null
  ctx.ctrlTokenPress = null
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
  ctx.esconderPontaPuxada()
  // O número de quadrados é informação PASSAGEIRA: vive só enquanto o
  // botão está apertado. Mesmo choke point de `angleIndicatorRenderer`,
  // pra não precisar de um hide() por ramo de pointerup.
  ctx.tokenDragDistanceRenderer.hide()
  ctx.tokenDragOrigin = null
  ctx.tokenDragLastShown = null
  // Onda 2, item 16 (Frente C) — mesmo choke point de
  // angleIndicatorRenderer: cobre TODOS os pointerup de forma
  // (room/stair/polygon-room/rect/ellipse/circle) sem precisar de um
  // hide() por bloco.
  ctx.dimensionLabelRenderer.hide()
  // Mesmo choke point: a dica do marquee vive só enquanto o botão está
  // apertado. Sem isto ela ficaria "grudada" na tela depois de soltar,
  // o mesmo bug que os dois `hide()` acima documentam.
  ctx.marqueeHint.hide()
  ctx.updateCursor()

  // Clique num pino de viagem com a Selecionar: atravessa. Por último, com
  // o gesto já fechado — a travessia troca o mapa inteiro do editor. A
  // distância é medida de novo aqui porque o pino TRAVADO não entra no
  // modo de arrasto e nenhum pointermove marca `moved`.
  const travessia = ctx.travelPress
  ctx.travelPress = null
  if (
    travessia !== null &&
    !travessia.moved &&
    event.button === 0 &&
    Math.hypot(event.global.x - travessia.x, event.global.y - travessia.y) < TRAVEL_CLICK_SLOP_PX
  ) {
    ctx.onTravelPinRef.current?.(travessia.pinId)
  }
}
