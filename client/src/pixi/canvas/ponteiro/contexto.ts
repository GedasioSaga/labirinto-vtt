import type { EstadoDoGesto } from '../estadoDoGesto'
import type { ParedeEncostada, PontaEncostada, PontaQueCresce } from '../../../lib/encostarParede'
import type { CloneableEntity } from '../../../lib/entityClone'
import type { FloorShapeKind } from '../../../lib/floorTool'
import type { HoverHit } from '../../../lib/hoverHitTest'
import type { PinosNoToque } from '../../../lib/marcadorDeContinente'
import type { SelectableHit } from '../../../lib/selectionHitTest'
import type { SelectionItem, SelectionSet } from '../../../lib/selectionModel'
import type { GuideOverlay, SmartGuide } from '../../../lib/smartGuides'
import type { CameraOrigin } from '../../../stores/followStore'
import type { CamadaDePinos } from '../../pinos/camadaDePinos'
import type { FloorPiece, MapData, Pin, Region, TipoMobilia, Token, Wall } from '../../../types/map'
import type { DrawingTool } from '../../../types/tools'
import type { criarGestoDoAbismo } from '../../abismoNoEditor'
import type { criarGestoDaAgua } from '../../aguaNoEditor'
import type { GestoDosTrilhos } from '../../trilhosNoEditor'
import type { GestoDoBairroNoEditor } from '../../bairroNoEditor'
import type { GestoDaCavernaNoEditor } from '../../cavernaNoEditor'
import type { GestoDasManchas } from '../../manchas/gestoDasManchas'
import type { GestoDasSoltas } from '../../soltas/gestoDasSoltas'
import type { GestoDoRelevoNoEditor } from '../../relevoNoEditor'
import type { criarGestoDoBarranco } from '../../barrancoNoEditor'
import type { criarGestoDosBlocos } from '../../blocosNoEditor'
import type { createCarimboAlcaGesture } from '../../carimboAlcaGesture'
import type { criarGestoDoCarimbo } from '../../carimboNoEditor'
import type { createCercaCurvaGesture } from '../../cercaCurvaGesture'
import type { createParedeCurvaGesture } from '../../paredeCurvaGesture'
import type { PorForma } from './porForma'
import type { TracoCurvo } from './tracoCurvo'
import type { createContaGotasGesture } from '../../contaGotasGesture'
import type { createDoorEndGesture } from '../../doorEndGesture'
import type { createDimensionLabelRenderer } from '../../drawDimensionLabel'
import type { createMeasurementIndicatorRenderer } from '../../drawMeasurementIndicator'
import type { createNomesDosLugaresRenderer } from '../../drawNomesDosLugares'
import type { createMarqueeHintRenderer } from '../../drawSelectionMarquee'
import type { createGlideDaCamera } from '../../glideDaCamera'
import type { SnapTargetKind } from '../../grid'
import type { createJudgeGesture } from '../../judgeGesture'
import type { createLaserGesture } from '../../laserGesture'
import type { criarGestoDoMuroDeFogo } from '../../muroDeFogoNoEditor'
import type { criarGestoDaNeblina } from '../../neblinaNoEditor'
import type { PocasNoEditor } from '../../pocaNoEditor'
import type { GasNoEditor } from '../../gasNoEditor'
import type { createNoiseGesture } from '../../noiseGesture'
import type { ArrastoDaEstacao } from '../../ferrovia/arrastoDaEstacao'
import type { ArrastoDoTrem } from '../../ferrovia/arrastoDoTrem'
import type { createPapelNoMapaGesture } from '../../papelNoMapaGesture'
import type { criarPassadaDaBorracha } from '../../passadaDaBorracha'
import type { criarGestoDaTextura, criarGestoDoPenhasco, criarGestoDoPincelDeRevelar } from '../../pinceisNoEditor'
import type { createRoomRotateGesture } from '../../roomRotateGesture'
import type { criarArrastoDoRotulo } from '../../rotuloDaSalaNoEditor'
import type { createSeloNoMapaGesture } from '../../seloNoMapaGesture'
import type { createStairHandleGesture } from '../../stairHandleGesture'
import type { createTokensRenderer } from '../../tokensRenderer'
import type { Camera, Point } from '../../world'
import type { BodyGuideDrag, DraftEnd, GuideKeys, NameEditorState } from '../tiposDoGesto'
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
 * O estado vivo do gesto (`mode`, os `dragging*`, os rascunhos...) é o
 * `gesto` (`estadoDoGesto.ts`): o canvas e os módulos leem e trocam o mesmo
 * objeto (`ctx.gesto.nome`). O resto do estado vivo (a câmera, o laser) é
 * get/set; campo sem `readonly` = algum módulo escreve nele.
 */
export interface ContextoDoPonteiro {
  readonly abrirETalvezArrastarPino: (map: MapData, pin: Pin, worldPoint: Point) => boolean
  readonly acrescentarAoCaminho: (ponto: Point) => void
  readonly activateLaserKey: () => void
  readonly addPathPoint: (worldPoint: Point, event: GuideKeys) => void
  readonly addRoomWithNesting: (draft: { region: Region; walls: Wall[]; }, vizinhas?: readonly PontaQueCresce[]) => void
  readonly alcasDaSelecao: ContextoDasAlcas
  /** O estado vivo do gesto (`canvas/estadoDoGesto.ts`): o canvas e os módulos leem e trocam o mesmo objeto. */
  readonly gesto: EstadoDoGesto
  readonly angleIndicatorContainer: Container
  readonly aoEscolherCasaRef: { readonly current: ((ponto: { x: number; y: number }) => void) | undefined }
  readonly aoEscolherFichaRef: { readonly current: ((tokenId: string) => void) | undefined }
  readonly app: Application
  readonly applyCamera: (next: Camera, origin: CameraOrigin) => void
  readonly applySnap: (point: Point, gridSize: number, target: SnapTargetKind, altKey: boolean, tokenCells?: number) => Point
  readonly areaMarqueeGraphics: Graphics
  readonly arrastoDoRotulo: ReturnType<typeof criarArrastoDoRotulo>
  readonly camera: Camera
  readonly cantoDoTracado: (naGrade: Point, bruto: Point, event: GuideKeys) => Point
  readonly carimboAlcaGesture: ReturnType<typeof createCarimboAlcaGesture>
  readonly cercaCurvaGesture: ReturnType<typeof createCercaCurvaGesture>
  readonly paredeCurvaGesture: ReturnType<typeof createParedeCurvaGesture>
  readonly tracoCurvo: TracoCurvo
  readonly clickSelectMap: (inteiro: MapData) => MapData
  readonly cliqueNaSelecao: (ponto: Point) => boolean
  readonly comecarMuroDeFogo: (ponto: Point, alt: boolean) => void
  readonly commitRegion: (points: Point[]) => void
  readonly computeViewport: () => { left: number; top: number; right: number; bottom: number; }
  readonly contaGotasArmado: () => boolean
  readonly contaGotasGesture: ReturnType<typeof createContaGotasGesture>
  readonly desenharAnelDoPincel: (centro: Point | null) => void
  readonly dimensionLabelRenderer: ReturnType<typeof createDimensionLabelRenderer>
  readonly direitoApagaBlocos: () => boolean
  readonly doorEndGesture: ReturnType<typeof createDoorEndGesture>
  readonly doPisoEmEdicao: (map: MapData) => MapData
  readonly draftGraphics: Graphics
  readonly draftPointWithGuides: (point: Point, gridTarget: "wall" | null, event: GuideKeys) => DraftEnd
  readonly drawCorridorDraft: (cursor: Point | null) => void
  readonly drawPathPreview: (cursor: Point | null) => void
  readonly drawRegionDraftPreview: (cursor: Point | null) => void
  /** O contêiner do canvas; o `useEffect` sai antes de montar nada quando ele falta. */
  readonly el: HTMLDivElement
  readonly encherAreaFechada: (point: Point) => void
  readonly endGuides: () => void
  readonly endTextEditing: () => void
  readonly esconderPontaPuxada: () => void
  readonly eSegundoToqueNoMesmoPonto: (x: number, y: number) => boolean
  readonly fazTracadoPontoAPonto: (tool: DrawingTool) => boolean
  /** Há um traçado de canto em canto aberto, em qualquer ferramenta? */
  readonly hasPointDraft: () => boolean
  readonly fecharArrastoDePonta: () => void
  readonly assentarQuemChega: () => void
  readonly fecharTracadoPontoAPonto: (tool: DrawingTool) => boolean
  readonly finishCorridor: (forma?: FloorShapeKind) => void
  readonly floorDraftFromDrag: (start: Point, rawEnd: Point, shiftKey: boolean, altKey: boolean) => { end: Point; piece: FloorPiece | null; dimension: { tool: "rect" | "room"; start: Point; end: Point; } | { tool: "ellipse"; center: Point; end: Point; } | { tool: "polygon-room"; center: Point; end: Point; sides: number; }; } | null
  readonly floorHitAt: (map: MapData, point: Point) => SelectableHit | null
  readonly gestoDaAgua: ReturnType<typeof criarGestoDaAgua>
  readonly gestoDosTrilhos: GestoDosTrilhos
  readonly gestoDoBairro: GestoDoBairroNoEditor
  readonly gestoDaCaverna: GestoDaCavernaNoEditor
  readonly gestoDasSoltas: GestoDasSoltas
  readonly gestoDasManchas: GestoDasManchas
  readonly porForma: PorForma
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
  readonly glideDaCamera: ReturnType<typeof createGlideDaCamera>
  readonly hitTestMap: (map: MapData) => MapData
  readonly hoverGraphics: Graphics
  readonly itemDoTerrenoNoClique: (map: MapData, worldPoint: Point, comShift: boolean) => SelectionItem | null
  readonly judgeGesture: ReturnType<typeof createJudgeGesture>
  readonly laserGesture: ReturnType<typeof createLaserGesture>
  readonly laserKeyTimer: ReturnType<typeof setTimeout> | null
  laserPointer: Point | null
  readonly marcarDesafioNoClique: (map: MapData, ponto: Point) => boolean
  readonly marcarPapelNoClique: (map: MapData, ponto: Point) => boolean
  /** OS PINOS NOVOS: o toque no monte ou com o leque aberto; `true` = o clique parou aqui. */
  readonly tocarNosPinos: (ponto: Point) => boolean
  readonly pinosNovos: CamadaDePinos
  readonly marqueeHint: ReturnType<typeof createMarqueeHintRenderer>
  readonly measurementIndicatorRenderer: ReturnType<typeof createMeasurementIndicatorRenderer>
  readonly menuDoTokenRef: { readonly current: { tem: (tokenId: string) => boolean; abrir: (tokenId: string, x: number, y: number) => void } | undefined }
  readonly mostrarPontaPuxada: (ancoras: readonly Point[], ponta: Point) => void
  readonly mostrarPreviaDoTracado: (worldPoint: Point, event: GuideKeys) => void
  readonly moveBodyWithGuides: (drag: BodyGuideDrag, worldPoint: Point, event: GuideKeys) => void
  readonly noiseGesture: ReturnType<typeof createNoiseGesture>
  readonly nomesDosLugares: ReturnType<typeof createNomesDosLugaresRenderer>
  readonly objetoPrendeOCliqueDePor: (map: MapData, ponto: Point) => boolean
  readonly onRoomCreatedRef: { readonly current: ((regionId: string) => void) | undefined }
  readonly onTravelPinRef: { readonly current: ((pinId: string) => void) | undefined }
  readonly openNameEditor: (next: NameEditorState) => void
  readonly papelAt: (map: MapData, point: Point) => DocumentoNoMapa | undefined
  readonly arrastoDoTrem: ArrastoDoTrem
  readonly arrastoDaEstacao: ArrastoDaEstacao
  readonly papelGesture: ReturnType<typeof createPapelNoMapaGesture>
  readonly passadaDaBorracha: ReturnType<typeof criarPassadaDaBorracha>
  readonly passoDoArrastoDaFicha: (tokenId: string, worldPoint: Point, teclas: GuideKeys) => void
  readonly pegarFichaDoApertoComCtrl: (aperto: { tokenId: string; pegouEm: Point; }) => boolean
  readonly pinAt: (map: MapData, point: Point) => Pin | null
  readonly pinosDaCena: (map: MapData) => ReadonlyMap<string, string>
  readonly pinosNoToque: (map: MapData) => PinosNoToque | undefined
  readonly pointWithGuides: (point: Point, gridTarget: SnapTargetKind, event: GuideKeys) => Point
  readonly pontaComGuiaEGrude: (point: Point, event: GuideKeys) => Point
  readonly redrawEditHandles: () => void
  readonly redrawHover: () => void
  readonly refreshAltMeasure: (agora: number) => void
  readonly resolveHoverAtIdle: (worldPoint: Point) => HoverHit
  readonly roomRotateGesture: ReturnType<typeof createRoomRotateGesture>
  readonly sceneState: () => ReturnType<typeof useMapStore.getState>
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
  readonly stairHandleGesture: ReturnType<typeof createStairHandleGesture>
  readonly startAltCloneOnceDragging: (screen: Point) => boolean
  readonly startDrawingGuideDrag: (drawingId: string, pointer: Point, moveLive: (id: string, dx: number, dy: number) => void) => BodyGuideDrag | null
  readonly startFloorGuideDrag: (pieceId: string, pointer: Point) => BodyGuideDrag | null
  readonly startPieceDrag: (event: { altKey: boolean; global: Point; }, id: string, clone: CloneableEntity | null, drag: (draggedId: string) => void) => void
  readonly startPropGuideDrag: (propId: string, pointer: Point, juntos?: readonly string[]) => BodyGuideDrag | null
  readonly startRoomGuideDrag: (regionId: string, pointer: Point) => BodyGuideDrag | null
  readonly startSelectionGuideDrag: (pointer: Point) => BodyGuideDrag | null
  readonly startShapeDraft: (worldPoint: Point, event: GuideKeys, endAlignsWithStart: boolean) => Point
  readonly startStairGuideDrag: (stairId: string, pointer: Point) => BodyGuideDrag | null
  readonly startStrokeDraft: (worldPoint: Point, event: GuideKeys) => Point
  readonly startTokenGuides: (tokenId: string) => void
  readonly startWallGuideDrag: (wallId: string, pointer: Point) => BodyGuideDrag | null
  readonly strokeDraftEnd: (start: Point, worldPoint: Point, event: GuideKeys) => DraftEnd
  readonly pontaEncostada: (paredeId: string, oposta: Point, ponta: Point) => PontaEncostada
  readonly vizinhasDaForma: (pontos: readonly Point[], event: GuideKeys) => PontaQueCresce[]
  readonly tracoDaParede: (start: Point, worldPoint: Point, event: GuideKeys) => ParedeEncostada & { readonly guides: SmartGuide[] }
  readonly tipoQueOCliquePoe: () => TipoMobilia | null
  readonly tokenComMenuEm: (ponto: { x: number; y: number; }) => Token | null
  readonly tokenDragDistanceRenderer: ReturnType<typeof createMeasurementIndicatorRenderer>
  readonly tokensRenderer: ReturnType<typeof createTokensRenderer>
  readonly toWorldPoint: (globalX: number, globalY: number) => { x: number; y: number; }
  readonly updateCursor: () => void
  readonly usaTracadoPontoAPonto: (tool: DrawingTool) => boolean
  readonly vertexMagnetTolerance: () => number
}
