import type { EstadoDoGesto } from '../estadoDoGesto'
import { cancelarPincelDaZona, rascunharZona } from './pincelDaZona'
import { pontosMinimos } from '../../../lib/agua/dados'
import type { AreaBounds } from '../../../lib/areaSelection'
import { pecaNaCamada } from '../../../lib/camadasDoChao'
import { isFreeMoveModifier } from '../../../lib/alignmentGuides'
import type { DimensionDraft } from '../../../lib/dimensionText'
import { limiteDoEncosto, type PontaQueCresce } from '../../../lib/encostarParede'
import { buildFreeRoomFromPoints, buildFreeWallsFromPoints, buildPathDrawing, buildPolygonDrawing, buildRegionFromPoints, isValidFreeRoomDraft, isValidFreeWallDraft, isValidPathDraft, isValidPolygonDraft, normalizeDraftPolygonPoints } from '../../../lib/drawingFactory'
import { pontosDoCorredor } from '../../../lib/floorSdf'
import { buildCorridorShape, buildFloorPiece, buildFloorShapeFromDrag, buildFormaLivre, clampFloorPolygonSides, type FloorShapeKind, isFloorDragShape, minimoDePontos } from '../../../lib/floorTool'
import { constrainDraft } from '../../../lib/shapeConstraint'
import { dragPointWithGuides, type GuideMode, type GuideOverlay, pointBox, screenPxToWorld, SMART_GUIDE_SCREEN_PX, type SmartGuide } from '../../../lib/smartGuides'
import { buildCaminhoShape, comTerreno, PASSO_DO_TRACO_EM_CASAS } from '../../../lib/terrenoDoChao'
import { tracadoDaSalaLivre } from '../../../lib/tracadoDaSalaLivre'
import { useFerramentaDaAgua } from '../../../stores/ferramentaDaAgua'
import { ehObjetoTracado } from '../../../lib/mobilia/fio'
import { formaDoTracado } from '../../../stores/ferramentaDoMuroDeFogo'
import { useMapStore } from '../../../stores/mapStore'
import { useTerrenoStore } from '../../../stores/terrenoStore'
import { useToastStore } from '../../../stores/toastStore'
import type { FloorShape, Region, Wall } from '../../../types/map'
import type { DrawingTool } from '../../../types/tools'
import type { criarGestoDoAbismo } from '../../abismoNoEditor'
import type { criarGestoDaAgua } from '../../aguaNoEditor'
import type { GestoDosTrilhos } from '../../trilhosNoEditor'
import type { GestoDoBairroNoEditor } from '../../bairroNoEditor'
import { PONTOS_DO_POLIGONO } from '../../../regras/formaDoTraco/formaDoTraco'
import type { GestoDaCavernaNoEditor } from '../../cavernaNoEditor'
import type { GestoDasManchas } from '../../manchas/gestoDasManchas'
import type { GestoDasSoltas } from '../../soltas/gestoDasSoltas'
import type { GestoDoRelevoNoEditor } from '../../relevoNoEditor'
import { desbotarNoCaminho } from '../../bairro/riscos'
import type { criarGestoDoBarranco } from '../../barrancoNoEditor'
import type { TracoCurvo } from './tracoCurvo'
import type { PorForma } from './porForma'
import type { criarGestoDosBlocos } from '../../blocosNoEditor'
import type { criarGestoDoCarimbo } from '../../carimboNoEditor'
import type { createAngleIndicatorRenderer } from '../../drawAngleIndicator'
import type { createDimensionLabelRenderer } from '../../drawDimensionLabel'
import { drawPathDraft, drawRegionDraft } from '../../drawDraft'
import { drawFloorDraft } from '../../drawFloor'
import type { createMeasurementIndicatorRenderer } from '../../drawMeasurementIndicator'
import type { SnapTargetKind } from '../../grid'
import type { criarGestoDoMuroDeFogo } from '../../muroDeFogoNoEditor'
import type { criarGestoDaNeblina } from '../../neblinaNoEditor'
import type { PocasNoEditor } from '../../pocaNoEditor'
import type { GasNoEditor } from '../../gasNoEditor'
import type { criarGestoDaTextura, criarGestoDoPenhasco, criarGestoDoPincelDeRevelar } from '../../pinceisNoEditor'
import type { Camera, Point } from '../../world'
import type { DraftEnd, GuideKeys, NameEditorState } from '../tiposDoGesto'
import type { Container, Graphics } from 'pixi.js'
import type { RefObject } from 'react'

/**
 * OS RASCUNHOS DO TRAÇADO do editor (`PixiCanvas.tsx`, Fase 3 da arrumação):
 * limpar os rascunhos, o chão e o corredor arrastados, o caminho ponto a ponto,
 * o fechamento da Região, da parede livre, da Sala livre, do polígono e do
 * caminho, a prévia do traçado e a explicação do traçado curto. Saiu do
 * `useEffect` gigante sem mudar o comportamento: as funções são as de antes,
 * criadas uma vez por `criarRascunhosDoTracado`, e os pontos de cada rascunho
 * moram no `gesto` (`estadoDoGesto.ts`), que o `ContextoDosRascunhos` leva. Teste:
 * os `PixiCanvas.*.test.tsx` que desenham (guias, movimento, penhasco,
 * texturas) e `PixiCanvas.soltarFora.test.tsx`.
 */

// Largura padrão do corredor de chão, como fração do grid: meia célula lê
// como passagem sem engolir a sala ao lado, e escala com grids diferentes.
const FLOOR_CORRIDOR_WIDTH_RATIO = 0.5

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDosRascunhos {
  readonly addRoomWithNesting: (draft: { region: Region; walls: Wall[]; }, vizinhas?: readonly PontaQueCresce[]) => void
  readonly anelDoPincelGraphics: Graphics
  readonly angleIndicatorContainer: Container
  readonly angleIndicatorRenderer: ReturnType<typeof createAngleIndicatorRenderer>
  readonly applySnap: (point: Point, gridSize: number, target: SnapTargetKind, altKey: boolean, tokenCells?: number) => Point
  readonly camera: Camera
  /** O estado vivo do gesto (`canvas/estadoDoGesto.ts`): o canvas e os módulos leem e trocam o mesmo objeto. */
  readonly gesto: EstadoDoGesto
  readonly computeViewport: () => { left: number; top: number; right: number; bottom: number; }
  readonly dimensionLabelRenderer: ReturnType<typeof createDimensionLabelRenderer>
  readonly draftGraphics: Graphics
  readonly draftGuideMode: (event: GuideKeys, gridTarget: "wall" | null) => GuideMode
  readonly drawingGuideBoxes: () => AreaBounds[]
  readonly endGuides: () => void
  readonly esconderPontaPuxada: () => void
  readonly gestoDaAgua: ReturnType<typeof criarGestoDaAgua>
  readonly gestoDosTrilhos: GestoDosTrilhos
  readonly gestoDoBairro: GestoDoBairroNoEditor
  readonly gestoDaCaverna: GestoDaCavernaNoEditor
  readonly gestoDasSoltas: GestoDasSoltas
  readonly gestoDasManchas: GestoDasManchas
  readonly gestoDoRelevo: GestoDoRelevoNoEditor
  readonly gestoDaNeblina: ReturnType<typeof criarGestoDaNeblina>
  readonly pocasNoEditor: PocasNoEditor
  readonly gasNoEditor: GasNoEditor
  readonly gestoDaTextura: ReturnType<typeof criarGestoDaTextura>
  readonly gestoDoAbismo: ReturnType<typeof criarGestoDoAbismo>
  readonly gestoDoBarranco: ReturnType<typeof criarGestoDoBarranco>
  readonly gestoDoCarimbo: ReturnType<typeof criarGestoDoCarimbo>
  readonly gestoDoMuroDeFogo: ReturnType<typeof criarGestoDoMuroDeFogo>
  readonly gestoDoPenhasco: ReturnType<typeof criarGestoDoPenhasco>
  readonly gestoDoPincelDeRevelar: ReturnType<typeof criarGestoDoPincelDeRevelar>
  readonly gestoDosBlocos: ReturnType<typeof criarGestoDosBlocos>
  readonly hoverGraphics: Graphics
  readonly measurementIndicatorRenderer: ReturnType<typeof createMeasurementIndicatorRenderer>
  readonly mostrarPontaPuxada: (ancoras: readonly Point[], ponta: Point) => void
  readonly onRoomCreatedRef: RefObject<((regionId: string) => void) | undefined>
  readonly porForma: Pick<PorForma, 'cancelar' | 'quantosCantos' | 'pega' | 'fechar'>
  readonly openNameEditor: (next: NameEditorState) => void
  readonly pontasDaLinhaLivre: (pontos: Point[], soltos: readonly Point[]) => Point[]
  readonly pontoComGrude: (guiado: { point: Point; guides: SmartGuide[]; }, ancoras: readonly Point[], candidatas: readonly AreaBounds[], event: GuideKeys) => { point: Point; guides: SmartGuide[]; }
  readonly showGuides: (overlay: GuideOverlay) => void
  readonly strokeLabel: (start: Point, end: Point) => string
  readonly tokenDragDistanceRenderer: ReturnType<typeof createMeasurementIndicatorRenderer>
  readonly tracoCurvo: Pick<TracoCurvo, 'cancelar'>
  readonly usaTracadoPontoAPonto: (tool: DrawingTool) => boolean
  readonly vertexMagnetTolerance: () => number
  readonly vizinhasDoContorno: (pontos: readonly Point[], fechado: boolean, cliques: readonly Point[], soltos: readonly Point[]) => PontaQueCresce[]
}

export function criarRascunhosDoTracado(ctx: ContextoDosRascunhos) {
  const clearDrafts = () => {
    ctx.gesto.wallDraftStart = null
    ctx.tracoCurvo.cancelar()
    ctx.gesto.regionDraftPoints = []
    ctx.gesto.regionDraftStart = null
    ctx.gesto.regionDraftRawStart = null
    ctx.gesto.regionDraftSoltos = []
    ctx.gesto.freehandDraftPoints = []
    ctx.gesto.lineDraftStart = null
    ctx.gesto.circleDraftCenter = null
    ctx.gesto.rectDraftStart = null
    ctx.gesto.ellipseDraftCenter = null
    ctx.gesto.polygonDraftPoints = []
    ctx.gesto.pathDraftPoints = []
    ctx.gesto.lightDraftCenter = null
    ctx.gesto.lightDraftRawStart = null
    ctx.gesto.curveDraftPoints = []
    ctx.gesto.roomDraftStart = null
    ctx.gesto.concealDraftStart = null
    ctx.gesto.concealDraftRawStart = null
    ctx.gestoDoPincelDeRevelar.descartar()
    // Penhasco: Esc ou troca de ferramenta com o botão ainda apertado
    // encerra o GESTO, não só o rascunho. Sem isso o próximo movimento
    // recomeçava o risco e o soltar o gravava no mapa (com passo no
    // desfazer) depois de cancelado, ou já com outra ferramenta na mão.
    ctx.gestoDoPenhasco.descartar()
    if (ctx.gesto.mode === 'painting-penhasco') ctx.gesto.mode = 'idle'
    // Barranco: idem — o traço da área cancelado não vira passo, e o risco cancelado não entra.
    ctx.gestoDoBarranco.cancelar()
    if (ctx.gesto.mode === 'painting-barranco') ctx.gesto.mode = 'idle'
    // Abismo: idem — a boca cancelada não nasce; sem traço, solta o escolhido.
    ctx.gestoDoAbismo.cancelar()
    if (ctx.gesto.mode === 'painting-abismo') ctx.gesto.mode = 'idle'
    // Água: idem — o traço cancelado não vira água.
    ctx.gestoDaAgua.cancelar()
    if (ctx.gesto.mode === 'painting-agua') ctx.gesto.mode = 'idle'
    // Trilhos: idem.
    ctx.gestoDosTrilhos.cancelar()
    if (ctx.gesto.mode === 'painting-trilhos') ctx.gesto.mode = 'idle'
    ctx.gestoDoBairro.cancelar()
    if (ctx.gesto.mode === 'painting-bairro') ctx.gesto.mode = 'idle'
    ctx.gestoDasSoltas.cancelar()
    if (ctx.gesto.mode === 'painting-solta') ctx.gesto.mode = 'idle'
    ctx.gestoDasManchas.cancelar()
    if (ctx.gesto.mode === 'painting-mancha') ctx.gesto.mode = 'idle'
    ctx.gestoDaCaverna.cancelar()
    if (ctx.gesto.mode === 'painting-caverna') ctx.gesto.mode = 'idle'
    ctx.gestoDoRelevo.cancelar()
    if (ctx.gesto.mode === 'painting-relevo') ctx.gesto.mode = 'idle'
    ctx.porForma.cancelar()
    if (ctx.gesto.mode === 'painting-forma') ctx.gesto.mode = 'idle'
    // Muro de fogo: idem — o traço cancelado não vira muro.
    ctx.gestoDoMuroDeFogo.cancelar()
    if (ctx.gesto.mode === 'painting-muro-de-fogo') ctx.gesto.mode = 'idle'
    // Texturas: idem — a pincelada cancelada não vira passo no mapa.
    ctx.gestoDaTextura.descartar()
    if (ctx.gesto.mode === 'painting-textura') ctx.gesto.mode = 'idle'
    // Neblina: idem.
    ctx.gestoDaNeblina.cancelar()
    ctx.pocasNoEditor.cancelar()
    ctx.gasNoEditor.cancelar()
    // Zona: idem.
    cancelarPincelDaZona(ctx)
    if (ctx.gesto.mode === 'painting-neblina') ctx.gesto.mode = 'idle'
    // Carimbos: idem — o spray (ou a borracha) cancelado não vira passo no mapa.
    ctx.gestoDoCarimbo.descartar()
    if (ctx.gesto.mode === 'painting-carimbo') ctx.gesto.mode = 'idle'
    ctx.anelDoPincelGraphics.clear()
    ctx.gesto.polygonDraftCenter = null
    ctx.gesto.stairDraftStart = null
    ctx.gesto.measureDraftStart = null
    ctx.gesto.floorDraftStart = null
    ctx.gesto.corridorDraftPoints = []
    ctx.gestoDosBlocos.descartar()
    ctx.draftGraphics.clear()
    ctx.esconderPontaPuxada()
    ctx.measurementIndicatorRenderer.hide()
    ctx.tokenDragDistanceRenderer.hide()
    ctx.gesto.tokenDragOrigin = null
    ctx.gesto.tokenDragParadas = []
    ctx.gesto.tokenDragLastShown = null
    ctx.dimensionLabelRenderer.hide()
    ctx.hoverGraphics.clear()
    ctx.gesto.hoverTarget = null
    ctx.gesto.hoverGroupPoint = null
    // Rascunho cancelado (Esc, troca de ferramenta) no meio do arrasto: a
    // guia do desenho some junto, sem esperar o botão subir. Só com desenho
    // em curso: no meio de um arrasto de peça a guia é dele. O Caminho,
    // feito de cliques soltos, tem a guia própria entre um clique e outro.
    const comGuiaDeDesenho = ctx.gesto.draftGuide !== null || ctx.gesto.pathGuide !== null
    ctx.gesto.pathGuide = null
    if (comGuiaDeDesenho) ctx.endGuides()
    // Água: o rascunho limpo acima levava junto o contorno da escolhida (e as bolinhas); a ferramenta Água o põe de volta.
    ctx.gestoDaAgua.redesenhar()
    ctx.gestoDosTrilhos.redesenhar()
    ctx.gestoDoBairro.redesenhar()
    ctx.gestoDaCaverna.redesenhar()
    ctx.gestoDoRelevo.redesenhar()
    // Zona: com o pincel na mão, as salas e as ruas da zona escolhida voltam a aparecer.
    if (useMapStore.getState().activeTool === 'zona') rascunharZona(ctx)
  }

  /**
   * Peça-rascunho do arrasto da ferramenta Chão, com o MESMO snap/Shift do
   * preview e do commit (Shift = quadrado/círculo, igual Retângulo/Elipse).
   * `piece: null` = arrasto ainda pequeno demais para virar peça.
   */
  const floorDraftFromDrag = (start: Point, rawEnd: Point, shiftKey: boolean, altKey: boolean) => {
    const { map, floorShapeKind, floorOp, floorPolygonSides, floorCamada } = useMapStore.getState()
    // Corredor, pincel e balde não nascem de um arrasto de dois pontos — o
    // tipo (`isFloorDragShape`) é quem garante que eles não chegam abaixo.
    if (!isFloorDragShape(floorShapeKind)) return null
    const snapped = ctx.applySnap(rawEnd, map.grid, 'wall', altKey)
    const end = floorShapeKind === 'polygon' ? snapped : constrainDraft(start, snapped, floorShapeKind === 'emL' ? 'rect' : floorShapeKind === 'anel' ? 'ellipse' : floorShapeKind, { shift: shiftKey, alt: altKey })
    const result = buildFloorShapeFromDrag(floorShapeKind, start, end, floorPolygonSides)
    const piece = result ? pecaNaCamada(buildFloorPiece('draft', result.shape, floorOp, result.rotation), floorCamada) : null
    const dimension: DimensionDraft =
      floorShapeKind === 'rect' || floorShapeKind === 'emL'
        ? { tool: 'rect', start, end }
        : floorShapeKind === 'ellipse' || floorShapeKind === 'anel'
          ? { tool: 'ellipse', center: start, end }
          : { tool: 'polygon-room', center: start, end, sides: clampFloorPolygonSides(floorPolygonSides) }
    return { end, piece, dimension }
  }


  /**
   * Balde: enche a camada ativa na área em volta do clique, até as
   * paredes, as portas, as linhas do mapa, a borda das salas, a borda do
   * mapa e a tinta da própria camada — a das outras camadas não segura
   * (`encherNaCamada`). Sem nada para encher, calar seria repetir o
   * defeito da porta sem parede, então a tela responde.
   */
  const encherAreaFechada = (point: Point) => {
    if (useMapStore.getState().fillFloorArea(point) !== 'vazio') return
    useToastStore.getState().push('info', 'Nada para encher aqui: o clique caiu em cima da camada ativa ou fora do mapa.')
  }

  /** Prévia do corredor: pontos já clicados + cursor; com 1 ponto só marca o ponto. */
  const drawCorridorDraft = (cursor: Point | null) => {
    const { map, floorOp, floorCamada, floorShapeKind } = useMapStore.getState()
    const points = cursor ? [...ctx.gesto.corridorDraftPoints, cursor] : ctx.gesto.corridorDraftPoints
    const shape = formaDoTraco(points)
    if (!shape) {
      drawRegionDraft(ctx.draftGraphics, ctx.gesto.corridorDraftPoints, null)
      return
    }
    // CAMINHO: a prévia é a faixa da curva, sem contorno (barata a cada movimento da mão).
    if (floorShapeKind === 'caminho' && shape.kind === 'corridor') {
      const curva = pontosDoCorredor(shape)
      ctx.draftGraphics.clear()
      // RUA VIVA (P31): o Caminho com material também tira as casas de cima dele, e elas desbotam desde já.
      if (map.cidade !== undefined && useTerrenoStore.getState().material !== null && useMapStore.getState().pisoAtivo === 0) {
        const { grade } = map.cidade
        desbotarNoCaminho(ctx.draftGraphics, map, { linha: curva.map((p): [number, number] => [p.x / grade, p.y / grade]), largura: shape.points[0].width / grade })
      }
      ctx.draftGraphics.moveTo(curva[0].x, curva[0].y)
      for (let i = 1; i < curva.length; i += 1) ctx.draftGraphics.lineTo(curva[i].x, curva[i].y)
      ctx.draftGraphics.stroke({ width: shape.points[0].width, color: map.floorStyle.fillColor, alpha: 0.45, cap: 'round', join: 'round' })
      return
    }
    drawFloorDraft(ctx.draftGraphics, pecaNaCamada(buildFloorPiece('draft', shape, floorOp), floorCamada), map.floorStyle.fillColor)
  }

  /** A forma do traço ponto a ponto: o Caminho (curva, largura e terreno da ferramenta) ou o Corredor de sempre. */
  const formaDoTraco = (points: readonly Point[], forma: FloorShapeKind = useMapStore.getState().floorShapeKind): FloorShape | null => {
    const { map } = useMapStore.getState()
    if (forma === 'livre') return buildFormaLivre(points)
    return forma === 'caminho'
      ? buildCaminhoShape(points, useTerrenoStore.getState().larguraEmCasas * map.grid, map.grid)
      : buildCorridorShape(points, map.grid * FLOOR_CORRIDOR_WIDTH_RATIO)
  }

  /** Mão arrastando no Caminho: o ponto entra se andou o bastante desde o último. */
  const acrescentarAoCaminho = (ponto: Point) => {
    const { map } = useMapStore.getState()
    const ultimo = ctx.gesto.corridorDraftPoints[ctx.gesto.corridorDraftPoints.length - 1]
    if (ultimo !== undefined && Math.hypot(ponto.x - ultimo.x, ponto.y - ultimo.y) < PASSO_DO_TRACO_EM_CASAS * map.grid) return
    ctx.gesto.corridorDraftPoints = [...ctx.gesto.corridorDraftPoints, ponto]
    ctx.gesto.caminhoPontosNoArrasto += 1
    drawCorridorDraft(null)
  }

  /**
   * Fecha o traçado ponto a ponto — duplo clique OU Enter. Enter existe
   * porque é o que a mão faz depois do último ponto: o passeio cego de
   * 16/09/2026 bateu Enter, nada aconteceu, e o traçado ficou preso na tela
   * sem saída visível. Mesma dupla de saídas que o Chão corredor já tinha
   * (`finishCorridor`). Menos de 3 pontos não é polígono: descarta.
   *
   * O MESMO traçado serve a duas ferramentas (`usaTracadoPontoAPonto`), e é
   * só aqui que elas se separam: Região vira uma Region pelada, Sala livre
   * vira Sala com parede em toda aresta. A Sala livre no modo Parede
   * (`roomFreeKind`) sai por `finishFreeWall`: só paredes, sem sala, e a
   * linha pode ficar aberta — por isso lá o mínimo é 2 pontos, não 3.
   *
   * "Arredondar" (`roomFreeRounded`) só vale para a Sala livre: os cantos
   * clicados viram curva ANTES de a sala nascer, então as paredes e os
   * vértices dela já saem com a curva. A Região continua reta. O contorno
   * gravado sai de `tracadoDaSalaLivre`, a mesma função que a prévia
   * (`drawRegionDraftPreview`) desenha durante o traço.
   */
  const finishRegion = () => {
    const { activeTool, roomFreeKind, roomFreeRounded } = useMapStore.getState()
    if (activeTool === 'roomFree' && roomFreeKind === 'parede') {
      finishFreeWall()
      return
    }

    const points = normalizeDraftPolygonPoints(ctx.gesto.regionDraftPoints)

    if (points.length < 3) {
      clearDrafts()
      return
    }

    if (activeTool === 'roomFree') commitFreeRoom(tracadoDaSalaLivre(ctx.gesto.regionDraftPoints, 'sala', roomFreeRounded).pontos)
    else commitRegion(points)
    ctx.gesto.regionDraftPoints = []
    ctx.draftGraphics.clear()
    // O rótulo e o verde do lado em curso saem junto: o Enter fecha sem pointerup, que é quem os esconde.
    ctx.esconderPontaPuxada()
  }

  /**
   * Fim do traçado da Sala livre no modo Parede: as paredes soltas, uma por
   * trecho, iguais às da ferramenta Parede (mesmo `wallKind`, bloqueiam luz
   * e movimento). Terminar no primeiro ponto fecha o contorno; terminar em
   * qualquer outro deixa a linha aberta.
   *
   * Todas entram num `addWalls` só, então o desenho inteiro é UM passo de
   * desfazer. A ferramenta continua na mão, como na Parede: quem traça
   * parede costuma traçar a próxima logo em seguida, e aqui não há nome de
   * sala para editar nem sala recém-nascida para arrastar.
   */
  const finishFreeWall = () => {
    const { roomFreeRounded, wallKind, addWalls } = useMapStore.getState()
    const soltos = ctx.gesto.regionDraftSoltos
    const { pontos, fechado } = tracadoDaSalaLivre(ctx.gesto.regionDraftPoints, 'parede', roomFreeRounded, (linha) => ctx.pontasDaLinhaLivre(linha, soltos))
    if (!isValidFreeWallDraft(pontos)) {
      clearDrafts()
      return
    }

    addWalls(buildFreeWallsFromPoints(() => crypto.randomUUID(), pontos, fechado, wallKind), ctx.vizinhasDoContorno(pontos, fechado, ctx.gesto.regionDraftPoints, soltos))
    ctx.gesto.regionDraftPoints = []
    ctx.draftGraphics.clear()
    ctx.esconderPontaPuxada()
  }

  /** O contorno fechado que já vem pronto (`porForma.ts`) vira paredes, com o mesmo encontro das vizinhas. */
  const commitFreeWalls = (pontos: Point[]) => {
    const { wallKind, addWalls } = useMapStore.getState()
    addWalls(buildFreeWallsFromPoints(() => crypto.randomUUID(), pontos, true, wallKind), ctx.vizinhasDoContorno(pontos, true, pontos, []))
  }

  /**
   * Põe a região no mapa — ponto a ponto (duplo clique/Enter) ou retângulo
   * de um arrasto só, os dois caminhos passam por aqui para não existir
   * duas receitas de "como nasce uma Região".
   *
   * A região NÃO nasce selecionada, ao contrário da Sala e da Escada. Não é
   * esquecimento: `task4-selection-pixel-diff.spec.ts` prova, em pixel, que
   * SELECIONAR uma região muda o que está desenhado (o preenchimento de
   * destaque). Com a região já selecionada ao nascer, o "antes" daquele
   * teste já viria destacado e o clique de seleção não mudaria pixel nenhum
   * — a prova do destaque morreria em silêncio. Quem acabou de desenhar
   * seleciona com um clique; a dor medida no passeio cego era a região não
   * aparecer, não a de ter que clicar nela.
   */
  const commitRegion = (points: Point[]) => {
    const { addRegion, regionFillColor, regionFillPattern } = useMapStore.getState()
    addRegion(buildRegionFromPoints(crypto.randomUUID(), points, 'region', regionFillColor, regionFillPattern))
  }

  /**
   * Põe a Sala de formato livre no mapa — o fim do traçado ponto a ponto
   * quando a ferramenta é `roomFree`. Daqui pra frente ela é uma Sala igual
   * às outras três: passa pelo MESMO `addRoomWithNesting` (sub-sala dentro
   * de sala mãe), nasce selecionada e pede o nome no campo sobre ela mesma,
   * exatamente como a Sala retangular e a Circular — é isso que faz o
   * painel abrir em "Sala" em vez de "Região".
   *
   * Ao contrário da Região, aqui a sala NASCE SELECIONADA de propósito: é a
   * regra das outras Salas (o nome é a primeira coisa que o mestre quer
   * mexer), e o motivo que mantém a Região sem seleção
   * (`task4-selection-pixel-diff.spec.ts` mede o destaque de uma região
   * recém-criada) não alcança Sala nenhuma.
   *
   * `pontos.length` paredes: uma por aresta, inclusive as inclinadas.
   */
  const commitFreeRoom = (points: Point[], ficaNaMao = false) => {
    const { roomFillColor, regionFillPattern } = useMapStore.getState()
    if (!isValidFreeRoomDraft(points)) return
    const wallIds = points.map(() => crypto.randomUUID())
    const result = buildFreeRoomFromPoints(crypto.randomUUID(), wallIds, points, roomFillColor, regionFillPattern)
    ctx.addRoomWithNesting(result, ctx.vizinhasDoContorno(points, true, ficaNaMao ? points : ctx.gesto.regionDraftPoints, ctx.gesto.regionDraftSoltos))
    // Traçado fechado = gesto terminado, volta para Selecionar. As outras
    // Salas são um arrasto só (soltar o botão já termina, e o próximo
    // arrasto é outra sala); esta tem um FIM explícito — Enter ou duplo
    // clique — e depois dele todo clique no mapa viraria canto de um
    // polígono novo: nem dá pra tirar a seleção clicando no vazio, nem dá
    // pra arrastar o que acabou de nascer. `setActiveTool('select')`
    // preserva a seleção (mapStore: "Selecionar mantém"), então o painel
    // continua no que a pessoa acabou de desenhar. A sala feita por forma
    // (`porForma.ts`) é um arrasto, e fica com a ferramenta na mão como as
    // outras Salas de arrasto.
    if (!ficaNaMao) useMapStore.getState().setActiveTool('select')
    // Caça 12/11 (E7, decisão 15): nada é selecionado ao pôr; o painel fica na ferramenta.
    ctx.onRoomCreatedRef.current?.(result.region.id)
    if (result.region.room) ctx.openNameEditor({ kind: 'room', regionId: result.region.id, value: result.region.room.name })
  }

  const porPecaDeChao = (shape: FloorShape | null) => {
    const { floorOp, floorCamada, addFloorPiece } = useMapStore.getState()
    if (shape) addFloorPiece(comTerreno(pecaNaCamada(buildFloorPiece(crypto.randomUUID(), shape, floorOp), floorCamada), useTerrenoStore.getState()))
  }

  /** Duplo clique ou Enter: vira peça se houver 2+ pontos distintos; sempre limpa o rascunho. */
  const finishCorridor = (forma?: FloorShapeKind) => {
    // Na troca de forma com o traço aberto, vale a forma em que ele foi feito.
    porPecaDeChao(formaDoTraco(ctx.gesto.corridorDraftPoints, forma))
    ctx.gesto.corridorDraftPoints = []
    ctx.gesto.caminhoArrastando = false
    ctx.gesto.caminhoPontosNoArrasto = 0
    ctx.draftGraphics.clear()
  }

  /**
   * Fecha o Polígono do Desenho e o põe no mapa — duplo clique OU Enter, as
   * mesmas duas saídas que a Região, a Sala livre e o Chão corredor já
   * tinham. Sem uma saída por Enter o traçado só existia como rascunho, e
   * `clearDrafts()` (trocar de ferramenta, Esc) o apagava sem aviso: o
   * desenho sumia da tela e nunca chegou a ser mapa.
   *
   * `normalizeDraftPolygonPoints` é a MESMA normalização da Sala livre, e
   * cobre as duas repetições que nascem do gesto: o duplo clique, que já
   * mandou dois `pointerdown` no mesmo ponto, e o fechamento manual, em que
   * a pessoa clica de volta no primeiro vértice para "amarrar" a figura.
   *
   * Devolve `false` quando ainda não é polígono (menos de 3 cantos), porque
   * as duas saídas discordam do que fazer com traçado curto: o duplo clique
   * descarta (comportamento antigo, preservado), o Enter deixa o rascunho
   * de pé para a pessoa continuar clicando — teclar Enter cedo demais não
   * pode custar o que já foi desenhado.
   */
  const finishPolygon = (): boolean => {
    const points = normalizeDraftPolygonPoints(ctx.gesto.polygonDraftPoints)
    if (!isValidPolygonDraft(points)) return false

    const { addDrawing, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
    addDrawing(buildPolygonDrawing(crypto.randomUUID(), points, drawColor, drawWidth, drawFilled, drawFillAlpha))
    ctx.gesto.polygonDraftPoints = []
    ctx.draftGraphics.clear()
    return true
  }

  /**
   * Fecha o Caminho e o põe no mapa — duplo clique OU Enter, as mesmas
   * duas saídas do Polígono, da Região e do Chão corredor.
   *
   * A cor e a largura são lidas AQUI, de `pathColor`/`pathWidthCells`, e
   * gravadas no próprio desenho: daí em diante aquele caminho é dono da
   * cor dele, e escolher outra cor para o caminho seguinte não o repinta.
   * `map.grid` converte a largura de células para px de mundo uma única
   * vez, no nascimento (ver `buildPathDrawing`).
   *
   * Devolve `false` quando ainda não há dois pontos, pela mesma razão do
   * Polígono: o duplo clique descarta o traçado curto, o Enter deixa o
   * rascunho de pé para a pessoa continuar clicando.
   */
  const finishPath = (): boolean => {
    const points = normalizeDraftPolygonPoints(ctx.gesto.pathDraftPoints)
    if (!isValidPathDraft(points)) return false

    const { addDrawing, pathColor, pathWidthCells, map } = useMapStore.getState()
    addDrawing(buildPathDrawing(crypto.randomUUID(), points, pathColor, pathWidthCells, map.grid))
    ctx.gesto.pathDraftPoints = []
    ctx.draftGraphics.clear()
    // O rótulo e a guia do segmento em curso saem junto: o Enter fecha sem pointerup, que é quem os esconde.
    ctx.angleIndicatorRenderer.hide()
    endPathGuides()
    return true
  }

  /** Prévia do caminho em construção: pontos já clicados + cursor. */
  const drawPathPreview = (cursor: Point | null) => {
    const { pathColor, pathWidthCells, map } = useMapStore.getState()
    drawPathDraft(ctx.draftGraphics, ctx.gesto.pathDraftPoints, cursor, pathColor, pathWidthCells * map.grid)
  }

  /**
   * O ponto do Caminho com guia (conferência guias-4e5: o Caminho só
   * mostrava a medida). O clique e a prévia passam os dois por aqui, com as
   * MESMAS candidatas: o que a prévia mostra é o que o clique grava. Sem
   * grade nenhuma (ver o pointerdown do Caminho), então o Alt não muda
   * nada; o Ctrl solta a guia, como em todo desenho.
   */
  const pathPointWithGuides = (point: Point, others: readonly AreaBounds[], event: GuideKeys): DraftEnd => {
    const result = dragPointWithGuides({
      point,
      others,
      tolerance: screenPxToWorld(SMART_GUIDE_SCREEN_PX, ctx.camera.scale),
      mode: ctx.draftGuideMode(event, null),
    })
    return { end: result.point, guides: result.guides }
  }

  /**
   * Põe o ponto clicado no Caminho. Ele encaixa nas candidatas da prévia que
   * a pessoa viu; o primeiro, que não teve prévia, nas da tela de agora, como
   * o começo da Linha. Depois as candidatas são refeitas para o próximo
   * segmento: a vista pode ter andado entre um clique e outro, e os pontos
   * do próprio caminho entram — o segmento a poucos px da reta do ponto
   * anterior fica deitado ou em pé.
   *
   * Só a guia do PRIMEIRO ponto fica na tela durante o segmento seguinte,
   * como a do começo da Linha: ele encaixou sem prévia, e é ali que a pessoa
   * vê onde ele foi parar. A dos outros ela já viu na prévia antes de
   * clicar, e repetida por cima do traço pronto seria só ruído.
   */
  const addPathPoint = (worldPoint: Point, event: GuideKeys): void => {
    const boxes = ctx.drawingGuideBoxes()
    const isFirst = ctx.gesto.pathGuide === null
    const placed = pathPointWithGuides(worldPoint, ctx.gesto.pathGuide === null ? boxes : ctx.gesto.pathGuide.endBoxes, event)
    ctx.gesto.pathDraftPoints = [...ctx.gesto.pathDraftPoints, placed.end]
    ctx.gesto.pathGuide = { boxes, endBoxes: [...boxes, ...ctx.gesto.pathDraftPoints.map(pointBox)], startGuides: isFirst ? placed.guides : [] }
  }

  /**
   * A prévia do segmento em curso, até o cursor: o traço, as guias e o
   * rótulo. No primeiro segmento a guia do ponto de partida fica junto da
   * guia da ponta, como na Linha (`addPathPoint`); com o Ctrl, nenhuma.
   */
  const showPathPreview = (worldPoint: Point, event: GuideKeys): void => {
    const last = ctx.gesto.pathDraftPoints.at(-1)
    if (last === undefined || ctx.gesto.pathGuide === null) {
      // Sem ponto (Ctrl+Z tirou o último): o rótulo do segmento não tem de onde medir.
      ctx.angleIndicatorRenderer.hide()
      return
    }
    const preview = pathPointWithGuides(worldPoint, ctx.gesto.pathGuide.endBoxes, event)
    drawPathPreview(preview.end)
    const startGuides = ctx.draftGuideMode(event, null) === 'free' ? [] : ctx.gesto.pathGuide.startGuides
    ctx.showGuides({ guides: [...startGuides, ...preview.guides], gaps: [] })
    ctx.angleIndicatorRenderer.show(ctx.angleIndicatorContainer, last, preview.end, ctx.strokeLabel(last, preview.end), ctx.computeViewport())
  }

  /** O Caminho acabou (fechado ou cancelado): a guia dele sai da tela. */
  const endPathGuides = (): void => {
    if (ctx.gesto.pathGuide === null) return
    ctx.gesto.pathGuide = null
    ctx.endGuides()
  }

  /**
   * Ctrl+Z tirou o último ponto do Caminho: ele sai das candidatas, e a guia
   * na tela, que era dele, some até o próximo passo do mouse.
   */
  const forgetLastPathPoint = (): void => {
    if (ctx.gesto.pathGuide === null) return
    if (ctx.gesto.pathDraftPoints.length === 0) {
      endPathGuides()
      return
    }
    ctx.gesto.pathGuide = { ...ctx.gesto.pathGuide, endBoxes: [...ctx.gesto.pathGuide.boxes, ...ctx.gesto.pathDraftPoints.map(pointBox)], startGuides: [] }
    ctx.endGuides()
  }

  /**
   * Prévia do traçado ponto a ponto (Região e Sala livre): pontos já
   * clicados + cursor. Com "Arredondar" ligado na Sala livre, a prévia
   * desenha o contorno de `tracadoDaSalaLivre` — a MESMA função que
   * `finishRegion` e `finishFreeWall` gravam no fim —, para a prévia não
   * prometer uma forma e o mapa receber outra. A Região não arredonda nem
   * encosta em parede. `soltos`: os cantos com o Ctrl, o do cursor também.
   */
  const drawRegionDraftPreview = (cursor: Point | null, soltos: readonly Point[] = ctx.gesto.regionDraftSoltos) => {
    const { activeTool, roomFreeKind, roomFreeRounded } = useMapStore.getState()
    const pontosClicados = ctx.gesto.regionDraftPoints
    if (activeTool !== 'roomFree') {
      drawRegionDraft(ctx.draftGraphics, pontosClicados, cursor)
      return
    }
    const encostar = (linha: Point[]): Point[] => ctx.pontasDaLinhaLivre(linha, soltos)
    const cantos = cursor === null ? pontosClicados : [...pontosClicados, cursor]
    const { pontos, fechado } = tracadoDaSalaLivre(cantos, roomFreeKind, roomFreeRounded, encostar)
    drawRegionDraft(ctx.draftGraphics, pontosClicados, cursor, { modo: roomFreeKind, arredondar: roomFreeRounded, encostar }, ctx.vizinhasDoContorno(pontos, fechado, cantos, soltos))
  }

  /** O traçado de parede que termina a menos de uma fresta do começo quer fechar (28/12/2026). */
  const fechaAFresta = (primeiro: Point, anterior: Point, ponto: Point, event: GuideKeys): boolean => {
    const { activeTool, roomFreeKind, map } = useMapStore.getState()
    if (activeTool !== 'roomFree' || roomFreeKind !== 'parede' || ctx.gesto.regionDraftPoints.length < 3 || isFreeMoveModifier(event)) return false
    const doLado = Math.hypot(ponto.x - anterior.x, ponto.y - anterior.y)
    return Math.hypot(ponto.x - primeiro.x, ponto.y - primeiro.y) <= limiteDoEncosto(doLado, map.grid)
  }

  /**
   * O canto do traçado ponto a ponto (Região e Sala livre, nos dois modos).
   * O clique (pointerup) e a prévia (pointermove) passam os dois por aqui:
   * o que a prévia mostra é o que o clique grava. `naGrade` já vem com a
   * grade de parede do gesto; `bruto` é onde o ponteiro caiu, para o ímã
   * medir em px de tela.
   *  1. Ímã do PRIMEIRO canto: perto dele o clique cai exato nele — é a
   *     igualdade exata que fecha o contorno (`normalizeFreeWallDraft`) —,
   *     e nenhum grude o tira dali. Vale com o Ctrl, como o ímã da Parede.
   *     Na Sala livre em Parede, com 3 cantos ou mais, o ímã vai até a régua
   *     das frestas (`lib/encostarParede.ts`), e o Ctrl solta esse alcance.
   *  2. Senão o GRUDE DE ÂNGULO (`pontoComGrude`), com o canto anterior de
   *     âncora: a menos de 5° de 0°, 45° ou 90° o lado vai para a reta. O
   *     Ctrl solta; a grade continua sendo do interruptor e do Alt.
   * Até 17/11/2026 só a grade valia aqui, e a sala desenhada clique a
   * clique saía com lados a 3° (auditoria 2026-11-17b).
   */
  const cantoDoTracado = (naGrade: Point, bruto: Point, event: GuideKeys): Point => {
    const primeiro = ctx.gesto.regionDraftPoints[0]
    const anterior = ctx.gesto.regionDraftPoints.at(-1)
    if (primeiro === undefined || anterior === undefined) return naGrade
    const noPrimeiro = (naGrade.x === primeiro.x && naGrade.y === primeiro.y) || Math.hypot(bruto.x - primeiro.x, bruto.y - primeiro.y) <= ctx.vertexMagnetTolerance()
    if (noPrimeiro || fechaAFresta(primeiro, anterior, naGrade, event)) return primeiro
    return ctx.pontoComGrude({ point: naGrade, guides: [] }, [anterior], [], event).point
  }

  /**
   * A prévia do traçado até o cursor, já no canto que o clique gravaria ali
   * (`cantoDoTracado`), com o rótulo "90° · 4,2 m" e o verde do lado em
   * curso — o mesmo par da Parede (`mostrarPontaPuxada`).
   */
  const mostrarPreviaDoTracado = (worldPoint: Point, event: GuideKeys): void => {
    const cursor = cantoDoTracado(ctx.applySnap(worldPoint, useMapStore.getState().map.grid, 'wall', event.altKey), worldPoint, event)
    drawRegionDraftPreview(cursor, isFreeMoveModifier(event) ? [...ctx.gesto.regionDraftSoltos, cursor] : ctx.gesto.regionDraftSoltos)
    const anterior = ctx.gesto.regionDraftPoints.at(-1)
    if (anterior !== undefined) ctx.mostrarPontaPuxada([anterior], cursor)
  }

  /** Rascunho feito clique a clique aberto: Região, Área poligonal, Caminho ou Chão corredor. */
  const hasPointDraft = () =>
    ctx.porForma.quantosCantos() > 0 ||
    ctx.gesto.regionDraftPoints.length > 0 ||
    ctx.gesto.polygonDraftPoints.length > 0 ||
    ctx.gesto.pathDraftPoints.length > 0 ||
    ctx.gesto.corridorDraftPoints.length > 0 ||
    ctx.gestoDaAgua.cantosDoTracado() > 0 ||
    ctx.gestoDosTrilhos.pontosDoTracado() > 0 ||
    ctx.gestoDoBairro.quinasDoTracado() > 0 ||
    ctx.gestoDaCaverna.pontosDoTracado() > 0 ||
    ctx.gestoDoRelevo.pontosDoTracado() > 0 ||
    ctx.gestoDoMuroDeFogo.pontosDoTracado() > 0

  /** O Muro de fogo ponto a ponto está na mão (a ferramenta Objeto com ele escolhido e a forma "Ponto a ponto")? */
  const tracaMuroDeFogoPontoAPonto = (): boolean => {
    const tipo = useMapStore.getState().mobiliaTipo ?? undefined
    return ehObjetoTracado(tipo) && formaDoTracado(tipo) === 'pontos'
  }

  /**
   * Quantos cantos o traçado ABERTO desta ferramenta ainda tem, e quantos
   * ela precisa. `null` quando a ferramenta não faz traçado ponto a ponto,
   * ou quando não há rascunho aberto nela.
   *
   * Os mínimos não são inventados aqui: são os mesmos de `finishRegion`
   * (3), `isValidFreeWallDraft` (2, a Sala livre no modo Parede),
   * `isValidPolygonDraft` (3), `isValidPathDraft` (2) e do corredor, que
   * precisa de dois pontos para ter comprimento.
   */
  /**
   * A ferramenta termina por duplo clique/Enter? É a lista das que
   * desenham clicando ponto a ponto — `floor` entra porque uma das formas
   * dela (o Corredor) é ponto a ponto; as outras formas do Chão nascem de
   * um arrasto e simplesmente não têm traçado aberto para fechar.
   */
  const fazTracadoPontoAPonto = (tool: DrawingTool): boolean =>
    ctx.porForma.quantosCantos() > 0 ||
    tool === 'path' || tool === 'polygon' || tool === 'floor' || tool === 'agua' || tool === 'trilhos' || tool === 'bairro' || tool === 'caverna' || tool === 'relevo' || ctx.usaTracadoPontoAPonto(tool) || (tool === 'mobilia' && tracaMuroDeFogoPontoAPonto())

  const contagemDoTracado = (tool: DrawingTool): { tem: number; minimo: number; oQue: string } | null => {
    // Polígono de qualquer ferramenta (`porForma.ts`).
    if (ctx.porForma.quantosCantos() > 0 && ctx.porForma.pega(tool)) return { tem: ctx.porForma.quantosCantos(), minimo: PONTOS_DO_POLIGONO, oQue: 'O polígono' }
    if (tool === 'mobilia') {
      // Muro de fogo ponto a ponto (`muroDeFogoNoEditor.ts`): dois cantos já dão um muro.
      const tem = ctx.gestoDoMuroDeFogo.pontosDoTracado()
      return tem > 0 ? { tem, minimo: 2, oQue: 'O muro de fogo' } : null
    }
    if (tool === 'path') {
      const tem = normalizeDraftPolygonPoints(ctx.gesto.pathDraftPoints).length
      return tem > 0 ? { tem, minimo: 2, oQue: 'O caminho' } : null
    }
    if (tool === 'polygon') {
      const tem = normalizeDraftPolygonPoints(ctx.gesto.polygonDraftPoints).length
      return tem > 0 ? { tem, minimo: 3, oQue: 'O polígono' } : null
    }
    if (tool === 'floor') {
      const tem = normalizeDraftPolygonPoints(ctx.gesto.corridorDraftPoints).length
      const forma = useMapStore.getState().floorShapeKind
      return tem > 0 ? { tem, minimo: minimoDePontos(forma), oQue: forma === 'livre' ? 'A forma livre' : 'O corredor' } : null
    }
    if (tool === 'agua') {
      // Água ponto a ponto (`aguaNoEditor.ts`): o lago e o mar fecham com 3 cantos, o rio termina com 2 pontos.
      const tem = ctx.gestoDaAgua.cantosDoTracado()
      const tipo = useFerramentaDaAgua.getState().tipo
      return tem > 0 ? { tem, minimo: pontosMinimos(tipo), oQue: tipo === 'rio' ? 'O rio' : tipo === 'mar' ? 'O mar' : 'O lago' } : null
    }
    if (tool === 'trilhos') {
      const tem = ctx.gestoDosTrilhos.pontosDoTracado()
      return tem > 0 ? { tem, minimo: 2, oQue: 'O trilho' } : null
    }
    if (tool === 'bairro') {
      const tem = ctx.gestoDoBairro.quinasDoTracado()
      return tem > 0 ? { tem, ...ctx.gestoDoBairro.minimoDoTracado() } : null
    }
    if (tool === 'caverna') {
      const tem = ctx.gestoDaCaverna.pontosDoTracado()
      return tem > 0 ? { tem, ...ctx.gestoDaCaverna.minimoDoTracado() } : null
    }
    if (tool === 'relevo') {
      // Relevo com o Polígono na mão (`relevoNoEditor.ts`): só aí há canto para fechar.
      const tem = ctx.gestoDoRelevo.pontosDoTracado()
      return tem > 0 ? { tem, minimo: PONTOS_DO_POLIGONO, oQue: 'O polígono' } : null
    }
    if (ctx.usaTracadoPontoAPonto(tool)) {
      const tem = normalizeDraftPolygonPoints(ctx.gesto.regionDraftPoints).length
      if (tem === 0) return null
      if (tool === 'roomFree' && useMapStore.getState().roomFreeKind === 'parede') return { tem, minimo: 2, oQue: 'A parede' }
      return { tem, minimo: 3, oQue: tool === 'roomFree' ? 'A sala' : 'A região' }
    }
    return null
  }

  /**
   * A pessoa pediu para fechar e a forma não tinha pontos suficientes. Até
   * 21/09/2026 isso era MUDO: o rascunho curto sumia da tela no `dblclick`
   * e nada explicava por quê — a mesma queixa do passeio que originou o
   * toast da Escada e o da Porta que erra a parede. O rascunho continua
   * sendo descartado (é o comportamento de sempre do duplo clique, e
   * `task-rascunho-desfazer` depende dele para o Ctrl+Z seguinte voltar a
   * desfazer o MAPA); o que muda é que agora a tela diz o que faltou.
   */
  const explicarTracadoCurto = (contagem: { tem: number; minimo: number; oQue: string }) => {
    const faltam = contagem.minimo - contagem.tem
    useToastStore
      .getState()
      .push(
        'info',
        `${contagem.oQue} precisa de ${contagem.minimo} pontos para fechar — ${
          faltam === 1 ? 'faltou 1' : `faltaram ${faltam}`
        }. Clique os pontos e feche de novo.`,
      )
  }

  /**
   * A saída ÚNICA do traçado ponto a ponto. O `dblclick` do navegador e o
   * gesto de dois toques deste arquivo (janela do Windows, não a fixa do
   * Chromium) passam os dois por aqui — duas receitas de "o que é fechar a
   * forma" divergiriam na primeira correção.
   *
   * Devolve `true` quando havia um traçado desta ferramenta e ele foi
   * resolvido (fechado ou descartado com explicação); `false` quando não
   * havia nada para fechar, e quem chamou deve seguir em frente.
   */
  const fecharTracadoPontoAPonto = (tool: DrawingTool): boolean => {
    const contagem = contagemDoTracado(tool)
    if (contagem === null) return false

    // Curto demais: explica o que faltou e descarta — as três ferramentas
    // no mesmo lugar, porque a pergunta ("dá para fechar?") é a mesma e a
    // resposta muda só no número.
    if (contagem.tem < contagem.minimo) {
      explicarTracadoCurto(contagem)
      clearDrafts()
      return true
    }

    if (ctx.porForma.quantosCantos() > 0) ctx.porForma.fechar()
    else if (tool === 'path') finishPath()
    else if (tool === 'polygon') finishPolygon()
    else if (tool === 'floor') finishCorridor()
    else if (tool === 'agua') ctx.gestoDaAgua.fecharPontoAPonto()
    else if (tool === 'trilhos') ctx.gestoDosTrilhos.terminar()
    else if (tool === 'bairro') ctx.gestoDoBairro.terminar()
    else if (tool === 'caverna') ctx.gestoDaCaverna.terminar()
    else if (tool === 'relevo') ctx.gestoDoRelevo.terminar()
    else if (tool === 'mobilia') ctx.gestoDoMuroDeFogo.fechar()
    else finishRegion()
    return true
  }

  return { clearDrafts, floorDraftFromDrag, encherAreaFechada, drawCorridorDraft, acrescentarAoCaminho, finishRegion, commitRegion, commitFreeRoom, commitFreeWalls, porPecaDeChao, finishCorridor, finishPolygon, finishPath, drawPathPreview, addPathPoint, showPathPreview, forgetLastPathPoint, drawRegionDraftPreview, cantoDoTracado, mostrarPreviaDoTracado, hasPointDraft, fazTracadoPontoAPonto, fecharTracadoPontoAPonto }
}
