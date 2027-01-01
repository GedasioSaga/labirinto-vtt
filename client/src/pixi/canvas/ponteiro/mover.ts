import { isFreeMoveModifier } from '../../../lib/alignmentGuides'
import { type AreaRect, MARQUEE_DRAG_THRESHOLD_SCREEN_PX } from '../../../lib/areaSelection'
import { rotuloDaCurvaDaCerca } from '../../../lib/cercaCurva'
import type { PontaQueCresce } from '../../../lib/encostarParede'
import { pontosDoPoligonoRegular } from '../../../lib/drawingFactory'
import { dimensionLabel } from '../../../lib/dimensionText'
import { measureDistance } from '../../../lib/measurement'
import { resizeTokenSize } from '../../../lib/objectTransform'
import { isAxisAlignedRect, rectFromCorners } from '../../../lib/roomOps'
import { findNearestExistingVertex } from '../../../lib/selectionHitTest'
import { stairHandleLabel } from '../../../lib/stairHandles'
import { stairStepWidthForPreset } from '../../../lib/stairs'
import { useMiraNoMapa } from '../../../stores/batalha/miraNoMapa'
import { isLaserArmed, useLaserStore } from '../../../stores/laserStore'
import { useManchaEscolhida } from '../../../stores/manchaEscolhida'
import { useMapStore } from '../../../stores/mapStore'
import { useNoiseStore } from '../../../stores/noiseStore'
import { drawCircleDraft, drawCurveDraft, drawEllipseDraft, drawFreehandDraft, drawLightDraft, drawLineDraft, drawPolygonDraft, drawPontasQueChegam, drawRectDraft, drawRegionDraft, drawRegularPolygonDraft, drawRoomDraft, drawStairDraft, drawWallDraft } from '../../drawDraft'
import { drawFloorDraft } from '../../drawFloor'
import { rotuloDaCurva } from '../../paredeCurvaGesture'
import { drawSelectionMarquee } from '../../drawSelectionMarquee'
import { panBy } from '../../world'
import { cantoEncostado, quemChegaAoCanto, verticeEncostado } from './encostoDaSala'
import { TRAVEL_CLICK_SLOP_PX } from './folgas'
import type { FederatedPointerEvent } from 'pixi.js'
import { pontosDoMovimento } from '../../caverna/pontosDoMovimento'
import type { ContextoDoPonteiro } from './contexto'
import { girarCone } from './giroDoCone'
import { moverPincelDaZona } from './pincelDaZona'
import { moverPincelDoConjunto } from './pincelDoConjunto'

/** As paredes que crescem até a ponta, o vértice ou o canto puxado: guardadas para o soltar (`assentarQuemChega`) e mostradas agora. */
function mostrarQuemChega(ctx: ContextoDoPonteiro, vizinhas: readonly PontaQueCresce[]): void {
  if (vizinhas.length === 0 && ctx.gesto.pontasQueChegam.length === 0) return
  ctx.gesto.pontasQueChegam = vizinhas
  drawPontasQueChegam(ctx.draftGraphics, vizinhas)
}

/**
 * O POINTERMOVE DO EDITOR (`PixiCanvas.tsx`, Fase 3 da arrumação): o passo de
 * cada gesto em curso (arrasto, alça, pincel, rascunho), o pan da câmera e o
 * realce sob o mouse. Saiu do `useEffect` gigante sem mudar o comportamento:
 * o corpo é o de antes, e o que ele usava do closure chega pelo
 * `ContextoDoPonteiro` (`ctx.nome`). Teste: os `PixiCanvas.*.test.tsx` que
 * arrastam (alças, guias, movimento, objetos, texturas...).
 */
export function moverOPonteiro(ctx: ContextoDoPonteiro, event: FederatedPointerEvent): void {
  // B2 — antes de qualquer gesto: guarda o ponteiro (L só arma sobre o canvas).
  ctx.laserPointer = ctx.toWorldPoint(event.global.x, event.global.y)
  // Fase E do alcance: com golpe na mira, o mouse diz a casa em foco e o lado da forma (a store só muda quando eles mudam).
  // Sobre um painel por cima do mapa (a própria mira, indo ao Lançar), a forma não vira (conserto de 27/11/2026).
  if (useMiraNoMapa.getState().local !== null) useMiraNoMapa.getState().apontar(ctx.laserPointer.x, ctx.laserPointer.y, event.nativeEvent.target === ctx.app.canvas)
  // Mexer o mouse com L apertado já arma o laser, sem esperar o tempo do toque.
  if (ctx.laserKeyTimer !== null) ctx.activateLaserKey()
  // Traço do laser em curso (botão esquerdo pressionado): consome o move.
  if (ctx.laserGesture.pointerMove(ctx.laserPointer)) return
  // BATALHA F3: o Judge arrastado segue o ponteiro (só nesta tela).
  if (ctx.judgeGesture.pointerMove(ctx.laserPointer)) return
  // Armado e ocioso: sem hover nem prévia da ferramenta, só a mira.
  if (ctx.gesto.mode === 'idle' && (isLaserArmed(useLaserStore.getState()) || useNoiseStore.getState().armed || ctx.contaGotasArmado())) return

  if (ctx.gesto.mode === 'panning') {
    const dx = event.global.x - ctx.gesto.lastPoint.x
    const dy = event.global.y - ctx.gesto.lastPoint.y
    ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
    ctx.applyCamera(panBy(ctx.camera, dx, dy), 'gesto')
    return
  }

  // Onda 1, item 1 (cursor vivo) — só em `mode === 'idle'` existe
  // "hover" pra recalcular; todo outro `mode` já está no meio de um
  // gesto (o cursor dele é fixo, decidido por `resolveCursor` a partir
  // só do `mode`, ver docstring do módulo). Roda a cada pointermove
  // ocioso — 1 evento de atraso perceptível é imperceptível a 60fps.
  if (ctx.gesto.mode === 'idle') {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    // BARRANCO: a prévia da rampa segue o ponteiro ocioso.
    if (useMapStore.getState().activeTool === 'barranco') ctx.gestoDoBarranco.pairar(worldPoint)
    // ÁGUA: a prévia do ponto a ponto vai até o ponteiro ocioso.
    if (useMapStore.getState().activeTool === 'agua') ctx.gestoDaAgua.pairar(worldPoint)
    if (useMapStore.getState().activeTool === 'trilhos') ctx.gestoDosTrilhos.pairar(worldPoint)
    if (useMapStore.getState().activeTool === 'bairro' || useMapStore.getState().activeTool === 'select') ctx.gestoDoBairro.pairar(worldPoint)
    // Com a seta, os dois só respondem com uma parte ou uma forma escolhida: acendem a alça debaixo do ponteiro.
    if (useMapStore.getState().activeTool === 'caverna' || useMapStore.getState().activeTool === 'select') ctx.gestoDaCaverna.pairar(worldPoint)
    if (useMapStore.getState().activeTool === 'relevo' || useMapStore.getState().activeTool === 'select') ctx.gestoDoRelevo.pairar(worldPoint)
    ctx.gestoDasManchas.pairar(worldPoint)
    // No "Escolher" das manchas nada vai ser pintado: a prévia da forma não aparece.
    if (!useManchaEscolhida.getState().escolhendo) ctx.porForma.pairar(worldPoint, event)
    // MURO DE FOGO: a prévia do ponto a ponto vai até o ponteiro ocioso (com o encaixe do próximo canto).
    if (ctx.gestoDoMuroDeFogo.pontosDoTracado() > 0) ctx.gestoDoMuroDeFogo.pairar(ctx.applySnap(worldPoint, useMapStore.getState().map.grid, 'prop', event.altKey))
    // PAREDE CURVA: a barriga da parede que está na mão segue o ponteiro solto.
    ctx.tracoCurvo.pairar(worldPoint, event)
    const hover = ctx.resolveHoverAtIdle(worldPoint)
    ctx.gesto.hoverKind = hover.kind
    ctx.gesto.hoverCorner = hover.corner
    ctx.gesto.hoverTarget = hover.target
    ctx.gesto.hoverGroupPoint = hover.kind === 'area-selection' ? worldPoint : null
    ctx.updateCursor()
    // Onda 2, item 15 (Frente B) — anel de hover, mesmo custo marginal
    // ~0 do resolveHoverHit (ver docstring do módulo).
    ctx.redrawHover()
    // Pedido 3, fatia 5: com o Alt segurado, a medida segue a peça sob o mouse.
    ctx.refreshAltMeasure(event.timeStamp)
    // Texturas: o anel do pincel acompanha o ponteiro ocioso (só nesta ferramenta).
    ctx.desenharAnelDoPincel(worldPoint)
    // Corredor em construção não tem `mode` (cliques soltos), então a
    // prévia até o cursor mora aqui, no pointermove ocioso.
    if (ctx.gesto.corridorDraftPoints.length > 0 && useMapStore.getState().activeTool === 'floor') {
      if (ctx.gesto.caminhoArrastando) ctx.acrescentarAoCaminho(worldPoint)
      else if (useMapStore.getState().floorShapeKind === 'caminho') ctx.drawCorridorDraft(worldPoint)
      else ctx.drawCorridorDraft(ctx.applySnap(worldPoint, useMapStore.getState().map.grid, 'wall', event.altKey))
    }
    // Região e Sala livre também são feitas de cliques soltos (`mode`
    // nunca sai de 'idle'), e por isso a prévia delas precisa morar aqui:
    // enquanto estava lá embaixo, depois do `return` deste bloco, NUNCA
    // era desenhada — nem o retângulo do arrasto, nem a linha até o
    // cursor no traçado ponto a ponto. Era a queixa "não aparece nada".
    const toolDaPrevia = useMapStore.getState().activeTool
    if (ctx.usaTracadoPontoAPonto(toolDaPrevia)) {
      // Prévia de retângulo é do atalho de arrasto, que só a Região tem.
      if (toolDaPrevia === 'region' && ctx.gesto.regionDraftStart && ctx.gesto.regionDraftPoints.length === 0) {
        const rect = rectFromCorners(ctx.gesto.regionDraftStart, ctx.applySnap(worldPoint, useMapStore.getState().map.grid, 'wall', event.altKey))
        // `cursor` = primeiro vértice: fecha o retângulo na prévia (a
        // prévia de polígono liga ponto a ponto, sem fechar sozinha).
        drawRegionDraft(ctx.draftGraphics, rect, rect[0])
      } else if (ctx.gesto.regionDraftPoints.length > 0) {
        ctx.mostrarPreviaDoTracado(worldPoint, event)
      }
    }
    // O Caminho é feito de cliques soltos como a Região: a prévia até o
    // cursor também mora aqui. Lá embaixo, depois do `return` deste bloco,
    // ela nunca rodava. O segmento em curso ganha o rótulo de comprimento
    // e ângulo da Linha (pedido 3, fatia 4) e a guia dela (conferência
    // guias-4e5); grade, de propósito, não (ver o pointerdown dele).
    if (useMapStore.getState().activeTool === 'path') ctx.showPathPreview(worldPoint, event)
    // A régua também não muda `mode` (pointerdown da ferramenta Medir),
    // então a prévia dela precisa morar aqui: depois deste `return` o
    // arrasto de medição nunca chegava a desenhar. Lê o mapa da store a
    // cada move para o modo de medição trocado na janela valer na hora.
    if (useMapStore.getState().activeTool === 'measure' && ctx.gesto.measureDraftStart) {
      const { map } = useMapStore.getState()
      const end = ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey)
      const result = measureDistance(ctx.gesto.measureDraftStart, end, map.grid, map.gridShape, map.measurementMode, map.scale)
      ctx.measurementIndicatorRenderer.show(ctx.angleIndicatorContainer, ctx.gesto.measureDraftStart, end, result.label)
    }
    return
  }

  // Alt+arrastar com a cópia ainda armada: dentro da folga de clique é
  // Alt+CLIQUE, e nada nasce nem anda (`startPieceDrag`).
  if (!ctx.startAltCloneOnceDragging(event.global)) return

  if (ctx.gesto.mode === 'dragging-token' && ctx.gesto.draggingTokenId) {
    ctx.passoDoArrastoDaFicha(ctx.gesto.draggingTokenId, ctx.toWorldPoint(event.global.x, event.global.y), event)
    ctx.gestoDoRelevo.dizerAQueda(ctx.gesto.draggingTokenId)
    return
  }

  if (ctx.gesto.mode === 'dragging-pin' && ctx.gesto.draggingPinId && ctx.gesto.pinDragOffset) {
    // Pino de viagem: dentro da folga o gesto ainda é o clique que
    // atravessa, e o pino fica onde está.
    if (ctx.gesto.travelPress !== null && !ctx.gesto.travelPress.moved) {
      if (Math.hypot(event.global.x - ctx.gesto.travelPress.x, event.global.y - ctx.gesto.travelPress.y) < TRAVEL_CLICK_SLOP_PX) return
      ctx.gesto.travelPress.moved = true
    }
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    // Sem snap e sem guias de alinhamento, de propósito: o pino nasce
    // ONDE o mestre clica (ver o pointerdown da ferramenta Pino), e mover
    // não pode obedecer a uma regra diferente de criar.
    useMapStore.getState().movePinLive(ctx.gesto.draggingPinId, worldPoint.x + ctx.gesto.pinDragOffset.x, worldPoint.y + ctx.gesto.pinDragOffset.y)
    return
  }

  // PAPEL NO CHÃO: dentro da folga ainda é o toque que abre a ficha; depois
  // dela o papel segue o ponteiro, sem encaixe na grade (como o pino e o
  // "Marcar no mapa": o papel fica onde o mestre solta).
  if (ctx.gesto.mode === 'dragging-papel') {
    ctx.papelGesture.mover(ctx.toWorldPoint(event.global.x, event.global.y), { x: event.global.x, y: event.global.y }, useMapStore.getState().pisoAtivo)
    return
  }
  // TREM: corre pela linha dele, e no mapa só muda ao soltar.
  if (ctx.gesto.mode === 'dragging-trem') {
    ctx.arrastoDoTrem.mover(ctx.toWorldPoint(event.global.x, event.global.y), { x: event.global.x, y: event.global.y })
    return
  }
  if (ctx.gesto.mode === 'dragging-estacao') {
    ctx.arrastoDaEstacao.mover(ctx.toWorldPoint(event.global.x, event.global.y), { x: event.global.x, y: event.global.y })
    return
  }
  // SELO DO DESAFIO: o mesmo do papel — sem encaixe na grade, o selo fica onde o mestre solta, no piso em edição.
  if (ctx.gesto.mode === 'dragging-selo') {
    ctx.seloGesture.mover(ctx.toWorldPoint(event.global.x, event.global.y), { x: event.global.x, y: event.global.y }, useMapStore.getState().pisoAtivo)
    return
  }

  // Pedido 3: TODO arrasto de corpo — objeto, parede, sala, escada,
  // chão, desenho, curva e a seleção de vários — anda pelo deslocamento
  // TOTAL do gesto e encaixa pela caixa do que anda (`moveBodyWithGuides`;
  // o "como anda" de cada um é o `mover` montado no pointerdown). Antes
  // cada modo alinhava um ponto só (a ponta, o centro, `points[0]`), pelo
  // passo somado, com candidatas diferentes e em px de mundo.
  if (
    ctx.gesto.mode === 'dragging-prop' ||
    ctx.gesto.mode === 'dragging-wall-body' ||
    ctx.gesto.mode === 'dragging-region-body' ||
    ctx.gesto.mode === 'dragging-stair-body' ||
    ctx.gesto.mode === 'dragging-floor-body' ||
    ctx.gesto.mode === 'dragging-line-body' ||
    ctx.gesto.mode === 'dragging-curve-body' ||
    ctx.gesto.mode === 'dragging-area-selection'
  ) {
    if (ctx.gesto.bodyGuideDrag !== null) ctx.moveBodyWithGuides(ctx.gesto.bodyGuideDrag, ctx.toWorldPoint(event.global.x, event.global.y), event)
    return
  }

  if (ctx.gesto.mode === 'erasing') {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    ctx.passadaDaBorracha.cortar(worldPoint)
    return
  }

  if (ctx.gesto.mode === 'dragging-curve-point' && ctx.gesto.draggingCurveId !== null) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map } = useMapStore.getState()
    const p = ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey)
    useMapStore.getState().updateCurvePointLive(ctx.gesto.draggingCurveId, ctx.gesto.draggingCurvePointIndex, p.x, p.y)
    return
  }

  if (ctx.gesto.mode === 'dragging-drawing-key-point' && ctx.gesto.draggingKeyPointDrawingId !== null && ctx.gesto.keyPointDragBase !== null) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const alvo = { x: worldPoint.x + ctx.gesto.keyPointGrabOffset.x, y: worldPoint.y + ctx.gesto.keyPointGrabOffset.y }
    const { map } = useMapStore.getState()
    const ponto = ctx.gesto.keyPointDragSnaps ? ctx.pointWithGuides(ctx.applySnap(alvo, map.grid, 'wall', event.altKey), 'wall', event) : alvo
    useMapStore.getState().updateDrawingKeyPointLive(ctx.gesto.keyPointDragBase, ctx.gesto.draggingKeyPointDrawingId, ctx.gesto.draggingKeyPointIndex, ponto.x, ponto.y)
    return
  }

  if (ctx.gesto.mode === 'dragging-wall-point' && ctx.gesto.draggingWallPointId !== null) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map } = useMapStore.getState()
    // Ímã primeiro — mesma prioridade que já vale ao DESENHAR uma parede
    // nova (ver 'drawing-wall' acima), até aqui ausente neste modo
    // (arrastar a ponta de uma parede JÁ desenhada). Era essa ausência
    // que causava "não consigo fechar as paredes externas quando
    // aproximo": sem ímã, só `computeAlignment` (guia de alinhamento)
    // testava X e Y de forma INDEPENDENTE, então um ponto a poucos px de
    // distância num só eixo ficava com folga visível mesmo "colado"
    // visualmente (Dossiê F4, "bug1 canto-aberto"/"não-fecha").
    // `excludeWallId` (selectionHitTest.ts) evita que a própria parede em
    // arrasto (inclusive a OUTRA ponta dela) vire candidata espúria.
    // Ctrl solta o ímã junto com as guias: a ponta anda livre.
    const livre = isFreeMoveModifier(event)
    const magnet = livre ? null : findNearestExistingVertex(ctx.doPisoEmEdicao(map), worldPoint, ctx.vertexMagnetTolerance(), ctx.gesto.draggingWallPointId)
    // Os passos do meio são `...Live` (sem histórico): o gesto inteiro
    // fecha UM Ctrl+Z no pointerup (`pointDragSnapshot`). Até 17/11/2026
    // cada pointermove gravava um passo, e desfazer um arrasto pedia
    // dezenas de Ctrl+Z.
    if (magnet) {
      ctx.showGuides({ guides: [], gaps: [] })
      mostrarQuemChega(ctx, [])
      useMapStore.getState().updateWallPointLive(ctx.gesto.draggingWallPointId, ctx.gesto.draggingWallPointIndex, magnet.x, magnet.y)
      ctx.mostrarPontaPuxada(ctx.gesto.pointDragAnchors, magnet)
      return
    }
    // Sem ímã, a grade e a guia (borda e centro das caixas vizinhas e as
    // pontas das outras paredes, pedido 3, fatia 2) e, por último, o
    // grude de ângulo na outra ponta (`pontoComGrude`).
    const guiada = ctx.pontaComGuiaEGrude(ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), event)
    // Por cima, a parede vizinha a até 1/3 de casa (28/12/2026), como no traço novo. A ponta que mudou de lugar não mostra
    // guia: ela prometeria o alinhamento de antes. Quem cresce até ela é prévia até soltar.
    const oposta = ctx.gesto.pointDragAnchors.at(0)
    const { ate: ponta, vizinhas } = livre || oposta === undefined ? { ate: guiada, vizinhas: [] } : ctx.pontaEncostada(ctx.gesto.draggingWallPointId, oposta, guiada)
    if (ponta !== guiada) ctx.showGuides({ guides: [], gaps: [] })
    mostrarQuemChega(ctx, vizinhas)
    useMapStore.getState().updateWallPointLive(ctx.gesto.draggingWallPointId, ctx.gesto.draggingWallPointIndex, ponta.x, ponta.y)
    ctx.mostrarPontaPuxada(ctx.gesto.pointDragAnchors, ponta)
    return
  }

  if (ctx.gesto.mode === 'dragging-region-point' && ctx.gesto.draggingRegionId !== null) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map } = useMapStore.getState()
    // Grade, guia e o grude de ângulo nos DOIS vizinhos: o vértice vai
    // para o canto reto quando os dois lados dele estão quase retos. As
    // paredes vinculadas seguem no mesmo passo (`updateRegionPoint`).
    const guiado = ctx.pontaComGuiaEGrude(ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), event)
    // Por cima, a parede vizinha a até 1/3 de casa, como na ponta de parede acima; o Ctrl solta.
    const { ate: vertice, vizinhas } = isFreeMoveModifier(event)
      ? { ate: guiado, vizinhas: [] }
      : verticeEncostado(ctx.gesto.draggingRegionId, ctx.gesto.draggingRegionPointIndex, guiado)
    if (vertice !== guiado) ctx.showGuides({ guides: [], gaps: [] })
    mostrarQuemChega(ctx, vizinhas)
    useMapStore.getState().updateRegionPointLive(ctx.gesto.draggingRegionId, ctx.gesto.draggingRegionPointIndex, vertice.x, vertice.y)
    // O lado curvo muda de número de pedaços quando estica, e o canto na mão muda de lugar na lista do contorno.
    const doContorno = useMapStore.getState().map.regions.find((r) => r.id === ctx.gesto.draggingRegionId)?.points ?? []
    if (doContorno.length !== (map.regions.find((r) => r.id === ctx.gesto.draggingRegionId)?.points.length ?? 0)) {
      const agora = doContorno.findIndex((p) => p.x === vertice.x && p.y === vertice.y)
      if (agora >= 0) ctx.gesto.draggingRegionPointIndex = agora
    }
    ctx.mostrarPontaPuxada(ctx.gesto.pointDragAnchors, vertice)
    return
  }

  if (ctx.gesto.mode === 'resizing-room-corner' && ctx.gesto.resizingRoomId !== null && ctx.gesto.resizingCorner !== null) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, resizeRoomCornerLive } = useMapStore.getState()
    const region = map.regions.find((r) => r.id === ctx.gesto.resizingRoomId)
    if (region !== undefined && !isAxisAlignedRect(region.points)) {
      // Girada: o encaixe (a mesma chave e o mesmo Alt da reta) vale no eixo DELA — largura e
      // altura em casas inteiras. O canto na grade do mapa a deixaria em 6,83 x 4,55 casas.
      const passo = ctx.snapLigado('wall', event.altKey) && map.gridShape === 'square' ? map.grid : undefined
      resizeRoomCornerLive(ctx.gesto.resizingRoomId, ctx.gesto.resizingCorner, worldPoint.x, worldPoint.y, passo)
      mostrarQuemChega(ctx, isFreeMoveModifier(event) ? [] : quemChegaAoCanto(ctx.gesto.resizingRoomId, ctx.gesto.resizingCorner))
      return
    }
    const snapped = ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey)
    const canto = isFreeMoveModifier(event) ? snapped : cantoEncostado(ctx.gesto.resizingRoomId, ctx.gesto.resizingCorner, snapped)
    resizeRoomCornerLive(ctx.gesto.resizingRoomId, ctx.gesto.resizingCorner, canto.x, canto.y)
    mostrarQuemChega(ctx, isFreeMoveModifier(event) ? [] : quemChegaAoCanto(ctx.gesto.resizingRoomId, ctx.gesto.resizingCorner))
    return
  }

  // Giro da sala ao vivo, com o ângulo numa etiqueta junto ao ponteiro
  // (o mesmo rótulo de número do arrasto de forma; some no pointerup).
  if (ctx.gesto.mode === 'rotating-room') {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    // A Sala gruda no quarto de volta (0°, 90°, 180°, −90°); o Ctrl solta.
    const giro = ctx.roomRotateGesture.move(worldPoint, event.shiftKey, isFreeMoveModifier(event))
    if (giro) ctx.dimensionLabelRenderer.show(ctx.angleIndicatorContainer, worldPoint, giro.label, ctx.computeViewport())
    return
  }

  // Alça da escada ao vivo: a grade de parede (Alt inverte, como nas
  // outras alças) e o número junto ao ponteiro — comprimento, largura
  // ou volta. O rótulo some no pointerup, no mesmo ponto dos outros.
  if (ctx.gesto.mode === 'resizing-stair') {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, snapTargets } = useMapStore.getState()
    const feedback = ctx.stairHandleGesture.move(worldPoint, event.altKey ? !snapTargets.wall : snapTargets.wall)
    if (feedback) {
      const label = stairHandleLabel(feedback.stair, feedback.handle, map.grid, map.gridShape, map.scale)
      ctx.dimensionLabelRenderer.show(ctx.angleIndicatorContainer, worldPoint, label, ctx.computeViewport())
    }
    return
  }

  // Alça de ponta da porta ao vivo: a ponta anda ao longo da parede, com o
  // encaixe de parede (Alt inverte), como as outras alças.
  if (ctx.gesto.mode === 'resizing-door') {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map } = useMapStore.getState()
    ctx.doorEndGesture.move(worldPoint, ctx.snapLigado('wall', event.altKey) && map.gridShape === 'square' ? map.grid : null)
    return
  }

  // Alça de curvar da cerca ao vivo: a grade de parede (Alt inverte) encaixa
  // de 15 em 15°, e a volta aparece junto ao ponteiro, como na escada.
  if (ctx.gesto.mode === 'curving-fence') {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { snapTargets } = useMapStore.getState()
    const cerca = ctx.cercaCurvaGesture.move(worldPoint, event.altKey ? !snapTargets.wall : snapTargets.wall)
    if (cerca) ctx.dimensionLabelRenderer.show(ctx.angleIndicatorContainer, worldPoint, rotuloDaCurvaDaCerca(cerca), ctx.computeViewport())
    return
  }

  // Alça de curvar da parede ao vivo: Shift faz o arco de círculo, e o quanto ela curva aparece junto ao ponteiro.
  if (ctx.gesto.mode === 'curving-wall') {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    ctx.dimensionLabelRenderer.show(ctx.angleIndicatorContainer, worldPoint, rotuloDaCurva(ctx.paredeCurvaGesture.move(worldPoint, event.shiftKey)), ctx.computeViewport())
    return
  }

  if (ctx.gesto.mode === 'dragging-room-label' && ctx.arrastoDoRotulo.emCurso()) {
    ctx.arrastoDoRotulo.mover(ctx.toWorldPoint(event.global.x, event.global.y))
    return
  }

  if (ctx.gesto.mode === 'painting-floor-blocks' && ctx.gestoDosBlocos.emCurso()) {
    ctx.gestoDosBlocos.mover(ctx.toWorldPoint(event.global.x, event.global.y))
    return
  }

  if (ctx.gesto.mode === 'drawing-floor' && ctx.gesto.floorDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const draft = ctx.floorDraftFromDrag(ctx.gesto.floorDraftStart, worldPoint, event.shiftKey, event.altKey)
    const { map } = useMapStore.getState()
    if (!draft?.piece) {
      ctx.draftGraphics.clear()
      ctx.dimensionLabelRenderer.hide()
      return
    }
    drawFloorDraft(ctx.draftGraphics, draft.piece, map.floorStyle.fillColor)
    ctx.dimensionLabelRenderer.show(
      ctx.angleIndicatorContainer,
      draft.end,
      dimensionLabel(draft.dimension, map.grid, map.gridShape, map.scale),
      ctx.computeViewport(),
    )
    return
  }

  if (ctx.gesto.mode === 'dragging-line-point' && ctx.gesto.draggingLineId !== null) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map } = useMapStore.getState()
    // A ponta da linha encaixa como a da parede: as duas desenham corredor (pedido 3, fatia 2).
    const ponta = ctx.pointWithGuides(ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), 'wall', event)
    useMapStore.getState().updateLinePoint(ctx.gesto.draggingLineId, ctx.gesto.draggingLinePointIndex, ponta.x, ponta.y)
    return
  }

  if (ctx.gesto.mode === 'dragging-light-radius' && ctx.gesto.draggingLightId !== null) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, updateLightRadiusLive } = useMapStore.getState()
    const light = map.lights.find((l) => l.id === ctx.gesto.draggingLightId)
    if (light) {
      const radius = Math.hypot(worldPoint.x - light.x, worldPoint.y - light.y)
      updateLightRadiusLive(ctx.gesto.draggingLightId, radius)
    }
    return
  }

  if (ctx.gesto.mode === 'rotating-light') {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const giro = girarCone(ctx.gesto, worldPoint, event.altKey || event.ctrlKey || event.metaKey, event.shiftKey)
    if (giro !== null) ctx.dimensionLabelRenderer.show(ctx.angleIndicatorContainer, worldPoint, `${giro}°`, ctx.computeViewport())
    return
  }

  // B3 (bug3 "mover e redimensionar") — resize por canto de Drawing
  // rect/ellipse/polygon, Token e Prop. Mesmo padrão *Live (sem
  // histórico) de resizing-room-corner acima. Onda 3, item 17 (Frente
  // B) — `modifiers`: Shift preserva a proporção original, Alt
  // redimensiona a partir do centro (ver `lib/objectTransform.ts`).
  if (ctx.gesto.mode === 'resizing-drawing-corner' && ctx.gesto.resizingDrawingId !== null && ctx.gesto.resizingDrawingCorner !== null) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    useMapStore.getState().resizeDrawingCornerLive(ctx.gesto.resizingDrawingId, ctx.gesto.resizingDrawingCorner, worldPoint.x, worldPoint.y, { shift: event.shiftKey, alt: event.altKey })
    return
  }

  // Onda 3, item 18 (Frente B) — alça de raio do Drawing 'circle'.
  // Mesmo padrão *Live (sem histórico) do resize de canto acima.
  if (ctx.gesto.mode === 'resizing-drawing-radius' && ctx.gesto.resizingDrawingId !== null) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    useMapStore.getState().resizeCircleDrawingRadiusLive(ctx.gesto.resizingDrawingId, worldPoint.x, worldPoint.y)
    return
  }

  if (ctx.gesto.mode === 'resizing-token' && ctx.gesto.resizingTokenId !== null) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map } = useMapStore.getState()
    const token = map.tokens.find((t) => t.id === ctx.gesto.resizingTokenId)
    if (token) {
      const size = resizeTokenSize(token, map.grid, worldPoint.x, worldPoint.y)
      useMapStore.getState().updateTokenLive(ctx.gesto.resizingTokenId, { size })
    }
    return
  }

  // Onda 3, item 17 — `modifiers`, mesma regra do Drawing acima.
  if (ctx.gesto.mode === 'resizing-prop-corner' && ctx.gesto.resizingPropId !== null && ctx.gesto.resizingPropCorner !== null) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    useMapStore.getState().resizePropCornerLive(ctx.gesto.resizingPropId, ctx.gesto.resizingPropCorner, worldPoint.x, worldPoint.y, { shift: event.shiftKey, alt: event.altKey }, ctx.gesto.resizingPropSnapshot ?? undefined)
    return
  }

  // Chip de canto do carimbo ao vivo, com o "%" da ficha junto ao ponteiro (some no pointerup, com os outros rótulos).
  if (ctx.gesto.mode === 'resizing-carimbo') {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const feedback = ctx.carimboAlcaGesture.move(worldPoint)
    if (feedback) ctx.dimensionLabelRenderer.show(ctx.angleIndicatorContainer, worldPoint, feedback.label, ctx.computeViewport())
    return
  }

  // Chip de canto do papel no chão ao vivo, com o "%" do "Tamanho" da ficha junto ao ponteiro.
  if (ctx.gesto.mode === 'resizing-papel') {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const etiqueta = ctx.papelGesture.moverAlca(worldPoint, useMapStore.getState().map.grid)
    if (etiqueta !== null) ctx.dimensionLabelRenderer.show(ctx.angleIndicatorContainer, worldPoint, etiqueta, ctx.computeViewport())
    return
  }
  // Chip de canto do selo do desafio ao vivo, com o "%" do "Tamanho" da ficha junto ao ponteiro.
  // A alça de girar do selo ao vivo, com o ângulo junto ao ponteiro (Shift encaixa de 15 em 15°).
  if (ctx.gesto.mode === 'rotating-selo') {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const etiqueta = ctx.seloGesture.moverGiro(worldPoint, event.shiftKey)
    if (etiqueta !== null) ctx.dimensionLabelRenderer.show(ctx.angleIndicatorContainer, worldPoint, etiqueta, ctx.computeViewport())
    return
  }
  if (ctx.gesto.mode === 'resizing-selo') {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const etiqueta = ctx.seloGesture.moverAlca(worldPoint)
    if (etiqueta !== null) ctx.dimensionLabelRenderer.show(ctx.angleIndicatorContainer, worldPoint, etiqueta, ctx.computeViewport())
    return
  }

  // N3 "ferramenta de seleção de área". Só geometria por pointermove:
  // quem está dentro do retângulo é calculado UMA vez, ao soltar — o
  // gesto precisa ficar liso com mapa grande, e `selectEntitiesInArea`
  // varre todas as entidades do mapa.
  if (ctx.gesto.mode === 'area-marquee-drag' && ctx.gesto.areaMarqueeStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    // Ctrl apertou em cima de uma ficha: dentro da folga ainda é clique
    // (nada desenha), além dela o gesto vira o arrasto da ficha.
    if (ctx.gesto.ctrlTokenPress !== null) {
      if (Math.hypot(event.global.x - ctx.gesto.ctrlTokenPress.pressScreen.x, event.global.y - ctx.gesto.ctrlTokenPress.pressScreen.y) < MARQUEE_DRAG_THRESHOLD_SCREEN_PX) return
      if (ctx.pegarFichaDoApertoComCtrl(ctx.gesto.ctrlTokenPress)) {
        ctx.passoDoArrastoDaFicha(ctx.gesto.ctrlTokenPress.tokenId, worldPoint, event)
        ctx.gesto.ctrlTokenPress = null
        return
      }
      ctx.gesto.ctrlTokenPress = null
    }
    const rect: AreaRect = { x1: ctx.gesto.areaMarqueeStart.x, y1: ctx.gesto.areaMarqueeStart.y, x2: worldPoint.x, y2: worldPoint.y }
    drawSelectionMarquee(ctx.areaMarqueeGraphics, rect)
    // A dica de "e a vista, como move?" só enquanto a pessoa ainda não
    // achou o caminho nesta sessão — ver `panPathLearned`.
    if (ctx.gesto.panPathLearned) ctx.marqueeHint.hide()
    else ctx.marqueeHint.show(rect, ctx.camera.scale)
    return
  }

  if (ctx.gesto.mode === 'drawing-wall' && ctx.gesto.wallDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    if (ctx.tracoCurvo.riscandoAMao()) {
      ctx.tracoCurvo.riscarAMao(worldPoint, event)
      return
    }
    // Ímã primeiro: perto de um vértice já existente, o preview gruda nele
    // direto — ignora grade, guia e o grude de ângulo, pois o vértice já É
    // a posição final desejada. Preview e commit (pointerup acima) usam a
    // MESMA conta (`tracoDaParede`), então o que se vê arrastando é
    // exatamente o que fica ao soltar.
    //
    // GRUDA SOZINHO (17/11/2026): a menos de 5° da reta a ponta vai para
    // ela, o traço fica verde e o rótulo mostra o ângulo inteiro; o Ctrl
    // solta. O grude vem DEPOIS da grade, então numa grade hexagonal (que
    // quase nunca tem vértice a 45° de outro) a ponta sai do hexágono para
    // ficar na reta: a parede reta vale mais que o ponto no vértice.
    const { inicio, fim, vizinhas, guides } = ctx.tracoDaParede(ctx.gesto.wallDraftStart, worldPoint, event)
    drawWallDraft(ctx.draftGraphics, inicio, fim, vizinhas)
    ctx.showDraftGuides(guides, event)
    // O ângulo e o comprimento num rótulo só, do traço que fica (já com
    // grade, guia e grude), e o verde quando ele está reto.
    ctx.mostrarPontaPuxada([inicio], fim)
    return
  }

  if (ctx.gesto.mode === 'drawing-room' && ctx.gesto.roomDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, roomFillColor } = useMapStore.getState()
    // Grade, guia (fatia 4) e, por último, o Shift que trava em quadrado
    // (Onda 2, item 14) — a mesma conta do commit no pointerup.
    const { end, guides } = ctx.shapeDraftEnd(ctx.gesto.roomDraftStart, ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), 'room', event)
    drawRoomDraft(ctx.draftGraphics, ctx.gesto.roomDraftStart, end, roomFillColor, ctx.vizinhasDaForma(rectFromCorners(ctx.gesto.roomDraftStart, end), event))
    ctx.showDraftGuides(guides, event)
    // Onda 2, item 16 (Frente C) — número ao vivo.
    ctx.dimensionLabelRenderer.show(
      ctx.angleIndicatorContainer,
      end,
      dimensionLabel({ tool: 'room', start: ctx.gesto.roomDraftStart, end }, map.grid, map.gridShape, map.scale),
      ctx.computeViewport(),
    )
    return
  }

  if (ctx.gesto.mode === 'drawing-conceal-zone' && ctx.gesto.concealDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map } = useMapStore.getState()
    drawRoomDraft(ctx.draftGraphics, ctx.gesto.concealDraftStart, ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), '#000000')
    return
  }

  if (ctx.gesto.mode === 'painting-reveal-brush') {
    ctx.gestoDoPincelDeRevelar.mover(ctx.toWorldPoint(event.global.x, event.global.y))
    return
  }

  if (ctx.gesto.mode === 'painting-agua') {
    const pontoDaAgua = ctx.toWorldPoint(event.global.x, event.global.y)
    ctx.desenharAnelDoPincel(pontoDaAgua)
    // Shift: o círculo do lago sai redondo. Ctrl: o traço à mão sai reto (pedido de 08/12/2026).
    ctx.gestoDaAgua.mover(pontoDaAgua, { shift: event.shiftKey, ctrl: event.ctrlKey })
    return
  }

  if (ctx.gesto.mode === 'painting-trilhos') {
    // Ctrl: o traço à mão sai reto, como o do rio.
    ctx.gestoDosTrilhos.mover(ctx.toWorldPoint(event.global.x, event.global.y), event.ctrlKey)
    return
  }

  if (ctx.gesto.mode === 'painting-solta') {
    ctx.gestoDasSoltas.mover(ctx.toWorldPoint(event.global.x, event.global.y))
    return
  }

  if (ctx.gesto.mode === 'painting-mancha') {
    ctx.gestoDasManchas.mover(ctx.toWorldPoint(event.global.x, event.global.y))
    return
  }

  if (ctx.gesto.mode === 'painting-bairro') {
    if (ctx.gestoDoBairro.mover(ctx.toWorldPoint(event.global.x, event.global.y))) {
      // Mover e Apagar: o arrasto anda no mapa, como com o Espaço.
      ctx.gesto.mode = 'panning'
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      ctx.updateCursor()
    }
    return
  }

  if (ctx.gesto.mode === 'painting-forma') {
    ctx.desenharAnelDoPincel(ctx.toWorldPoint(event.global.x, event.global.y))
    ctx.porForma.mover(pontosDoMovimento(ctx, event), event)
    return
  }

  if (ctx.gesto.mode === 'painting-relevo') {
    if (ctx.gestoDoRelevo.mover(pontosDoMovimento(ctx, event), event.shiftKey)) {
      ctx.gesto.mode = 'panning'
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      ctx.updateCursor()
    }
    return
  }

  if (ctx.gesto.mode === 'painting-caverna') {
    if (ctx.gestoDaCaverna.mover(pontosDoMovimento(ctx, event), event.shiftKey)) {
      ctx.gesto.mode = 'panning'
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      ctx.updateCursor()
    }
    return
  }

  if (ctx.gesto.mode === 'painting-muro-de-fogo') {
    const pontoDoMuro = ctx.toWorldPoint(event.global.x, event.global.y)
    ctx.gestoDoMuroDeFogo.mover(pontoDoMuro, ctx.applySnap(pontoDoMuro, useMapStore.getState().map.grid, 'prop', event.altKey))
    return
  }

  if (ctx.gesto.mode === 'painting-barranco') {
    ctx.gestoDoBarranco.mover(ctx.toWorldPoint(event.global.x, event.global.y))
    return
  }

  if (ctx.gesto.mode === 'painting-abismo') {
    const pontoDoAbismo = ctx.toWorldPoint(event.global.x, event.global.y)
    // O anel do pincel segue a mão durante o traço (no Contornar não há anel).
    ctx.desenharAnelDoPincel(pontoDoAbismo)
    ctx.gestoDoAbismo.mover(pontoDoAbismo)
    return
  }

  if (ctx.gesto.mode === 'painting-penhasco') {
    ctx.gestoDoPenhasco.mover(ctx.toWorldPoint(event.global.x, event.global.y))
    return
  }

  if (ctx.gesto.mode === 'painting-textura') {
    ctx.gestoDaTextura.mover(ctx.toWorldPoint(event.global.x, event.global.y))
    return
  }

  if (ctx.gesto.mode === 'painting-gas') {
    ctx.gasNoEditor.mover(ctx.toWorldPoint(event.global.x, event.global.y))
    return
  }

  if (ctx.gesto.mode === 'painting-zona') {
    moverPincelDaZona(ctx, ctx.toWorldPoint(event.global.x, event.global.y))
    return
  }

  if (ctx.gesto.mode === 'painting-conjunto') {
    moverPincelDoConjunto(ctx, ctx.toWorldPoint(event.global.x, event.global.y), event.altKey)
    return
  }

  if (ctx.gesto.mode === 'painting-poca') {
    ctx.pocasNoEditor.mover(ctx.toWorldPoint(event.global.x, event.global.y))
    return
  }

  if (ctx.gesto.mode === 'painting-neblina') {
    ctx.gestoDaNeblina.mover(ctx.toWorldPoint(event.global.x, event.global.y))
    return
  }

  if (ctx.gesto.mode === 'painting-carimbo') {
    ctx.gestoDoCarimbo.mover(ctx.toWorldPoint(event.global.x, event.global.y), { x: event.global.x, y: event.global.y })
    return
  }

  if (ctx.gesto.mode === 'drawing-stair' && ctx.gesto.stairDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, stairSizePreset } = useMapStore.getState()
    // Ímã, trava de ângulo, grade e guia — mesma conta do preview de
    // Parede acima e do commit (pointerup), ver `strokeDraftEnd`.
    const { end, guides } = ctx.strokeDraftEnd(ctx.gesto.stairDraftStart, worldPoint, event)
    ctx.showDraftGuides(guides, event)
    // Mesmo stepWidth que o pointerup vai gravar (stairSizePreset) — o
    // preview do arrasto já mostra o tamanho real do preset escolhido.
    // Câmera e resolução iguais às de paintStairs: traço fino igual ao da gravada.
    drawStairDraft(
      ctx.draftGraphics,
      ctx.gesto.stairDraftStart,
      end,
      stairStepWidthForPreset(stairSizePreset, map.grid),
      ctx.camera.scale,
      ctx.app.renderer.resolution,
    )
    // Onda 2, item 16 (Frente C) — número ao vivo.
    ctx.dimensionLabelRenderer.show(
      ctx.angleIndicatorContainer,
      end,
      dimensionLabel({ tool: 'stair', start: ctx.gesto.stairDraftStart, end }, map.grid, map.gridShape, map.scale),
      ctx.computeViewport(),
    )
    return
  }

  if (ctx.gesto.mode === 'drawing-polygon-room' && ctx.gesto.polygonDraftCenter) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, roomFillColor } = useMapStore.getState()
    // O ponto do raio é o primeiro vértice: na reta do centro, a sala fica em pé.
    const { end, guides } = ctx.shapeDraftEnd(ctx.gesto.polygonDraftCenter, ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), null, event)
    const vizinhas = ctx.vizinhasDaForma(pontosDoPoligonoRegular(ctx.gesto.polygonDraftCenter, end, ctx.gesto.polygonDraftSides), event)
    drawRegularPolygonDraft(ctx.draftGraphics, ctx.gesto.polygonDraftCenter, end, ctx.gesto.polygonDraftSides, roomFillColor, vizinhas)
    ctx.showDraftGuides(guides, event)
    // Onda 2, item 16 (Frente C) — número ao vivo.
    ctx.dimensionLabelRenderer.show(
      ctx.angleIndicatorContainer,
      end,
      dimensionLabel(
        { tool: 'polygon-room', center: ctx.gesto.polygonDraftCenter, end, sides: ctx.gesto.polygonDraftSides },
        map.grid,
        map.gridShape,
        map.scale,
      ),
      ctx.computeViewport(),
    )
    return
  }

  if (ctx.gesto.mode === 'drawing-rect' && ctx.gesto.rectDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
    // Grade, guia e o Shift que trava em quadrado (Onda 2, item 14).
    const { end, guides } = ctx.shapeDraftEnd(ctx.gesto.rectDraftStart, ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), 'rect', event)
    drawRectDraft(ctx.draftGraphics, ctx.gesto.rectDraftStart, end, drawColor, drawWidth, drawFilled, drawFillAlpha)
    ctx.showDraftGuides(guides, event)
    // Onda 2, item 16 (Frente C) — número ao vivo.
    ctx.dimensionLabelRenderer.show(
      ctx.angleIndicatorContainer,
      end,
      dimensionLabel({ tool: 'rect', start: ctx.gesto.rectDraftStart, end }, map.grid, map.gridShape, map.scale),
      ctx.computeViewport(),
    )
    return
  }

  if (ctx.gesto.mode === 'drawing-ellipse' && ctx.gesto.ellipseDraftCenter) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
    // Grade, guia no canto da caixa e o Shift que trava em círculo (Onda 2, item 14).
    const { end, guides } = ctx.shapeDraftEnd(ctx.gesto.ellipseDraftCenter, ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), 'ellipse', event)
    drawEllipseDraft(ctx.draftGraphics, ctx.gesto.ellipseDraftCenter, end, drawColor, drawWidth, drawFilled, drawFillAlpha)
    ctx.showDraftGuides(guides, event)
    // Onda 2, item 16 (Frente C) — número ao vivo.
    ctx.dimensionLabelRenderer.show(
      ctx.angleIndicatorContainer,
      end,
      dimensionLabel({ tool: 'ellipse', center: ctx.gesto.ellipseDraftCenter, end }, map.grid, map.gridShape, map.scale),
      ctx.computeViewport(),
    )
    return
  }

  if (ctx.gesto.mode === 'drawing-freehand') {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    ctx.gesto.freehandDraftPoints = [...ctx.gesto.freehandDraftPoints, worldPoint]
    const { drawColor, drawWidth, drawCap, drawTexture } = useMapStore.getState()
    drawFreehandDraft(ctx.draftGraphics, ctx.gesto.freehandDraftPoints, drawColor, drawWidth, drawCap, drawTexture)
    return
  }

  if (ctx.gesto.mode === 'drawing-line' && ctx.gesto.lineDraftStart) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { drawColor, drawWidth, drawDash } = useMapStore.getState()
    // Ímã, grade, guia e grude de ângulo — mesma conta do preview de
    // Parede acima e do commit (pointerup), ver `strokeDraftEnd`.
    const { end, guides } = ctx.strokeDraftEnd(ctx.gesto.lineDraftStart, worldPoint, event)
    // `cap` fica no default 'round' do draft, como sempre foi — quem
    // muda aqui é só o estilo do traço, para o preview já mostrar o
    // pontilhado em vez de prometer uma linha cheia.
    drawLineDraft(ctx.draftGraphics, ctx.gesto.lineDraftStart, end, drawColor, drawWidth, 'round', drawDash)
    ctx.showDraftGuides(guides, event)
    ctx.mostrarPontaPuxada([ctx.gesto.lineDraftStart], end)
    return
  }

  if (ctx.gesto.mode === 'drawing-circle' && ctx.gesto.circleDraftCenter) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, drawColor, drawWidth, drawFilled } = useMapStore.getState()
    // O ponto do raio passa pela guia. Ele nunca teve grade (`null`): a
    // regra da grade não vale para ele, e a guia encaixa com a grade ligada.
    const { end, guides } = ctx.draftPointWithGuides(worldPoint, null, event)
    const radius = Math.hypot(end.x - ctx.gesto.circleDraftCenter.x, end.y - ctx.gesto.circleDraftCenter.y)
    drawCircleDraft(ctx.draftGraphics, ctx.gesto.circleDraftCenter, radius, drawColor, drawWidth, drawFilled)
    ctx.showDraftGuides(guides, event)
    // Onda 2, item 16 (Frente C) — número ao vivo.
    ctx.dimensionLabelRenderer.show(
      ctx.angleIndicatorContainer,
      end,
      dimensionLabel({ tool: 'circle', center: ctx.gesto.circleDraftCenter, end }, map.grid, map.gridShape, map.scale),
      ctx.computeViewport(),
    )
    return
  }

  if (ctx.gesto.mode === 'drawing-light' && ctx.gesto.lightDraftCenter) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const radius = Math.hypot(worldPoint.x - ctx.gesto.lightDraftCenter.x, worldPoint.y - ctx.gesto.lightDraftCenter.y)
    drawLightDraft(ctx.draftGraphics, ctx.gesto.lightDraftCenter, radius)
    return
  }

  if (ctx.gesto.mode === 'drawing-curve') {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    ctx.gesto.curveDraftPoints = [...ctx.gesto.curveDraftPoints, worldPoint]
    const { drawColor, drawWidth, drawDash } = useMapStore.getState()
    drawCurveDraft(ctx.draftGraphics, ctx.gesto.curveDraftPoints, drawColor, drawWidth, 'round', drawDash)
    return
  }

  if (ctx.usaTracadoPontoAPonto(useMapStore.getState().activeTool) && ctx.gesto.regionDraftPoints.length > 0) {
    ctx.mostrarPreviaDoTracado(ctx.toWorldPoint(event.global.x, event.global.y), event)
  }

  if (useMapStore.getState().activeTool === 'polygon' && ctx.gesto.polygonDraftPoints.length > 0) {
    const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
    const { map, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
    const cursor = ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey)
    drawPolygonDraft(ctx.draftGraphics, ctx.gesto.polygonDraftPoints, cursor, drawColor, drawWidth, drawFilled, drawFillAlpha)
  }
}
