import type { EstadoDoGesto } from '../estadoDoGesto'
import { isFreeMoveModifier } from '../../../lib/alignmentGuides'
import { type AreaBounds, EMPTY_AREA_SELECTION } from '../../../lib/areaSelection'
import { buildWallFromDraft } from '../../../lib/drawingFactory'
import { encostarParede, encostarPonta, foraDosLadosSoltos, pontasQueChegam, type ParedeEncostada, type PontaEncostada, type PontaQueCresce } from '../../../lib/encostarParede'
import { encostoDaMao, type EncostoDaMao } from '../../../lib/encostoSemSegredo'
import { guideBoxesForDrag, type GuideBoxesOptions, guidePointsForDrag } from '../../../lib/guideBoxes'
import { placeNewRoom } from '../../../lib/roomNesting'
import { findNearestExistingVertex } from '../../../lib/selectionHitTest'
import { constrainDraft } from '../../../lib/shapeConstraint'
import { dragPointWithGuides, type GuideMode, guideModeForDrag, type GuideOverlay, pointBox, screenPxToWorld, SMART_GUIDE_SCREEN_PX, type SmartGuide } from '../../../lib/smartGuides'
import { useMapStore } from '../../../stores/mapStore'
import { useToastStore } from '../../../stores/toastStore'
import type { MapData, Region, Wall } from '../../../types/map'
import type { SnapTargetKind } from '../../grid'
import type { Camera, Point } from '../../world'
import type { DraftEnd, GuideKeys } from '../tiposDoGesto'
import { VERTEX_MAGNET_SCREEN_PX } from './folgas'

/**
 * O RASCUNHO COM GUIA do editor (`PixiCanvas.tsx`, Fase 3 da arrumação): o
 * alcance do ímã de vértice, o modo da guia pelas teclas, as caixas que guiam o
 * desenho, o começo do traço e da forma, a ponta com guia e grude, o fim do
 * traço e da forma e a Sala nova encaixada na de fora. Saiu do `useEffect`
 * gigante sem mudar o comportamento: as funções são as de antes, criadas uma vez
 * por `criarRascunhoComGuia`, e o `draftGuide` mora no `gesto` (`estadoDoGesto.ts`),
 * que o `ContextoDoRascunhoComGuia` leva. Teste: `PixiCanvas.guias.test.tsx`.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDoRascunhoComGuia {
  readonly applySnap: (point: Point, gridSize: number, target: SnapTargetKind, altKey: boolean, tokenCells?: number) => Point
  readonly camera: Camera
  readonly doPisoEmEdicao: (map: MapData) => MapData
  /** O estado vivo do gesto (`canvas/estadoDoGesto.ts`): o canvas e os módulos leem e trocam o mesmo objeto. */
  readonly gesto: EstadoDoGesto
  readonly guideReach: () => Pick<GuideBoxesOptions, "piso" | "viewport" | "margin">
  readonly pontoComGrude: (guiado: { point: Point; guides: SmartGuide[]; }, ancoras: readonly Point[], candidatas: readonly AreaBounds[], event: GuideKeys) => { point: Point; guides: SmartGuide[]; }
  readonly showGuides: (overlay: GuideOverlay) => void
}

export function criarRascunhoComGuia(ctx: ContextoDoRascunhoComGuia) {
  /** Ímã de vértice em px de TELA, pelo zoom de agora (`VERTEX_MAGNET_SCREEN_PX`). */
  const vertexMagnetTolerance = (): number => screenPxToWorld(VERTEX_MAGNET_SCREEN_PX, ctx.camera.scale)

  /**
   * Quem manda no ponto do desenho (fatia 4): a regra do arrasto, com a
   * grade por onde o ponto passou. `gridTarget` é a de parede, que é a de
   * todo desenho, ou `null` no raio do Círculo, que nunca teve grade: a
   * grade não manda num ponto que ela não tocou, e ali a guia encaixa mesmo
   * com a grade ligada. Pela regra da grade ('gridExact') o raio ficava sem
   * grade E sem guia — ela só mostra o alinhamento exato, que um ponto
   * vindo do ponteiro nunca atinge. O Ctrl solta a guia; na Parede, na
   * Linha e na Escada ele também trava o ângulo, e com a trava a guia não
   * encaixa (decisão b de `smartGuides.ts`).
   */
  const draftGuideMode = (event: GuideKeys, gridTarget: 'wall' | null): GuideMode =>
    guideModeForDrag({
      free: isFreeMoveModifier(event),
      altKey: event.altKey,
      gridBySetting: gridTarget !== null && useMapStore.getState().snapTargets[gridTarget],
    })

  /**
   * As candidatas de quem DESENHA: as caixas das peças e as pontas de
   * parede do piso, perto da tela. Nada fica de fora: ao desenhar nada
   * anda, e a decisão (a) de `smartGuides.ts` é do que anda.
   */
  const drawingGuideBoxes = (): AreaBounds[] => {
    const { map } = useMapStore.getState()
    const search: GuideBoxesOptions = { ...ctx.guideReach(), exclude: EMPTY_AREA_SELECTION }
    return [...guideBoxesForDrag(map, search), ...guidePointsForDrag(map, 'wall-ends', search)]
  }

  /**
   * Começa um desenho com guia e devolve o ponto de partida encaixado.
   * `point` já vem com a grade do gesto. `fromMagnet`: o ímã de vértice o
   * pegou, e o ponto exato não ganha guia — a quina de uma sala alinharia
   * com as bordas da própria sala, ruído puro.
   *
   * Nada fica de fora das candidatas: ao desenhar nada anda, e a decisão
   * (a) de `smartGuides.ts` é do que anda. A sala recém-desenhada nasce
   * selecionada, e é justamente a vizinha com que a próxima alinha.
   * Montado uma vez aqui; o pointermove só varre a lista pronta.
   */
  const startDraftGuides = (point: Point, event: GuideKeys, options: { fromMagnet: boolean; endAlignsWithStart: boolean }): Point => {
    const boxes = drawingGuideBoxes()
    const start = options.fromMagnet
      ? { point, guides: [] }
      : dragPointWithGuides({ point, others: boxes, tolerance: screenPxToWorld(SMART_GUIDE_SCREEN_PX, ctx.camera.scale), mode: draftGuideMode(event, 'wall') })
    ctx.gesto.draftGuide = { boxes, endBoxes: options.endAlignsWithStart ? [...boxes, pointBox(start.point)] : boxes, startGuides: start.guides }
    return start.point
  }

  /**
   * Começo de Parede, Linha e Escada: o ímã de vértice primeiro (a ponta de
   * outra parede é o ponto exato, sem grade por cima), senão a grade e a
   * guia. A ponta puxada alinha também com o começo: o traço deitado ou em pé.
   */
  const startStrokeDraft = (worldPoint: Point, event: GuideKeys): Point => {
    const { map } = useMapStore.getState()
    const magnet = findNearestExistingVertex(ctx.doPisoEmEdicao(map), worldPoint, vertexMagnetTolerance())
    const point = magnet ?? ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey)
    return startDraftGuides(point, event, { fromMagnet: magnet !== null, endAlignsWithStart: true })
  }

  /**
   * Começo de forma: o canto de Sala e Retângulo, o centro de Elipse,
   * Círculo e das salas de raio. `endAlignsWithStart` só nas de raio (o raio
   * na reta do centro deixa a sala em pé); nas de canto, o canto oposto
   * alinhado com o primeiro daria uma forma de largura zero.
   */
  const startShapeDraft = (worldPoint: Point, event: GuideKeys, endAlignsWithStart: boolean): Point =>
    startDraftGuides(ctx.applySnap(worldPoint, useMapStore.getState().map.grid, 'wall', event.altKey), event, { fromMagnet: false, endAlignsWithStart })

  /**
   * O ponto puxado nas candidatas do desenho: guia, grade exata ou nada
   * (`draftGuideMode`). `point` já vem com a grade do gesto, e `gridTarget`
   * diz qual grade ela é — `null` quando o ponto não passou por grade.
   */
  const draftPointWithGuides = (point: Point, gridTarget: 'wall' | null, event: GuideKeys): DraftEnd => {
    // Sem desenho começado não há candidata: o ponto fica onde a grade o pôs.
    const others = ctx.gesto.draftGuide === null ? [] : ctx.gesto.draftGuide.endBoxes
    const result = dragPointWithGuides({
      point,
      others,
      tolerance: screenPxToWorld(SMART_GUIDE_SCREEN_PX, ctx.camera.scale),
      mode: draftGuideMode(event, gridTarget),
    })
    return { end: result.point, guides: result.guides }
  }

  /**
   * A ponta puxada de Parede, Linha e Escada. Preview (pointermove) e
   * commit (pointerup) passam os dois por aqui: o que se vê arrastando é o
   * que fica ao soltar.
   *  1. Ímã de vértice: a ponta cai exata na de outra parede, sem guia.
   *  2. Senão a grade do gesto e, por cima, a guia.
   *  3. Por último o GRUDE DE ÂNGULO (17/11/2026, `pontoComGrude`): a menos
   *     de 5° de 0°, 45° ou 90° a ponta vai para a reta, sozinha.
   * O Ctrl SOLTA a guia e o grude (até 16/11/2026 era ele que travava o
   * ângulo em 45°; agora a reta gruda sem tecla e o Ctrl é o "livre" de
   * todo gesto). A grade continua valendo com ele: é do interruptor e do Alt.
   */
  const strokeDraftEnd = (start: Point, worldPoint: Point, event: GuideKeys): DraftEnd => {
    const { map } = useMapStore.getState()
    const magnet = findNearestExistingVertex(ctx.doPisoEmEdicao(map), worldPoint, vertexMagnetTolerance())
    if (magnet) return { end: magnet, guides: [] }
    const guided = draftPointWithGuides(ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey), 'wall', event)
    const final = ctx.pontoComGrude({ point: guided.end, guides: guided.guides }, [start], ctx.gesto.draftGuide === null ? [] : ctx.gesto.draftGuide.endBoxes, event)
    return { end: final.point, guides: final.guides }
  }

  /** O encosto no piso em edição, sem a parede que está na mão. A que os jogadores não veem não entra na conta da que eles veem. */
  const encostoNoPiso = (naMao?: string): EncostoDaMao => {
    const { map, pisoAtivo } = useMapStore.getState()
    return encostoDaMao(map, pisoAtivo, naMao)
  }

  /** O trecho que a ferramenta desenha é dos que os jogadores não veem? */
  const trechoEscondido = (encosto: EncostoDaMao, de: Point, ate: Point): boolean => encosto.escondida(buildWallFromDraft('', de, ate))

  /**
   * O traço da Parede: a ponta de `strokeDraftEnd` e, por cima, as paredes que
   * param a até 1/3 de casa se encontram (`lib/encostarParede.ts`). Preview e
   * commit passam os dois por aqui. Com o Ctrl o traço fica como o mestre puxou.
   * A ponta que mudou de lugar não mostra guia: ela prometeria o alinhamento de antes.
   */
  const tracoDaParede = (start: Point, worldPoint: Point, event: GuideKeys): ParedeEncostada & { readonly guides: SmartGuide[] } => {
    const { end, guides } = strokeDraftEnd(start, worldPoint, event)
    if (isFreeMoveModifier(event)) return { inicio: start, fim: end, vizinhas: [], guides }
    const encosto = encostoNoPiso()
    const { paredes, mexe, podeIr } = encosto.daClasse(trechoEscondido(encosto, start, end))
    const encostada = encostarParede(start, end, paredes, encosto.casa, mexe, podeIr)
    const mudou = encostada.fim.x !== end.x || encostada.fim.y !== end.y
    return { ...encostada, guides: mudou ? [] : guides }
  }

  /** A ponta puxada de uma parede já desenhada (28/12/2026): vai até a vizinha como a do traço novo, e a `oposta` não sai do lugar. */
  const pontaEncostada = (paredeId: string, oposta: Point, ponta: Point): PontaEncostada => {
    const puxada = useMapStore.getState().map.walls.find((w) => w.id === paredeId)
    if (puxada === undefined) return { ate: ponta, vizinhas: [] }
    const encosto = encostoNoPiso(paredeId)
    const { paredes, mexe, podeIr } = encosto.daClasse(encosto.escondida({ ...puxada, x1: oposta.x, y1: oposta.y, x2: ponta.x, y2: ponta.y }))
    return encostarPonta(ponta, oposta, paredes, encosto.casa, mexe, podeIr)
  }

  /**
   * A linha aberta da Sala livre no modo Parede (28/12/2026): as duas pontas vão até a parede vizinha, menos a clicada com o Ctrl
   * (`soltos`). Os cantos do meio ficam onde o mestre clicou.
   */
  const pontasDaLinhaLivre = (pontos: Point[], soltos: readonly Point[]): Point[] => {
    if (pontos.length < 2) return pontos
    const encosto = encostoNoPiso()
    const solto = (p: Point): boolean => soltos.some((s) => s.x === p.x && s.y === p.y)
    const nova = [...pontos]
    const ultima = nova.length - 1
    for (const [ponta, oposta] of [[0, 1], [ultima, ultima - 1]]) {
      if (solto(pontos[ponta])) continue
      const { paredes, mexe, podeIr } = encosto.daClasse(trechoEscondido(encosto, nova[oposta], nova[ponta]))
      nova[ponta] = encostarPonta(nova[ponta], nova[oposta], paredes, encosto.casa, mexe, podeIr).ate
    }
    return nova
  }

  /**
   * As paredes soltas que param perto do contorno da Sala livre e crescem até ele, nos dois modos: a sala fica como foi desenhada.
   * No lado com um canto clicado com o Ctrl nenhuma cresce. `cliques`: os cantos como o mestre os pôs, antes do Arredondar.
   */
  const vizinhasDoContorno = (pontos: readonly Point[], fechado: boolean, cliques: readonly Point[], soltos: readonly Point[]): PontaQueCresce[] => {
    const encosto = encostoNoPiso()
    const volta = fechado && pontos.length > 2 ? [...pontos, pontos[0]] : pontos
    const trechos = volta.slice(1).map((ate, i) => [volta[i], ate] as const)
    const chegam = [false, true].flatMap((escondidos) => {
      const lados = trechos.filter(([de, ate]) => trechoEscondido(encosto, de, ate) === escondidos)
      if (lados.length === 0) return []
      const { paredes, mexe, podeIr } = encosto.daClasse(escondidos)
      return pontasQueChegam(lados, paredes, encosto.casa, mexe, podeIr)
    })
    return foraDosLadosSoltos(chegam, cliques, fechado, soltos)
  }

  /**
   * O mesmo para a Sala retangular, a redonda e a de polígono (29/12/2026): a forma fica como foi desenhada, e a parede solta cresce
   * até ela. O Ctrl ao soltar deixa a sala inteira solta. Prévia e commit passam por aqui.
   */
  const vizinhasDaForma = (pontos: readonly Point[], event: GuideKeys): PontaQueCresce[] => (isFreeMoveModifier(event) ? [] : vizinhasDoContorno(pontos, true, pontos, []))

  /**
   * O canto puxado de Sala, Retângulo e Elipse, e o ponto do raio de Sala
   * circular e Polígono regular. `point` já vem com a grade de parede do
   * gesto. O raio do Círculo não passa por aqui: sem grade e sem Shift, ele
   * vai direto a `draftPointWithGuides` com `null`. A guia vem antes do
   * Shift (quadrado, círculo), que pode tirar o canto dela: a guia mostrada
   * é sempre a da posição FINAL, só no alinhamento exato, e nenhuma guia
   * promete o que não ficou. `constrainTool` = a forma que o Shift trava
   * (`constrainDraft`); `null` nas de raio, que o Shift não muda.
   */
  const shapeDraftEnd = (
    start: Point,
    point: Point,
    constrainTool: 'room' | 'rect' | 'ellipse' | null,
    event: GuideKeys & { shiftKey: boolean },
  ): DraftEnd => {
    const guided = draftPointWithGuides(point, 'wall', event)
    if (constrainTool === null) return guided
    const end = constrainDraft(start, guided.end, constrainTool, { shift: event.shiftKey, alt: event.altKey })
    if (end.x === guided.end.x && end.y === guided.end.y) return guided
    if (draftGuideMode(event, 'wall') === 'free' || ctx.gesto.draftGuide === null) return { end, guides: [] }
    // 'gridExact': só a guia do alinhamento que já é exato, sem mover o canto.
    const exact = dragPointWithGuides({ point: end, others: ctx.gesto.draftGuide.endBoxes, tolerance: screenPxToWorld(SMART_GUIDE_SCREEN_PX, ctx.camera.scale), mode: 'gridExact' })
    return { end, guides: exact.guides }
  }

  /**
   * As guias do desenho na tela: as do ponto de partida (que passou pela
   * grade de parede), fixas, e as do ponto puxado. Com o Ctrl (guia solta)
   * nenhuma aparece, nem a do começo.
   */
  const showDraftGuides = (endGuides: readonly SmartGuide[], event: GuideKeys): void => {
    const startGuides = ctx.gesto.draftGuide === null || draftGuideMode(event, 'wall') === 'free' ? [] : ctx.gesto.draftGuide.startGuides
    ctx.showGuides({ guides: [...startGuides, ...endGuides], gaps: [] })
  }

  /**
   * Os 3 caminhos de Sala (retângulo, circular, polígono) passam por aqui:
   * sala desenhada dentro de outra vira sub-sala (cor da mãe, sem parede
   * duplicada, desenhada por cima) — `lib/roomNesting.ts`. Com "Criar sala
   * dentro" armado e a sala fora da mãe, avisa e cria sala normal.
   * `vizinhas`: as paredes soltas que crescem até ela, no mesmo Ctrl+Z.
   */
  const addRoomWithNesting = (draft: { region: Region; walls: Wall[] }, vizinhas: readonly PontaQueCresce[] = []) => {
    const store = useMapStore.getState()
    // Só as salas do piso em edição acolhem a sala nova: a do térreo, logo abaixo, não vira mãe da do 1º piso.
    const doPiso = ctx.doPisoEmEdicao(store.map)
    const placed = placeNewRoom(doPiso.regions, doPiso.walls, draft, store.pendingParentRoomId)
    store.addRoom(placed.region, placed.walls, vizinhas)
    store.setPendingParentRoom(null)
    if (placed.missedParent) {
      const name = placed.missedParent.room?.name.trim() ?? ''
      useToastStore.getState().push('info', name === '' ? 'A sala ficou fora da sala' : `A sala ficou fora de ${name}`)
    }
  }

  return { vertexMagnetTolerance, draftGuideMode, drawingGuideBoxes, startStrokeDraft, startShapeDraft, draftPointWithGuides, strokeDraftEnd, tracoDaParede, pontaEncostada, pontasDaLinhaLivre, vizinhasDoContorno, vizinhasDaForma, shapeDraftEnd, showDraftGuides, addRoomWithNesting }
}
