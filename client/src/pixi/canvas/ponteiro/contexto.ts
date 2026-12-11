import type { CloneableEntity } from '../../../lib/entityClone'
import type { FloorShapeKind } from '../../../lib/floorTool'
import type { HoverHit, HoverTarget } from '../../../lib/hoverHitTest'
import type { PinosNoToque } from '../../../lib/marcadorDeContinente'
import type { Corner } from '../../../lib/objectTransform'
import type { RoomCorner } from '../../../lib/roomOps'
import type { SelectableHit } from '../../../lib/selectionHitTest'
import type { SelectionItem, SelectionSet } from '../../../lib/selectionModel'
import type { GuideOverlay, SmartGuide } from '../../../lib/smartGuides'
import type { CameraOrigin } from '../../../stores/followStore'
import type { FloorPiece, MapData, Pin, Region, TipoMobilia, Token, Wall } from '../../../types/map'
import type { DrawingTool } from '../../../types/tools'
import type { criarGestoDoAbismo } from '../../abismoNoEditor'
import type { criarGestoDaAgua } from '../../aguaNoEditor'
import type { criarGestoDoBarranco } from '../../barrancoNoEditor'
import type { criarGestoDosBlocos } from '../../blocosNoEditor'
import type { createCarimboAlcaGesture } from '../../carimboAlcaGesture'
import type { criarGestoDoCarimbo } from '../../carimboNoEditor'
import type { createCercaCurvaGesture } from '../../cercaCurvaGesture'
import type { createContaGotasGesture } from '../../contaGotasGesture'
import type { HoverKind, ResizeCorner } from '../../cursorPolicy'
import type { createDoorEndGesture } from '../../doorEndGesture'
import type { createDimensionLabelRenderer } from '../../drawDimensionLabel'
import type { createMeasurementIndicatorRenderer } from '../../drawMeasurementIndicator'
import type { createNomesDosLugaresRenderer } from '../../drawNomesDosLugares'
import type { createMarqueeHintRenderer } from '../../drawSelectionMarquee'
import type { createGlideDaCamera } from '../../glideDaCamera'
import type { SnapTargetKind } from '../../grid'
import type { createJudgeGesture } from '../../judgeGesture'
import type { createLaserGesture } from '../../laserGesture'
import type { ModoDoGesto } from '../../modoDoGesto'
import type { criarGestoDoMuroDeFogo } from '../../muroDeFogoNoEditor'
import type { criarGestoDaNeblina } from '../../neblinaNoEditor'
import type { createNoiseGesture } from '../../noiseGesture'
import type { createPapelNoMapaGesture } from '../../papelNoMapaGesture'
import type { criarPassadaDaBorracha } from '../../passadaDaBorracha'
import type { criarGestoDaTextura, criarGestoDoPenhasco, criarGestoDoPincelDeRevelar } from '../../pinceisNoEditor'
import type { createRoomRotateGesture } from '../../roomRotateGesture'
import type { criarArrastoDoRotulo } from '../../rotuloDaSalaNoEditor'
import type { createSeloNoMapaGesture } from '../../seloNoMapaGesture'
import type { createStairHandleGesture } from '../../stairHandleGesture'
import type { createTokensRenderer } from '../../tokensRenderer'
import type { Camera, Point } from '../../world'
import type { BodyGuideDrag, DraftEnd, GuideKeys, NameEditorState, PendingAltClone } from '../tiposDoGesto'
import type { ContextoDasAlcas } from './alcasDaSelecao'
import type { Application, Container, Graphics } from 'pixi.js'
import type { Dispatch, SetStateAction } from 'react'
import type { DocumentoNoMapa } from '../../../documentos/tipos'
import type { useMapStore } from '../../../stores/mapStore'

/**
 * O CONTEXTO DO PONTEIRO do editor (`PixiCanvas.tsx`, Fase 3 da arrumação): o
 * que o pointerdown, o pointerup, o pointerupoutside, o pointermove, o duplo
 * clique e o clique direito usam do `useEffect` gigante. O canvas monta o
 * objeto UMA vez, antes de ligar o pointerdown, e todos os módulos de
 * `canvas/ponteiro/` recebem o mesmo.
 *
 * O estado vivo do gesto (`mode`, os `dragging*`, os rascunhos...) continua
 * morando no `useEffect`: aqui ele é get/set sobre o `let` de lá, então o
 * canvas e os módulos leem e trocam sempre o mesmo valor. Campo sem
 * `readonly` = algum módulo escreve nele.
 */
export interface ContextoDoPonteiro {
  readonly abrirETalvezArrastarPino: (map: MapData, pin: Pin, worldPoint: Point) => boolean
  readonly acrescentarAoCaminho: (ponto: Point) => void
  readonly activateLaserKey: () => void
  readonly addPathPoint: (worldPoint: Point, event: GuideKeys) => void
  readonly addRoomWithNesting: (draft: { region: Region; walls: Wall[]; }) => void
  readonly alcasDaSelecao: ContextoDasAlcas
  altDragRegionSource: string | null
  readonly angleIndicatorContainer: Container
  readonly aoEscolherCasaRef: { readonly current: ((ponto: { x: number; y: number }) => void) | undefined }
  readonly aoEscolherFichaRef: { readonly current: ((tokenId: string) => void) | undefined }
  readonly app: Application
  readonly applyCamera: (next: Camera, origin: CameraOrigin) => void
  readonly applySnap: (point: Point, gridSize: number, target: SnapTargetKind, altKey: boolean, tokenCells?: number) => Point
  areaMarqueeClickItem: SelectionItem | null
  readonly areaMarqueeGraphics: Graphics
  areaMarqueeStart: Point | null
  areaSelectionDragBefore: MapData | null
  readonly arrastoDoRotulo: ReturnType<typeof criarArrastoDoRotulo>
  bodyDragSnapshot: MapData | null
  bodyGuideDrag: BodyGuideDrag | null
  readonly camera: Camera
  caminhoArrastando: boolean
  caminhoPontosNoArrasto: number
  readonly cantoDoTracado: (naGrade: Point, bruto: Point, event: GuideKeys) => Point
  readonly carimboAlcaGesture: ReturnType<typeof createCarimboAlcaGesture>
  readonly cercaCurvaGesture: ReturnType<typeof createCercaCurvaGesture>
  circleDraftCenter: Point | null
  readonly clickSelectMap: (inteiro: MapData) => MapData
  readonly cliqueNaSelecao: (ponto: Point) => boolean
  readonly comecarMuroDeFogo: (ponto: Point, alt: boolean) => void
  readonly commitRegion: (points: Point[]) => void
  readonly computeViewport: () => { left: number; top: number; right: number; bottom: number; }
  concealDraftRawStart: Point | null
  concealDraftStart: Point | null
  readonly contaGotasArmado: () => boolean
  readonly contaGotasGesture: ReturnType<typeof createContaGotasGesture>
  corridorDraftPoints: Point[]
  ctrlTokenPress: { tokenId: string; pressScreen: Point; pegouEm: Point } | null
  curveDraftPoints: Point[]
  curveDragSnapshot: MapData | null
  readonly desenharAnelDoPincel: (centro: Point | null) => void
  readonly dimensionLabelRenderer: ReturnType<typeof createDimensionLabelRenderer>
  readonly direitoApagaBlocos: () => boolean
  readonly doorEndGesture: ReturnType<typeof createDoorEndGesture>
  readonly doPisoEmEdicao: (map: MapData) => MapData
  readonly draftGraphics: Graphics
  readonly draftPointWithGuides: (point: Point, gridTarget: "wall" | null, event: GuideKeys) => DraftEnd
  draggingCurveId: string | null
  readonly draggingCurvePointIndex: number
  draggingKeyPointDrawingId: string | null
  readonly draggingKeyPointIndex: number
  draggingLightId: string | null
  draggingLineId: string | null
  readonly draggingLinePointIndex: 0 | 1
  draggingPinId: string | null
  draggingRegionBodyId: string | null
  draggingRegionId: string | null
  readonly draggingRegionPointIndex: number
  draggingTokenId: string | null
  draggingWallBodyId: string | null
  draggingWallPointId: string | null
  readonly draggingWallPointIndex: 0 | 1
  readonly drawCorridorDraft: (cursor: Point | null) => void
  readonly drawPathPreview: (cursor: Point | null) => void
  readonly drawRegionDraftPreview: (cursor: Point | null) => void
  /** O contêiner do canvas; o `useEffect` sai antes de montar nada quando ele falta. */
  readonly el: HTMLDivElement
  ellipseDraftCenter: Point | null
  readonly encherAreaFechada: (point: Point) => void
  readonly endGuides: () => void
  readonly endTextEditing: () => void
  readonly esconderPontaPuxada: () => void
  readonly eSegundoToqueNoMesmoPonto: (x: number, y: number) => boolean
  readonly fazTracadoPontoAPonto: (tool: DrawingTool) => boolean
  fechadoPorDoisToquesEmMs: number
  readonly fecharArrastoDePonta: () => void
  readonly fecharTracadoPontoAPonto: (tool: DrawingTool) => boolean
  readonly finishCorridor: (forma?: FloorShapeKind) => void
  readonly floorDraftFromDrag: (start: Point, rawEnd: Point, shiftKey: boolean, altKey: boolean) => { end: Point; piece: FloorPiece | null; dimension: { tool: "rect" | "room"; start: Point; end: Point; } | { tool: "ellipse"; center: Point; end: Point; } | { tool: "polygon-room"; center: Point; end: Point; sides: number; }; } | null
  floorDraftStart: Point | null
  readonly floorHitAt: (map: MapData, point: Point) => SelectableHit | null
  freehandDraftPoints: Point[]
  readonly gestoDaAgua: ReturnType<typeof criarGestoDaAgua>
  readonly gestoDaNeblina: ReturnType<typeof criarGestoDaNeblina>
  readonly gestoDaTextura: ReturnType<typeof criarGestoDaTextura>
  readonly gestoDoAbismo: ReturnType<typeof criarGestoDoAbismo>
  readonly gestoDoBarranco: ReturnType<typeof criarGestoDoBarranco>
  readonly gestoDoCarimbo: ReturnType<typeof criarGestoDoCarimbo>
  readonly gestoDoMuroDeFogo: ReturnType<typeof criarGestoDoMuroDeFogo>
  readonly gestoDoPenhasco: ReturnType<typeof criarGestoDoPenhasco>
  readonly gestoDoPincelDeRevelar: ReturnType<typeof criarGestoDoPincelDeRevelar>
  readonly gestoDosBlocos: ReturnType<typeof criarGestoDosBlocos>
  readonly glideDaCamera: ReturnType<typeof createGlideDaCamera>
  readonly hitTestMap: (map: MapData) => MapData
  hoverCorner: ResizeCorner | null
  readonly hoverGraphics: Graphics
  hoverGroupPoint: Point | null
  hoverKind: HoverKind
  hoverTarget: HoverTarget | null
  readonly itemDoTerrenoNoClique: (map: MapData, worldPoint: Point, comShift: boolean) => SelectionItem | null
  readonly judgeGesture: ReturnType<typeof createJudgeGesture>
  keyPointDragBase: MapData | null
  readonly keyPointDragSnaps: boolean
  keyPointDragSnapshot: MapData | null
  readonly keyPointGrabOffset: Point
  readonly laserGesture: ReturnType<typeof createLaserGesture>
  readonly laserKeyTimer: ReturnType<typeof setTimeout> | null
  laserPointer: Point | null
  lastPoint: { x: number; y: number; }
  lightDraftCenter: Point | null
  lightDraftRawStart: Point | null
  lightRadiusDragSnapshot: MapData | null
  lineDraftStart: Point | null
  readonly marcarDesafioNoClique: (map: MapData, ponto: Point) => boolean
  readonly marcarPapelNoClique: (map: MapData, ponto: Point) => boolean
  readonly marqueeHint: ReturnType<typeof createMarqueeHintRenderer>
  measureDraftStart: Point | null
  readonly measurementIndicatorRenderer: ReturnType<typeof createMeasurementIndicatorRenderer>
  readonly menuDoTokenRef: { readonly current: { tem: (tokenId: string) => boolean; abrir: (tokenId: string, x: number, y: number) => void } | undefined }
  mode: ModoDoGesto
  readonly mostrarPontaPuxada: (ancoras: readonly Point[], ponta: Point) => void
  readonly mostrarPreviaDoTracado: (worldPoint: Point, event: GuideKeys) => void
  readonly moveBodyWithGuides: (drag: BodyGuideDrag, worldPoint: Point, event: GuideKeys) => void
  readonly noiseGesture: ReturnType<typeof createNoiseGesture>
  readonly nomesDosLugares: ReturnType<typeof createNomesDosLugaresRenderer>
  readonly objetoPrendeOCliqueDePor: (map: MapData, ponto: Point) => boolean
  readonly onRoomCreatedRef: { readonly current: ((regionId: string) => void) | undefined }
  readonly onTravelPinRef: { readonly current: ((pinId: string) => void) | undefined }
  readonly openNameEditor: (next: NameEditorState) => void
  panPathLearned: boolean
  readonly papelAt: (map: MapData, point: Point) => DocumentoNoMapa | undefined
  readonly papelGesture: ReturnType<typeof createPapelNoMapaGesture>
  readonly passadaDaBorracha: ReturnType<typeof criarPassadaDaBorracha>
  readonly passoDoArrastoDaFicha: (tokenId: string, worldPoint: Point, teclas: GuideKeys) => void
  readonly pegarFichaDoApertoComCtrl: (aperto: { tokenId: string; pegouEm: Point; }) => boolean
  pendingAltClone: PendingAltClone | null
  readonly pinAt: (map: MapData, point: Point) => Pin | null
  pinDragOffset: Point | null
  pinDragSnapshot: MapData | null
  readonly pinosDaCena: (map: MapData) => ReadonlyMap<string, string>
  readonly pinosNoToque: (map: MapData) => PinosNoToque | undefined
  readonly pointDragAnchors: Point[]
  readonly pointWithGuides: (point: Point, gridTarget: SnapTargetKind, event: GuideKeys) => Point
  polygonDraftCenter: Point | null
  polygonDraftPoints: Point[]
  polygonDraftSides: number
  readonly pontaComGuiaEGrude: (point: Point, event: GuideKeys) => Point
  portaDoCliqueDireito: Wall | null
  propDragSnapshot: MapData | null
  rectDraftStart: Point | null
  readonly redrawEditHandles: () => void
  readonly redrawHover: () => void
  readonly refreshAltMeasure: (agora: number) => void
  regionDraftPoints: Point[]
  regionDraftRawStart: Point | null
  regionDraftStart: Point | null
  resizingCorner: RoomCorner | null
  resizingDrawingCorner: Corner | null
  resizingDrawingId: string | null
  resizingDrawingSnapshot: MapData | null
  resizingPropCorner: Corner | null
  resizingPropId: string | null
  resizingPropSnapshot: MapData | null
  resizingRoomId: string | null
  resizingTokenId: string | null
  resizingTokenSnapshot: MapData | null
  readonly resolveHoverAtIdle: (worldPoint: Point) => HoverHit
  roomCornerDragSnapshot: MapData | null
  roomDraftStart: Point | null
  readonly roomRotateGesture: ReturnType<typeof createRoomRotateGesture>
  readonly sceneState: () => ReturnType<typeof useMapStore.getState>
  selecaoDoCliqueDireito: boolean
  readonly selectionOnClick: (map: MapData, item: SelectionItem) => SelectionSet
  readonly seloAt: (map: MapData, point: Point) => Pin | null
  readonly seloEscolhidoNoPiso: (map: MapData) => Pin | undefined
  readonly seloGesture: ReturnType<typeof createSeloNoMapaGesture>
  readonly setDoorMenu: Dispatch<SetStateAction<{ wallId: string; x: number; y: number; } | null>>
  readonly setMenuDaSelecao: Dispatch<SetStateAction<{ x: number; y: number; } | null>>
  readonly shapeDraftEnd: (start: Point, point: Point, constrainTool: "room" | "rect" | "ellipse" | null, event: GuideKeys & { shiftKey: boolean; }) => DraftEnd
  readonly showDraftGuides: (endGuides: readonly SmartGuide[], event: GuideKeys) => void
  readonly showGuides: (overlay: GuideOverlay) => void
  readonly showPathPreview: (worldPoint: Point, event: GuideKeys) => void
  readonly snapLigado: (target: SnapTargetKind, altKey: boolean) => boolean
  readonly spaceHeld: boolean
  stairDraftStart: Point | null
  readonly stairHandleGesture: ReturnType<typeof createStairHandleGesture>
  readonly startAltCloneOnceDragging: (screen: Point) => boolean
  readonly startDrawingGuideDrag: (drawingId: string, pointer: Point, moveLive: (id: string, dx: number, dy: number) => void) => BodyGuideDrag | null
  readonly startFloorGuideDrag: (pieceId: string, pointer: Point) => BodyGuideDrag | null
  readonly startPieceDrag: (event: { altKey: boolean; global: Point; }, id: string, clone: CloneableEntity | null, drag: (draggedId: string) => void) => void
  readonly startPropGuideDrag: (propId: string, pointer: Point) => BodyGuideDrag | null
  readonly startRoomGuideDrag: (regionId: string, pointer: Point) => BodyGuideDrag | null
  readonly startSelectionGuideDrag: (pointer: Point) => BodyGuideDrag | null
  readonly startShapeDraft: (worldPoint: Point, event: GuideKeys, endAlignsWithStart: boolean) => Point
  readonly startStairGuideDrag: (stairId: string, pointer: Point) => BodyGuideDrag | null
  readonly startStrokeDraft: (worldPoint: Point, event: GuideKeys) => Point
  readonly startTokenGuides: (tokenId: string) => void
  readonly startWallGuideDrag: (wallId: string, pointer: Point) => BodyGuideDrag | null
  readonly strokeDraftEnd: (start: Point, worldPoint: Point, event: GuideKeys) => DraftEnd
  textEditingId: string | null
  textEditingReplacesAll: boolean
  readonly tipoQueOCliquePoe: () => TipoMobilia | null
  readonly tokenComMenuEm: (ponto: { x: number; y: number; }) => Token | null
  tokenDoCliqueDireito: boolean
  readonly tokenDragDistanceRenderer: ReturnType<typeof createMeasurementIndicatorRenderer>
  tokenDragLastShown: string | null
  tokenDragLifted: boolean
  tokenDragOrigin: Point | null
  tokenDragPegada: Point
  tokenDragSnapshot: MapData | null
  tokenPlacementPoint: Point | null
  readonly tokensRenderer: ReturnType<typeof createTokensRenderer>
  readonly toWorldPoint: (globalX: number, globalY: number) => { x: number; y: number; }
  travelPress: { pinId: string; x: number; y: number; moved: boolean } | null
  ultimoToqueDoTracado: { x: number; y: number; soltoEmMs: number } | null
  readonly updateCursor: () => void
  readonly usaTracadoPontoAPonto: (tool: DrawingTool) => boolean
  readonly vertexMagnetTolerance: () => number
  wallDraftStart: Point | null
}
