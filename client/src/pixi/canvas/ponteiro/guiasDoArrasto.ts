import type { EstadoDoGesto } from '../estadoDoGesto'
import { isFreeMoveModifier } from '../../../lib/alignmentGuides'
import { GRUDA_COMPRIMENTO_MINIMO_TELA_PX, grudarPonto, segmentoReto } from '../../../lib/alinhamento'
import { type AltMeasure, criarMedidorDoAlt, measureBetween, sameAltMeasure } from '../../../lib/altMeasure'
import { type AreaBounds, type AreaSelection, areaSelectionBounds, boundsOfDrawing, boundsOfWall, EMPTY_AREA_SELECTION } from '../../../lib/areaSelection'
import { carriedBy } from '../../../lib/carry'
import { dimensionLabel, formatAngleLabel, lengthAndAngleLabel } from '../../../lib/dimensionText'
import { pieceBounds, shapeCenter } from '../../../lib/floorSdf'
import { guideBoxesForDrag, type GuideBoxesOptions, guideBoxOfProp, guideBoxOfSelection, guideBoxOfStair, type GuidePointKind, guidePointsForDrag, measureBoxOfItems } from '../../../lib/guideBoxes'
import type { HoverTarget } from '../../../lib/hoverHitTest'
import { canInteract } from '../../../lib/itemTransform'
import type { PinosNoToque } from '../../../lib/marcadorDeContinente'
import { ouvirAltDeMedir } from '../../../lib/medirComAlt'
import { hoverNoPiso } from '../../../lib/pisoEmEdicao'
import { subtreeIds } from '../../../lib/roomNesting'
import { selectionHas, selectionToAreaSelection } from '../../../lib/selectionModel'
import { dragBoxWithGuides, dragPointWithGuides, gapEnds, type GapMark, guideModeForDrag, type GuideOverlay, pointBox, sameOverlay, screenPxToWorld, SMART_GUIDE_SCREEN_PX, type SmartGuide } from '../../../lib/smartGuides'
import { passengerIdsOf } from '../../../lib/vehicle'
import { emCimaDosEscolhidos } from '../../../regras/interior/oQueEstaEmCima'
import { pedacosDaEscolha } from '../../../regras/paredeCurva/noMapa'
import { useMapStore } from '../../../stores/mapStore'
import type { MapData } from '../../../types/map'
import { drawTracosRetos, type Traco } from '../../drawAlinhamento'
import type { createAngleIndicatorRenderer } from '../../drawAngleIndicator'
import type { createGuideLabelPool, GuideLabel } from '../../drawGuideLabels'
import { drawAltMeasure, drawSmartGuides } from '../../drawSmartGuides'
import type { SnapTargetKind } from '../../grid'
import { angleDegrees, type Camera, type Point } from '../../world'
import type { BodyGuideDrag, GuideKeys, GuideMover } from '../tiposDoGesto'
import { GUIDE_MOVE_EPSILON } from './folgas'
import type { Application, Container, Graphics } from 'pixi.js'

/**
 * AS GUIAS DO ARRASTO do editor (`PixiCanvas.tsx`, Fase 3 da arrumação): as
 * guias inteligentes e as cotas de vão enquanto algo anda, o medidor do Alt, o
 * começo do arrasto com guia de cada tipo de peça (sala, parede, escada,
 * desenho, objeto, chão, seleção, ponto, ficha), o grude do ponto na reta e a
 * ponta puxada. Saiu do `useEffect` gigante sem mudar o comportamento: as
 * funções são as de antes, criadas uma vez por `criarGuiasDoArrasto`, e o
 * estado que elas leem e trocam (`bodyGuideDrag`, `guidesShown`...) mora no
 * `gesto` (`estadoDoGesto.ts`), que o `ContextoDasGuias` leva. Teste:
 * `PixiCanvas.guias.test.tsx`.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDasGuias {
  /** O estado vivo do gesto (`canvas/estadoDoGesto.ts`): o canvas e os módulos leem e trocam o mesmo objeto. */
  readonly gesto: EstadoDoGesto
  readonly angleIndicatorContainer: Container
  readonly angleIndicatorRenderer: ReturnType<typeof createAngleIndicatorRenderer>
  readonly app: Application
  readonly applySnap: (point: Point, gridSize: number, target: SnapTargetKind, altKey: boolean, tokenCells?: number) => Point
  readonly camera: Camera
  readonly computeViewport: () => { left: number; top: number; right: number; bottom: number; }
  readonly doPisoEmEdicao: (map: MapData) => MapData
  readonly draftGraphics: Graphics
  readonly guideLabels: ReturnType<typeof createGuideLabelPool>
  readonly guidesGraphics: Graphics
  readonly laserPointer: Point | null
  readonly pinosNoToque: (map: MapData) => PinosNoToque | undefined
  readonly tracosRetosGraphics: Graphics
}

export function criarGuiasDoArrasto(ctx: ContextoDasGuias) {
  /**
   * O número de cada vão, na unidade do mapa (a mesma régua da ferramenta
   * Medir, por `dimensionLabel`), no meio da cota.
   */
  const gapLabels = (gaps: readonly GapMark[]): GuideLabel[] => {
    const { map } = useMapStore.getState()
    return gaps.map((gap) => {
      const { start, end } = gapEnds(gap)
      return {
        at: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
        text: dimensionLabel({ tool: 'line', start, end }, map.grid, map.gridShape, map.scale),
      }
    })
  }

  /**
   * Desenha as guias e os vãos só quando eles mudam (ou o zoom muda). Presa
   * no encaixe, a peça recebe dezenas de pointermove com a mesma guia:
   * refazer a cota e o texto a cada um seria trabalho jogado fora.
   */
  const showGuides = (overlay: GuideOverlay): void => {
    if (ctx.camera.scale === ctx.gesto.guidesShownScale && sameOverlay(overlay, ctx.gesto.guidesShown)) return
    drawSmartGuides(ctx.guidesGraphics, overlay, ctx.camera.scale, ctx.app.renderer.resolution)
    ctx.guideLabels.show(gapLabels(overlay.gaps), ctx.camera.scale, ctx.app.renderer.resolution)
    ctx.gesto.guidesShown = overlay
    ctx.gesto.guidesShownScale = ctx.camera.scale
  }

  /** Fim do gesto: a guia e os números somem da tela, e as candidatas dele também. */
  const endGuides = (): void => {
    ctx.gesto.bodyGuideDrag = null
    ctx.gesto.pointGuideBoxes = []
    ctx.gesto.draftGuide = null
    ctx.guidesGraphics.clear()
    ctx.guideLabels.hide()
    ctx.gesto.guidesShown = { guides: [], gaps: [] }
    // A camada acabou de ser limpa: se a medida do Alt estava nela, não está mais.
    ctx.gesto.altMeasureShown = null
  }

  /**
   * ALT SEGURADO MEDE (pedido 3, fatia 5; `lib/altMeasure.ts`). O medidor
   * ouve a janela (`lib/medirComAlt.ts`) e diz quando o Alt é do medir: só
   * depois da janela do toque, que é do endireitar (pedido 5), e nunca com
   * clique, arrasto, rolagem ou outra tecla no meio. A medida nunca muda o
   * mapa e só existe com o canvas parado.
   */
  const medidorDoAlt = criarMedidorDoAlt()

  const hideAltMeasure = (): void => {
    if (ctx.gesto.altMeasureShown === null) return
    ctx.gesto.altMeasureShown = null
    ctx.guidesGraphics.clear()
    ctx.guideLabels.hide()
  }

  /**
   * A peça a medir: o alvo do hover. Dentro da caixa de uma seleção de
   * vários o hover é do grupo e não aponta peça (`hoverGroupPoint`); aí a
   * medida pega a peça que o hover acharia sem o atalho do grupo (o mesmo
   * piso, os mesmos filtros, a mesma ferramenta), como no Figma, que mede
   * a peça dentro da caixa da seleção. Pode ser um item do próprio grupo:
   * quem chama filtra.
   */
  const altMeasureTarget = (): HoverTarget | null => {
    if (ctx.gesto.hoverTarget !== null || ctx.gesto.hoverGroupPoint === null) return ctx.gesto.hoverTarget
    const { map, pisoAtivo, activeTool } = useMapStore.getState()
    // Sem seleção, a cadeia do hover pula as alças e o atalho do grupo e cai direto na peça sob o ponto.
    return hoverNoPiso({ map, selection: null, areaSelection: null, activeTool, worldPoint: ctx.gesto.hoverGroupPoint, cameraScale: ctx.camera.scale, pinos: ctx.pinosNoToque(map) }, pisoAtivo).target
  }

  /**
   * O que medir agora: da caixa da seleção até a da peça sob o mouse
   * (`altMeasureTarget`). `null` = nada a medir. Só olha a store quando o
   * Alt já está medindo: o pointermove de quem não segura o Alt não paga
   * nada disto.
   */
  const altMeasureNow = (): AltMeasure | null => {
    // `laserPointer` é o ponteiro sobre o canvas: fora dele, o alvo do hover é velho.
    if (ctx.gesto.mode !== 'idle' || ctx.laserPointer === null) return null
    const { map, selection } = useMapStore.getState()
    if (selection.length === 0) return null
    const target = altMeasureTarget()
    // Num grupo, o alvo pode ser um item do próprio grupo: medir o grupo até ele mesmo não diz nada.
    if (target === null || selectionHas(selection, target)) return null
    const from = measureBoxOfItems(map, selection)
    const to = measureBoxOfItems(map, [target])
    if (from === null || to === null) return null
    const measure = measureBetween(from, to)
    return measure.gaps.length === 0 ? null : measure
  }

  /**
   * Mostra, troca ou apaga a medida. Chamado pelo medidor (Alt desceu, subiu,
   * foi cancelado, ou a janela do toque acabou com o mouse parado) e pelo
   * pointermove ocioso, depois de achar a peça sob o mouse. `agora` é o
   * relógio do `timeStamp` dos eventos, o mesmo do medidor.
   */
  const refreshAltMeasure = (agora: number): void => {
    const measure = medidorDoAlt.medindo(agora) ? altMeasureNow() : null
    if (measure === null) {
      hideAltMeasure()
      return
    }
    // O mouse parado sobre a mesma peça dá a mesma medida: refazer a cota e o número seria trabalho jogado fora.
    if (ctx.gesto.altMeasureShown !== null && ctx.gesto.altMeasureShownScale === ctx.camera.scale && sameAltMeasure(measure, ctx.gesto.altMeasureShown)) return
    drawAltMeasure(ctx.guidesGraphics, measure, ctx.camera.scale, ctx.app.renderer.resolution)
    ctx.guideLabels.show(gapLabels(measure.gaps), ctx.camera.scale, ctx.app.renderer.resolution)
    ctx.gesto.altMeasureShown = measure
    ctx.gesto.altMeasureShownScale = ctx.camera.scale
  }

  const pararDeOuvirOAlt = ouvirAltDeMedir(window, medidorDoAlt, { ocioso: () => ctx.gesto.mode === 'idle', aoMudar: refreshAltMeasure })

  /**
   * Onde as candidatas são procuradas: o piso em edição, a tela de agora e
   * uma tela de folga para cada lado (no gesto a peça passa um pouco da
   * borda). `moving` (o que anda) e tudo o que está selecionado ficam de
   * fora — decisão (a) de `smartGuides.ts`. Roda DEPOIS do clone do
   * Alt+arrastar, com a seleção já na cópia: a cópia não alinha consigo
   * mesma, e a original, que fica, é vizinha. As candidatas saem UMA vez,
   * no pointerdown; o pointermove não toca no mapa para achá-las.
   */
  const guideSearch = (moving: Partial<AreaSelection>): GuideBoxesOptions => {
    const selecionado = selectionToAreaSelection(useMapStore.getState().selection)
    // `?? []`: o gesto só diz o tipo do que anda; os outros tipos não têm nada.
    const junto = (tipo: keyof AreaSelection): string[] => [...(selecionado[tipo] ?? []), ...(moving[tipo] ?? [])]
    return {
      ...guideReach(),
      exclude: {
        walls: junto('walls'),
        regions: junto('regions'),
        lights: junto('lights'),
        tokens: junto('tokens'),
        props: junto('props'),
        stairs: junto('stairs'),
        drawings: junto('drawings'),
        carimbos: junto('carimbos'),
      },
    }
  }

  /** O piso em edição, a tela de agora e uma tela de folga para cada lado: onde as candidatas são procuradas. */
  const guideReach = (): Pick<GuideBoxesOptions, 'piso' | 'viewport' | 'margin'> => {
    const viewport = ctx.computeViewport()
    return {
      piso: useMapStore.getState().pisoAtivo,
      viewport,
      margin: Math.max(viewport.right - viewport.left, viewport.bottom - viewport.top),
    }
  }

  /**
   * Começa um arrasto de CORPO com guias. `startBounds` é a caixa do que
   * anda como ela se vê no mapa; sem caixa (peça sem desenho) ou sem
   * âncora (peça que não existe), não há o que arrastar.
   */
  const startBodyGuideDrag = (
    pointer: Point,
    startBounds: AreaBounds | null,
    moving: Partial<AreaSelection>,
    gridTarget: SnapTargetKind | null,
    mover: GuideMover,
  ): BodyGuideDrag | null => {
    const startAnchor = mover.anchor()
    if (startBounds === null || startAnchor === null) return null
    const boxes = guideBoxesForDrag(useMapStore.getState().map, guideSearch(moving))
    return { startPointer: pointer, startBounds, startAnchor, boxes, gridTarget, gridOn: 'pointer', mover }
  }

  /**
   * Os dois pontos cujo delta é o deslocamento do gesto, já com a grade.
   * 'pointer': a grade vale para os DOIS ponteiros (o do pointerdown e o de
   * agora), e o delta entre dois pontos da grade é um número inteiro de
   * células, também em hex e triângulo — `applySnap` é de ponto, e aplicado
   * ao delta daria passo errado ali. 'anchor': a grade vale para onde a
   * âncora iria pelo delta cru, e o delta é o que a leva até lá.
   */
  const gesturePoints = (drag: BodyGuideDrag, worldPoint: Point, altKey: boolean): { startPointer: Point; pointer: Point } => {
    const grid = drag.gridTarget
    if (grid === null) return { startPointer: drag.startPointer, pointer: worldPoint }
    const gridSize = useMapStore.getState().map.grid
    if (drag.gridOn === 'anchor') {
      const destino = { x: drag.startAnchor.x + worldPoint.x - drag.startPointer.x, y: drag.startAnchor.y + worldPoint.y - drag.startPointer.y }
      return { startPointer: drag.startAnchor, pointer: ctx.applySnap(destino, gridSize, grid, altKey) }
    }
    return { startPointer: ctx.applySnap(drag.startPointer, gridSize, grid, altKey), pointer: ctx.applySnap(worldPoint, gridSize, grid, altKey) }
  }

  /**
   * Um passo do arrasto de corpo com guias, pelo deslocamento TOTAL do
   * gesto (`gesturePoints`). Quem manda (guia, grade ou nada) é
   * `guideModeForDrag`.
   */
  const moveBodyWithGuides = (drag: BodyGuideDrag, worldPoint: Point, event: GuideKeys): void => {
    const { snapTargets } = useMapStore.getState()
    const grid = drag.gridTarget
    const result = dragBoxWithGuides({
      startBounds: drag.startBounds,
      ...gesturePoints(drag, worldPoint, event.altKey),
      others: drag.boxes,
      tolerance: screenPxToWorld(SMART_GUIDE_SCREEN_PX, ctx.camera.scale),
      mode: guideModeForDrag({ free: isFreeMoveModifier(event), altKey: event.altKey, gridBySetting: grid !== null && snapTargets[grid] }),
    })
    showGuides({ guides: result.guides, gaps: result.gaps })
    const now = drag.mover.anchor()
    // A peça pode sumir no meio do gesto (Ctrl+Z pelo teclado): não há o que mover.
    if (now === null) return
    const dx = drag.startAnchor.x + result.offsetX - now.x
    const dy = drag.startAnchor.y + result.offsetY - now.y
    if (Math.abs(dx) > GUIDE_MOVE_EPSILON || Math.abs(dy) > GUIDE_MOVE_EPSILON) drag.mover.move(dx, dy)
  }

  /** Sala, pelo corpo ou por uma parede dela (fatia 1): anda com as sub-salas, e a caixa é a da subárvore. */
  const startRoomGuideDrag = (regionId: string, pointer: Point): BodyGuideDrag | null => {
    const doPiso = ctx.doPisoEmEdicao(useMapStore.getState().map)
    // Sala com o cadeado, pega pela PAREDE dela (pelo chão, o clique já nem começa o arrasto): nada anda.
    if (doPiso.regions.some((r) => r.id === regionId && !canInteract(r))) return null
    const startBounds = areaSelectionBounds(doPiso, { ...EMPTY_AREA_SELECTION, regions: [...subtreeIds(doPiso.regions, regionId)] })
    return startBodyGuideDrag(pointer, startBounds, { regions: [regionId] }, 'wall', {
      anchor: () => useMapStore.getState().map.regions.find((r) => r.id === regionId)?.points.at(0) ?? null,
      move: (dx, dy) => useMapStore.getState().moveRegionLive(regionId, dx, dy),
    })
  }

  /** Parede solta. A de sala leva a sala inteira (`startRoomGuideDrag`). */
  const startWallGuideDrag = (wallId: string, pointer: Point): BodyGuideDrag | null => {
    const wallNow = () => useMapStore.getState().map.walls.find((w) => w.id === wallId)
    const pedacos = pedacosDaEscolha(useMapStore.getState().map.walls, wallId)
    return startBodyGuideDrag(pointer, pedacos.length === 0 ? null : boundsOfWall(...pedacos), { walls: [wallId] }, 'wall', {
      anchor: () => {
        const atual = wallNow()
        return atual === undefined ? null : { x: atual.x1, y: atual.y1 }
      },
      move: (dx, dy) => useMapStore.getState().moveWallLive(wallId, dx, dy),
    })
  }

  /** Escada: a caixa é a da placa pintada (`guideBoxOfStair`); o lance de comprimento zero, que não se pinta, usa a dos pontos. */
  const startStairGuideDrag = (stairId: string, pointer: Point): BodyGuideDrag | null => {
    const { map } = useMapStore.getState()
    const stair = map.stairs.find((s) => s.id === stairId)
    const startBounds = stair === undefined ? null : guideBoxOfStair(stair) ?? areaSelectionBounds(map, { ...EMPTY_AREA_SELECTION, stairs: [stairId] })
    return startBodyGuideDrag(pointer, startBounds, { stairs: [stairId] }, 'wall', {
      anchor: () => {
        const lance = useMapStore.getState().map.stairs.find((s) => s.id === stairId)?.segments.at(0)
        return lance === undefined ? null : { x: lance.x1, y: lance.y1 }
      },
      move: (dx, dy) => useMapStore.getState().moveStairLive(stairId, dx, dy),
    })
  }

  /**
   * Desenho de qualquer tipo (linha, forma, texto, mão livre, caminho,
   * curva). A âncora é o canto da caixa: anda junto com qualquer tipo, sem
   * um caso por tipo. `moveLive` é o da curva ou o dos outros desenhos.
   */
  const startDrawingGuideDrag = (drawingId: string, pointer: Point, moveLive: (id: string, dx: number, dy: number) => void): BodyGuideDrag | null => {
    const boxNow = (): AreaBounds | null => {
      const drawing = useMapStore.getState().map.drawings.find((d) => d.id === drawingId)
      if (drawing === undefined) return null
      const box = boundsOfDrawing(drawing)
      // Mão livre sem ponto dá caixa infinita: não há o que alinhar nem o que mover.
      return [box.minX, box.minY, box.maxX, box.maxY].every(Number.isFinite) ? box : null
    }
    return startBodyGuideDrag(pointer, boxNow(), { drawings: [drawingId] }, 'wall', {
      anchor: () => {
        const box = boxNow()
        return box === null ? null : { x: box.minX, y: box.minY }
      },
      move: (dx, dy) => moveLive(drawingId, dx, dy),
    })
  }

  /**
   * Objeto: a caixa é a do desenho girado (`guideBoxOfProp`). Sem grade, o
   * ponto pego continua sob o cursor; com ela, o CENTRO (a âncora) cai no
   * vértice, como sempre caiu (decisão c de `smartGuides.ts`: a grade manda).
   * `juntos`: os objetos que andam o mesmo tanto (o que está em cima da mesa, 22/12/2026, item 15); a seleção mostrada
   * segue sendo só a do objeto pego.
   */
  const startPropGuideDrag = (propId: string, pointer: Point, juntos: readonly string[] = []): BodyGuideDrag | null => {
    const propNow = () => useMapStore.getState().map.props.find((p) => p.id === propId)
    const prop = propNow()
    const drag = startBodyGuideDrag(pointer, prop === undefined ? null : guideBoxOfProp(prop), { props: [propId, ...juntos] }, 'prop', {
      anchor: () => {
        const atual = propNow()
        return atual === undefined ? null : { x: atual.x, y: atual.y }
      },
      move: (dx, dy) => {
        const atual = propNow()
        if (atual === undefined) return
        useMapStore.getState().movePropLive(propId, atual.x + dx, atual.y + dy)
        for (const id of juntos) {
          const junto = useMapStore.getState().map.props.find((p) => p.id === id)
          if (junto !== undefined) useMapStore.getState().movePropLive(id, junto.x + dx, junto.y + dy)
        }
      },
    })
    return drag === null ? null : { ...drag, gridOn: 'anchor' }
  }

  /**
   * Peça de chão. A de blocos anda em célula inteira (`moveBlocos`): ali a
   * guia de poucos px mentiria sobre onde a peça para, então ela não tem
   * guia — mas o deslocamento é o total do gesto, e meia célula de arrasto
   * move uma (o passo somado, de pouco em pouco, nunca chegava a mover).
   */
  const startFloorGuideDrag = (pieceId: string, pointer: Point): BodyGuideDrag | null => {
    const pieceNow = () => useMapStore.getState().map.floor.find((p) => p.id === pieceId)
    const piece = pieceNow()
    const drag = startBodyGuideDrag(pointer, piece === undefined ? null : pieceBounds(piece), {}, 'wall', {
      anchor: () => {
        const atual = pieceNow()
        return atual === undefined ? null : shapeCenter(atual.shape)
      },
      move: (dx, dy) => useMapStore.getState().moveFloorPieceLive(pieceId, dx, dy),
    })
    return drag !== null && piece !== undefined && piece.shape.kind === 'blocos' ? { ...drag, boxes: [] } : drag
  }

  /**
   * Seleção de vários (laço, Shift+clique ou grupo): a caixa é a união do
   * que anda, medida como as vizinhas (`guideBoxOfSelection`: sem o item
   * travado, com o objeto girado e a placa da escada). `moveSelectionLive`
   * move tudo pelo mesmo passo, e a âncora é o passo já dado — não há uma
   * peça só para ler. Este arrasto nunca teve grade. O que está em cima
   * dos móveis escolhidos vai junto, decidido aqui, uma vez: a cada passo, a
   * mesa pegaria o prato da mesa por cima da qual ela passa.
   */
  const startSelectionGuideDrag = (pointer: Point): BodyGuideDrag | null => {
    const { map, selection, pisoAtivo } = useMapStore.getState()
    const box = guideBoxOfSelection(map, selectionToAreaSelection(selection), pisoAtivo)
    const juntos = emCimaDosEscolhidos(map, selectionToAreaSelection(selection).props)
    let andou: Point = { x: 0, y: 0 }
    const drag = startBodyGuideDrag(pointer, box ?? pointBox(pointer), { props: [...juntos] }, null, {
      anchor: () => andou,
      move: (dx, dy) => {
        // O total andado vai junto: a peça de chão de blocos acompanha o conjunto em célula inteira. O mapa do começo, para o
        // ramal seguir o trilho: quem estava ligado nele antes do gesto, e não quem ele encontra no caminho.
        const depois = { x: andou.x + dx, y: andou.y + dy }
        useMapStore.getState().moveSelectionLive(dx, dy, { antes: andou, depois, doComeco: map }, juntos)
        andou = depois
      },
    })
    // Sem caixa (só fichas e luzes, que não são guia de ninguém): a seleção
    // anda pelo gesto, sem candidata e sem guia.
    return drag !== null && box === null ? { ...drag, boxes: [] } : drag
  }

  /**
   * Candidatas de um arrasto de PONTO (ponta de parede ou de linha,
   * vértice de sala): as caixas das peças e os pontos soltos que elas não
   * cobrem. Mesmas exclusões do arrasto de corpo.
   *
   * É aqui que todo arrasto de ponta começa: cada um é um passo próprio do Ctrl+Z, mesmo o segundo na mesma ponta
   * (`updateLinePoint` junta os movimentos seguidos).
   */
  const startPointGuides = (moving: Partial<AreaSelection>, points: GuidePointKind): AreaBounds[] => {
    const { map, encerrarEdicaoContinua } = useMapStore.getState()
    encerrarEdicaoContinua()
    const search = guideSearch(moving)
    return [...guideBoxesForDrag(map, search), ...guidePointsForDrag(map, points, search)]
  }

  /**
   * Ficha: só o centro das outras fichas (é peça de jogo, não de planta).
   * Quem anda junto — a bordo do veículo, ou levada por ela — não é guia.
   */
  const startTokenGuides = (tokenId: string): void => {
    const { map } = useMapStore.getState()
    const junto = [tokenId, ...passengerIdsOf(map, tokenId), ...carriedBy(map, tokenId).map((t) => t.id)]
    ctx.gesto.pointGuideBoxes = guidePointsForDrag(map, 'token-centers', guideSearch({ tokens: junto }))
  }

  /** Um passo do arrasto de ponto: `point` já vem com a grade do gesto, e `gridTarget` diz qual grade ela é. */
  const pointWithGuides = (point: Point, gridTarget: SnapTargetKind, event: GuideKeys): Point => {
    const result = dragPointWithGuides({
      point,
      others: ctx.gesto.pointGuideBoxes,
      tolerance: screenPxToWorld(SMART_GUIDE_SCREEN_PX, ctx.camera.scale),
      mode: guideModeForDrag({ free: isFreeMoveModifier(event), altKey: event.altKey, gridBySetting: useMapStore.getState().snapTargets[gridTarget] }),
    })
    // Ponto não mede vão (fatia 3 é do arrasto de corpo): só a guia.
    showGuides({ guides: result.guides, gaps: [] })
    return result.point
  }

  /** O menor traço, em px de mundo, que o grude de ângulo aceita (`GRUDA_COMPRIMENTO_MINIMO_TELA_PX` pelo zoom de agora). */
  const comprimentoMinimoDoGrude = (): number => screenPxToWorld(GRUDA_COMPRIMENTO_MINIMO_TELA_PX, ctx.camera.scale)

  /**
   * GRUDA SOZINHO (17/11/2026, `lib/alinhamento.ts`): o último passo de toda
   * ponta puxada — ao desenhar Parede, Linha e Escada, ao arrastar a ponta
   * de uma parede e o vértice de uma sala. `guiado` é o ponto que a grade e
   * a guia magenta já deixaram; `ancoras`, de onde o traço sai.
   *
   * QUEM MANDA, do mais forte ao mais fraco: (a) ímã de ponta — quem chama
   * nem chega aqui, a ponta já caiu exata na de outra parede; (b) Ctrl —
   * solta a guia e este grude, só a grade do gesto fica; (c) grade e (d)
   * guia magenta, que escolhem o ponto ANTES; (e) este grude, por último: a
   * menos de 5° da reta ele põe a ponta NA reta. A guia que deixou de ser
   * exata some e a que continua exata fica — a guia escolhe onde na reta,
   * o grude garante que é reta, e os dois não disputam a ponta.
   */
  const pontoComGrude = (guiado: { point: Point; guides: SmartGuide[] }, ancoras: readonly Point[], candidatas: readonly AreaBounds[], event: GuideKeys): { point: Point; guides: SmartGuide[] } => {
    if (isFreeMoveModifier(event) || ancoras.length === 0) return guiado
    const grude = grudarPonto(guiado.point, ancoras, comprimentoMinimoDoGrude())
    if (!grude.grudou) return guiado
    const exatas = dragPointWithGuides({ point: grude.ponto, others: candidatas, tolerance: screenPxToWorld(SMART_GUIDE_SCREEN_PX, ctx.camera.scale), mode: 'gridExact' })
    return { point: grude.ponto, guides: exatas.guides }
  }

  /** Um passo do arrasto de ponta ou de vértice: grade (já em `point`), guia e, por último, o grude de ângulo nas âncoras do gesto. */
  const pontaComGuiaEGrude = (point: Point, event: GuideKeys): Point => {
    const guiado = dragPointWithGuides({
      point,
      others: ctx.gesto.pointGuideBoxes,
      tolerance: screenPxToWorld(SMART_GUIDE_SCREEN_PX, ctx.camera.scale),
      mode: guideModeForDrag({ free: isFreeMoveModifier(event), altKey: event.altKey, gridBySetting: useMapStore.getState().snapTargets.wall }),
    })
    const final = pontoComGrude(guiado, ctx.gesto.pointDragAnchors, ctx.gesto.pointGuideBoxes, event)
    showGuides({ guides: final.guides, gaps: [] })
    return final.point
  }

  /** O rótulo do traço perto da ponta: o ângulo e o comprimento, "90° · 4,2 m". Reto, o ângulo sai inteiro; torto, com uma casa. */
  const strokeLabel = (start: Point, end: Point): string => {
    const { map } = useMapStore.getState()
    const length = dimensionLabel({ tool: 'line', start, end }, map.grid, map.gridShape, map.scale)
    return lengthAndAngleLabel(length, formatAngleLabel(angleDegrees(start, end), segmentoReto(start, end)))
  }

  /** O verde por cima dos traços que estão retos (e têm tamanho para o ângulo valer); os tortos ficam sem. */
  const mostrarTracosRetos = (tracos: readonly Traco[]): void => {
    const minimo = comprimentoMinimoDoGrude()
    drawTracosRetos(
      ctx.tracosRetosGraphics,
      tracos.filter(([de, ate]) => Math.hypot(ate.x - de.x, ate.y - de.y) >= minimo && segmentoReto(de, ate)),
      ctx.camera.scale,
    )
  }

  /**
   * O que o mestre vê enquanto puxa uma ponta (ou um vértice): o rótulo
   * "90° · 4,2 m" de cada traço que sai dela e o verde nos que estão retos.
   * No vértice de sala são dois traços, e os dois números vão no MESMO
   * rótulo — dois textos perto do cursor se sobrepõem.
   */
  const mostrarPontaPuxada = (ancoras: readonly Point[], ponta: Point): void => {
    if (ancoras.length === 0) return
    mostrarTracosRetos(ancoras.map((ancora): Traco => [ancora, ponta]))
    const rotulo = ancoras.map((ancora) => strokeLabel(ancora, ponta)).join('  |  ')
    ctx.angleIndicatorRenderer.show(ctx.angleIndicatorContainer, ancoras[0], ponta, rotulo, ctx.computeViewport())
  }

  /** O rótulo do traço e o verde saem juntos: os dois vivem só enquanto o botão está apertado. */
  const esconderPontaPuxada = (): void => {
    ctx.angleIndicatorRenderer.hide()
    ctx.tracosRetosGraphics.clear()
  }

  /** As paredes que crescem até a ponta, o vértice ou o canto puxado assentam, antes do passo do Ctrl+Z do gesto. */
  const assentarQuemChega = (): void => {
    if (ctx.gesto.pontasQueChegam.length === 0) return
    for (const { id, ponta, ate } of ctx.gesto.pontasQueChegam) useMapStore.getState().updateWallPointLive(id, ponta, ate.x, ate.y)
    ctx.gesto.pontasQueChegam = []
    ctx.draftGraphics.clear()
  }

  /**
   * Fim do arrasto de ponta de parede ou de vértice de sala, no pointerup e
   * no pointerupoutside (o mouse pode sair do canvas no meio do gesto): os
   * passos `...Live` do meio viram UM Ctrl+Z. Sem snapshot quando o gesto
   * começou criando o vértice — o `insertRegionPoint` já é o passo. Não
   * olha o `mode`: o snapshot só existe entre o pointerdown e este fim, e
   * mudança `...Live` sem passo de desfazer é pior que um passo a mais
   * (`commitDragHistory` não grava nada quando o mapa não mudou). As
   * paredes que crescem até a ponta puxada entram no mesmo passo.
   */
  const fecharArrastoDePonta = (): void => {
    assentarQuemChega()
    if (ctx.gesto.pointDragSnapshot !== null) useMapStore.getState().commitDragHistory(ctx.gesto.pointDragSnapshot)
    ctx.gesto.pointDragSnapshot = null
    ctx.gesto.pointDragAnchors = []
  }

  return { showGuides, endGuides, hideAltMeasure, refreshAltMeasure, pararDeOuvirOAlt, guideReach, moveBodyWithGuides, startRoomGuideDrag, startWallGuideDrag, startStairGuideDrag, startDrawingGuideDrag, startPropGuideDrag, startFloorGuideDrag, startSelectionGuideDrag, startPointGuides, startTokenGuides, pointWithGuides, pontoComGrude, pontaComGuiaEGrude, strokeLabel, mostrarPontaPuxada, esconderPontaPuxada, assentarQuemChega, fecharArrastoDePonta }
}
