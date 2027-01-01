import { useDocumentosDoMestreStore } from '../../../components/documentos/documentosDoMestreStore'
import { STAIR_CLICK_WITHOUT_DRAG_TEXT } from '../../../components/labels'
import { isFreeMoveModifier } from '../../../lib/alignmentGuides'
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
import { PONTOS_DO_POLIGONO } from '../../../regras/formaDoTraco/formaDoTraco'
import { useDesafiosStore } from '../../../stores/desafiosStore'
import { useFechaduraDoMestreStore } from '../../../stores/fechaduraDoMestreStore'
import { useLivroDoMestreStore } from '../../../stores/livroDoMestreStore'
import { useMapStore } from '../../../stores/mapStore'
import { encostarTochaArrastadaNaParede } from '../../../stores/mobiliaNoPonto'
import { useTerrenoStore } from '../../../stores/terrenoStore'
import { useToastStore } from '../../../stores/toastStore'
import { useTrensStore } from '../../../stores/trensStore'
import { andarDoMestreNaBatalha, segurarNoArrasto } from './arrastoDaFicha'
import { LIGHT_CLICK_THRESHOLD, REGION_DRAG_THRESHOLD, TRAVEL_CLICK_SLOP_PX } from './folgas'
import type { FederatedPointerEvent } from 'pixi.js'
import type { RegionPoint } from '../../../types/map'
import type { ContextoDoPonteiro } from './contexto'
import { acabarACurva } from './passoDaFicha'
import { soltarPincelDaZona } from './pincelDaZona'
import { soltarPincelDoConjunto } from './pincelDoConjunto'

/** O clique na planta que já estava escolhida é de quem está embaixo dela: a montanha, no Relevo, ou o salão, na Caverna. */
function soltarAPlanta(ctx: ContextoDoPonteiro, p: RegionPoint): void {
  if (!ctx.gestoDasSoltas.soltar(p)) return
  const { activeTool } = useMapStore.getState()
  if (activeTool === 'relevo') ctx.gestoDoRelevo.escolherEmbaixo(p)
  if (activeTool === 'caverna') ctx.gestoDaCaverna.escolherEmbaixo(p)
}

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
    ctx.gesto.ultimoToqueDoTracado = { x: event.global.x, y: event.global.y, soltoEmMs: performance.now() }
  } else {
    ctx.gesto.ultimoToqueDoTracado = null
  }
  if (ctx.gesto.tokenPlacementPoint) {
    ctx.openNameEditor({ kind: 'token', at: ctx.gesto.tokenPlacementPoint, value: nextTokenName(useMapStore.getState().map.tokens) })
    ctx.gesto.tokenPlacementPoint = null
  }
  if (ctx.gesto.mode === 'drawing-wall' && ctx.gesto.wallDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { addWall } = useMapStore.getState()
    // Ímã, trava de ângulo, grade e guia: a MESMA conta do preview em
    // pointermove (`tracoDaParede`), então o que se viu é o que fica.
    const { inicio, fim, vizinhas } = ctx.tracoDaParede(ctx.gesto.wallDraftStart, worldPoint, event)
    ctx.gesto.wallDraftStart = null
    ctx.draftGraphics.clear()
    if (ctx.tracoCurvo.riscandoAMao()) {
      ctx.tracoCurvo.soltarAMao(worldPoint, event)
    } else if (isValidWallDraft(inicio, fim)) {
      // Curva: a parede fica na mão até o clique que dá a barriga (`tracoCurvo.ts`).
      if (ctx.tracoCurvo.jeito() === 'curva') ctx.tracoCurvo.pedirBarriga(inicio, fim, vizinhas)
      else addWall(buildWallFromDraft(crypto.randomUUID(), inicio, fim, useMapStore.getState().wallKind), vizinhas)
    }
  }

  if (ctx.gesto.mode === 'drawing-freehand') {
    const { addDrawing, drawColor, drawWidth, drawCap, drawTexture } = useMapStore.getState()
    if (isValidFreehandDraft(ctx.gesto.freehandDraftPoints)) {
      addDrawing(buildFreehandDrawing(crypto.randomUUID(), ctx.gesto.freehandDraftPoints, drawColor, drawWidth, drawCap, drawTexture))
    }
    ctx.gesto.freehandDraftPoints = []
    ctx.draftGraphics.clear()
  }

  if (ctx.gesto.mode === 'drawing-line' && ctx.gesto.lineDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { addDrawing, drawColor, drawWidth, drawCap, drawDash } = useMapStore.getState()
    // Mesma conta do preview — ver o bloco de Parede acima.
    const { end } = ctx.strokeDraftEnd(ctx.gesto.lineDraftStart, worldPoint, event)
    if (isValidLineDraft(ctx.gesto.lineDraftStart, end)) {
      addDrawing(buildLineDrawing(crypto.randomUUID(), ctx.gesto.lineDraftStart, end, drawColor, drawWidth, drawCap, drawDash))
    }
    ctx.gesto.lineDraftStart = null
    ctx.draftGraphics.clear()
  }

  if (ctx.gesto.mode === 'drawing-circle' && ctx.gesto.circleDraftCenter) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { addDrawing, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
    // O ponto do raio passa pela guia, como no preview. Ele nunca teve
    // grade (`null`): com a grade ligada a guia encaixa do mesmo jeito.
    const { end } = ctx.draftPointWithGuides(worldPoint, null, event)
    const radius = Math.hypot(end.x - ctx.gesto.circleDraftCenter.x, end.y - ctx.gesto.circleDraftCenter.y)
    if (isValidCircleDraft(radius)) {
      addDrawing(buildCircleDrawing(crypto.randomUUID(), ctx.gesto.circleDraftCenter, radius, drawColor, drawWidth, drawFilled, drawFillAlpha))
    }
    ctx.gesto.circleDraftCenter = null
    ctx.draftGraphics.clear()
  }

  if (ctx.gesto.mode === 'drawing-rect' && ctx.gesto.rectDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, addDrawing, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
    // Onda 2, item 14 (Frente E) — Shift trava em quadrado, depois da
    // grade e da guia (`shapeDraftEnd`, a mesma conta do preview).
    const { end } = ctx.shapeDraftEnd(ctx.gesto.rectDraftStart, ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), 'rect', event)
    if (isValidRectDraft(ctx.gesto.rectDraftStart, end)) {
      addDrawing(buildRectDrawing(crypto.randomUUID(), ctx.gesto.rectDraftStart, end, drawColor, drawWidth, drawFilled, drawFillAlpha))
    }
    ctx.gesto.rectDraftStart = null
    ctx.draftGraphics.clear()
  }

  if (ctx.gesto.mode === 'drawing-ellipse' && ctx.gesto.ellipseDraftCenter) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, addDrawing, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
    // Onda 2, item 14 (Frente E) — Shift trava em círculo (rx===ry), depois da grade e da guia.
    const { end } = ctx.shapeDraftEnd(ctx.gesto.ellipseDraftCenter, ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), 'ellipse', event)
    const rx = Math.abs(end.x - ctx.gesto.ellipseDraftCenter.x)
    const ry = Math.abs(end.y - ctx.gesto.ellipseDraftCenter.y)
    if (isValidEllipseDraft(rx, ry)) {
      addDrawing(buildEllipseDrawing(crypto.randomUUID(), ctx.gesto.ellipseDraftCenter, rx, ry, drawColor, drawWidth, drawFilled, drawFillAlpha))
    }
    ctx.gesto.ellipseDraftCenter = null
    ctx.draftGraphics.clear()
  }

  if (ctx.gesto.mode === 'drawing-light' && ctx.gesto.lightDraftCenter) {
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
    const dragOrigin = ctx.gesto.lightDraftRawStart ?? ctx.gesto.lightDraftCenter
    const dragDistance = Math.hypot(worldPoint.x - dragOrigin.x, worldPoint.y - dragOrigin.y)
    // Clique simples (sem arrasto de verdade): o alcance da luz solta
    // (4 casas, proporcional ao grid; a tocha, o lampião e a fogueira
    // acendem pelo objeto desde a Fase 6). Arrasto real: usa a distancia
    // arrastada como raio novo.
    const light = dragDistance < LIGHT_CLICK_THRESHOLD
      ? luzSolta(crypto.randomUUID(), ctx.gesto.lightDraftCenter, map.grid)
      : luzSolta(crypto.randomUUID(), ctx.gesto.lightDraftCenter, map.grid, dragDistance)
    addLight(light)
    ctx.gesto.lightDraftCenter = null
    ctx.gesto.lightDraftRawStart = null
    ctx.draftGraphics.clear()
  }

  if (ctx.gesto.mode === 'drawing-curve') {
    const { addDrawing, drawColor, drawWidth, drawCap, drawDash } = useMapStore.getState()
    if (isValidCurveDraft(ctx.gesto.curveDraftPoints)) {
      addDrawing(buildCurveDrawing(crypto.randomUUID(), ctx.gesto.curveDraftPoints, drawColor, drawWidth, drawCap, drawDash))
    }
    ctx.gesto.curveDraftPoints = []
    ctx.draftGraphics.clear()
  }

  if (ctx.gesto.mode === 'drawing-room' && ctx.gesto.roomDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, roomFillColor, regionFillPattern } = useMapStore.getState()
    // Onda 2, item 14 (Frente E) — Shift trava em quadrado, depois da grade e da guia.
    const { end } = ctx.shapeDraftEnd(ctx.gesto.roomDraftStart, ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), 'room', event)
    if (isValidRoomDraft(ctx.gesto.roomDraftStart, end)) {
      const wallIds: [string, string, string, string] = [
        crypto.randomUUID(),
        crypto.randomUUID(),
        crypto.randomUUID(),
        crypto.randomUUID(),
      ]
      const result = buildRoomFromDraft(crypto.randomUUID(), wallIds, ctx.gesto.roomDraftStart, end, roomFillColor, regionFillPattern)
      ctx.addRoomWithNesting(result, ctx.vizinhasDaForma(result.region.points, event))
      // A3 — a Sala nova já nasce selecionada e pede o nome sobre ela
      // mesma (o mesmo campo do duplo clique), com o texto selecionado.
      // Caça 12/11 (E7, decisão 15): nada é selecionado ao pôr; o painel fica na ferramenta.
      ctx.onRoomCreatedRef.current?.(result.region.id)
      if (result.region.room) ctx.openNameEditor({ kind: 'room', regionId: result.region.id, value: result.region.room.name })
    }
    ctx.gesto.roomDraftStart = null
    ctx.draftGraphics.clear()
  }

  if (ctx.gesto.mode === 'drawing-conceal-zone' && ctx.gesto.concealDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const store = useMapStore.getState()
    const end = ctx.applySnap(worldPoint, store.map.grid, 'wall', event.altKey)
    if (isValidRoomDraft(ctx.gesto.concealDraftStart, end)) {
      // Retângulo sem paredes: a zona esconde conteúdo, não bloqueia a visão.
      const zone = buildConcealZoneFromDraft(crypto.randomUUID(), ctx.gesto.concealDraftStart, end)
      store.addConcealZone(zone)
      // Caça 12/11 (E7, decisão 15): nada é selecionado ao pôr; o painel fica na ferramenta.
    } else {
      // Clique sem arrasto abre no painel a zona sob o cursor (ou fecha, no vazio).
      const hit = findConcealZoneAt(ctx.doPisoEmEdicao(store.map).concealZones, ctx.gesto.concealDraftRawStart ?? worldPoint)
      store.setSelectedConcealZone(hit?.id ?? null)
    }
    ctx.gesto.concealDraftStart = null
    ctx.gesto.concealDraftRawStart = null
    ctx.draftGraphics.clear()
  }

  if (ctx.gesto.mode === 'painting-reveal-brush') ctx.gestoDoPincelDeRevelar.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.gesto.mode === 'painting-penhasco') ctx.gestoDoPenhasco.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.gesto.mode === 'painting-barranco') ctx.gestoDoBarranco.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.gesto.mode === 'painting-abismo') ctx.gestoDoAbismo.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.gesto.mode === 'painting-agua') ctx.gestoDaAgua.soltar(ctx.toWorldPoint(event.global.x, event.global.y), { shift: event.shiftKey, ctrl: event.ctrlKey })
  if (ctx.gesto.mode === 'painting-trilhos') ctx.gestoDosTrilhos.soltar(ctx.toWorldPoint(event.global.x, event.global.y), event.ctrlKey)
  if (ctx.gesto.mode === 'painting-bairro') ctx.gestoDoBairro.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.gesto.mode === 'painting-solta') soltarAPlanta(ctx, ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.gesto.mode === 'painting-mancha') ctx.gestoDasManchas.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.gesto.mode === 'painting-caverna') ctx.gestoDaCaverna.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.gesto.mode === 'painting-relevo') ctx.gestoDoRelevo.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.gesto.mode === 'painting-forma') ctx.porForma.soltar(ctx.toWorldPoint(event.global.x, event.global.y), event)
  // O clique no primeiro canto fechou o polígono: o segundo clique de quem dá dois ali não pode começar outro (`apertar.ts`).
  if (ctx.gesto.tinhaTracadoAoApertar && !ctx.hasPointDraft()) ctx.gesto.fechadoPorDoisToquesEmMs = performance.now()
  if (ctx.gesto.mode === 'painting-muro-de-fogo') {
    const pontoDoMuro = ctx.toWorldPoint(event.global.x, event.global.y)
    ctx.gestoDoMuroDeFogo.soltar(pontoDoMuro, ctx.applySnap(pontoDoMuro, useMapStore.getState().map.grid, 'prop', event.altKey))
  }
  if (ctx.gesto.mode === 'painting-textura') ctx.gestoDaTextura.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.gesto.mode === 'painting-neblina') ctx.gestoDaNeblina.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.gesto.mode === 'painting-poca') ctx.pocasNoEditor.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.gesto.mode === 'painting-gas') ctx.gasNoEditor.soltar(ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.gesto.mode === 'painting-zona') soltarPincelDaZona(ctx, ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.gesto.mode === 'painting-conjunto') soltarPincelDoConjunto(ctx, ctx.toWorldPoint(event.global.x, event.global.y))
  if (ctx.gesto.mode === 'painting-carimbo') ctx.gestoDoCarimbo.soltar({ world: ctx.toWorldPoint(event.global.x, event.global.y), screen: { x: event.global.x, y: event.global.y } })

  if (ctx.gesto.mode === 'drawing-polygon-room' && ctx.gesto.polygonDraftCenter) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, roomFillColor, regionFillPattern } = useMapStore.getState()
    const { end } = ctx.shapeDraftEnd(ctx.gesto.polygonDraftCenter, ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), null, event)
    if (isValidRegularPolygonDraft(ctx.gesto.polygonDraftCenter, end)) {
      const wallIds = Array.from({ length: ctx.gesto.polygonDraftSides }, () => crypto.randomUUID())
      const result = buildRegularPolygonRoomFromDraft(
        crypto.randomUUID(),
        wallIds,
        ctx.gesto.polygonDraftCenter,
        end,
        ctx.gesto.polygonDraftSides,
        roomFillColor,
        regionFillPattern,
      )
      ctx.addRoomWithNesting(result, ctx.vizinhasDaForma(result.region.points, event))
      // Caça 12/11 (E7, decisão 15): nada é selecionado ao pôr; o painel fica na ferramenta.
      ctx.onRoomCreatedRef.current?.(result.region.id)
      if (result.region.room) ctx.openNameEditor({ kind: 'room', regionId: result.region.id, value: result.region.room.name })
    }
    ctx.gesto.polygonDraftCenter = null
    ctx.draftGraphics.clear()
  }

  if (ctx.gesto.mode === 'drawing-stair' && ctx.gesto.stairDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, addStair, stairSizePreset } = useMapStore.getState()
    // Mesma conta do preview — ver o bloco de Parede acima.
    const { end } = ctx.strokeDraftEnd(ctx.gesto.stairDraftStart, worldPoint, event)
    if (isValidStairDraft(ctx.gesto.stairDraftStart, end)) {
      // Fase 5, N1 "escada P/M/G": stepWidth da PRÓXIMA escada vem da
      // preferência de sessão `stairSizePreset` (default 'medium' ===
      // 1×grid, byte a byte o `map.grid` que este call site sempre usou
      // antes desta fase — nenhuma mudança de comportamento pra quem
      // não mexer na setinha).
      const stairId = crypto.randomUUID()
      addStair(buildStairFromDraft(stairId, ctx.gesto.stairDraftStart, end, stairStepWidthForPreset(stairSizePreset, map.grid)))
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
    ctx.gesto.stairDraftStart = null
    ctx.draftGraphics.clear()
  }

  if (ctx.gesto.mode === 'painting-floor-blocks') {
    // Clique parado também conta: uma célula pintada é uma peça válida
    // (ao contrário do arrasto de retângulo, que precisa de área).
    ctx.gestoDosBlocos.soltar()
  }

  // CAMINHO arrastado: soltar termina o traço; o clique parado só deixou um ponto.
  if (ctx.gesto.caminhoArrastando) {
    ctx.gesto.caminhoArrastando = false
    if (ctx.gesto.caminhoPontosNoArrasto >= 2) ctx.finishCorridor()
  }

  if (ctx.gesto.mode === 'drawing-floor' && ctx.gesto.floorDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const draft = ctx.floorDraftFromDrag(ctx.gesto.floorDraftStart, worldPoint, event.shiftKey, event.altKey)
    // Clique sem arrasto dá `piece: null` — nada nasce. A peça leva o terreno da ferramenta (material, borda).
    if (draft?.piece) useMapStore.getState().addFloorPiece(comTerreno({ ...draft.piece, id: crypto.randomUUID() }, useTerrenoStore.getState()))
    ctx.gesto.floorDraftStart = null
    ctx.draftGraphics.clear()
  }

  // Região e Sala livre — o gesto só ganha significado aqui (ver
  // `regionDraftStart`). Não mexe em `mode` de propósito: as duas são
  // feitas de cliques soltos, mesmo padrão da régua logo abaixo.
  const toolDoTracado = useMapStore.getState().activeTool
  if (ctx.usaTracadoPontoAPonto(toolDoTracado) && ctx.gesto.regionDraftStart && ctx.gesto.regionDraftRawStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map } = useMapStore.getState()
    const dragged = Math.hypot(worldPoint.x - ctx.gesto.regionDraftRawStart.x, worldPoint.y - ctx.gesto.regionDraftRawStart.y)
    const start = ctx.gesto.regionDraftStart
    const rawStart = ctx.gesto.regionDraftRawStart
    ctx.gesto.regionDraftStart = null
    ctx.gesto.regionDraftRawStart = null

    // Arrasto com o traçado vazio: retângulo inteiro num gesto só, do
    // jeito que Sala, Retângulo e Chão já se comportam. Com traçado
    // aberto, um arrasto continua valendo como mais um ponto — misturar
    // as duas coisas no meio de um polígono não tem leitura possível.
    //
    // Atalho SÓ da Região: na Sala livre o retângulo de um arrasto já é
    // a ferramenta Sala (tecla N), e um arrasto sem querer viraria uma
    // sala retangular no lugar do primeiro canto do polígono — aqui o
    // arrasto sempre vale como mais um canto.
    if (toolDoTracado === 'region' && ctx.gesto.regionDraftPoints.length === 0 && dragged >= REGION_DRAG_THRESHOLD) {
      const end = ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey)
      if (isValidRoomDraft(start, end)) ctx.commitRegion(rectFromCorners(start, end))
      ctx.draftGraphics.clear()
    } else {
      // O canto gruda na reta do anterior, como a prévia mostrou (`cantoDoTracado`).
      const canto = ctx.cantoDoTracado(start, rawStart, event)
      // O Ctrl do clique deixa aquele canto solto das paredes vizinhas; clicar de novo no mesmo lugar sem ele desfaz.
      const outrosSoltos = ctx.gesto.regionDraftPoints.length === 0 ? [] : ctx.gesto.regionDraftSoltos.filter((p) => p.x !== canto.x || p.y !== canto.y)
      ctx.gesto.regionDraftSoltos = isFreeMoveModifier(event) ? [...outrosSoltos, canto] : outrosSoltos
      const noPrimeiro = ctx.gesto.regionDraftPoints.length >= PONTOS_DO_POLIGONO && canto === ctx.gesto.regionDraftPoints[0]
      ctx.gesto.regionDraftPoints = [...ctx.gesto.regionDraftPoints, canto]
      // O clique no primeiro canto fecha, como no Polígono de toda ferramenta.
      if (noPrimeiro) {
        ctx.fecharTracadoPontoAPonto(toolDoTracado)
        ctx.gesto.fechadoPorDoisToquesEmMs = performance.now()
      } else ctx.drawRegionDraftPreview(null)
    }
  }

  if (useMapStore.getState().activeTool === 'measure' && ctx.gesto.measureDraftStart) {
    ctx.measurementIndicatorRenderer.hide()
    ctx.gesto.measureDraftStart = null
  }

  // Fecha o gesto de arrasto de Curva (ponto ou corpo) num Ctrl+Z só:
  // curveDragSnapshot é o `map` de ANTES do gesto (capturado no
  // pointerdown), e os pointermoves do meio usaram updateCurvePointLive/
  // moveCurveLive, que não tocam `past`. Fica null quando o gesto na
  // verdade já teve seu snapshot commitado pelo insertCurvePoint do
  // pointerdown (midpoint) — nesse caso não commita de novo.
  if ((ctx.gesto.mode === 'dragging-curve-point' || ctx.gesto.mode === 'dragging-curve-body') && ctx.gesto.curveDragSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.gesto.curveDragSnapshot)
  }
  // Alça de ponto-chave (traço do Pincel, polígono): mesmo par da Curva.
  // Sem snapshot quando o gesto começou criando o ponto — já é um passo.
  if (ctx.gesto.mode === 'dragging-drawing-key-point' && ctx.gesto.keyPointDragSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.gesto.keyPointDragSnapshot)
  }
  // Fecha o arrasto da alça de raio da Luz (e o da que vira o cone) no mesmo padrão de Curva acima:
  // lightRadiusDragSnapshot é o `map` de ANTES do gesto (pointerdown); os
  // pointermoves do meio usaram updateLightRadiusLive, sem histórico.
  if ((ctx.gesto.mode === 'dragging-light-radius' || ctx.gesto.mode === 'rotating-light') && ctx.gesto.lightRadiusDragSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.gesto.lightRadiusDragSnapshot)
  }
  // Fecha o arrasto de canto de Sala retangular no mesmo padrão de Luz
  // acima: roomCornerDragSnapshot é o `map` de ANTES do gesto
  // (pointerdown); os pointermoves do meio usaram resizeRoomCornerLive,
  // sem histórico.
  if (ctx.gesto.mode === 'resizing-room-corner' && ctx.gesto.roomCornerDragSnapshot) {
    // Canto arrastado pode tirar a aresta de cima da parede da mãe (ou afastar a mãe das filhas).
    if (ctx.gesto.resizingRoomId !== null) {
      useMapStore.getState().reparentAfterMoveLive(ctx.gesto.roomCornerDragSnapshot, [ctx.gesto.resizingRoomId])
      useMapStore.getState().plantaNoTamanhoNovoLive(ctx.gesto.roomCornerDragSnapshot, ctx.gesto.resizingRoomId)
    }
    ctx.assentarQuemChega()
    useMapStore.getState().commitDragHistory(ctx.gesto.roomCornerDragSnapshot)
  }
  ctx.fecharArrastoDePonta()
  // Giro da sala: sala de fora + ordem dos cantos, e o arrasto vira UM
  // Ctrl+Z. `mode` sai já aqui para a alça voltar a ser desenhada solta.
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
  // Alça de ponta da porta: o arrasto inteiro vira um Ctrl+Z (`doorEndGesture.finish`).
  if (ctx.gesto.mode === 'resizing-door') {
    ctx.doorEndGesture.finish()
    ctx.gesto.mode = 'idle'
  }
  // Chip de canto do carimbo: o arrasto inteiro vira um Ctrl+Z (`carimboAlcaGesture.finish`).
  if (ctx.gesto.mode === 'resizing-carimbo') {
    ctx.carimboAlcaGesture.finish()
    ctx.gesto.mode = 'idle'
  }
  // PAPEL NO CHÃO: o chip de canto vira um Ctrl+Z só; o corpo solto sem andar
  // é o toque, que abre a ficha do documento; arrastado, um Ctrl+Z só e nada abre.
  if (ctx.gesto.mode === 'resizing-papel') {
    ctx.papelGesture.soltarAlca()
    ctx.gesto.mode = 'idle'
  }
  if (ctx.gesto.mode === 'dragging-papel') {
    const solto = ctx.papelGesture.soltar()
    if (solto?.tipo === 'toque') {
      useDocumentosDoMestreStore.getState().abrir(solto.docId)
      useLivroDoMestreStore.getState().abrirPagina('documentos')
    }
    ctx.gesto.mode = 'idle'
  }
  // TREM: solto sem andar abre a barra dele; arrastado, fica onde está na linha, num Ctrl+Z só.
  if (ctx.gesto.mode === 'dragging-trem') {
    const solto = ctx.arrastoDoTrem.soltar()
    if (solto?.tipo === 'toque') useTrensStore.getState().abrir(solto.tremId)
    ctx.gesto.mode = 'idle'
  }
  if (ctx.gesto.mode === 'dragging-estacao') {
    ctx.arrastoDaEstacao.soltar()
    ctx.gesto.mode = 'idle'
  }
  // SELO DO DESAFIO: o mesmo do papel — o chip e o arrasto viram um Ctrl+Z só;
  // o corpo solto sem andar é o toque, que abre a ficha na página Jogos.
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
    const solto = ctx.seloGesture.soltar()
    if (solto?.tipo === 'toque') {
      useDesafiosStore.getState().abrir(solto.id)
      useLivroDoMestreStore.getState().abrirPagina('jogos')
    }
    ctx.gesto.mode = 'idle'
  }
  // B3 (bug3 "mover e redimensionar") — mesmo padrão de Sala acima,
  // pros 3 resizes novos desta fase (Drawing rect/ellipse/polygon,
  // Token, Prop). Onda 3, item 18 — 'resizing-drawing-radius' (alça de
  // raio do circle) reusa o MESMO par mode/snapshot do corner-resize.
  if ((ctx.gesto.mode === 'resizing-drawing-corner' || ctx.gesto.mode === 'resizing-drawing-radius') && ctx.gesto.resizingDrawingSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.gesto.resizingDrawingSnapshot)
  }
  if (ctx.gesto.mode === 'resizing-token' && ctx.gesto.resizingTokenSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.gesto.resizingTokenSnapshot)
  }
  if (ctx.gesto.mode === 'resizing-prop-corner' && ctx.gesto.resizingPropSnapshot) {
    useMapStore.getState().commitDragHistory(ctx.gesto.resizingPropSnapshot)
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
  if (ctx.gesto.mode === 'area-marquee-drag' && ctx.gesto.areaMarqueeStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const rect: AreaRect = { x1: ctx.gesto.areaMarqueeStart.x, y1: ctx.gesto.areaMarqueeStart.y, x2: worldPoint.x, y2: worldPoint.y }
    const gesture = classifyMarqueeGesture(rect, ctx.camera.scale, event.shiftKey)
    const store = useMapStore.getState()
    if (gesture === 'click' && ctx.gesto.casaNoClique) {
      // A casa é escolha exclusiva, como o papel e o pino: o resto solta.
      if (store.selection.length > 0) store.setSelection(EMPTY_SELECTION)
      if (store.selectedPinId !== null) store.setSelectedPin(null)
      if (store.selectedConcealZoneId !== null) store.setSelectedConcealZone(null)
      ctx.gestoDoBairro.escolherNaSeta(ctx.gesto.areaMarqueeStart)
    } else if (gesture === 'click' && ctx.gesto.areaMarqueeClickItem !== null) {
      const item = ctx.gesto.areaMarqueeClickItem
      if (event.shiftKey) store.alternarNaSelecao(item)
      else store.setSelection(ctx.selectionOnClick(store.map, item))
    } else if (gesture === 'click') {
      if (!event.shiftKey && store.selection.length > 0) store.setSelection(EMPTY_SELECTION)
      // CAVERNA: na rocha, sem mais nada ali, o clique escolhe a do andar.
      // RELEVO: idem, na pedra, na escada e na ponte, que são desenhadas por cima da caverna.
      // MANCHA PINTADA: por último, onde não há mais nada.
      if (!event.shiftKey && !ctx.gestoDoRelevo.escolherNaSeta(ctx.gesto.areaMarqueeStart) && !ctx.gestoDaCaverna.escolherNaSeta(ctx.gesto.areaMarqueeStart)) ctx.gestoDasManchas.clicar(ctx.gesto.areaMarqueeStart)
      // A zona aberta pelo Selecionar (ver `findConcealZoneForSelect` no
      // pointerdown) fecha no clique no vazio, como fecha na ferramenta Zona.
      if (!event.shiftKey && store.selectedConcealZoneId !== null) store.setSelectedConcealZone(null)
    } else {
      // Só o piso em edição: o laço não leva o que está no mesmo lugar em outro piso.
      if (gesture !== 'add') ctx.gestoDoBairro.soltarEscolhido()
      const encontrados = selecaoDoLacoNoPiso(store.map, store.pisoAtivo, rect, ctx.pinosNoToque(store.map))
      if (gesture === 'add') store.somarNaSelecao(encontrados)
      else store.setSelection(selectionFromItems(encontrados))
    }
    ctx.areaMarqueeGraphics.clear()
  }
  if (ctx.gesto.mode === 'dragging-area-selection' && ctx.gesto.areaSelectionDragBefore) {
    useMapStore.getState().reparentAfterMoveLive(ctx.gesto.areaSelectionDragBefore)
    useMapStore.getState().commitDragHistory(ctx.gesto.areaSelectionDragBefore)
  }
  // Onda 1, item 3 (Frente F) — fecha mover-corpo de Token/Prop/Wall/
  // Region/Stair/Drawing num Ctrl+Z só, mesmo padrão dos commits acima:
  // snapshot de ANTES do gesto (pointerdown), pointermoves do meio
  // usaram as variantes *Live (sem histórico).
  if (ctx.gesto.mode === 'dragging-token' && ctx.gesto.tokenDragSnapshot) {
    acabarACurva(ctx.gesto)
    // PONTE: com o Ctrl na mão ele diz de que lado dela a ficha fica. Sem ele, vale o andar de onde ela veio.
    if (ctx.gesto.draggingTokenId !== null && (event.ctrlKey || event.metaKey)) useMapStore.getState().porNaPonteLive(ctx.gesto.draggingTokenId, event.shiftKey ? 'baixo' : 'cima')
    ctx.gestoDoRelevo.dizerAQueda(null)
    useMapStore.getState().commitDragHistory(ctx.gesto.tokenDragSnapshot)
    andarDoMestreNaBatalha(ctx.gesto.tokenDragSnapshot, ctx.gesto.draggingTokenId)
  }
  // Soltou a ficha: ela assenta na mesa. Sem arrasto de verdade, nada levantou e nada anima.
  if (ctx.gesto.mode === 'dragging-token') {
    // Encostou numa porta trancada que chama? O convite do minigame é com `components/fechaduras/conviteDoMestre.ts`.
    if (ctx.gesto.tokenDragLifted && ctx.gesto.draggingTokenId !== null) useFechaduraDoMestreStore.getState().mexeu(ctx.gesto.draggingTokenId)
    ctx.tokensRenderer.levantar(null)
    ctx.gesto.tokenDragLifted = false
  }
  if (ctx.gesto.mode === 'dragging-prop' && ctx.gesto.propDragSnapshot) {
    // Tocha de parede solta perto de uma parede se prende nela (caça V5 b).
    // Ao vivo e ANTES de fechar o Ctrl+Z: o encaixe entra no passo do arrasto.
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
  // O segundo clique parado na peça de Chão já escolhida: a mancha pintada em cima dela.
  const { manchaNoClique } = ctx.gesto
  if (manchaNoClique !== null) {
    const p = ctx.toWorldPoint(event.global.x, event.global.y)
    if (Math.hypot(p.x - manchaNoClique.x, p.y - manchaNoClique.y) < REGION_DRAG_THRESHOLD / ctx.camera.scale) ctx.gestoDasManchas.clicar(manchaNoClique)
    ctx.gesto.manchaNoClique = null
  }
  ctx.gesto.areaMarqueeStart = null
  ctx.gesto.areaMarqueeClickItem = null
  ctx.gesto.casaNoClique = false
  ctx.gesto.ctrlTokenPress = null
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
  ctx.esconderPontaPuxada()
  // O número de quadrados é informação PASSAGEIRA: vive só enquanto o
  // botão está apertado. Mesmo choke point de `angleIndicatorRenderer`,
  // pra não precisar de um hide() por ramo de pointerup.
  ctx.tokenDragDistanceRenderer.hide()
  ctx.gesto.tokenDragOrigin = null
  ctx.gesto.tokenDragParadas = []
  ctx.gesto.tokenDragLastShown = null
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
  const travessia = ctx.gesto.travelPress
  ctx.gesto.travelPress = null
  if (
    travessia !== null &&
    !travessia.moved &&
    event.button === 0 &&
    Math.hypot(event.global.x - travessia.x, event.global.y - travessia.y) < TRAVEL_CLICK_SLOP_PX
  ) {
    ctx.onTravelPinRef.current?.(travessia.pinId)
  }
}
