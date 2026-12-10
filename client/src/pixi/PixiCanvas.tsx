import { criarPisoDeBaixoNoEditor } from './pisoDeBaixoNoEditor'
import { alturaDoPiso } from '../lib/pisos'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { ATRIBUTO_COLA_IMAGEM } from '../components/PinImageDrop'
import { DoorContextMenu } from '../components/DoorContextMenu'
import { MenuDaSelecao } from '../components/MenuDaSelecao'
import { ComSaida } from '../components/grimorio/ComSaida'
import { Application, Container, Graphics, Sprite, Texture, Assets, Rectangle } from 'pixi.js'
import { dataUrlToBytes, imageExportScale, mapForImageExport, type ImageExportOptions, type MapImageExporter } from '../lib/mapImageExport'
import { MINIATURA_LARGURA_PX, MINIATURA_SUPERAMOSTRA, planoDaMiniatura, reduzirParaMiniatura, type FabricanteDeMiniatura } from '../lib/miniaturaDaCena'
import { registrarNaSonda } from '../lib/sondaDeDesempenho'
import { criarDesenhoSobPedido, type DesenhoSobPedido } from './desenhoSobPedido'
import { convertFileSrc } from '@tauri-apps/api/core'
import { currentRendererResolution, watchDevicePixelRatio } from './rendererResolution'
import type { Drawing, Light, LugarDoDesafio, MapData, Pin, Prop, Region, Stair, Token, TokenContract, Wall } from '../types/map'
import type { DrawingTool } from '../types/tools'
import { ligarSinalDeGesto, SEM_ESCOLHA, useMapStore } from '../stores/mapStore'
import { useFechaduraDoMestreStore } from '../stores/fechaduraDoMestreStore'
import { fechaduraParaOMestre } from '../net/fechaduraDoMestre'
import { comFichaPropriaNasCopias } from '../stores/fichaPropriaDoToken'
import { useFerramentaDaAgua } from '../stores/ferramentaDaAgua'
import { pontosMinimos } from '../lib/agua/dados'
import { definirEstiloDaCena, desenhadoLigado, estiloDoMapa, versaoDoEstilo } from '../lib/estiloDoMapa'
import { criarCamadaDePiso, formasDoPisoDoChao, type ContextoDoPiso } from './pisoDesenhado'
import { criarCaminhosDesenhados } from './caminhoDesenhado'
import { mapaDoPiso } from '../lib/pisos'
import { camadaTravadaNaBorrachaNoPiso, camadaTravadaNoPiso, hoverNoPiso, pecaDeChaoNoPiso, selecaoDoLacoNoPiso } from '../lib/pisoEmEdicao'
import { runClipboardShortcut } from '../stores/mapClipboard'
import { equipesAtivas, periodoDaSessao, personagensAtivos, sistemaAtivo, unlinkedTravelPinIds, useAdventureStore } from '../stores/adventureStore'
import { useRpgStore } from '../stores/rpgStore'
import { vidasDaCena, type VidasDaCena } from '../lib/vidaDaFicha'
import { subscribeToGridRedraw } from '../stores/gridSubscription'
import { criarPortaoDaVista } from './vistaCoberta'
import { criarGradeDaBatalha } from './gradeDaBatalha'
import { criarFiosDaBatalha } from './fiosDaBatalha'
import { criarAlcanceDaBatalha } from './alcanceDaBatalha'
import { criarAlcanceDoGolpe } from './alcanceDoGolpe'
import { aurasNoMapa, criarAurasDaBatalha } from './drawAuras'
import { desenharZonasNaCamada, zonasNoMapa } from './drawZonas'
import { casasDaMuralha, muralhasDasZonas } from '../lib/batalha/zona'
import { mirasParaDesenhar, useMiraNoMapa } from '../stores/batalha/miraNoMapa'
import { criarCalculoDoAlcance } from '../lib/batalha/alcanceNoCampo'
import { acoesDaCarta } from '../lib/batalha/golpe'
import { cartaDaVez } from '../lib/batalha/turnos'
import type { Casa } from '../lib/batalha/blocos'
import { CAMPO_VAZIO, campoDoMestre, type CampoDaBatalha } from '../lib/batalha/marcasNoCampo'
import { useBatalhaStore } from '../stores/batalhaStore'
import { andarDoMestreNaBatalha as andarDoMestre, type BatalhasDoArrasto } from '../stores/batalha/arrastoDoMestre'
import { useBatalhaDBTStore } from '../stores/batalhaDBTStore'
import { esperarAGpuSossegar, preaquecerContornoDoChao, proximaTarefa } from './aberturaDoEditor'
import { useFollowStore, type CameraOrigin } from '../stores/followStore'
import { subscribeToShapesRedraw } from '../stores/shapesSubscription'
import { subscribeToTokensRedraw } from '../stores/tokensSubscription'
import { alternarPausaDosNpcs } from '../stores/npcsAndando'
import { usePatrulhaAndandoStore } from '../stores/patrulhaAndandoStore'
import { subscribeToBackgroundRedraw } from '../stores/backgroundSubscription'
import { panBy, zoomAt, angleDegrees, contentBounds, fitCamera, freeArea, freeAreaCenter, revealScale, type Bounds, type Camera, type Point } from './world'
import { resolveCursor, type HoverKind, type ResizeCorner } from './cursorPolicy'
import { resolveMapWheel } from './wheelGesture'
import { resolveShortcut, type ShortcutEvent } from '../lib/keymap'
import { ROOM_CIRCLE_SIDES } from '../lib/roomCircle'
// Onda 2, item 15 (Frente B) — hit-test + desenho do anel de hover.
import type { HoverHit, HoverTarget } from '../lib/hoverHitTest'
import { drawHover } from './drawHover'
// Onda 2, item 16 (Frente C) — número ao vivo durante o arrasto de forma.
import { dimensionLabel, formatAngleLabel, lengthAndAngleLabel, type DimensionDraft } from '../lib/dimensionText'
import { createDimensionLabelRenderer } from './drawDimensionLabel'
// Onda 2, item 14 (Frente E) — Shift trava proporção em rect/room/ellipse.
import { constrainDraft } from '../lib/shapeConstraint'
import type { SnapTargetKind } from './grid'
import { drawGrid } from './drawGrid'
import { computeVisibleHexCenters } from './hexGrid'
import { drawHexGrid } from './drawHexGrid'
import { computeVisibleTriEdges } from './triGrid'
import { drawTriGrid } from './drawTriGrid'
import { computeAlignedGridLines, type GridAlignResult } from '../lib/gridAlign'
import { drawGridAlignOverlay } from './drawGridAlignOverlay'
import { isHidden, canInteract } from '../lib/itemTransform'
import { criarPintorDeParedes, type PintorDeParedes } from './paredesDesenhadas'
import { createAnimadorDePortas } from './animadorDePortas'
import { tocarSomDePorta } from '../portas/somDePorta'
import { drawStairs } from './drawStairs'
import { createLightsRenderer } from './drawLights'
import { TINTA_NO_EDITOR, criarMapaDeLuz, criarRevisao, tintaDaCena } from './mapaDeLuz'
import { luzAcesaNoPeriodo } from '../lib/periodo'
import { temaDoPiso } from '../lib/temasDoAmbiente'
import { visionSegments, type Segment } from '../lib/visibility'
import { chaoQueLimita } from '../lib/offFloor'
import { createRegionsRenderer, resolveHighlightedRegionId } from './drawRegions'
import { createRelevoRenderer, type EntradaDoRelevo } from './drawRelevo'
import { createTexturasRenderer, soltarPintura, vistaDaCamera, type EntradaDasTexturas } from './drawTexturas'
import { raioDoPincelDeTextura } from '../lib/texturas'
import { createCarimbosRenderer } from './drawCarimbos'
import { carimboDestravado, carimboPorId, raioDoSpray } from '../lib/carimbos'
import { isStairPin } from '../lib/stairTravel'
import { terrenoNoPonto } from '../lib/terrenoNaSelecao'
import { regioesDaTerra, relevoLigado, unidadeDoRelevo } from '../lib/relevo'
import { criarDesenhoDoBarranco } from './drawBarranco'
import { criarDesenhoDoAbismo } from './drawAbismo'
import { criarGestoDoAbismo } from './abismoNoEditor'
import { abismoNoPonto, carimbosComOsAbismos } from '../lib/abismo'
import { ehLuzDeItem, luzesDosItens, luzesDosItensLembradas } from '../lib/luzDoItem'
import { abismosDoMapa } from '../lib/abismoPintado'
import { useFerramentaDoAbismo } from '../stores/ferramentaDoAbismo'
import { criarGestoDoBarranco } from './barrancoNoEditor'
import { criarGestoDaAgua } from './aguaNoEditor'
import { criarGestoDoMuroDeFogo } from './muroDeFogoNoEditor'
import { gestoMexeNoMapa, type ModoDoGesto } from './modoDoGesto'
import { criarGestoDaTextura, criarGestoDoPenhasco, criarGestoDoPincelDeRevelar } from './pinceisNoEditor'
import { criarGestoDoCarimbo } from './carimboNoEditor'
import { criarEscolhaNoCanvas } from './escolhaDoEditor'
import { criarGestoDosBlocos } from './blocosNoEditor'
import { criarArrastoDoRotulo } from './rotuloDaSalaNoEditor'
import { criarPassadaDaBorracha } from './passadaDaBorracha'
import { criarAguaDoMapa } from './aguaDoMapa'
import { criarCachoeiraDoMapa } from './cachoeiraDoMapa'
import { entornoDaAgua, type EntornoDaAgua } from '../lib/agua/entorno'
import { criarGestoDaNeblina, criarNeblinaDoEditor, raioDoPincelDeNeblina } from './neblinaNoEditor'
import { usePincelDaNeblina } from '../stores/pincelDaNeblina'
import { criarParticulasDoMapa } from './particulasDoMapa'
import { particulasDoMestre } from '../lib/particulasDaCena'
import { createNomesDosLugaresRenderer } from './drawNomesDosLugares'
import { lugaresComNome, nomesDosLugaresLigados, regioesSemPilula } from '../lib/nomesDosLugares'
import { createNuvensRenderer } from './drawNuvens'
import { nuvensLigadas } from '../lib/nuvens'
import { contornoDoGrupoAparece, createShapesRedrawer, paintedTextLayer, TIPOS_SO_COM_CONTORNO, type ShapesLayer, type ShapesSnapshot } from './shapesRedraw'
import { createMontadorEmFatias } from './montagemEmFatias'
import { createRoomNamesRenderer, findRoomLabelAt, roomLabelEditorLook, roomLabelFontSize, roomLabelText, type RoomLabelEditorLook } from './drawRoomNames'
import { createFloorRenderer, drawFloorDraft } from './drawFloor'
import { drawMapLines, drawMapMarkers } from './drawMapLines'
import { drawMapFrame } from './drawMapFrame'
import { createDebouncedTask, syncWorldTextResolution } from './textResolution'
import { createZoomDaRoda } from './zoomDaRoda'
import { createGlideDaCamera } from './glideDaCamera'
import { registrarCameraDaBatalha } from './cameraDaBatalha'
import { registrarFichasDoImpacto } from './impactoNasFichas'
import { ENDIREITAR_FANTASMA_LABEL, criarFantasmaDoEndireitar, tracosDoEndireitar } from './straightenGhost'
import { pixelGrid, snapToPhysicalPixel } from './pixelAlign'
import { buildFloorMask } from './floorMask'
import { layoutMapFrame } from '../lib/mapFrame'
import { hexToRgb, rasterizeMinimap } from '../lib/minimapRaster'
import { compileFloor, pieceBounds, pontosDoCorredor, shapeCenter } from '../lib/floorSdf'

/** Subamostras por eixo do render fiel: 4×4 é o que reproduz o antisserrilhado dos mapas de referência. */
const MINIMAP_RASTER_SAMPLES = 4
/** TERRENO ALTO: espera máxima para a ficha do térreo que anda aparecer na planta borrada do editor (fica borrada: não pede todo quadro). */
const FOLGA_DA_PLANTA_MS = 200
/** O traçado ponto a ponto que ficou aberto quando o mestre trocou de cena ou de piso. */
const TRACADO_DE_OUTRO_LUGAR_TEXT = 'Traçado descartado: ele era da cena ou do piso de antes'
import type { FloorPiece, FloorShape, MapFrame, TipoMobilia } from '../types/map'
import {
  buildCorridorShape,
  buildFloorPiece,
  buildFloorShapeFromDrag,
  clampFloorPolygonSides,
  corridorDraftOnShapeChange,
  isFloorDragShape,
  pincelDeBlocosApaga,
} from '../lib/floorTool'
import type { FloorShapeKind } from '../lib/floorTool'
import { mapFloorClip } from '../lib/floorContour'
import { buildCaminhoShape, comTerreno, PASSO_DO_TRACO_EM_CASAS, pecasLisas } from '../lib/terrenoDoChao'
import { useTerrenoStore } from '../stores/terrenoStore'
import { criarTerrenoDoChao } from './terrenoDoChao'
import { pecaNaCamada } from '../lib/camadasDoChao'

/** Referência estável: camada oculta não força recalcular o contorno a cada redraw. */
const EMPTY_FLOOR: FloorPiece[] = []
/** Sem Chão Liso desenhado (modo imagem): a mesma lista vazia, para o entorno da água ficar guardado. */
const SEM_CHAO_DA_AGUA: readonly FloorPiece[] = []
/** CAMADAS: faixas cujo renderer é um só (cache por id) e só MUDA a vista de nó; o nó criado que sai devolve as vistas ao de hoje. */
const FAIXAS_DE_VISTA_UNICA: ReadonlySet<string> = new Set(['tokensContainer', 'telhadosContainer'])
/** Grade FORA do piso no editor: bem apagada e clara. A cor do usuário (escura,
 *  feita para aparecer sobre o chão) some no fundo 0x2b2b2b. */
const OUTSIDE_FLOOR_GRID_COLOR = 0xd8d8d8
const OUTSIDE_FLOOR_GRID_ALPHA = 0.08
// Onda 3, item 21 (Frente E) — moldura do mapa (contorno + sombra fora dela).
import { drawMapBounds, mapBoundsRect } from './drawMapBounds'
import { createTokensRenderer } from './tokensRenderer'
import { pastilhasDasFichasDoMapa, tokensComAsPastilhas } from '../lib/condicoes/pastilhas'
import { tokensComAsAurasDasFormas, type TipoDeAura } from '../lib/auras'
import { aurasDasFormasDoMapa } from '../lib/batalha/transformacao'
import { useCondicoesPropriasStore } from '../stores/condicoesPropriasStore'
import type { FotosDaForma, SelosNasFichas } from './tokenPhotoSprite'
import { createFantasmaDeTesteRenderer } from './fantasmaDeTeste'
import { fantasmaNaCena } from './drawFantasmaDeTeste'
import type { FantasmaDeTeste } from '../net/visaoDeTeste/tipos'
import { consumirMovimentosRemotos, estatuasEmpurradasAgora } from '../lib/movimentoRemoto'
import { acompanharEstatuas, avancarDeslizes, criarRastroDasEstatuas } from '../puzzles/estatuas/deslizeDaEstatua'
import { idsDasEstatuasNoMapa } from '../puzzles/estatuas/estatuasQueAndam'
import { createDestinationsRenderer, createSignalsRenderer } from './drawSignals'
import { useSignalStore } from '../stores/signalStore'
import { useDestinationStore } from '../stores/destinationStore'
import { createLaserPool, createLaserRenderer } from './drawLaser'
import { isLaserArmed, useLaserStore } from '../stores/laserStore'
import { usePlayerLaserStore } from '../stores/playerLaserStore'
import { useMedidasDosJogadoresStore } from '../stores/medidasDosJogadoresStore'
import { createMedidasDosJogadoresRenderer } from './drawMedidasDosJogadores'
import { useVisaoDosJogadoresStore, type RaiosDaSessao } from '../stores/visaoDosJogadoresStore'
import { aneisDaVisao, type AnelDaVisao } from '../lib/visaoDosJogadores'
import { personagensCegos } from '../lib/cegueira/fichasCegas'
import { criarCamadaDaVisaoDosJogadores } from './drawVisaoDosJogadores'
import { useNoiseStore } from '../stores/noiseStore'
import { createNoiseGesture } from './noiseGesture'
import { useContaGotasStore } from '../stores/contaGotasStore'
import { createContaGotasGesture } from './contaGotasGesture'
import { pixelDaTela, rgbaParaHex } from '../lib/contaGotas'
import { useAwayTokensStore } from '../stores/awayTokensStore'
import { useDonosDasFichasStore } from '../stores/donosDasFichasStore'
import { coresDosPinos, type PinosNoToque } from '../lib/marcadorDeContinente'
import { createLaserGesture } from './laserGesture'
import { LASER_KEY_TAP_MS, isLaserKey } from '../lib/laser'
import { createMeasurementIndicatorRenderer } from './drawMeasurementIndicator'
import {
  drawWallDraft,
  drawStairDraft,
  drawRegionDraft,
  drawFreehandDraft,
  drawLineDraft,
  drawCircleDraft,
  drawRectDraft,
  drawEllipseDraft,
  drawPolygonDraft,
  drawPathDraft,
  drawCurveDraft,
  drawRoomDraft,
  drawRegularPolygonDraft,
  drawLightDraft,
} from './drawDraft'
import { findTokenAt, snapPointForTarget } from './tokenInteraction'
import { seatTokenCenter, tokenSizeInSquares } from '../lib/tokenSize'
import { luzSolta } from '../lib/presetsDeLuz'
import { definirPeriodoDaSombra } from '../lib/sombra'
import {
  isValidWallDraft,
  buildWallFromDraft,
  buildRegionFromPoints,
  isValidFreehandDraft,
  buildFreehandDrawing,
  isValidLineDraft,
  buildLineDrawing,
  isValidCircleDraft,
  buildCircleDrawing,
  isValidRectDraft,
  buildRectDrawing,
  isValidEllipseDraft,
  buildEllipseDrawing,
  isValidPolygonDraft,
  buildPolygonDrawing,
  isValidPathDraft,
  buildPathDrawing,
  isValidCurveDraft,
  buildCurveDrawing,
  buildTextDrawing,
  isValidRoomDraft,
  buildRoomFromDraft,
  isValidRegularPolygonDraft,
  buildRegularPolygonRoomFromDraft,
  normalizeDraftPolygonPoints,
  isValidFreeRoomDraft,
  buildFreeRoomFromPoints,
  isValidFreeWallDraft,
  buildFreeWallsFromPoints,
} from '../lib/drawingFactory'
import { tracadoDaSalaLivre } from '../lib/tracadoDaSalaLivre'
import { createPropsRenderer, HIDDEN_PROP_GHOST_ALPHA } from './drawProps'
import { createFogosDoMapa } from './fogosDoMapa'
import { createEstrelasDosItens } from './estrelasDosItens'
import { createJudgeDoMapa } from './judgeDoMapa'
import { createJudgeGesture } from './judgeGesture'
import type { JudgeNaCena } from '../lib/batalha/judge'
import { ehSoRealceNoMapa } from '../lib/batalha/realceNoMapa'
import { createConcealZonesRenderer } from './drawConcealZones'
import { drawHazardAreas } from './drawHazards'
import { drawFaccoes } from './drawFaccoes'
import { pinturaDeFaccoes } from '../lib/faccoes'
import { useTerritorioStore } from '../stores/territorioStore'
import { hazardAreas } from '../lib/hazards'
import { drawAreaTriggers } from './drawAreaTriggers'
import { areaTriggerAreas } from '../lib/areaTriggers'
import { drawConveyorMarks } from './drawConveyors'
import { conveyorMarks, NO_CONVEYOR_MARKS } from '../lib/conveyorMarks'
import { alertasNoEditor, drawWatchCones, haGuardaNoMapa } from './drawNpcWatch'
import { drawPerigos } from './drawPerigos'
import { drawPatrolRoutes } from './drawNpcPatrol'
import { caixaDoSelo, createPinsRenderer, drawSeloSelecionado, seloParaGirar, type MiniaturasDosPinos } from './drawPins'
import { drawMarcas } from './drawMarcas'
import { caixaDoPapel, drawDocumentos, drawPapelSelecionado, raioDoToqueNoPapel } from './drawDocumentos'
import { createPapelNoMapaGesture } from './papelNoMapaGesture'
import { createSeloNoMapaGesture } from './seloNoMapaGesture'
import { criarSelosDosObjetos, selosAcimaDosObjetos } from './selosDosObjetos'
import { abrivelParaJogador } from '../lib/conteudoDoObjeto'
import { documentosDoMapa, novoIdDoPapel, novoPapelNoMapa, papeisDoMestre, papelNoLugar, papelNoPonto } from '../documentos/noMapa'
import { papeisDaBiblioteca } from '../documentos/recorte'
import type { LugarDoDocumento } from '../documentos/tipos'
import { useDocumentosStore } from '../stores/documentosStore'
import { useDocumentosDoMestreStore } from '../components/documentos/documentosDoMestreStore'
import { findConcealZoneAt } from '../lib/concealZones'
import { findPinAt, pinKindAfterShortcut, pinNameScale, pinSizeFloor, pinSizeFloorFor, pinSizeScale, pinTapTolerance } from '../lib/pins'
import { desafiosDo, patchDoOutroLugar, pinosDosDesafios, seloDoPonto } from '../lib/desafios'
import { useDesafiosStore } from '../stores/desafiosStore'
import { useLivroDoMestreStore } from '../stores/livroDoMestreStore'
import { findPropAt } from './propInteraction'
import { buildConcealZoneFromDraft, buildPin, nextTokenName } from '../lib/mapFactory'
import { SECRET_ITEM_ALPHA } from './constants'
import { createTextLabelsRenderer } from './drawTextLabels'
import { createAngleIndicatorRenderer } from './drawAngleIndicator'
import { subscribeToPropsRedraw } from '../stores/propsSubscription'
import { pickImageFile, importPropImage } from '../lib/imageImport'
import { mapDirFor } from '../lib/mapFileIO'
import {
  findSelectableAt, findErasableAt, findWallAt, findNearestExistingVertex,
  findDoorAt, findConcealZoneForSelect,
  type SelectableHit,
} from '../lib/selectionHitTest'
import type { SelectionKind } from '../types/tools'
import { drawDrawings } from './drawDrawings'
import { desenhoFicaSobAsSalas } from '../lib/desenhoSobAsSalas'
import { drawEditHandles, circleDrawingRadiusHandle, drawRotateHandle } from './drawEditHandles'
import { isOnPropRotateHandle, propRotateHandle } from '../lib/roomRotation'
// Área de clique das alças no mesmo tamanho de TELA do desenho, em qualquer zoom.
import { findBoxCornerHandleAt, findNearestVertexHandleAt, findPropCornerHandleAt, findRoomCornerHandleAt, findVertexHandleAt, isOnRadiusHandle } from '../lib/handleHitArea'
import { alcasDoDesenho, editavelPorPontos, type DesenhoPorPontos } from '../lib/pontosChave'
import { regionEdgeMidpoints } from '../lib/roomLink'
import { isFreeMoveModifier } from '../lib/alignmentGuides'
// Pedido de 17/11/2026 ("nunca sei quando uma parede ta alinhada"): a ponta
// puxada gruda na reta, o traço reto fica verde e as paredes tortas, laranja.
import { GRUDA_COMPRIMENTO_MINIMO_TELA_PX, grudarPonto, paredesTortasDoPiso, segmentoReto, vizinhosDoVertice } from '../lib/alinhamento'
import { drawParedesTortas, drawTracosRetos, type Traco } from './drawAlinhamento'
import { useParedesTortas } from '../stores/paredesTortas'
// Pedido 3 (guias estilo Figma): o que anda encaixa pela CAIXA (borda e
// centro) das vizinhas, com tolerância em px de tela. Fatia 1: a sala; fatia
// 2: todo arrasto de corpo e de ponto; fatia 3: espaçamento igual e o número
// de cada vão; fatia 4: o ponto de partida e o ponto puxado ao DESENHAR;
// fatia 5: o Alt segurado mede da seleção até a peça sob o mouse.
import {
  SMART_GUIDE_SCREEN_PX,
  dragBoxWithGuides,
  dragPointWithGuides,
  gapEnds,
  guideModeForDrag,
  pointBox,
  sameOverlay,
  screenPxToWorld,
  type GapMark,
  type GuideMode,
  type GuideOverlay,
  type SmartGuide,
} from '../lib/smartGuides'
import {
  guideBoxOfProp,
  guideBoxOfSelection,
  guideBoxOfStair,
  guideBoxesForDrag,
  guidePointsForDrag,
  measureBoxOfItems,
  type GuideBoxesOptions,
  type GuidePointKind,
} from '../lib/guideBoxes'
import { criarMedidorDoAlt, measureBetween, sameAltMeasure, type AltMeasure } from '../lib/altMeasure'
import { ouvirAltDeMedir } from '../lib/medirComAlt'
import { drawAltMeasure, drawSmartGuides } from './drawSmartGuides'
import { createGuideLabelPool, type GuideLabel } from './drawGuideLabels'
import { passengerIdsOf } from '../lib/vehicle'
import { carriedBy } from '../lib/carry'
// Onda 3, item 13 (Frente A) — clonagem pura por tipo de entidade, usada só
// pelo Alt+arrastar (Ctrl+D chama `duplicateSelected`, que já embute a
// clonagem dentro da store — ver mapStore.ts).
import { cloneEntity, type CloneableEntity } from '../lib/entityClone'
import { placeNewRoom, subtreeIds } from '../lib/roomNesting'
import { useToastStore } from '../stores/toastStore'
import { baldeDeTintaNoPonto } from '../lib/baldeDeTinta'
import { CORRIDOR_DISCARDED_TEXT, STAIR_CLICK_WITHOUT_DRAG_TEXT } from '../components/labels'
import { WallGestureMenuHost } from '../components/WallGestureMenuHost'
import { botaoDireitoEhDaParede, ligarMenuDaParede, WALL_GESTURE_HIT_TOLERANCE, type MenuDaParede } from './wallGesture'
import { paredeDoGesto } from '../lib/abrirVao'
import {
  visibleWalls, visibleRegions, visibleStairs, visibleLights, visibleDrawings, visibleTokens, visibleProps, visiblePins,
} from '../lib/layers'
import { avisarCamadaTravada } from '../lib/avisoCamadaTravada'
import { encostarTochaArrastadaNaParede, porMovelNoPonto, porMuroDeFogoNoTraco } from '../stores/mobiliaNoPonto'
import { useFerramentaDoMuroDeFogo } from '../stores/ferramentaDoMuroDeFogo'
import { ehMovelDoChao } from '../lib/mobilia'
import { cravarPinoPeloGesto } from '../stores/pinoPeloGesto'
import { juntarFalaDaColocacao, pinoDaColocacao, terminarColocacao } from '../stores/colocacaoDoPreludio'
import { gestoNoPino } from '../lib/camadas/trava'
import { contextoDeCamadas } from '../lib/camadas/consulta'
import { FAIXAS_EDITOR } from '../lib/camadas/ordem'
import { MODELO_PADRAO } from '../lib/camadas/padrao'
import { alfaDoTelhadoNoEditor, alfaProprioDaFaixaNoEditor, criarPilha, criarPorNo, distribuir, noDoItem, nosCriadosDasFaixas, nosDeTrabalho } from './pilhaDeCamadas'
import { criarParesDoEditor } from './paresDoEditor'
import { isValidStairDraft, buildStairFromDraft, stairStepWidthForPreset } from '../lib/stairs'
// `eraseDecisionForRegion` saiu da lista de propósito: a borracha "Só uma
// parte" decide Região/Sala por `circleTouchesRegionOutline` (contorno, não
// interior — ver a docstring de `eraseAt`). A função segue exportada e testada
// em lib/eraseGeometry.ts para quem precise da leitura "contido conta".
import { eraseDecisionForWall, eraseDecisionForStair, eraseDecisionForToken, eraseDecisionForProp } from '../lib/eraseGeometry'
import { hasRoomCornerHandles, isAxisAlignedRect, rectFromCorners, roomHasRoof, type RoomCorner } from '../lib/roomOps'
import { useTelhadosNoEditor } from '../stores/telhadosNoEditor'
import { useTintaNoEditor } from '../stores/tintaNoEditor'
import { createTelhadosRenderer, telhadoParaDesenhar } from './telhadosRenderer'
import { createRoomRotateGesture } from './roomRotateGesture'
import { createStairHandleGesture } from './stairHandleGesture'
import { stairHandleLabel } from '../lib/stairHandles'
import { createCercaCurvaGesture } from './cercaCurvaGesture'
import { createDoorEndGesture } from './doorEndGesture'
import { createCarimboAlcaGesture } from './carimboAlcaGesture'
import { rotuloDaCurvaDaCerca } from '../lib/cercaCurva'
import { measureDistance } from '../lib/measurement'
import { rotuloDeQuadradosAndados, rotuloDoArrastoDaFicha } from '../lib/tokenDragDistance'
import { tokenRadiusOf } from '../lib/doorReach'
// Integrador I8 (F4): B3 "mover e redimensionar" — geometria de bounding-box
// pra resize por canto de Drawing rect/ellipse/polygon, Token e Prop.
import { drawingBoundingBox, tokenBoundingBox, resizeTokenSize, type Corner } from '../lib/objectTransform'
// N3 "ferramenta de seleção de área" — geometria pura de marquee + mover grupo.
import {
  selectEntitiesInArea,
  areaSelectionBounds,
  boundsOfDrawing,
  boundsOfWall,
  classifyMarqueeGesture,
  ctrlPressPicksToken,
  ctrlStartsMarquee,
  EMPTY_AREA_SELECTION,
  MARQUEE_DRAG_THRESHOLD_SCREEN_PX,
  type AreaBounds,
  type AreaRect,
  type AreaSelection,
} from '../lib/areaSelection'
import { drawSelectionMarquee, drawAreaSelectionOutline, createMarqueeHintRenderer } from './drawSelectionMarquee'
// Onda 4, item 24 — modelo canônico de seleção (lib/selectionModel.ts).
// `useMapStore.getState().selection` agora é um SelectionSet (conjunto);
// estes helpers convertem na borda pros consumidores que só entendem "um
// item" (drawEditHandles, resolveHoverHit, resolveHighlightedRegionId — os
// três fora da minha lista de arquivos) ou "grupo por campo plural"
// (areaSelectionBounds, moveAreaSelection — de lib/areaSelection.ts, também
// fora da minha lista, CONTRATO diz "nenhuma mudança de assinatura").
import {
  EMPTY_SELECTION, selectionOfItem, selectionSingle, selectionFromItems,
  selectionToAreaSelection, selectionFromAreaSelection, isSelectionEmpty, selectionHas,
  type SelectionItem, type SelectionSet,
} from '../lib/selectionModel'
import { expandToGroup, NO_GROUPS } from '../lib/itemGroups'

// Fase 5, N1 "borracha: apagar parte" — raio do círculo de corte, como fração
// do grid do mapa (não px fixo: assim escala com mapas de grid diferente,
// mesma filosofia de STAIR_SIZE_PRESET_RATIO em lib/stairs.ts). Decisão de UX
// do integrador — a geometria pura (lib/eraseGeometry.ts) recebe qualquer
// raio, não tem opinião sobre o valor.
const ERASE_PART_RADIUS_RATIO = 0.25

// Largura padrão do corredor de chão, como fração do grid: meia célula lê
// como passagem sem engolir a sala ao lado, e escala com grids diferentes.
const FLOOR_CORRIDOR_WIDTH_RATIO = 0.5

// Abaixo disso (em unidades de mundo) o pointerup da ferramenta "Luz" trata
// como clique simples (sem arrasto de verdade) e usa o raio padrao do grid,
// em vez do raio arrastado — evita que um micro-tremor do mouse vire luz
// minuscula sem querer.
const LIGHT_CLICK_THRESHOLD = 5

// Ferramenta Região: abaixo disto (px de mundo, do ponto bruto do pointerdown
// ao do pointerup) o gesto é um CLIQUE — mais um ponto do traçado ponto a
// ponto. Acima, é um ARRASTO e vira um retângulo inteiro, como Sala e Chão.
// Mesmo valor e mesma razão do LIGHT_CLICK_THRESHOLD acima: um micro-tremor
// de mão não pode mudar o significado do gesto.
const REGION_DRAG_THRESHOLD = 5

// Folga (px de mundo) para pegar o token JÁ selecionado errando por pouco.
// Passeio cego de 16/09/2026: pressionar poucos px fora do token virava
// arrasto da VISTA e ainda limpava a seleção — o castigo por errar a mira era
// perder de vista o que se estava fazendo. Dentro desta folga o gesto é o que
// a pessoa quis: arrastar o token que está destacado na tela.
const SELECTED_TOKEN_GRAB_SLOP = 8

// Respiro (px de mundo) entre a borda do disco e o número de quadrados do
// arrasto. Medido na tela: com menos que isso o texto encosta no anel de
// seleção e deixa de ser legível; com muito mais ele desgruda da ficha e a
// pessoa precisa procurar o número em vez de ler de canto de olho.
const FOLGA_DO_ROTULO_DE_QUADRADOS = 12

/**
 * Como a peça de um arrasto com guia anda. `anchor` é um ponto que anda junto
 * com ela, lido do mapa de AGORA: o passo de cada pointermove sai da diferença
 * entre onde ela deveria estar e onde está, e não de um passo somado. Assim o
 * passo recusado (peça travada) ou arredondado (chão de blocos, que anda em
 * células) não se acumula. `null` = a peça sumiu no meio do gesto.
 */
interface GuideMover {
  anchor: () => Point | null
  move: (dx: number, dy: number) => void
}

/**
 * Pedido 3: arrasto de CORPO com guias inteligentes (`lib/smartGuides.ts`) —
 * sala (fatia 1), parede solta, escada, desenho, objeto, chão e a seleção de
 * vários (fatia 2). Montado no pointerdown, com as candidatas já filtradas
 * pela tela; o pointermove só varre a lista pronta.
 */
interface BodyGuideDrag {
  /** Ponteiro CRU do pointerdown: a grade do gesto vale para ele e para o de agora, a cada passo. */
  startPointer: Point
  /** Caixa do que anda, no pointerdown, como se vê no mapa. */
  startBounds: AreaBounds
  /** `mover.anchor()` no pointerdown: o deslocamento total parte dele. */
  startAnchor: Point
  boxes: AreaBounds[]
  /** A grade do gesto (`snapTargets`, que o Alt inverte); `null` = o gesto nunca teve grade. */
  gridTarget: SnapTargetKind | null
  /**
   * Em que ponto a grade vale. 'pointer': nos dois ponteiros, e a peça anda em
   * células inteiras (parede, sala, escada, desenho, chão). 'anchor': no
   * destino da âncora, que cai no vértice — o objeto, cujo CENTRO sempre caiu
   * na grade; pelo delta dos ponteiros, o objeto fora da grade ficava fora.
   */
  gridOn: 'pointer' | 'anchor'
  mover: GuideMover
}

/** As teclas que o arrasto com guia lê do evento de ponteiro: Ctrl/Cmd solta a guia, Alt inverte a grade. */
interface GuideKeys {
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
}

/**
 * Pedido 3, fatia 4: DESENHO com guias — Sala, Retângulo, Elipse, Círculo,
 * Sala circular, Polígono regular, Parede, Linha e Escada. Montado no
 * pointerdown: o ponto de partida encaixa ali, e o pointermove só varre as
 * candidatas prontas para o ponto puxado.
 */
interface DraftGuide {
  /** Caixas das peças e pontas de parede do piso, perto da tela. Nada fica de fora: ao desenhar, nada anda. */
  boxes: AreaBounds[]
  /**
   * As candidatas do ponto PUXADO: as de cima e, no traço e na forma de raio,
   * o próprio ponto de partida — a ponta a poucos px da reta do começo deixa
   * o traço deitado ou em pé, e o raio da sala redonda na reta do centro.
   */
  endBoxes: AreaBounds[]
  /** As guias do ponto de partida. Ele não anda no gesto, e a guia dele fica na tela até soltar. */
  startGuides: SmartGuide[]
}

/** A ponta puxada de um desenho, e as guias dela já na posição final. */
interface DraftEnd {
  end: Point
  guides: SmartGuide[]
}

/**
 * Alt+arrastar duplica; Alt+CLIQUE não (conferência guias-4e5). O pointerdown
 * com Alt só ARMA a cópia, e ela nasce no primeiro pointermove que passa da
 * folga de clique. Clonar no pointerdown, como era, deixava o clique parado
 * com uma cópia invisível empilhada sobre a original, um passo de desfazer
 * gasto e a seleção na cópia (a sala ainda saía aninhada dentro da original),
 * e o Alt segurado para medir convida justamente a clicar com ele apertado.
 */
interface PendingAltClone {
  /** A peça clicada, que a cópia copia. */
  source: CloneableEntity
  /** Ponteiro do pointerdown em px de TELA: a folga é da mão, não do mapa. */
  pressScreen: Point
  /** Liga o gesto à cópia recém-nascida: o id que o pointermove arrasta e as guias dela. */
  drag: (cloneId: string) => void
}

/**
 * Até onde o Alt+arrastar ainda é clique, em px de TELA: a mesma folga que
 * separa o clique do laço na ferramenta Selecionar
 * (`MARQUEE_DRAG_THRESHOLD_SCREEN_PX`). Dentro dela nada nasce e nada anda.
 */
const ALT_CLONE_DRAG_SCREEN_PX = MARQUEE_DRAG_THRESHOLD_SCREEN_PX

/** As duas batalhas do mapa da aventura, lidas na hora (a de sempre e a DBT). */
const BATALHAS_DO_ARRASTO: BatalhasDoArrasto = { batalha: () => useBatalhaStore.getState(), dbt: () => useBatalhaDBTStore.getState() }

/**
 * L7d (m), L7f (c) e L7h (d) do laboratório: o mestre soltou, na batalha (a de sempre ou a DBT), uma ficha da luta; o
 * caminho soma nela (`andarDoMestre` em stores/batalha/arrastoDoMestre.ts). `antes` = o mapa do começo do arrasto.
 */
function andarDoMestreNaBatalha(antes: MapData, tokenId: string | null): void {
  const depois = useMapStore.getState().map
  andarDoMestre(antes, depois, useAdventureStore.getState().activeSceneId ?? depois.id, tokenId, BATALHAS_DO_ARRASTO)
}

/**
 * Abaixo disto (px de mundo) o passo é resto de ponto flutuante, não
 * movimento: presa no encaixe, a peça receberia um passo de 1e-13 a cada
 * pointermove, e cada um refaria o desenho do mapa à toa.
 */
const GUIDE_MOVE_EPSILON = 1e-6

/** Os tipos que a cadeia da Borracha geral (`findErasableAt`) não devolve: o Terreno, o pino e a zona têm caminho próprio. */
type TipoDoTerrenoNaBorracha = 'carimbo' | 'pin' | 'zone' | 'agua' | 'barranco' | 'abismo'
function ehTipoDoTerrenoNaBorracha(kind: SelectionKind): kind is TipoDoTerrenoNaBorracha {
  return TIPOS_SO_COM_CONTORNO.has(kind)
}

// Tolerância (em px de TELA) do "ímã" de vértice ao desenhar Parede, Linha e
// Escada e ao arrastar a ponta de uma parede: se o ponto cai dentro deste raio
// de um vértice já existente (ponta de outra parede, vértice de região, ponta
// de outra linha/curva — ver findNearestExistingVertex), gruda EXATAMENTE
// nesse vértice em vez de ficar solto perto dele. Em px de tela desde o pedido
// 3 (fatia 4), como a guia: em px de mundo o ímã ficava largo demais com o
// zoom afastado e sumia com o zoom próximo. O canvas converte pelo zoom de
// agora (`vertexMagnetTolerance`).
const VERTEX_MAGNET_SCREEN_PX = 12

/** Folga de clique do pino, em px de TELA — o alvo do dedo não encolhe com o zoom. */
const PIN_TAP_TOLERANCE_PX = 6

/**
 * Pino de viagem com a Selecionar: até esta distância (px de TELA) entre
 * apertar e soltar, o gesto é CLIQUE e atravessa a passagem; passou disso, é
 * arrasto e move o pino. O mesmo limiar do arrasto de Região: a mão treme um
 * pouco no clique, e esse tremor não pode virar "mover o pino 2 px".
 */
const TRAVEL_CLICK_SLOP_PX = REGION_DRAG_THRESHOLD

/**
 * Traçado ponto a ponto — quanto tempo pode passar entre SOLTAR um toque e
 * APERTAR o seguinte para os dois ainda contarem como "duplo clique".
 *
 * O evento `dblclick` do navegador tem janela FIXA de ~500 ms e não consulta o
 * sistema operacional. No Windows a velocidade do duplo clique é uma régua do
 * usuário, de ~200 ms a ~900 ms: quem a deixou lenta — ou quem simplesmente
 * mira com calma no último vértice antes de bater de novo — batia dois toques
 * que o Windows chama de duplo clique, o Chromium não, e a forma não fechava
 * (passeio de 20/09/2026; medido de novo em 21/09/2026 com 700 ms). 900 ms é o
 * TETO dessa régua: é o gesto mais lento que o próprio sistema ainda chama de
 * duplo clique, e nada além disso — dois cliques mais espaçados continuam
 * sendo dois vértices, como sempre foram.
 *
 * A janela é medida do `pointerup` do primeiro toque ao `pointerdown` do
 * segundo, isto é, a PAUSA entre os toques. Quanto tempo o dedo ficou no botão
 * é outra coisa: quem mira com calma segura mais, e isso não transforma o
 * gesto em dois cliques separados.
 */
const FECHAMENTO_DOIS_TOQUES_JANELA_MS = 900

/**
 * E os dois toques precisam cair no MESMO lugar, em px de TELA. Sem isto,
 * dois vértices cravados em sequência rápida — o gesto normal de quem desenha
 * — fechariam a forma sozinhos. 8 px é o dobro da folga que o Windows dá ao
 * duplo clique (`SM_CXDOUBLECLK`, 4 px por padrão) e continua muito menor que
 * a distância entre dois cantos que alguém quis desenhar de propósito.
 *
 * Em px de tela, e não de mundo, de propósito: a folga é da MÃO, e a mão não
 * fica mais firme porque o mapa está com zoom afastado.
 */
const FECHAMENTO_DOIS_TOQUES_TOLERANCIA_PX = 8

/**
 * O que `resolveShortcut` precisa saber de ONDE a tecla caiu: a tag e, num
 * INPUT, o tipo — interruptor e rádio não recebem texto, então a letra
 * continua sendo atalho com o foco neles (achado 10 do passeio de 20/09/2026).
 * `instanceof` em vez de cast: o alvo de um `keydown` de `window` pode ser o
 * próprio `document` ou a janela, que não têm tag.
 */
function alvoDoAtalho(target: EventTarget | null): Pick<ShortcutEvent, 'targetTagName' | 'targetInputType' | 'targetContentEditable'> {
  if (!(target instanceof HTMLElement)) return { targetTagName: '' }
  return {
    targetTagName: target.tagName,
    targetInputType: target instanceof HTMLInputElement ? target.type : undefined,
    // A área de imagem do pino recebe o Ctrl+V como um campo de texto: lá a
    // tecla cola a imagem copiada, não os itens do mapa.
    targetContentEditable: target.isContentEditable || target.closest(`[${ATRIBUTO_COLA_IMAGEM}]`) !== null,
  }
}

/**
 * PATRULHA ANDANDO: as fichas que o mestre arrasta não dão passo sozinhas até o
 * gesto acabar — o passo da patrulha puxaria a ficha de debaixo do ponteiro.
 * Lista vazia solta todas (fim de qualquer gesto).
 */
function segurarNoArrasto(itens: readonly { kind: string; id: string }[]): void {
  usePatrulhaAndandoStore.getState().setArrastadas(new Set(itens.flatMap((item) => (item.kind === 'token' ? [item.id] : []))))
}

interface PixiCanvasProps {
  /**
   * Prévia AO VIVO (ainda não aplicada) de "Alinhar grade à imagem" (F3,
   * agente C5 — `GridAlignControls.onPreviewChange`). `null`/ausente esconde
   * o overlay. Muda a cada tecla digitada em Colunas/Linhas — só o overlay
   * (`drawGridAlignOverlay`, cor ciano) reage a isto; a grade REAL só muda
   * quando o usuário clica "Aplicar" (`setGridCellSize`/`setGridOffset`, que
   * chegam por `map.grid`/`map.gridOffset`, não por esta prop).
   */
  gridAlignPreview?: GridAlignResult | null
  /** MODO BATALHA (B5): a cena aberta está em batalha; a grade de batalha aparece por cima do mapa (`gradeDaBatalha.ts`). */
  batalhaLigada?: boolean
  /**
   * BATALHA F1: a ficha da vez na cena aberta (`vezTokenIdDaCena`), que ganha
   * o anel da vez e o pulso (`pixi/tokensRenderer.ts`). `null`/omitido = nenhuma.
   */
  vezTokenId?: string | null
  /**
   * BATALHA F3 (fatia J): onde o Judge está na cena aberta (`judgeDaCena`);
   * `null`/omitido = fora de batalha (ele some). Desenhado por cima das fichas
   * (`pixi/judgeDoMapa.ts`), virado para a ficha da vez.
   */
  judge?: JudgeNaCena | null
  /** BATALHA F3: o `seq` do último gesto do Judge na fila (`ultimoGestoDoJudge`); subir = ergue a carta. */
  gestoDoJudge?: number | null
  /** BATALHA F3: o mestre soltou o Judge arrastado, já no centro da casa (px do mundo). */
  onJudgeSolto?: (x: number, y: number) => void
  /**
   * BATALHA F3 (fatia T): por tokenId, a imagem da forma ligada que vence a
   * foto da ficha (`aparenciaDaForma`), com o src JÁ PRONTO para carregar: a
   * embutida ou a URL da mídia. `null`/omitido = nenhuma. A referência estável
   * evita repintar: o mapa novo só quando alguma imagem muda.
   */
  fotoDaForma?: FotosDaForma | null
  /**
   * BATALHA F3 (fatia T): por tokenId, os selos da ficha (`selosDoToken`),
   * escritos acima do disco ("ATORDOADO 2"). `null`/omitido = nenhum.
   */
  selosNasFichas?: SelosNasFichas | null
  /**
   * BATALHA F2 (S4): recebe a consulta da posição de uma ficha da cena aberta
   * na tela — `{ x, y }` em px da JANELA (o `clientX`/`clientY` do DOM) e o
   * raio desenhado em px de tela, pela câmera de agora; `null` = ficha fora da
   * cena aberta ou escondida pela camada —, assim que o canvas fica pronto, e
   * uma que só devolve `null` quando ele desmonta. Quem monta guarda a
   * consulta num ref (num `setState` a função viraria atualizador).
   */
  onFichaNaTela?: (consulta: (tokenId: string) => { x: number; y: number; raio: number } | null) => void
  /**
   * BATALHA F2 (S4): a MIRA armada. Com ela, o clique esquerdo numa ficha a
   * escolhe como alvo em vez de selecionar ou arrastar, com qualquer
   * ferramenta na mão; fora de ficha, o clique esquerdo não faz nada (nem
   * seleção, nem desenho). A câmera continua (botão do meio, Espaço, roda) e
   * o clique direito abre os menus de sempre. Ausente = o editor de sempre.
   */
  aoEscolherFicha?: (tokenId: string) => void
  /**
   * INVOCAÇÃO F3: o Colocar do mestre armado. O clique esquerdo escolhe a
   * casa onde o invocado nasce (o centro dela, dentro do mapa, a regra da
   * ficha), com qualquer ferramenta na mão; nada de seleção nem desenho por
   * baixo. A câmera e o clique direito seguem. Ausente = o editor de sempre.
   */
  aoEscolherCasa?: (ponto: { x: number; y: number }) => void
  /**
   * Reporta as dimensões NATURAIS (px) da textura de fundo carregada, depois
   * que `redrawBackground` resolve `Assets.load` — `null` sem fundo de
   * imagem ou em erro de carga. Consumido por `GridAlignControls` (via
   * `App.tsx`) para derivar `cellSize` a partir de colunas/linhas contadas
   * na imagem — sem isto o painel nunca sai do estado vazio.
   */
  onBackgroundImageSizeChange?: (size: { width: number; height: number } | null) => void
  /**
   * Pedido de "resetar zoom para 100%" vindo de FORA da closure (clique no
   * `<ZoomHud>`, `App.tsx`) — muda de valor a cada clique (contador
   * incremental). Mesmo padrão de ponte que `gridAlignOverlayRedrawRef`
   * abaixo: um `useEffect` ligado a este valor dispara a ação dentro do
   * `useEffect` de `[]` que já roda a state machine de gesto. Primeiro mount
   * não dispara nada (mesmo padrão que a ponte de `gridAlignPreview` já usa).
   */
  resetZoomRequest?: number
  /**
   * Pedido de câmera vindo da troca de cena (`stores/adventureStore.ts`):
   * `camera` volta à vista que a cena tinha; `null` enquadra o conteúdo, como
   * na abertura do mapa. Cada troca é um objeto novo — a ponte reage à
   * identidade, no molde de `resetZoomRequest`, sem remontar o canvas.
   * `focus` (chegada por pino de viagem) põe esse ponto do mundo no centro da
   * tela, no zoom de `camera` ou no de agora. `fit` (o "Ir até lá" da lista
   * Objetos do mapa) é a caixa do objeto: o zoom só diminui se ela não couber.
   */
  cameraRequest?: { camera: Camera | null; focus?: Point; fit?: Bounds } | null
  /**
   * Painéis flutuantes sobre o canvas (rail, barra de ferramentas), em px
   * relativos ao canvas, lidos na hora do `focus`: o ponto vai ao centro da
   * parte que eles não cobrem (`freeAreaCenter`), e não para baixo da barra.
   */
  focusObstacles?: () => Bounds[]
  /**
   * Clique (sem arrasto) num pino de VIAGEM com a ferramenta Selecionar: o App
   * leva a visão do mestre pela passagem. Com a ferramenta Pino o mesmo clique
   * só abre o painel, como em todo pino.
   */
  onTravelPin?: (pinId: string) => void
  /**
   * MENU DO TOKEN no clique direito, com qualquer ferramenta na mão. `tem`:
   * este token tem menu (o App decide: o de jogador tem). Nele o botão
   * direito não deixa a ferramenta agir no `pointerdown`, e o `contextmenu`
   * chama `abrir` (`x`/`y` em px da caixa do canvas) no lugar do menu do
   * navegador ("Salvar imagem como") e dos da porta e da parede por baixo.
   */
  menuDoToken?: { tem: (tokenId: string) => boolean; abrir: (tokenId: string, x: number, y: number) => void }
  /**
   * A3 — chamada quando Sala, Sala Circular ou Polígono Regular termina de ser
   * desenhada (a região já está no mapa e selecionada). O nome é pedido aqui
   * mesmo, num campo sobre a Sala; o App só troca o rail para a aba Mapa.
   */
  onRoomCreated?: (regionId: string) => void
  /**
   * Ferramenta Token: clique no mapa, nome confirmado no campo sobre o ponto.
   * O App cria o token pelo mesmo caminho do botão "Adicionar token".
   */
  onPlaceToken?: (name: string, at: Point) => void
  /**
   * B2 — posição de mundo do ponteiro sobre o canvas, a cada movimento, só
   * enquanto o laser está ligado (L segurado ou botão Laser). O App repassa
   * ao hostBridge, que faz o throttle.
   */
  onLaserMove?: (x: number, y: number) => void
  /**
   * `?` sem pino para alternar: o App abre a tela de atalhos
   * (`components/ShortcutsDialog.tsx`). Com pino, o `?` continua sendo dele.
   */
  onShowShortcuts?: () => void
  /**
   * "Exportar imagem": entrega ao App a função que gera o PNG da cena, assim
   * que o canvas fica pronto, e `null` quando ele desmonta. Ela desenha o mapa
   * inteiro fora da tela do mestre (câmera e seleção dele não mudam).
   */
  onImageExporterChange?: (exporter: MapImageExporter | null) => void
  /**
   * MINIATURA DA LISTA DE CENAS (25/11/2026): entrega a função que pinta a
   * miniatura de uma cena (a aberta ou outra) pelos renderers do editor, como
   * o "Exportar imagem", e `null` quando o canvas desmonta.
   */
  aoMudarFabricanteDeMiniatura?: (fabricante: FabricanteDeMiniatura | null) => void
  /**
   * RUÍDO NO MAPA — ponto de mundo do clique com o ruído armado (botão
   * "Ruído" da aba Jogo). Um clique, um ruído: o gesto já desarmou.
   */
  onNoise?: (x: number, y: number) => void
  /**
   * VISÃO DE JOGADOR — onde a ficha da janela de teste está no teste, quando o
   * teste a tirou do lugar de verdade (`visaoDeTeste.estado().fantasma`). O
   * canvas desenha uma cópia translúcida dela ali, só na cena aberta igual a
   * `mapId` e com a cara da ficha (`fantasmaDeTeste.ts`); `null`/ausente = nada.
   * Não é ficha do mapa: não se clica, não se arrasta e não sai na imagem exportada.
   */
  fantasmaDeTeste?: FantasmaDeTeste | null
  /**
   * VISÃO DE JOGADOR — a ficha de verdade do fantasma, que o App acha em
   * qualquer cena do mundo (`acharFichaDoFantasma`). Só conta quando ela não
   * está na cena aberta: o teste a levou por uma passagem para esta cena, e o
   * fantasma aparece com a cara de onde ela ficou, sem ligação. `null`/ausente
   * = só a ficha da cena aberta dá a cara.
   */
  fichaDoFantasma?: Token | null
}

/**
 * Campo de nome sobre o canvas: nome de Sala (duplo clique na Sala ou no
 * rótulo, ou Sala recém-desenhada) ou nome de um token novo (ferramenta Token).
 */
type NameEditorState = { kind: 'room'; regionId: string; value: string } | { kind: 'token'; at: Point; value: string }

const MIN_ROOM_NAME_EDITOR_FONT = 12

/** O valor de uma geração à parte da exportação; a que falhou vira `null` (o PNG sai sem ela) e fica no console. */
function valorOuNada<T>(resultado: PromiseSettledResult<T | null>, aviso: string): T | null {
  if (resultado.status === 'fulfilled') return resultado.value
  console.warn(aviso, resultado.reason)
  return null
}

/** `prefers-reduced-motion` do sistema: ligado, nada do mapa anima (ficha, anel da vez, câmera). */
function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

/**
 * O campo de nome de SALA vestido como a etiqueta dela no mapa (achado visual
 * de 30/09/2026: um campo escuro com borda por cima da plaquinha bege, duas
 * caixas encaixadas a cada sala criada). Pílula de pedra clara — ou nada, na
 * sala sem plaquinha —, sem borda, na cor, fonte e orientação da sala; a
 * etiqueta do mapa sai de baixo enquanto o campo está aberto
 * (`setEditingRegion`). Só o anel de foco diz que ali se digita.
 */
function roomPlateInputStyle(look: RoomLabelEditorLook, cameraScale: number): CSSProperties {
  return {
    transform: look.vertical ? 'translate(-50%, -50%) rotate(-90deg)' : 'translate(-50%, -50%)',
    minWidth: `${look.plateMinWidthEm}em`,
    height: `${look.plateHeightEm}em`,
    padding: `0 ${look.platePadXEm}em`,
    border: 0,
    borderRadius: 'var(--lb-radius-full)',
    background: look.plateColor ?? 'transparent',
    color: look.color,
    fontFamily: look.fontFamily,
    fontStyle: look.italic ? 'italic' : 'normal',
    fontSize: Math.max(MIN_ROOM_NAME_EDITOR_FONT, look.fontSize * cameraScale),
    boxShadow: 'var(--lb-shadow-focus)',
  }
}

/** Fundo do canvas do editor; é também o fundo da imagem exportada (fora do chão). */
const EDITOR_BACKGROUND_COLOR = 0x2b2b2b

/** Retângulo que cobre qualquer mapa: Ctrl+A reusa o filtro da seleção por área. */
const SELECT_ALL_RECT: AreaRect = { x1: -1e9, y1: -1e9, x2: 1e9, y2: 1e9 }

/**
 * Quantas perdas de contexto WebGL seguidas, dentro de `JANELA_DAS_PERDAS_MS`,
 * o editor aguenta remontando o mapa (a mesma régua da tela do jogador,
 * `player/PlayerView.tsx`). Acima disso a placa de vídeo não segura o WebGL:
 * remontar de novo só faria o mapa piscar, então o editor mostra o aviso.
 */
const MAX_PERDAS_DE_CONTEXTO = 3
const JANELA_DAS_PERDAS_MS = 60_000

/**
 * CONTEXTO WEBGL PERDIDO e PIXI QUE NÃO SOBE (bug de 29/10/2026, "fica tudo
 * preto", achado na tela do jogador). Perder o contexto deixava o mapa do
 * editor apagado para sempre: o Pixi não se recupera sozinho. Aqui a perda
 * troca a chave do canvas: o Pixi inteiro é desmontado e um novo nasce, com
 * canvas e contexto novos (o mapa mora na store, nada se perde). Sem WebGL, ou
 * com perdas demais, vem o aviso no lugar do mapa preto.
 */
export function PixiCanvas(props: PixiCanvasProps) {
  const [geracao, setGeracao] = useState(0)
  const perdas = useRef<number[]>([])
  const [falha, setFalha] = useState<string | null>(null)
  const perdeuContexto = useCallback(() => {
    const agora = Date.now()
    perdas.current = [...perdas.current.filter((quando) => agora - quando < JANELA_DAS_PERDAS_MS), agora]
    if (perdas.current.length > MAX_PERDAS_DE_CONTEXTO) setFalha('O contexto WebGL do mapa foi perdido repetidas vezes')
    else setGeracao((g) => g + 1)
  }, [])
  const naoIniciou = useCallback((motivo: string) => setFalha(motivo), [])
  const tentarDeNovo = () => {
    perdas.current = []
    setFalha(null)
    setGeracao((g) => g + 1)
  }
  if (falha !== null) return <AvisoSemDesenho motivo={falha} onTentarDeNovo={tentarDeNovo} />
  return <PixiCanvasDoContexto key={geracao} {...props} onContextoPerdido={perdeuContexto} onNaoIniciou={naoIniciou} />
}

/**
 * O mapa do editor não pôde ser desenhado. Sem "Recarregar" de propósito:
 * recarregar a janela do mestre derrubaria a sessão dos jogadores e o que não
 * foi salvo. "Tentar de novo" monta um Pixi novo; se o navegador do programa
 * continua sem WebGL, só reabrir o Labirinto resolve.
 */
function AvisoSemDesenho({ motivo, onTentarDeNovo }: { motivo: string; onTentarDeNovo: () => void }) {
  return (
    <div className="lb-semdesenho">
      <div className="lb-semdesenho__card" role="alert">
        <p className="lb-semdesenho__titulo">O mapa parou de ser desenhado.</p>
        <p className="lb-semdesenho__texto">
          A aceleração de vídeo deste computador está desligada ou travou, e o mapa precisa dela. Seu mapa continua aberto:
          salve e reabra o Labirinto — costuma resolver.
        </p>
        <button type="button" className="lb-btn lb-btn--primary" onClick={onTentarDeNovo}>
          Tentar de novo
        </button>
        <p className="lb-semdesenho__detalhe">{motivo}</p>
      </div>
    </div>
  )
}

function PixiCanvasDoContexto({
  onContextoPerdido,
  onNaoIniciou,
  gridAlignPreview = null,
  batalhaLigada = false,
  vezTokenId = null,
  judge = null,
  gestoDoJudge = null,
  onJudgeSolto,
  fotoDaForma = null,
  selosNasFichas = null,
  onFichaNaTela,
  aoEscolherFicha,
  aoEscolherCasa,
  onBackgroundImageSizeChange,
  resetZoomRequest,
  cameraRequest = null,
  onRoomCreated,
  onPlaceToken,
  onLaserMove,
  onNoise,
  onTravelPin,
  menuDoToken,
  focusObstacles,
  onShowShortcuts,
  onImageExporterChange,
  aoMudarFabricanteDeMiniatura,
  fantasmaDeTeste = null,
  fichaDoFantasma = null,
}: PixiCanvasProps & { onContextoPerdido: () => void; onNaoIniciou: (motivo: string) => void }) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const onImageExporterChangeRef = useRef(onImageExporterChange)
  useEffect(() => {
    onImageExporterChangeRef.current = onImageExporterChange
  }, [onImageExporterChange])
  const aoMudarFabricanteDeMiniaturaRef = useRef(aoMudarFabricanteDeMiniatura)
  useEffect(() => {
    aoMudarFabricanteDeMiniaturaRef.current = aoMudarFabricanteDeMiniatura
  }, [aoMudarFabricanteDeMiniatura])
  const onLaserMoveRef = useRef(onLaserMove)
  useEffect(() => {
    onLaserMoveRef.current = onLaserMove
  }, [onLaserMove])
  const onNoiseRef = useRef(onNoise)
  useEffect(() => {
    onNoiseRef.current = onNoise
  }, [onNoise])
  const onTravelPinRef = useRef(onTravelPin)
  useEffect(() => {
    onTravelPinRef.current = onTravelPin
  }, [onTravelPin])
  const menuDoTokenRef = useRef(menuDoToken)
  useEffect(() => {
    menuDoTokenRef.current = menuDoToken
  }, [menuDoToken])
  // BATALHA F2 (S4): a mira (o `pointerdown` lê o valor vivo) e a consulta da ficha na tela, montada no `setup()`.
  const aoEscolherFichaRef = useRef(aoEscolherFicha)
  aoEscolherFichaRef.current = aoEscolherFicha
  const aoEscolherCasaRef = useRef(aoEscolherCasa)
  aoEscolherCasaRef.current = aoEscolherCasa
  const onFichaNaTelaRef = useRef(onFichaNaTela)
  const consultaDaFichaRef = useRef<((tokenId: string) => { x: number; y: number; raio: number } | null) | null>(null)
  useEffect(() => {
    onFichaNaTelaRef.current = onFichaNaTela
    // Callback nova com o canvas já pronto: ela recebe a consulta de agora (a da montagem foi à antiga).
    const consulta = consultaDaFichaRef.current
    if (consulta !== null) onFichaNaTela?.(consulta)
  }, [onFichaNaTela])
  const focusObstaclesRef = useRef(focusObstacles)
  useEffect(() => {
    focusObstaclesRef.current = focusObstacles
  }, [focusObstacles])
  // Mesma ponte de ref das outras props: o setup roda uma vez só e precisa
  // enxergar sempre a callback mais recente do App.
  const onRoomCreatedRef = useRef(onRoomCreated)
  useEffect(() => {
    onRoomCreatedRef.current = onRoomCreated
  }, [onRoomCreated])

  const onPlaceTokenRef = useRef(onPlaceToken)
  useEffect(() => {
    onPlaceTokenRef.current = onPlaceToken
  }, [onPlaceToken])

  const onShowShortcutsRef = useRef(onShowShortcuts)
  useEffect(() => {
    onShowShortcutsRef.current = onShowShortcuts
  }, [onShowShortcuts])

  const [nameEditor, setNameEditor] = useState<NameEditorState | null>(null)
  // Clique direito numa porta: Abrir/Fechar e Trancar/Destrancar ali mesmo.
  const [doorMenu, setDoorMenu] = useState<{ wallId: string; x: number; y: number } | null>(null)
  const closeDoorMenu = useCallback(() => setDoorMenu(null), [])
  // Clique direito em cima da seleção: "Mover para camada" (fase 3 das camadas, fatia 8).
  const [menuDaSelecao, setMenuDaSelecao] = useState<{ x: number; y: number } | null>(null)
  const fecharMenuDaSelecao = useCallback(() => setMenuDaSelecao(null), [])
  // Clique direito numa parede: o menu "Abrir vão aqui / Desabar parede"
  // (WallGestureMenu). `ponto` é o clique em px de MUNDO, para o vão abrir
  // onde o mestre apontou; `x`/`y` e `limite` são px do contêiner.
  const [menuDaParede, setMenuDaParede] = useState<MenuDaParede | null>(null)
  const fecharMenuDaParede = useCallback(() => setMenuDaParede(null), [])
  // Enter e Esc desmontam o campo, e o navegador pode disparar blur depois;
  // sem esta trava o blur gravaria o nome que o Esc acabou de cancelar.
  const nameEditorOpenRef = useRef(false)
  const editorCamera = useMapStore((state) => (nameEditor ? state.camera : null))
  const editorRegion = useMapStore((state) =>
    nameEditor?.kind === 'room' ? state.map.regions.find((r) => r.id === nameEditor.regionId) ?? null : null,
  )
  const editorGrid = useMapStore((state) => state.map.grid)
  // A cena inteira só com o campo de SALA aberto: a etiqueta desvia das salas
  // filhas, e o campo precisa abrir no mesmo lugar dela. Referências da store,
  // sem montar nada no seletor (um array novo por leitura faria o React
  // renderizar sem parar).
  const editorScene = useMapStore((state) => (nameEditor?.kind === 'room' ? state.map : null))
  const editorPiso = useMapStore((state) => state.pisoAtivo)
  const editingRoomId = nameEditor?.kind === 'room' ? nameEditor.regionId : null

  // Só usa ref e setter estáveis: o setup() do Pixi, que roda uma vez, pode chamar.
  const openNameEditor = (next: NameEditorState) => {
    nameEditorOpenRef.current = true
    setNameEditor(next)
  }

  const closeNameEditor = (commit: boolean) => {
    if (!nameEditorOpenRef.current || !nameEditor) return
    nameEditorOpenRef.current = false
    // Nome vazio não é gravado (caça 12/11, E5, decisão 14): fica o nome de antes.
    if (commit && nameEditor.kind === 'room' && editorRegion?.room && nameEditor.value.trim() !== '' && editorRegion.room.name !== nameEditor.value) {
      useMapStore.getState().setRoomName(nameEditor.regionId, nameEditor.value)
    }
    if (commit && nameEditor.kind === 'token') {
      // Mesmo contrato do "Adicionar token": nome vazio vira o nome sugerido.
      const name = nameEditor.value.trim()
      onPlaceTokenRef.current?.(name === '' ? nextTokenName(useMapStore.getState().map.tokens) : name, nameEditor.at)
    }
    setNameEditor(null)
  }
  // Ponte entre a prop `gridAlignPreview` (muda a cada render) e o redraw que
  // vive DENTRO do `setup()` assíncrono do efeito abaixo (`[]` de
  // dependência, roda uma vez só) — mesmo problema que motiva
  // `redrawTokens`/`redrawShapes` serem funções fechadas sobre `useMapStore`
  // em vez de props: aqui a fonte é uma prop, não a store, então a ponte é
  // um ref em vez de uma subscription. `null` até o `setup()` terminar.
  const gridAlignOverlayRedrawRef = useRef<((draft: GridAlignResult | null) => void) | null>(null)
  // Mesma ponte, para o pedido de "resetar zoom" vindo de fora (o clique no
  // ZoomHud, que o App repassa; o Ctrl+0 é resolvido aqui dentro, pelo
  // atalho `zoomReset`) — ver docstring de `resetZoomRequest` acima.
  const resetZoomRequestRef = useRef<(() => void) | null>(null)
  // Mesma ponte para a batalha: a prop muda fora do `setup()`; o valor vivo fica no ref para o primeiro desenho.
  const batalhaLigadaRef = useRef(batalhaLigada)
  batalhaLigadaRef.current = batalhaLigada
  const gradeDaBatalhaRedrawRef = useRef<((ligada: boolean) => void) | null>(null)
  useEffect(() => {
    gradeDaBatalhaRedrawRef.current?.(batalhaLigada)
  }, [batalhaLigada])
  // A vez da batalha: o valor vivo no ref (o primeiro desenho já sai com o anel) e o redesenho das fichas quando troca.
  const vezTokenIdRef = useRef(vezTokenId)
  vezTokenIdRef.current = vezTokenId
  const redrawTokensRef = useRef<(() => void) | null>(null)
  // BATALHA F3 (fatia T): a imagem da forma e os selos vivem na sessão, não no mapa; a mesma ponte da vez.
  const fotoDaFormaRef = useRef(fotoDaForma)
  fotoDaFormaRef.current = fotoDaForma
  const selosNasFichasRef = useRef(selosNasFichas)
  selosNasFichasRef.current = selosNasFichas
  useEffect(() => {
    redrawTokensRef.current?.()
  }, [vezTokenId, fotoDaForma, selosNasFichas])
  // BATALHA F3 (fatia J): o Judge vive na sessão, não no mapa; a ponte é o ref (valor vivo) + o redesenho dele.
  const judgeRef = useRef(judge)
  judgeRef.current = judge
  const redrawJudgeRef = useRef<(() => void) | null>(null)
  useEffect(() => {
    redrawJudgeRef.current?.()
  }, [judge])
  const gestoDoJudgeRef = useRef(gestoDoJudge)
  gestoDoJudgeRef.current = gestoDoJudge
  const lerFilaDoJudgeRef = useRef<((seq: number | null) => void) | null>(null)
  useEffect(() => {
    lerFilaDoJudgeRef.current?.(gestoDoJudge)
  }, [gestoDoJudge])
  const onJudgeSoltoRef = useRef(onJudgeSolto)
  onJudgeSoltoRef.current = onJudgeSolto

  useEffect(() => {
    gridAlignOverlayRedrawRef.current?.(gridAlignPreview)
  }, [gridAlignPreview])

  useEffect(() => {
    if (resetZoomRequest !== undefined) resetZoomRequestRef.current?.()
  }, [resetZoomRequest])

  // Mesma ponte, para o fantasma da ficha de teste. Aqui o VALOR fica no ref, e
  // não só a função: o fantasma que chega antes do `setup()` terminar é o que
  // a montagem desenha, em vez de se perder até o próximo passo do teste. A
  // ficha dele entra no mesmo efeito: os dois mudam juntos quando o teste leva
  // a ficha para outra cena, e o fantasma redesenha uma vez só.
  const fantasmaDeTesteRef = useRef(fantasmaDeTeste)
  const fichaDoFantasmaRef = useRef(fichaDoFantasma)
  const redrawFantasmaRef = useRef<(() => void) | null>(null)
  /** O10: o desenho sob pedido do palco montado (`desenhoSobPedido.ts`); `null` antes de montar e depois de desmontar. */
  const desenhoRef = useRef<DesenhoSobPedido | null>(null)
  useEffect(() => {
    fantasmaDeTesteRef.current = fantasmaDeTeste
    fichaDoFantasmaRef.current = fichaDoFantasma
    redrawFantasmaRef.current?.()
  }, [fantasmaDeTeste, fichaDoFantasma])

  // Mesma ponte, para a câmera de cada cena. Pedido que chega antes do
  // `setup()` terminar é descartado: a montagem já enquadra o mapa aberto.
  const cameraRequestRef = useRef<((request: { camera: Camera | null; focus?: Point; fit?: Bounds }) => void) | null>(null)
  useEffect(() => {
    if (cameraRequest !== null) cameraRequestRef.current?.(cameraRequest)
  }, [cameraRequest])

  // Mesma ponte, para a etiqueta da sala sair do mapa enquanto o campo de
  // nome, que imita a própria etiqueta, está aberto por cima dela. Antes da
  // pintura (layout effect): o campo nasce ou some no MESMO quadro em que a
  // etiqueta some ou volta — o campo é aberto pelo pointerup do Pixi, fora do
  // evento do React, e com `useEffect` sobraria um quadro com as duas.
  const editingRoomRef = useRef<((regionId: string | null) => void) | null>(null)
  useLayoutEffect(() => {
    editingRoomRef.current?.(editingRoomId)
  }, [editingRoomId])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    let destroyed = false
    let initialized = false
    const app = new Application()
    // ESTILO DO MAPA: o da cena aberta, antes da primeira pintura (a troca chega pela assinatura em `setup`).
    definirEstiloDaCena(estiloDoMapa(useMapStore.getState().map))

    const setup = async () => {
      // Densidade do monitor (125%/150%): o backbuffer tem pixels físicos e o
      // canvas fica no tamanho CSS; event.global e app.screen seguem em px CSS.
      // DESEMPENHO (F8, abrir): o contorno do chão sai numa tarefa própria enquanto o Pixi
      // inicia, e o resto da montagem começa noutra tarefa (`proximaTarefa`): a primeira
      // pintura acha o contorno guardado e a montagem não soma tudo numa tarefa longa só.
      // Mapa sem chão para contornar: nenhuma tarefa a mais (a montagem segue como antes).
      const contorno = preaquecerContornoDoChao(() => useMapStore.getState().map)
      // DESEMPENHO (abrir o editor, 01/12/2026): o `init` só depois de a GPU dar conta da tela
      // nova; antes, a 1ª pergunta síncrona ao WebGL travava a página 400-650 ms esperando por ela
      // (docs/performance/pixi-abertura-do-editor.md). O contorno acima corre durante a espera.
      await esperarAGpuSossegar()
      const [, preaqueceu] = await Promise.all([
        app.init({
          // SÓ WebGL: sem ele o Pixi cairia sozinho no WebGPU ou no Canvas2D,
          // que não desenham este mapa (máscara inversa ignorada, cena quebrada).
          // Sem WebGL o init lança e o `catch` de `setup` mostra o aviso.
          preference: ['webgl'],
          backgroundColor: EDITOR_BACKGROUND_COLOR,
          resizeTo: el,
          resolution: currentRendererResolution(),
          autoDensity: true,
          antialias: true,
        }),
        contorno,
      ])
      if (preaqueceu) await proximaTarefa()
      if (destroyed) {
        app.destroy({ removeView: true }, { children: true }) // `true` limparia o TexturePool GLOBAL e quebraria Text de outro app vivo
        return
      }
      initialized = true
      registrarNaSonda('appMestre', app)
      // O10 (caça de 12/11/2026): parado, a tela não redesenha; o relógio
      // continua batendo. Logo depois do init: o desenho fica no mesmo lugar do tique.
      const desenho = criarDesenhoSobPedido(app)
      desenhoRef.current = desenho
      registrarNaSonda('desenhoMestre', desenho.medidas)
      // Contexto perdido: quem está em volta (`PixiCanvas`) troca este Pixi por
      // um novo. `onContextoPerdido` é estável (useCallback) e cada geração
      // monta este efeito uma vez só, então a referência do fechamento serve.
      app.canvas.addEventListener('webglcontextlost', () => {
        if (!destroyed) onContextoPerdido()
      })
      // Bloco, não o `inline` padrão do <canvas>: inline, ele mora numa linha de
      // texto que reserva embaixo o espaço das letras que descem, e com o
      // contêiner de 100% de altura essa sobra (5 px) vazava até o `.lb-editor`.
      // O editor tem `overflow: hidden`, mas ainda rola por foco: escolher uma
      // forma no menu "Opções de Desenho" o rolava 5 px, e ele subia inteiro com
      // uma faixa preta embaixo (conferência guias-4e5).
      app.canvas.style.display = 'block'
      el.appendChild(app.canvas)

      const world = new Container()
      // B1 — sinais dos jogadores em espaço de tela, acima de todo o mundo.
      const signalsLayer = new Container()
      signalsLayer.eventMode = 'none'
      app.stage.addChild(world, signalsLayer)
      app.stage.eventMode = 'static'
      app.stage.hitArea = app.screen

      const backgroundSprite = new Sprite(Texture.EMPTY)
      const pisoDeBaixo = criarPisoDeBaixoNoEditor()
      // Onda 3, item 21 (Frente E) — moldura do mapa. Fica atrás da grade e
      // do conteúdo, na frente só do fundo (mesma ordem do CONTRATO).
      const mapBoundsGraphics = new Graphics()
      // Grade acima do chão e das salas, abaixo de paredes e portas. Uma só
      // geometria (branca) em dois Graphics com tint próprio: dentro do piso na
      // cor do usuário, fora dele bem apagada. Sem piso nenhum, a grade vai inteira.
      const gridGraphics = new Graphics()
      const gridOutsideGraphics = new Graphics(gridGraphics.context)
      const gridFloorMask = new Graphics()
      const gridOutsideMask = new Graphics(gridFloorMask.context)
      gridOutsideGraphics.visible = false
      let gridHasFloor = false
      const gridAlignOverlayGraphics = new Graphics()
      const floorGraphics = new Graphics()
      // DESENHADO (F1b): o piso que pega a cor do chão, logo acima do chão chapado
      // (que fica por baixo como o Atual enquanto as imagens não chegam), no mesmo
      // cache de pedaços das texturas (`pisoDesenhado.ts`).
      const pisoDoChao = criarCamadaDePiso()
      const floorContainer = new Container()
      floorContainer.addChild(floorGraphics, pisoDoChao.camada)
      /** O que segue a vista no Desenhado: o piso do Chão e, quando nasce, o das salas. */
      const pisosNaVista: { ajustarAVista: (vista: ReturnType<typeof vistaDaCamera>) => void }[] = [pisoDoChao]
      /** Mapa e cache para o piso; `null` = a cena não está no Desenhado. */
      const contextoDoPiso = (): ContextoDoPiso | null => {
        if (!desenhadoLigado()) return null
        const { map } = sceneState()
        return { cena: map.id, grid: map.grid, cache: texturas.cacheDoChao() }
      }
      // Traços e portas de minimapa (MapData.lines/markers) por cima do chão; moldura atrás de tudo do mapa.
      const mapLinesGraphics = new Graphics()
      const mapFrameContainer = new Container()
      // Render fiel (FloorStyle.renderMode === 'raster'): conteúdo do mapa rasterizado por software.
      const mapRasterSprite = new Sprite(Texture.EMPTY)
      // A sala em duas camadas (pedido de 08/10/2026): o fundo aqui embaixo e a
      // borda acima dos desenhos do botão Desenho (`RegionLayers`, drawRegions.ts).
      const regionsContainer = new Container()
      const regionStrokesContainer = new Container()
      const regionLayers = { fills: regionsContainer, strokes: regionStrokesContainer }
      // RELEVO (`drawRelevo.ts`): luz, sombra no mar e nas fronteiras numa textura
      // parada, acima do chão e dos desenhos que o pintam, abaixo da borda das
      // salas e de tudo o que precisa ser lido (paredes, nomes, pinos, fichas).
      // O contêiner é o que a troca de cena densa esconde até a camada ser pintada.
      const relevo = createRelevoRenderer({
        aoGerar: (medida) => {
          el.dataset.relevoMs = String(Math.round(medida.ms))
          // O plano à parte: com a terra igual ele vem do cache e quase não custa.
          el.dataset.relevoPlanoMs = String(Math.round(medida.planoMs))
          el.dataset.relevoTextura = `${medida.largura}x${medida.altura}`
        },
      })
      const relevoContainer = new Container()
      relevoContainer.eventMode = 'none'
      // A parede do penhasco do Desenhado (`penhascoDoContinente.ts`) logo por cima da textura.
      relevoContainer.addChild(relevo.camada, relevo.penhasco)
      // ABISMO (`drawAbismo.ts`): mora em Terreno, como o barranco; logo abaixo dele.
      const desenhoDoAbismo = criarDesenhoDoAbismo()
      relevoContainer.addChild(desenhoDoAbismo.camada)
      // BARRANCO (`drawBarranco.ts`): mora em Terreno, como o Penhasco — no contêiner do relevo, por cima dele.
      const desenhoDoBarranco = criarDesenhoDoBarranco()
      relevoContainer.addChild(desenhoDoBarranco.camada)
      // TEXTURAS (`drawTexturas.ts`): o que o mestre pintou com a ferramenta
      // Texturas, por cima do chão e dos desenhos e ABAIXO do relevo — a luz e
      // a sombra caem por cima da textura, e a borda das salas, as paredes, os
      // nomes, os pinos e as fichas continuam legíveis por cima dela.
      const texturas = createTexturasRenderer({
        // F7: a pilha de camadas vira uma textura composta (um sprite por quadro, não uma máscara por camada).
        palco: { renderer: app.renderer, ticker: app.ticker },
        aoGerar: (medida) => {
          el.dataset.texturasMs = String(Math.round(medida.ms))
          el.dataset.texturasCamadas = String(medida.camadas)
          el.dataset.texturasPixels = String(medida.pixels)
        },
      })
      // TERRENO DO CHÃO (CHÃO E CAMINHO, 12/11/2026, `terrenoDoChao.ts`): a peça de Chão com
      // material, ACIMA das texturas e abaixo do relevo; o mesmo motor e o mesmo cache de pedaços.
      const terreno = criarTerrenoDoChao({
        palco: { renderer: app.renderer, ticker: app.ticker },
        cacheDoChao: texturas.cacheDoChao(),
        aoGerar: (medida) => {
          el.dataset.terrenoMs = String(Math.round(medida.ms))
          el.dataset.terrenoCamadas = String(medida.camadas)
        },
      })
      pisosNaVista.push(terreno)
      // CHÃO MOLHADO (Ambiente, `chaoMolhado.ts`): a chuva escurece o chão e abre poças, a neve junta
      // devagar; logo acima do terreno e abaixo do relevo. A camada vem do Ambiente (`neblinaNoEditor.ts`).
      const chaoMolhadoContainer = new Container()
      chaoMolhadoContainer.label = 'chaoMolhado'
      chaoMolhadoContainer.eventMode = 'none'
      chaoMolhadoContainer.interactiveChildren = false
      // ÁGUA (`aguaDoMapa.ts`): rios, lagos e mares num shader só, acima do terreno e do chão molhado e
      // abaixo do relevo. Fora do `relogio`: a água pede o quadro a 30 por segundo, e parada não pede nada.
      const aguaDoMapa = criarAguaDoMapa({
        renderer: app.renderer,
        ticker: app.ticker,
        pedir: () => desenho.pedir(),
        reducedMotion: prefersReducedMotion,
        aoMudar: (estado) => {
          el.dataset.aguas = String(estado.aguas)
          el.dataset.aguaAnimando = String(estado.animando)
        },
      })
      pisosNaVista.push(aguaDoMapa)
      // CACHOEIRA (08/12/2026, `cachoeiraDoMapa.ts`): onde a água encosta no abismo, ela cai pela beira; logo acima do abismo.
      const cachoeiraDoMapa = criarCachoeiraDoMapa({
        renderer: app.renderer,
        ticker: app.ticker,
        pedir: () => desenho.pedir(),
        reducedMotion: prefersReducedMotion,
        jogador: false,
        aoMudar: (estado) => {
          el.dataset.cachoeiras = String(estado.cortinas)
          el.dataset.cachoeiraAnimando = String(estado.animando)
          el.dataset.cachoeiraMaiorTarefa = String(Math.round(estado.maiorTarefaMs))
        },
      })
      relevoContainer.addChildAt(cachoeiraDoMapa.camada, relevoContainer.getChildIndex(desenhoDoAbismo.camada) + 1)
      pisosNaVista.push(cachoeiraDoMapa)
      // FOGOS (objeto Fogo, `fogosDoMapa.ts`): as chamas por cima dos telhados, só as da vista animam.
      const fogos = createFogosDoMapa({
        movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion },
        aoMudar: (estado) => {
          el.dataset.fogos = String(estado.fogos)
          el.dataset.fogosNaVista = String(estado.naVista)
          el.dataset.fogosAnimando = String(estado.animando)
        },
      })
      // JUDGE (F3, `judgeDoMapa.ts`): por cima das fichas, dos telhados e dos fogos; respira só na vista e com batalha.
      const judgeDoMapa = createJudgeDoMapa({
        movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion },
        aoMudar: (estado) => {
          el.dataset.judge = estado.visivel ? String(estado.direcao) : 'nao'
          el.dataset.judgeAnimando = String(estado.animando)
        },
      })
      // CARIMBOS (`drawCarimbos.ts`): os objetos que o mestre soltou, acima do
      // relevo, da borda das salas e dos caminhos (a árvore fica de pé por cima
      // da estrada) e ABAIXO de paredes, nomes, pinos e fichas.
      const carimbos = createCarimbosRenderer({
        // A brasa da rocha vulcânica pulsa no relógio das chamas (`brilhoDosCarimbos.ts`).
        movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion },
        aoDesenhar: (medida) => {
          el.dataset.carimbosMs = String(Math.round(medida.ms))
          el.dataset.carimbos = String(medida.objetos)
          el.dataset.carimbosPedacos = String(medida.pedacos)
        },
      })
      // NUVENS (`drawNuvens.ts`): três nuvens finas com a sombra no chão, acima
      // de chão, paredes, escadas e carimbos, e ABAIXO dos nomes, dos pinos e
      // das fichas, que continuam legíveis por cima. O relógio só roda com
      // elas andando; por quadro mudam só posição e opacidade. O contêiner é o
      // que a troca de cena densa esconde até a camada ser pintada.
      const nuvens = createNuvensRenderer(
        { ticker: desenho.relogio, reducedMotion: prefersReducedMotion },
        {
          aoMudar: (estado) => {
            el.dataset.nuvens = String(estado.nuvens)
            el.dataset.nuvensMovendo = String(estado.movendo)
          },
        },
      )
      const nuvensContainer = new Container()
      nuvensContainer.eventMode = 'none'
      nuvensContainer.addChild(nuvens.camada)
      // PERIGO QUE SE ALASTRA: logo acima das salas, abaixo de paredes e nomes.
      const perigosGraphics = new Graphics()
      // Nomes das salas acima de paredes, portas e escadas: abaixo delas a
      // parede interna cortava o nome ao meio (medido 15/09/2026).
      const roomNamesContainer = new Container()
      // NOMES DOS LUGARES (`drawNomesDosLugares.ts`): a pílula de cada região com
      // nome, acima dos nomes, das luzes e das rotas, e abaixo das fichas e dos
      // pinos, que continuam legíveis por cima. O relógio só roda na aparição.
      const nomesDosLugares = createNomesDosLugaresRenderer({ ticker: desenho.relogio, reducedMotion: prefersReducedMotion })
      const nomesDosLugaresContainer = new Container()
      nomesDosLugaresContainer.eventMode = 'none'
      nomesDosLugaresContainer.addChild(nomesDosLugares.camada)
      // PAREDES (F4b): um contêiner por nó; dentro, o Atual (um Graphics) ou a alvenaria Desenhada (`paredesDesenhadas.ts`).
      const wallsGraphics = new Container()
      const doorsGraphics = new Graphics()
      const stairsGraphics = new Graphics()
      // A5 — escadas e desenhos "Oculto para jogadores": mesmo desenho num
      // Graphics esmaecido, em vez de passar alpha por cada traço do renderer.
      const secretStairsGraphics = new Graphics()
      secretStairsGraphics.alpha = SECRET_ITEM_ALPHA
      const drawingsGraphics = new Graphics()
      const secretDrawingsGraphics = new Graphics()
      secretDrawingsGraphics.alpha = SECRET_ITEM_ALPHA
      // Caminho (ferramenta junto do Chão, fora do botão Desenho): segue por
      // cima da sala inteira, como sempre esteve (`desenhoFicaSobAsSalas`).
      const pathsGraphics = new Graphics()
      const secretPathsGraphics = new Graphics()
      // DESENHADO (F2a): cada nó das faixas do Caminho é um Container com o traço
      // chapado (o Atual) e, por cima, a trilha do pacote (`caminhoDesenhado.ts`).
      const caminhos = criarCaminhosDesenhados()
      pisosNaVista.push(caminhos)
      const pathsContainer = caminhos.base(pathsGraphics)
      const secretPathsContainer = caminhos.base(secretPathsGraphics)
      secretPathsContainer.alpha = SECRET_ITEM_ALPHA
      const textLabelsContainer = new Container()
      const propsContainer = new Container()
      // Container, não Graphics: cada luz tem o halo em um objeto próprio para
      // receber a máscara do recorte por parede (drawLights.ts).
      const lightsContainer = new Container()
      // OLHOS DO GUARDA: o cone de cada NPC vigia, embaixo das fichas para não
      // cobrir quem está dentro dele. Só o mestre desenha isto.
      const watchConesGraphics = new Graphics()
      // ROTA DE PATRULHA: a ronda de cada NPC, também embaixo das fichas e só do mestre.
      const patrolRoutesGraphics = new Graphics()
      patrolRoutesGraphics.eventMode = 'none'
      // MODO BATALHA (B5): a grade de batalha, só com a batalha ligada na cena aberta.
      const gradeDaBatalha = criarGradeDaBatalha()
      // CAMPO DE BATALHA (19/11): os fios entre fichas (golpe esperando a reação, contra-ataque) moram no chão da grade.
      const fiosDaBatalha = criarFiosDaBatalha()
      gradeDaBatalha.camada.addChild(fiosDaBatalha.grafico)
      // Até onde a ficha da vez anda: casas claras com a linha da grade, por baixo dos fios.
      const alcanceDaBatalha = criarAlcanceDaBatalha()
      gradeDaBatalha.camada.addChildAt(alcanceDaBatalha.camada, gradeDaBatalha.camada.getChildIndex(fiosDaBatalha.grafico))
      // ALCANCE DO GOLPE (fase E, 23/11/2026): as casas que o golpe na mira alcança, acima do alcance de andar e por baixo dos fios.
      // O relógio CRU: o brilho troca o alfa a 30 por segundo e o desenho sob pedido vê a mudança.
      const alcanceDoGolpe = criarAlcanceDoGolpe({ ticker: app.ticker, reducedMotion: prefersReducedMotion }, (estado) => {
        el.dataset.alcanceDoGolpe = `${estado.miras}:${estado.casas}:${estado.animando ? 'anima' : 'parado'}`
      })
      gradeDaBatalha.camada.addChildAt(alcanceDoGolpe.camada, gradeDaBatalha.camada.getChildIndex(fiosDaBatalha.grafico))
      // AURA (rework das condições, D9): o raio de cada portador, no fundo da grade da batalha (por baixo de tudo dela).
      const aurasDaBatalha = criarAurasDaBatalha({ ticker: app.ticker, reducedMotion: prefersReducedMotion })
      gradeDaBatalha.camada.addChildAt(aurasDaBatalha.camada, 0)
      const calcularAlcance = criarCalculoDoAlcance()
      const tokensContainer = new Container()
      // A5 — zonas ocultas por cima do conteúdo: o mestre precisa ver o que cobre.
      const concealZonesContainer = new Container()
      // ZONA DE PERIGO: cor chapada sobre o chão e as salas, sob paredes e fichas.
      const hazardsGraphics = new Graphics()
      hazardsGraphics.eventMode = 'none'
      // GATILHO DE ÁREA: o mestre vê toda área marcada, revelada ou não, na mesma altura do perigo.
      const areaTriggersGraphics = new Graphics()
      areaTriggersGraphics.eventMode = 'none'
      // FILTRO "QUEM MANDA AQUI": a cor da facção sobre o chão, sob paredes e fichas, como o perigo.
      const faccoesGraphics = new Graphics()
      faccoesGraphics.eventMode = 'none'
      // ESTEIRA e CABINE: setas finas no chão da sala-esteira e a ligação das
      // cabines, sobre o perigo e sob as paredes (só o mestre desenha isto).
      const conveyorsGraphics = new Graphics()
      conveyorsGraphics.eventMode = 'none'
      // Pinos acima das zonas ocultas: o pino é o chamariz da cena e o mestre
      // precisa achá-lo mesmo sobre uma área que ele mesmo escondeu.
      const pinsContainer = new Container()
      // VISÃO DE JOGADOR: a cópia translúcida da ficha onde ela está no teste
      // (`fantasmaDeTeste.ts`). Acima das fichas, das zonas e dos pinos — é
      // marca por cima do mapa —, abaixo das alças e do contorno da seleção, e
      // depois dos pinos: a exportação de imagem esconde tudo daqui pra cima.
      // Sem evento nenhum (o `world` já poda, e o fantasma nem está no mapa).
      // TELHADOS: o telhado de cada Sala com teto, como o jogador de fora vê, a 32%
      // ("Transparente") ou opaco. Grupo de render próprio: o alpha vale para o
      // telhado inteiro, sem as emendas da sombra aparecerem. Sem evento.
      const telhadosContainer = new Container()
      telhadosContainer.label = 'telhados'
      telhadosContainer.eventMode = 'none'
      telhadosContainer.interactiveChildren = false
      telhadosContainer.enableRenderGroup()
      const fantasmaDeTesteContainer = new Container()
      fantasmaDeTesteContainer.eventMode = 'none'
      fantasmaDeTesteContainer.interactiveChildren = false
      // Pedido 5, fatia 4: a posição de antes da linha endireitada, apagando
      // (`straightenGhost.ts`). Logo depois dos pinos: abaixo das alças da
      // seleção nova, e fora da imagem exportada, que esconde tudo daqui pra cima.
      const straightenGhostGraphics = new Graphics()
      straightenGhostGraphics.label = ENDIREITAR_FANTASMA_LABEL
      const handlesGraphics = new Graphics()
      // Destaque da peça de chão selecionada. Graphics próprio, acima do
      // conteúdo: o chão em si fica atrás de Regiões/paredes e esconderia o contorno.
      const floorSelectionGraphics = new Graphics()
      // Onda 2, item 15 (Frente B) — anel de hover, entre "já selecionado"
      // (handlesGraphics) e o draft ativo, mesma ordem do CONTRATO da frente.
      const hoverGraphics = new Graphics()
      const draftGraphics = new Graphics()
      // BARRANCO: os gestos da ferramenta (`barrancoNoEditor.ts`); o rascunho do risco e a prévia da rampa usam o draft.
      const gestoDoBarranco = criarGestoDoBarranco({
        rascunho: draftGraphics,
        aoMudarDesenho: () => desenhoDoBarranco.atualizar(gestoDoBarranco.entrada()),
        avisar: (texto) => {
          const toasts = useToastStore.getState()
          if (!toasts.toasts.some((toast) => toast.text === texto)) toasts.push('instrucao', texto)
        },
      })
      // ABISMO: o gesto da ferramenta (`abismoNoEditor.ts`); o rascunho da boca usa o draft.
      const gestoDoAbismo = criarGestoDoAbismo({
        rascunho: draftGraphics,
        aoMudarDesenho: () => desenhoDoAbismo.atualizar(gestoDoAbismo.entrada()),
        avisar: (texto) => {
          const toasts = useToastStore.getState()
          if (!toasts.toasts.some((toast) => toast.text === texto)) toasts.push('instrucao', texto)
        },
      })
      // NEBLINA: o gesto do pincel (`neblinaNoEditor.ts`); o rascunho da pincelada usa o draft.
      const gestoDaNeblina = criarGestoDaNeblina({
        rascunho: draftGraphics,
        avisar: (texto) => {
          const toasts = useToastStore.getState()
          if (!toasts.toasts.some((toast) => toast.text === texto)) toasts.push('instrucao', texto)
        },
      })
      // ÁGUA (`aguaNoEditor.ts`): traçar rio, lago e mar e escolher a água; o rascunho e o contorno da escolhida usam o draft.
      const gestoDaAgua = criarGestoDaAgua({
        rascunho: draftGraphics,
        avisar: (texto) => {
          const toasts = useToastStore.getState()
          if (!toasts.toasts.some((toast) => toast.text === texto)) toasts.push('instrucao', texto)
        },
      })
      // AS SEIS ESCOLHAS (`escolhaDoEditor.ts`): o que o Esc solta e o que o Delete apaga, na ordem de sempre.
      const escolhaNoCanvas = criarEscolhaNoCanvas({ barranco: gestoDoBarranco, abismo: gestoDoAbismo, agua: gestoDaAgua })
      // MURO DE FOGO (`muroDeFogoNoEditor.ts`, 15/11/2026): com ele escolhido na ferramenta Objeto, o canvas traça
      // (à mão ou ponto a ponto) em vez de pôr caixa; o rascunho usa o draft. `clearDrafts` é declarado mais abaixo:
      // a função só é chamada depois da montagem.
      const gestoDoMuroDeFogo = criarGestoDoMuroDeFogo({
        rascunho: draftGraphics,
        escala: () => camera.scale,
        // Camada travada ou oculta tem o aviso dela (`porMuroDeFogoNoTraco`): só o traço curto é avisado pelo gesto.
        criar: (pontos) => porMuroDeFogoNoTraco(pontos).kind !== 'curto',
        avisar: (texto) => {
          const toasts = useToastStore.getState()
          if (!toasts.toasts.some((toast) => toast.text === texto)) toasts.push('instrucao', texto)
        },
        descartar: () => clearDrafts(),
      })
      // TEXTURAS: o anel do pincel (o tamanho dele) segue o ponteiro, acima do rascunho.
      const anelDoPincelGraphics = new Graphics()
      const angleIndicatorContainer = new Container()
      const guidesGraphics = new Graphics()
      // Pedido 3, fatia 3: o número de cada vão medido, por cima da cota.
      const guideLabelsContainer = new Container()
      // ALINHAMENTO (17/11/2026, `drawAlinhamento.ts`): o laranja das paredes
      // tortas e o verde do traço reto. Moram no container dos rótulos de
      // medida, ANTES dos textos (que nascem depois e ficam por cima): ele já
      // é camada de trabalho — sai da "Exportar imagem" e da pipeta — e já tem
      // grupo de render próprio, então o verde que muda a cada pointermove não
      // refaz os lotes do mapa.
      const paredesTortasGraphics = new Graphics()
      const tracosRetosGraphics = new Graphics()
      angleIndicatorContainer.addChild(paredesTortasGraphics, tracosRetosGraphics)
      // O laranja tem grupo de render PRÓPRIO, dentro do grupo dos rótulos: o
      // rótulo e o verde mudam a cada pointermove, e sem isto cada mudança
      // refazia também os lotes de centenas de paredes tortas que não mudaram.
      paredesTortasGraphics.enableRenderGroup()
      // N3 "ferramenta de seleção de área": contorno sólido do grupo já
      // fechado (segue o mapa, redesenhado junto de redrawShapes) e o
      // marquee tracejado vivo durante o arrasto (desenhado direto no
      // pointermove, como os demais draftGraphics deste diretório).
      const areaSelectionOutlineGraphics = new Graphics()
      const areaMarqueeGraphics = new Graphics()
      // A ORDEM DO MUNDO sai de FAIXAS_EDITOR (`lib/camadas/ordem.ts`), a MESMA
      // lista que `ordem.test.ts` confere com a ordem escrita por extenso: aqui
      // só se diz que container é cada faixa. Com o modelo de camadas padrão o
      // mundo fica exatamente como antes (golden `task-camadas-golden.spec.ts`);
      // mover uma camada só troca os containers de lugar (`pilhaDeCamadas.ts`).
      const containerDaFaixa = new Map<string, Container>(Object.entries({
        backgroundSprite,
        pisoDeBaixoContainer: pisoDeBaixo.camada,
        mapBoundsGraphics,
        mapFrameContainer,
        mapRasterSprite,
        floorGraphics: floorContainer,
        mapLinesGraphics,
        regionsContainer,
        perigosGraphics,
        gridFloorMask,
        gridOutsideMask,
        gridOutsideGraphics,
        gridGraphics,
        gridAlignOverlayGraphics,
        hazardsGraphics,
        areaTriggersGraphics,
        faccoesGraphics,
        conveyorsGraphics,
        // PAREDES POR CIMA DA TINTA (pedido de 03/10/2026: "as paredes é para
        // sempre ficar em cima da parte de pincel, até no balde"). O desenho
        // do Pincel e a pintura do balde de tinta entram ANTES das paredes,
        // portas e escadas — a pintura do balde anda uma célula por baixo do
        // traço (`lib/baldeDeTinta.ts`) e, por cima, comia meia parede. É a
        // mesma ordem da tela do jogador (`player/PlayerView.tsx`). O chão
        // (`floorGraphics`) já estava lá embaixo.
        //
        // E POR BAIXO DA BORDA DA SALA (pedido de 08/10/2026: "ele pode pintar
        // o cômodo da sala porém ele fica embaixo das paredes"): o fundo da
        // sala (`regionsContainer`) fica lá embaixo, a borda
        // (`regionStrokesContainer`) vem logo depois dos desenhos do botão
        // Desenho. Ficam ACIMA da borda, como antes, o Caminho (logo abaixo)
        // e o Texto (`textLabelsContainer`) — `lib/desenhoSobAsSalas.ts`.
        drawingsGraphics,
        secretDrawingsGraphics,
        texturas: texturas.camada,
        terrenoDoChao: terreno.camada,
        chaoMolhado: chaoMolhadoContainer,
        aguaDoMapa: aguaDoMapa.camada,
        relevoContainer,
        regionStrokesContainer,
        pathsGraphics: pathsContainer,
        secretPathsGraphics: secretPathsContainer,
        carimbos: carimbos.camada,
        wallsGraphics,
        doorsGraphics,
        stairsGraphics,
        secretStairsGraphics,
        // NUVENS entre a planta e os nomes: passam por cima de chão, paredes e
        // árvores, e por baixo de tudo o que se lê (nomes, pinos, fichas).
        nuvensContainer,
        roomNamesContainer,
        textLabelsContainer,
        propsContainer,
        // A ÁGUA POR CIMA DAS PONTES (08/12/2026, `aguaDoMapa.ts`): na Alta, a laje e os degraus somem debaixo d'água.
        aguaSobreAsPontes: aguaDoMapa.camadaSobreAsPontes,
        lightsContainer,
        watchConesGraphics,
        patrolRoutesGraphics,
        gradeDaBatalha: gradeDaBatalha.camada,
        nomesDosLugaresContainer,
        tokensContainer,
        concealZonesContainer,
        pinsContainer,
        telhadosContainer,
        fogosContainer: fogos.camada,
        // JUDGE (F3): faixa fixa depois dos telhados, então a "Exportar imagem" e o conta-gotas o tiram (`nosDeTrabalho`).
        judgeContainer: judgeDoMapa.camada,
        fantasmaDeTesteContainer,
        straightenGhostGraphics,
        floorSelectionGraphics,
        handlesGraphics,
        hoverGraphics,
        areaSelectionOutlineGraphics,
        draftGraphics,
        anelDoPincelGraphics,
        areaMarqueeGraphics,
        // A guia ANTES dos rótulos de medida: texto por cima da linha. Com a
        // guia por cima, o traço magenta cortava o "comprimento · ângulo" da
        // Linha (conferência guias-4e5).
        guidesGraphics,
        angleIndicatorContainer,
        guideLabelsContainer,
      }))
      const baseDaFaixa = (faixa: string): Container => {
        const container = containerDaFaixa.get(faixa)
        if (container === undefined) throw new Error(`PixiCanvas: a faixa ${faixa} de FAIXAS_EDITOR não tem container`)
        return container
      }
      if (containerDaFaixa.size !== FAIXAS_EDITOR.length) {
        throw new Error(`PixiCanvas: ${containerDaFaixa.size} containers para ${FAIXAS_EDITOR.length} faixas (faixa nova entra em FAIXAS_EDITOR)`)
      }
      world.addChild(...FAIXAS_EDITOR.map((f) => baseDaFaixa(f.id)))
      el.dataset.nosDaPilha = String(world.children.length)
      // A opacidade de cada faixa ANTES da camada: o esmaecido do "Oculto para
      // jogadores" e o atalho "Transparente" dos telhados (só do mestre, de sessão).
      const alfaProprioDaFaixa = (faixa: string): number => alfaProprioDaFaixaNoEditor(faixa, useTelhadosNoEditor.getState().transparentes)
      // Quem guarda um renderer por nó criado (portas, móveis, luzes) solta o dele aqui.
      const aoDescartarNo: ((no: Container) => void)[] = []
      const pilha = criarPilha<Container>({
        pai: world,
        faixas: FAIXAS_EDITOR,
        base: baseDaFaixa,
        criar: (plano) => {
          const no = baseDaFaixa(plano.faixa) instanceof Graphics ? new Graphics() : new Container()
          no.label = plano.chave
          return no
        },
        descartar: (no, plano) => {
          for (const soltar of aoDescartarNo) soltar(no)
          // Fichas e telhados: a vista mora no renderer ÚNICO (cache por id) e só muda de nó; o nó que sai devolve as dele ao de hoje.
          if (FAIXAS_DE_VISTA_UNICA.has(plano.faixa) && no.children.length > 0) baseDaFaixa(plano.faixa).addChild(...no.children)
          no.destroy({ children: true })
        },
        alfaProprio: alfaProprioDaFaixa,
        lerAlfa: (no) => no.alpha,
        definirAlfa: (no, alfa) => {
          no.alpha = alfa
        },
      })
      // DESEMPENHO (invariante): nenhum filho do `world` recebe evento do Pixi.
      // Os quatro ouvintes (pointerdown, pointerup, pointerupoutside,
      // pointermove) moram no `stage`, e o alvo do clique sai da geometria do
      // mapa (`findSelectableAt`, `hitTestMap`), não da árvore. No padrão
      // ('passive') o EventBoundary descia o mundo inteiro a cada pointermove;
      // 'none' poda tudo de uma vez. Filho novo que precisar de evento do Pixi
      // tem de mudar esta linha.
      world.eventMode = 'none'
      // O mundo é um grupo de render: o pan e o zoom só mexem no transform do
      // `world`, que vai para a GPU, em vez de retransformar cada filho na CPU
      // (pan de 40 passos, 400 salas: 532 → 312 ms de script com esta linha e
      // a de cima, mediana de 3, imagem idêntica). NÃO na grade: testado ali,
      // mudou 26.139 px da imagem.
      world.enableRenderGroup()
      // O anel de hover é limpo e refeito a cada pointermove. No mesmo grupo do
      // mapa, cada refação obrigava o Pixi a refazer os lotes de milhares de
      // Graphics e Text; com grupo próprio, só os dele (hover de 40 passos,
      // 400 salas: 497 → 57 ms de script, mesma medição).
      hoverGraphics.enableRenderGroup()
      // Ao DESENHAR o mapa não muda: quem muda a cada pointermove é o
      // rascunho, a guia (pedido 3, fatia 4) e o rótulo de medida. No grupo do
      // mapa, cada um deles obrigava o Pixi a refazer os lotes do mapa inteiro,
      // como o anel de hover acima. Com grupo próprio, só os deles. Medido com
      // 400 salas e 40 passos de arrasto (script, mediana de 5): Sala 97 → 62
      // ms, Linha 87 → 52, Parede 84 → 47 — abaixo até do desenho sem guia de
      // antes (76, 75, 75).
      draftGraphics.enableRenderGroup()
      guidesGraphics.enableRenderGroup()
      angleIndicatorContainer.enableRenderGroup()
      // O fantasma do endireitar muda o alpha a cada quadro enquanto apaga. Na
      // raiz de um grupo próprio, o alpha vira uniforme do grupo: o Pixi não
      // atualiza o lote do mapa a cada quadro, e o desenho e a limpeza do
      // fantasma não obrigam o mundo inteiro a refazer os lotes.
      straightenGhostGraphics.enableRenderGroup()
      // O fantasma da ficha de teste desliza, acende e apaga (alpha e posição a
      // cada quadro) e refaz a ligação a cada passo: no grupo próprio, nada
      // disso refaz os lotes do mapa.
      fantasmaDeTesteContainer.enableRenderGroup()
      // Os números do vão NÃO têm grupo próprio: eles mudam junto com a peça
      // arrastada, que já refaz os lotes do mapa no mesmo quadro, e presos no
      // encaixe não mudam (`showGuides`). Grupo a mais seria custo sem ganho
      // medido (arrasto até o vão igual: 0 tarefa longa, p95 16,8 ms).
      // 17/09/2026 — arrastar no vazio virou marquee (era pan). A dica que
      // conta por onde o pan foi mora DENTRO do retângulo em curso; entra no
      // `world` DEPOIS de todas as camadas acima, por cima de todas elas, que
      // é o lugar de uma dica.
      const marqueeHint = createMarqueeHintRenderer(world)
      // Os números das cotas nascem aqui, escondidos: criar Text e medir a fonte
      // no meio do arrasto seria engasgo (ver `createGuideLabelPool`).
      const guideLabels = createGuideLabelPool(guideLabelsContainer)

      let camera: Camera = useMapStore.getState().camera
      // `world` sempre em pixel físico inteiro: o alinhamento dos traços finos
      // (pixelAlign.ts) passa a depender só do zoom, não do pan.
      const positionWorld = () => {
        const res = app.renderer.resolution
        world.position.set(snapToPhysicalPixel(camera.x, res), snapToPhysicalPixel(camera.y, res))
        // Toda mudança de câmera e de tamanho da tela passa por aqui: a textura
        // repetida cobre só o que está à vista (`ajustarAVista`, drawTexturas.ts).
        texturas.ajustarAVista(vistaDaCamera(camera, app.screen))
        fogos.ajustarAVista(vistaDaCamera(camera, app.screen))
        judgeDoMapa.ajustarAVista(vistaDaCamera(camera, app.screen))
        for (const piso of pisosNaVista) piso.ajustarAVista(vistaDaCamera(camera, app.screen))
      }
      positionWorld()
      world.scale.set(camera.scale)

      // Texto no mundo escalado acompanha o zoom em degraus (textResolution.ts):
      // sem isso ele é rasterizado a 1x e esticado (mole a 2x, em blocos a 4x).
      // `data-text-resolution` = maior resolução aplicada, lida pelo e2e.
      const syncTextResolution = () => {
        if (destroyed) return
        el.dataset.textResolution = String(syncWorldTextResolution(world, camera.scale, app.renderer.resolution))
      }
      const textResolutionTask = createDebouncedTask(syncTextResolution)

      /**
       * Executa `tarefa` no máximo UMA vez por quadro, sempre com o estado
       * mais recente (a chamada agendada roda depois das que ela engoliu, e a
       * primeira chamada de um quadro novo agenda de novo — nenhuma última
       * mudança fica sem desenhar).
       *
       * Só para trabalho DERIVADO da câmera: grade, moldura, contornos em px
       * de tela e os nomes. O pixel que a pessoa está olhando NÃO passa por
       * aqui — `world.position`/`world.scale` continuam mudando dentro do
       * próprio pointermove/wheel, então o mapa acompanha o ponteiro sem um
       * quadro de atraso.
       *
       * Por que existe: o navegador entrega VÁRIOS pointermove e vários
       * eventos de roda por quadro, e só o último de cada quadro chega à
       * tela. Redesenhar em todos era trabalho jogado fora. Perfil de CPU do
       * Chromium num gesto de roda (10 passos, editor com 6 salas, 17/09/2026):
       * o topo do JS era `jsxDEV` repetido — a árvore inteira do React
       * re-renderizando uma vez por evento de roda, puxada pelo aviso de
       * câmera que o canvas mandava ao App, com frame_p95 de 50 ms no
       * `ux-driver medir`. O aviso não existe mais: o ZoomHud lê a escala
       * direto da store (`setCamera`, em `applyCamera`).
       */
      const umaVezPorQuadro = (tarefa: () => void): (() => void) => {
        let agendado = false
        return () => {
          if (agendado) return
          agendado = true
          requestAnimationFrame(() => {
            agendado = false
            // O componente pode ter desmontado entre o agendamento e o quadro.
            if (destroyed) return
            tarefa()
          })
        }
      }

      // Onda 1 — todo ponto do arquivo que muda `camera` passa por aqui (pan,
      // roda, atalho de enquadrar/resetar): aplica no Pixi e grava na store,
      // de onde o ZoomHud lê a escala sozinho (sem re-renderizar o App).
      // Antes desta fase cada call site repetia as 3 linhas
      // (`world.position.set` / `world.scale.set` / `setCamera`) — reunidas
      // aqui pra nenhuma ficar esquecida em algum dos pontos novos.
      //
      // `setCamera` continua SÍNCRONO de propósito: é o que os gestos e os
      // testes leem para converter mundo↔tela no evento seguinte. O que foi
      // adiado para um por quadro é só o redesenho que a câmera dispara.
      //
      // `origin` diz quem moveu: o gesto do mestre desliga o "Seguir" (G7); o
      // pedido do app (abrir, trocar de cena, "Ir lá", o próprio seguir) não —
      // senão o seguir se desligaria no primeiro centro que faz.
      const applyCamera = (next: Camera, origin: CameraOrigin) => {
        camera = next
        // A câmera em px de tela, como a do jogador: a jornada por cliques confere a câmera da mira do mestre.
        app.canvas.dataset.camera = `${camera.x} ${camera.y} ${camera.scale}`
        positionWorld()
        world.scale.set(camera.scale)
        useMapStore.getState().setCamera(camera)
        textResolutionTask.schedule()
        useFollowStore.getState().cameraApplied(origin)
      }

      // Item #9 do plano — reset explícito (Ctrl+0 / clique no ZoomHud):
      // volta ao estado literal de câmera nova, não um "fit" — é o que o
      // usuário lê como "100%" de verdade (fitCamera para o mapa inteiro
      // quase nunca fica em scale=1).
      const resetZoom = () => applyCamera({ x: 0, y: 0, scale: 1 }, 'gesto')
      resetZoomRequestRef.current = resetZoom

      /**
       * A cena aberta, como chave: a cena da aventura e o mapa. Deslize — da
       * ficha do jogador e da câmera do "Ir até lá" — só vale dentro da mesma;
       * trocar de cena não atravessa a tela vindo da cena anterior.
       */
      const cenaAberta = () => `${useAdventureStore.getState().activeSceneId ?? ''}|${useMapStore.getState().map.id}`

      // Item #9 — margem de respiro (px de tela) ao redor do conteúdo tanto
      // no fit automático de abertura quanto na tecla F.
      const FIT_MARGIN = 40
      const fitToContent = (origin: CameraOrigin) => {
        const mapa = useMapStore.getState().map
        // Com conteúdo, enquadra o conteúdo; mapa vazio (caça 12/11, E14), o RETÂNGULO
        // do mapa — o mapa novo abre com os 4 lados à vista. Nos dois casos, na parte
        // que os painéis deixam livre: antes o conteúdo ia para trás deles.
        const alvo = contentBounds(mapa) ?? mapBoundsRect(mapa)
        if (alvo === null) return
        const livre = freeArea({ width: app.screen.width, height: app.screen.height }, focusObstaclesRef.current?.() ?? [])
        const enquadrada = fitCamera(alvo, { width: livre.maxX - livre.minX, height: livre.maxY - livre.minY }, FIT_MARGIN)
        applyCamera({ ...enquadrada, x: enquadrada.x + livre.minX, y: enquadrada.y + livre.minY }, origin)
      }
      // Fit automático ao ABRIR o mapa (item #9): PixiCanvas monta de novo
      // toda vez que `App.tsx` troca de tela pra 'editor' (Carregar Mapa,
      // Criar, Voltar por portal) — então "no mount" já É "ao abrir o mapa"
      // pra este componente, sem precisar de uma segunda assinatura de
      // `map.id`.
      fitToContent('pedido')
      // Troca de cena: volta à câmera que a cena tinha, ou enquadra a cena
      // vista pela primeira vez (cena vazia mantém a câmera, ver acima).
      // Chegada por pino de viagem: o pino par no centro da tela, no zoom que
      // a cena tinha (ou no de agora) — o mestre vê de cara por onde entrou.
      // "Ir até lá" (lista Objetos do mapa): com `fit`, afasta só o bastante
      // para a caixa do objeto caber na parte que os painéis deixam livre.
      //
      // O "Ir até lá", o "Ir lá" (Grupo, pistas) e a chegada por pino NA MESMA
      // CENA levam a câmera deslizando (`glideDaCamera`, montado junto do zoom
      // adiado, mais abaixo): o mestre vê em que direção o alvo fica. Fica
      // instantâneo o pedido sem ponto (troca de cena pela lista), a chegada
      // em OUTRA cena (o deslize partiria da câmera da anterior), o Seguir
      // (instantâneo por decisão, não briga com o arrasto do jogador) e o
      // movimento reduzido. F e Ctrl+0 nem passam por aqui, e param o deslize
      // em curso como qualquer gesto que mexe na câmera.
      let cenaDoUltimoPedido = cenaAberta()
      cameraRequestRef.current = ({ camera: requested, focus, fit }) => {
        // Pedido novo, de qualquer tipo, encerra o deslize em curso.
        glideDaCamera.parar()
        const cena = cenaAberta()
        const mesmaCena = cena === cenaDoUltimoPedido
        cenaDoUltimoPedido = cena
        if (focus !== undefined) {
          const viewport = { width: app.screen.width, height: app.screen.height }
          const obstacles = focusObstaclesRef.current?.() ?? []
          const base = requested?.scale ?? camera.scale
          const area = freeArea(viewport, obstacles)
          const scale = fit === undefined ? base : revealScale(base, fit, { width: area.maxX - area.minX, height: area.maxY - area.minY }, FIT_MARGIN)
          const center = freeAreaCenter(viewport, obstacles)
          const alvo = { scale, x: center.x - focus.x * scale, y: center.y - focus.y * scale }
          if (mesmaCena && useFollowStore.getState().playerId === null && !prefersReducedMotion()) glideDaCamera.deslizar(alvo)
          else applyCamera(alvo, 'pedido')
          return
        }
        if (requested) applyCamera(requested, 'pedido')
        else fitToContent('pedido')
      }

      // B1 — ondas animadas precisam de quadro a quadro; a store só diz quais sinais estão vivos.
      const signalsRenderer = createSignalsRenderer()
      let signalsDrawn = 0
      const tickSignals = () => {
        const { signals } = useSignalStore.getState()
        if (signals.length === 0 && signalsDrawn === 0) return
        const drawn = signalsRenderer.draw(signalsLayer, signals, camera, { width: app.screen.width, height: app.screen.height }, Date.now())
        if (drawn !== signalsDrawn) el.dataset.signalsCount = String(drawn)
        signalsDrawn = drawn
      }
      app.ticker.add(tickSignals)

      // Marcas "vamos para cá" dos jogadores da cena aberta: sem animação, mas
      // presas à tela (tamanho fixo e seta na borda), então seguem a câmera a
      // cada quadro. Abaixo dos sinais: a camada nasce antes das ondas.
      const destinationsLayer = new Container()
      signalsLayer.addChild(destinationsLayer)
      const destinationsRenderer = createDestinationsRenderer()
      let destinationsDrawn = 0
      const tickDestinations = () => {
        const { marks } = useDestinationStore.getState()
        if (marks.length === 0 && destinationsDrawn === 0) return
        const drawn = destinationsRenderer.draw(destinationsLayer, marks, camera, { width: app.screen.width, height: app.screen.height })
        if (drawn !== destinationsDrawn) el.dataset.destinationsCount = String(drawn)
        destinationsDrawn = drawn
      }
      app.ticker.add(tickDestinations)

      // B2 — laser do mestre: o próprio rastro em espaço de tela, acima dos sinais.
      const laserLayer = new Container()
      laserLayer.eventMode = 'none'
      app.stage.addChild(laserLayer)
      const laserRenderer = createLaserRenderer()
      let laserDrawn = 0
      el.dataset.laserDrawn = '0'
      const tickLaser = () => {
        const state = useLaserStore.getState()
        if (state.trail.length === 0 && laserDrawn === 0) return
        // A ponta fica acesa só durante o traço (botão pressionado), não com o laser só armado.
        const drawn = laserRenderer.draw(laserLayer, { points: state.trail, on: state.drawing }, camera, Date.now())
        if (drawn !== laserDrawn) el.dataset.laserDrawn = String(drawn)
        laserDrawn = drawn
        // Rastro todo apagado e sem traço: esvazia para o ticker voltar a pular o quadro.
        if (drawn === 0 && !state.drawing) useLaserStore.setState({ trail: [] })
      }
      app.ticker.add(tickLaser)

      // Laser dos JOGADORES da cena aberta: um rastro por jogador, na cor da ficha dele.
      const playerLaserPool = createLaserPool()
      let playerLasersDrawn = 0
      el.dataset.playerLasersDrawn = '0'
      const tickPlayerLasers = () => {
        const { lasers, prune } = usePlayerLaserStore.getState()
        if (lasers.length === 0 && playerLasersDrawn === 0) return
        const now = Date.now()
        const drawn = playerLaserPool.draw(laserLayer, lasers, camera, now)
        if (drawn !== playerLasersDrawn) el.dataset.playerLasersDrawn = String(drawn)
        playerLasersDrawn = drawn
        if (drawn === 0) prune(now)
      }
      app.ticker.add(tickPlayerLasers)

      // COMPARTILHAR COM O MESTRE (B6): a medida ao vivo dos jogadores, abaixo dos
      // lasers e sem receber toque. Só a do mapa aberto; o renderer não redesenha sem mudança.
      const medidasLayer = new Container()
      medidasLayer.eventMode = 'none'
      app.stage.addChildAt(medidasLayer, app.stage.getChildIndex(laserLayer))
      const medidasRenderer = createMedidasDosJogadoresRenderer()
      let medidasDrawn = 0
      el.dataset.medidasDosJogadores = '0'
      const tickMedidasDosJogadores = () => {
        const { medidas } = useMedidasDosJogadoresStore.getState()
        if (medidas.length === 0 && medidasDrawn === 0) return
        const drawn = medidasRenderer.draw(medidasLayer, medidas, useMapStore.getState().map, camera)
        if (drawn !== medidasDrawn) el.dataset.medidasDosJogadores = String(drawn)
        medidasDrawn = drawn
      }
      app.ticker.add(tickMedidasDosJogadores)

      // VISÃO DOS JOGADORES (pedido do mestre de 25/11/2026): o anel do alcance de
      // visão de cada ficha de jogador, abaixo das medidas e sem receber toque. O
      // anel lê a posição da store, que o arrasto da ficha já atualiza no mesmo
      // pointermove (`moveTokenLive`): acompanha sem um quadro de atraso. A conta
      // refaz quando muda o mapa, o piso, a posse, os acordos ou os personagens,
      // e de meio em meio segundo (hora da sessão, fator e raio do jogador mudam
      // sem mexer no mapa); o desenho só refaz o que mudou
      // (`drawVisaoDosJogadores.ts`). Desligada e apagada, o tique sai na hora.
      const visaoDosJogadores = criarCamadaDaVisaoDosJogadores(app.stage, app.stage.getChildIndex(medidasLayer))
      const RECONTA_DA_VISAO_MS = 500
      let aneisDosJogadores: AnelDaVisao[] = []
      let contaDaVisao: {
        mapa: MapData
        piso: number
        posse: Readonly<Record<string, readonly string[]>>
        acordos: ReadonlyMap<string, TokenContract>
        personagens: ReturnType<typeof personagensAtivos>
        raiosDaSessao: RaiosDaSessao
        em: number
      } | null = null
      let visaoLigadaAntes: boolean | null = null
      el.dataset.visaoDosJogadores = '0'
      const tickVisaoDosJogadores = () => {
        const agora = performance.now()
        const visao = useVisaoDosJogadoresStore.getState()
        if (visao.ligada !== visaoLigadaAntes) {
          // A primeira vez (abertura do editor) e com movimento reduzido: sem fade.
          visaoDosJogadores.ligar(visao.ligada, agora, visaoLigadaAntes === null || prefersReducedMotion())
          visaoLigadaAntes = visao.ligada
        }
        if (!visaoDosJogadores.passo(agora)) return
        const { map, pisoAtivo } = useMapStore.getState()
        const posse = useDonosDasFichasStore.getState().posse
        const personagens = personagensAtivos(useAdventureStore.getState())
        const conta = contaDaVisao
        if (
          conta === null ||
          conta.mapa !== map ||
          conta.piso !== pisoAtivo ||
          conta.posse !== posse ||
          conta.acordos !== visao.acordos ||
          conta.personagens !== personagens ||
          conta.raiosDaSessao !== visao.raiosDaSessao ||
          agora - conta.em >= RECONTA_DA_VISAO_MS
        ) {
          contaDaVisao = { mapa: map, piso: pisoAtivo, posse, acordos: visao.acordos, personagens, raiosDaSessao: visao.raiosDaSessao, em: agora }
          aneisDosJogadores = aneisDaVisao({
            mapa: map,
            mapaDoPiso: mapaDoPiso(map, pisoAtivo),
            posse,
            acordos: visao.acordos,
            raios: visao.raiosDaSessao(map),
            cegos: personagensCegos(personagens),
          })
        }
        visaoDosJogadores.acompanhar(world)
        const aparecem = visaoDosJogadores.desenhar(aneisDosJogadores, map.grid, vistaDaCamera(camera, app.screen), camera.scale)
        if (el.dataset.visaoDosJogadores !== String(aparecem)) el.dataset.visaoDosJogadores = String(aparecem)
      }
      app.ticker.add(tickVisaoDosJogadores)
      /** Último ponto do ponteiro sobre o canvas (px de mundo); `null` com o ponteiro fora dele. */
      let laserPointer: Point | null = null
      /** L apertado há menos de `LASER_KEY_TAP_MS`, ainda sem decidir entre atalho da Linha e laser. */
      let laserKeyTimer: ReturnType<typeof setTimeout> | null = null
      let laserKeyTap: Parameters<typeof resolveShortcut>[0] | null = null
      const laserGesture = createLaserGesture((point) => {
        useLaserStore.getState().addPoint(point.x, point.y)
        onLaserMoveRef.current?.(point.x, point.y)
      })
      const noiseGesture = createNoiseGesture((point) => onNoiseRef.current?.(point.x, point.y))
      /**
       * BATALHA F3: o mestre arrasta o Judge (`judgeGesture.ts`). No arrasto só
       * esta tela anda; ao soltar, encaixa no centro da casa (a regra da ficha,
       * sempre, mesmo com o ímã desligado) dentro do mapa e vai à sessão.
       */
      const judgeGesture = createJudgeGesture({
        posicao: () => judgeDoMapa.posicao(),
        // L7f (b): o corpo do Judge passa por cima da casa de cima (ele fica de pé atrás da ficha); ali a ficha debaixo do
        // dedo ganha dele. Antes, o 1º arrasto do mestre na ficha levava o Judge, e só o 2º pegava a ficha.
        acertou: (ponto) => {
          if (!judgeDoMapa.acertou(ponto)) return false
          const { map } = sceneState()
          return findSelectableAt(clickSelectMap(map), ponto, pinosNoToque(map))?.kind !== 'token'
        },
        mostrar: (ponto) => judgeDoMapa.arrastar(ponto),
        encaixar: (ponto) => {
          const { map } = sceneState()
          const meia = map.grid / 2
          const x = Math.min(Math.max(ponto.x, meia), Math.max(meia, map.width * map.grid - meia))
          const y = Math.min(Math.max(ponto.y, meia), Math.max(meia, map.height * map.grid - meia))
          return snapPointForTarget('token', map.gridShape, x, y, map.grid)
        },
        soltar: (ponto) => {
          onJudgeSoltoRef.current?.(ponto.x, ponto.y)
          // Já na casa nova, antes de a prop voltar pela sessão: sem um quadro na posição velha.
          judgeRef.current = { x: ponto.x, y: ponto.y }
          redrawJudge()
        },
      })
      /**
       * CONTA-GOTAS — a cor do pixel desenhado sob o ponto (px CSS da tela).
       * O stage inteiro é desenhado de novo num alvo 1×1 (`extract.pixels`):
       * a câmera (zoom/pan) é a transformação do `world` dentro do stage, e a
       * densidade do monitor não entra porque o quadro está em px CSS. Saem
       * as camadas de trabalho do editor — seleção, alças, hover, guias,
       * sinais e laser, as mesmas que a "Exportar imagem" tira — para a
       * pipeta pegar a cor do MAPA, não a do contorno de seleção por cima.
       * Sai também a planta borrada do piso de baixo (TERRENO ALTO): é guia,
       * e no 1º piso sem chão a pipeta pegaria a cor borrada do térreo.
       */
      const lerCorDoPonto = (x: number, y: number): string | null => {
        const pixel = pixelDaTela(x, y, app.screen.width, app.screen.height)
        if (pixel === null) return null
        const camadasDeTrabalho = [
          gridAlignOverlayGraphics,
          pisoDeBaixo.camada,
          // Pelo nome da faixa, não pela altura no `world`: a lista de camadas pode descer Anotações.
          ...nosDeTrabalho(FAIXAS_EDITOR, baseDaFaixa),
          // E o telhado de camada escolhida (fatia 3b), que mora num nó criado da mesma faixa.
          ...nosCriadosDasFaixas(pilha, ['telhadosContainer']),
          signalsLayer,
          laserLayer,
        ]
        const estavamVisiveis = camadasDeTrabalho.map((camada) => camada.visible)
        try {
          for (const camada of camadasDeTrabalho) camada.visible = false
          const { pixels } = app.renderer.extract.pixels({
            target: app.stage,
            frame: new Rectangle(pixel.x, pixel.y, 1, 1),
            resolution: 1,
            clearColor: EDITOR_BACKGROUND_COLOR,
          })
          return rgbaParaHex(pixels[0], pixels[1], pixels[2], pixels[3])
        } finally {
          camadasDeTrabalho.forEach((camada, i) => {
            camada.visible = estavamVisiveis[i]
          })
        }
      }
      const contaGotasGesture = createContaGotasGesture(lerCorDoPonto)
      const contaGotasArmado = () => useContaGotasStore.getState().donoId !== null
      /** Arma o laser pela tecla: nada é desenhado nem enviado até o botão esquerdo. */
      const activateLaserKey = () => {
        if (laserKeyTimer !== null) clearTimeout(laserKeyTimer)
        laserKeyTimer = null
        laserKeyTap = null
        useLaserStore.getState().setHeld(true)
      }
      /** Soltou L. Com `allowTap`, um toque curto sem mexer o mouse ainda seleciona a ferramenta Linha. */
      const releaseLaserKey = (allowTap: boolean) => {
        if (laserKeyTimer !== null) {
          clearTimeout(laserKeyTimer)
          laserKeyTimer = null
          const tap = laserKeyTap
          laserKeyTap = null
          const action = allowTap && tap !== null ? resolveShortcut(tap) : null
          if (action !== null) runShortcut(action)
          return
        }
        useLaserStore.getState().setHeld(false)
      }
      const onCanvasPointerLeave = () => {
        laserPointer = null
        // Fora do canvas o pincel de textura não está em lugar nenhum.
        anelDoPincelGraphics.clear()
        // A medida do Alt segurado vai até a peça sob o mouse: fora do canvas não há peça sob ele.
        hideAltMeasure()
        // A mira no chão: saiu do mapa (a Mesa da batalha em janela à parte), o lado volta ao firme (conserto de 09/12/2026).
        useMiraNoMapa.getState().soltarPonteiro()
      }
      el.addEventListener('pointerleave', onCanvasPointerLeave)
      // Alt+Tab com L ou o botão apertado: keyup/pointerup nunca chegam e o laser ficaria preso ligado.
      const onWindowBlur = () => {
        judgeGesture.cancel()
        noiseGesture.cancel()
        contaGotasGesture.cancel()
        laserGesture.cancel()
        releaseLaserKey(false)
      }
      window.addEventListener('blur', onWindowBlur)

      /**
       * "Exportar imagem": enquanto a cena é desenhada para o PNG, os redesenhos
       * leem ESTE mapa (já com as opções do diálogo aplicadas), sem seleção, e
       * a vista é o mapa inteiro. `null` fora da exportação — e a exportação é
       * síncrona do começo ao fim (ver `exportImage`), então nenhum quadro da
       * tela do mestre chega a ser pintado com ela.
       */
      // `paraJogadores`: a imagem sem "Incluir objetos só do mestre" (o telhado sai cheio, `paintTelhados`).
      let exportScene: { map: MapData; viewport: { left: number; top: number; right: number; bottom: number }; paraJogadores: boolean } | null = null
      /**
       * MINIATURA NO PINO (pedido de 09/12/2026, "Painel + pino do mestre"): no
       * mapa do mestre, o "!" com imagem mostra a imagem na cabeça
       * (`pixi/drawPins.ts`). Some no "Ver como jogador" e em qualquer imagem
       * exportada: o jogador não vê a imagem antes de abrir o pino. Cada
       * textura que chega pede UM repinte por quadro (trinta pinos carregando
       * juntos repintam uma vez), e a versão abre o portão da camada.
       */
      let versaoDasMiniaturas = 0
      let repinteDasMiniaturas: number | null = null
      const miniaturasLigadas = () => exportScene === null && !useTintaNoEditor.getState().comoJogador
      const miniaturasDosPinos: MiniaturasDosPinos = {
        ligadas: miniaturasLigadas,
        aoCarregar: () => {
          if (repinteDasMiniaturas !== null || destroyed) return
          repinteDasMiniaturas = requestAnimationFrame(() => {
            repinteDasMiniaturas = null
            if (destroyed) return
            versaoDasMiniaturas++
            redrawPins()
          })
        },
      }
      /**
       * PISOS NA MESMA CENA — o editor desenha e MIRA só o piso em edição
       * (`pisoAtivo`): seleção, clique, laço, ímã de vértice e encaixe não
       * pegam o que está no piso de cima. Cacheado por mapa (`mapaDoPiso`),
       * então pedir a cada quadro não varre nada. Quem GRAVA continua
       * passando pela store com o mapa inteiro.
       */
      const doPisoEmEdicao = (map: MapData): MapData => mapaDoPiso(map, useMapStore.getState().pisoAtivo)

      /**
       * MAPA DE CONTINENTE: a cor do pino de cada ficha de jogador desta cena
       * (`lib/marcadorDeContinente.ts`). Vazio em cena Normal, sem sala aberta
       * (ninguém é dono de nada) e na imagem exportada (o mapa, não a sessão).
       */
      const pinosDaCena = (map: MapData): ReadonlyMap<string, string> =>
        exportScene === null ? coresDosPinos(map, useDonosDasFichasStore.getState().posse) : new Map()
      /**
       * BARRA DE VIDA: a vida da ficha do sistema ligada a cada token
       * (`lib/vidaDaFicha.ts`) — os personagens e o sistema EM USO, os mesmos da
       * ficha. O mestre vê a de toda ficha ligada; sem ficha, sem barra.
       */
      /** Transformações (M4, D8): por token, a aura da forma ligada na ficha (`aurasDasFormasDoMapa`). */
      const aurasDasFormasDoMapaAgora = (map: MapData): ReadonlyMap<string, TipoDeAura> | undefined => {
        const aventura = useAdventureStore.getState()
        const sistemaId = sistemaAtivo(aventura)
        const sistema = sistemaId === undefined ? null : (useRpgStore.getState().biblioteca.find((candidato) => candidato.id === sistemaId) ?? null)
        return aurasDasFormasDoMapa(map.tokens, personagensAtivos(aventura), sistema)
      }
      const vidasDoMapa = (map: MapData): VidasDaCena => {
        const aventura = useAdventureStore.getState()
        const sistemaId = sistemaAtivo(aventura)
        const sistema = sistemaId === undefined ? null : (useRpgStore.getState().biblioteca.find((candidato) => candidato.id === sistemaId) ?? null)
        return vidasDaCena(map.tokens, personagensAtivos(aventura), sistema)
      }
      /** O mesmo, para o clique, o hover e o laço: a ficha que é pino responde no pino inteiro, cabeça incluída. */
      const pinosNoToque = (map: MapData): PinosNoToque | undefined => {
        const cores = pinosDaCena(map)
        return cores.size === 0 ? undefined : { ids: cores, cameraScale: camera.scale }
      }

      /** O token sob `ponto` (mundo) que tem menu de clique direito (`menuDoToken`), ou `null`. */
      const tokenComMenuEm = (ponto: { x: number; y: number }): Token | null => {
        const menu = menuDoTokenRef.current
        if (menu === undefined) return null
        const map = doPisoEmEdicao(useMapStore.getState().map)
        const token = findTokenAt(visibleTokens(map.tokens, map.hiddenLayers), ponto, map.grid, pinosNoToque(map))
        return token !== null && menu.tem(token.id) ? token : null
      }

      /**
       * Há sob `ponto` um objeto posto (o mesmo alvo do clique de selecionar) que PRENDE o clique de
       * pôr? O objeto comum, sempre. O de CHÃO (tapete, píer, palco…), só quando o objeto escolhido
       * também é de chão: píer em píer ou tapete em píer é o mestre querendo a ficha do que está
       * posto, e não outro por cima dele.
       *
       * Token e pino também prendem (passeio de 26/11: o clique no Marinheiro criou um Balcão em cima
       * dele): o mestre quer ESTE, e a ferramenta Token já respeita o token embaixo. Ctrl+clique
       * continua pondo por cima de qualquer um.
       */
      const objetoPrendeOCliqueDePor = (map: MapData, ponto: Point): boolean => {
        const alvo = findSelectableAt(clickSelectMap(map), ponto, pinosNoToque(map))
        if (alvo?.kind === 'token' || pinAt(map, ponto)) return true
        if (alvo?.kind !== 'prop') return false
        return !ehMovelDoChao(map.props.find((p) => p.id === alvo.id)?.mobilia) || ehMovelDoChao(tipoQueOCliquePoe() ?? useMapStore.getState().mobiliaTipo)
      }

      /**
       * MURO DE FOGO: o botão esquerdo com ele na mão começa o arrasto à mão ou o canto do ponto a ponto
       * (o canto entra ao SOLTAR, com o encaixe do Objeto; Alt inverte).
       */
      const comecarMuroDeFogo = (ponto: Point, alt: boolean) => {
        gestoDoMuroDeFogo.comecar(ponto, applySnap(ponto, useMapStore.getState().map.grid, 'prop', alt))
        mode = 'painting-muro-de-fogo'
        updateCursor()
      }

      /** O tipo que o clique da ferramenta ativa põe: o do Objeto, o da Construção (12/11/2026), ou nenhum. */
      const tipoQueOCliquePoe = (): TipoMobilia | null => {
        const estado = useMapStore.getState()
        if (estado.activeTool === 'mobilia') return estado.mobiliaTipo
        if (estado.activeTool === 'construcao') return estado.construcaoTipo
        return null
      }

      const sceneState = () => {
        const state = useMapStore.getState()
        if (exportScene === null) {
          const map = doPisoEmEdicao(state.map)
          return map === state.map ? state : { ...state, map }
        }
        return { ...state, map: exportScene.map, ...SEM_ESCOLHA }
      }

      /**
       * A PILHA DE CAMADAS segue a lista do mestre (`modeloCamadas`, ausente = a
       * padrão) e as opacidades. Memorizada pelas entradas: roda no começo de
       * cada redesenho e, sem mudança, não planeja nada. Mover camada só troca
       * containers de lugar; opacidade só mexe no `alpha` do nó.
       */
      // Os pares (faixa, camada) com itens das faixas que dividem itens por nó (`paresDoEditor.ts`).
      const paresDoMapa = criarParesDoEditor()

      let entradaDaPilha: { map: MapData; modelo: MapData['modeloCamadas']; opacidades: MapData['opacidadeDasCamadas']; transparentes: boolean; pares: string } | null = null
      const NADA_MUDOU = { formas: false, moveis: false } as const
      /**
       * Devolve o que repintar quando um par (faixa, camada) ganhou ou perdeu nó:
       * `formas` (paredes, linhas, escadas, desenhos, luzes, pelos portões de
       * cada faixa) e `moveis` (só se o nó dos móveis mudou).
       */
      const atualizarPilha = (): { readonly formas: boolean; readonly moveis: boolean } => {
        const { map } = sceneState()
        const transparentes = useTelhadosNoEditor.getState().transparentes
        const anterior = entradaDaPilha
        // Mesmo mapa (a store é imutável) e mesmo atalho: nada a recalcular — o caso de todo quadro de zoom e de pan.
        if (anterior !== null && anterior.map === map && anterior.transparentes === transparentes) return NADA_MUDOU
        const pares = paresDoMapa(map)
        const chaveDosPares = pares.map((par) => `${par.faixa}|${par.camada}`).join(',')
        if (
          anterior !== null &&
          anterior.modelo === map.modeloCamadas &&
          anterior.opacidades === map.opacidadeDasCamadas &&
          anterior.transparentes === transparentes &&
          anterior.pares === chaveDosPares
        ) {
          entradaDaPilha = { ...anterior, map }
          return NADA_MUDOU
        }
        entradaDaPilha = { map, modelo: map.modeloCamadas, opacidades: map.opacidadeDasCamadas, transparentes, pares: chaveDosPares }
        const assinatura = pilha.assinatura()
        const moveis = pilha.assinaturaDa('propsContainer')
        pilha.atualizar({ modelo: map.modeloCamadas ?? MODELO_PADRAO, alfa: contextoDeCamadas(map).alfa, pares })
        el.dataset.nosDaPilha = String(world.children.length)
        el.dataset.ordemDaPilha = pilha.ordemDasCamadas()
        el.dataset.ordemDosNos = pilha.ordemDosNos()
        // `formas`: algo mudou; os portões por faixa (`assinaturaDa`) dizem QUAL camada repinta.
        return { formas: pilha.assinatura() !== assinatura, moveis: pilha.assinaturaDa('propsContainer') !== moveis }
      }

      const computeViewport = () =>
        exportScene !== null
          ? exportScene.viewport
          : {
              left: -camera.x / camera.scale,
              top: -camera.y / camera.scale,
              right: (app.screen.width - camera.x) / camera.scale,
              bottom: (app.screen.height - camera.y) / camera.scale,
            }

      const redrawGrid = () => {
        const { map } = sceneState()
        if (!map.showGrid) {
          // Contexto compartilhado: limpa as duas camadas (dentro e fora do piso).
          // DESEMPENHO (F8): só se havia traço. Limpar o vazio a cada quadro de pan
          // marcava o Graphics como mudado e o Pixi refazia o lote do mundo inteiro.
          if (gridGraphics.context.instructions.length > 0) gridGraphics.clear()
          // E fora do desenho: a grade vazia ainda pagava as duas máscaras de stencil
          // do piso (4 chamadas de desenho por quadro, sem pintar nada).
          gridGraphics.renderable = false
          gridOutsideGraphics.renderable = false
          return
        }
        gridGraphics.renderable = true
        gridOutsideGraphics.renderable = true
        const viewport = computeViewport()
        // Traço branco opaco; cor e opacidade saem do tint/alpha de cada camada.
        const lineSettings = { ...map.gridSettings, color: '#ffffff', opacity: 1 }
        if (map.gridShape === 'hex') {
          drawHexGrid(gridGraphics, computeVisibleHexCenters(map.grid, viewport), map.grid, lineSettings)
        } else if (map.gridShape === 'triangle') {
          // F3, dívida "grid-triangular" (agente C6): matemática pronta em
          // triGrid.ts, só faltava este call site — snap (tokenInteraction.ts,
          // fora da minha lista de escrita) ainda cai no snap quadrado padrão
          // para esta forma; ver relatório.
          drawTriGrid(gridGraphics, computeVisibleTriEdges(map.grid, viewport), lineSettings)
        } else {
          // computeAlignedGridLines (lib/gridAlign.ts, agente C5) no lugar de
          // computeVisibleGridLines (pixi/grid.ts): a única diferença é somar
          // gridOffset — com offset ausente (undefined -> {0,0}) as duas
          // produzem exatamente as mesmas linhas (comentário no topo da
          // função), então nenhum mapa que nunca usou "Alinhar grade à
          // imagem" muda de aparência.
          // Quadrada: cada linha no pixel físico, `lineWidth` em px de tela.
          const pixel = pixelGrid(camera.scale, app.renderer.resolution, map.gridSettings.lineWidth)
          drawGrid(gridGraphics, computeAlignedGridLines(map.grid, map.gridOffset ?? { x: 0, y: 0 }, viewport), viewport, lineSettings, pixel)
        }
        applyGridStyle()
      }

      /** Cor/opacidade das duas camadas da grade e máscara ligada só com piso. */
      const applyGridStyle = () => {
        const { gridSettings } = sceneState().map
        gridGraphics.tint = gridSettings.color
        gridGraphics.alpha = gridSettings.opacity
        gridOutsideGraphics.visible = gridHasFloor
        gridOutsideGraphics.tint = OUTSIDE_FLOOR_GRID_COLOR
        gridOutsideGraphics.alpha = gridSettings.opacity > 0 ? OUTSIDE_FLOOR_GRID_ALPHA : 0
      }

      /**
       * Silhueta do piso para a grade. Com piso: grade forte dentro, apagada fora. Sem piso (mapa só
       * com imagem de fundo, por exemplo): a grade inteira como antes.
       */
      const redrawGridMask = () => {
        const { map } = sceneState()
        const rasterMode = map.floorStyle.renderMode === 'raster'
        // O olho do mestre de Chão (no mapa de antes, o de Salas: o ponto único já responde assim).
        const floorPolygons = rasterMode || !contextoDeCamadas(map).mestreVe('chao') ? [] : floorRenderer.polygons()
        const hasFloor = buildFloorMask(
          gridFloorMask,
          visibleRegions(map.regions, map.hiddenLayers),
          visibleWalls(map.walls, map.hiddenLayers),
          floorPolygons,
        )
        if (hasFloor !== gridHasFloor) {
          gridHasFloor = hasFloor
          if (hasFloor) {
            gridGraphics.setMask({ mask: gridFloorMask })
            gridOutsideGraphics.setMask({ mask: gridOutsideMask, inverse: true })
          } else {
            gridGraphics.mask = null
            gridOutsideGraphics.mask = null
          }
        }
        applyGridStyle()
      }

      /**
       * Onda 3, item 21 (Frente E) — moldura do mapa (`width*grid` ×
       * `height*grid`) + sombra da área fora dela dentro do viewport visível.
       * Mesmo gatilho de `redrawGrid` (chamada sempre junto dela, nunca
       * sozinha): depende do MESMO `viewport` recomputado a cada pan/zoom, e
       * de `width`/`height`/`grid`, que mudam junto de `grid` na assinatura
       * de `subscribeToGridRedraw` (ver comentário mais abaixo).
       */
      /**
       * CAMPO DE BATALHA (protótipo de 19/11): o lado, o anel e o alvo de cada ficha
       * na cena aberta (`lib/batalha/marcasNoCampo.ts`), lidos da batalha da sessão.
       * A imagem exportada é do mapa, não da sessão: sai sem nada.
       */
      const campoDaCena = (): CampoDaBatalha => {
        if (exportScene !== null) return CAMPO_VAZIO
        const { map } = sceneState()
        const turnos = useBatalhaStore.getState().cenas[useAdventureStore.getState().activeSceneId ?? map.id]?.turnos ?? null
        if (turnos === null) return CAMPO_VAZIO
        const aventura = useAdventureStore.getState()
        return campoDoMestre({
          turnos,
          personagemDaFicha: new Map(map.tokens.map((token) => [token.id, token.characterId ?? null])),
          equipes: equipesAtivas(aventura),
          personagens: personagensAtivos(aventura),
        })
      }
      /**
       * Os blocos que sobram à ficha da vez (o "Mov" da regra do campo menos o
       * andado), só na hora de andar: sem golpe esperando reação nem contra-ataque
       * segurando a vez. `null` = nada a mostrar (sem limite, sem vez, exportação).
       */
      const alcanceDaVez = (campo: CampoDaBatalha): { tokenId: string; sobra: number } | null => {
        if (exportScene !== null || campo.fios.length > 0) return null
        const { map } = sceneState()
        const cena = useBatalhaStore.getState().cenas[useAdventureStore.getState().activeSceneId ?? map.id]
        if (cena === undefined) return null
        const carta = cartaDaVez(cena.turnos)
        if (carta === null || carta.tokenId !== campo.quemAge) return null
        const aventura = useAdventureStore.getState()
        const personagem = carta.personagemId === null ? null : (personagensAtivos(aventura).find((p) => p.id === carta.personagemId) ?? null)
        const sistemaId = sistemaAtivo(aventura)
        const sistema = sistemaId === undefined ? null : (useRpgStore.getState().biblioteca.find((candidato) => candidato.id === sistemaId) ?? null)
        const { blocos } = acoesDaCarta({ turnos: cena.turnos, carta, personagem, sistema, regras: cena.regras })
        return blocos.limite === null ? null : { tokenId: carta.tokenId, sobra: blocos.limite - blocos.andados }
      }
      /** As casas do último desenho: o zoom refaz a borda (px de tela) com elas. */
      let ultimasCasas: readonly Casa[] | null = null
      const redesenharAlcance = (campo: CampoDaBatalha | null) => {
        if (campo !== null) {
          const vez = alcanceDaVez(campo)
          const doMapa = sceneState().map
          // L7 (MUR): a Muralha de pé da cena aberta fica fora do alcance, que dá a volta nela (como o host e a prévia).
          const zonas = useBatalhaStore.getState().cenas[useAdventureStore.getState().activeSceneId ?? doMapa.id]?.turnos.zonas
          ultimasCasas = calcularAlcance(doMapa, vez?.tokenId ?? null, vez?.sobra ?? null, muralhasDasZonas(zonas))
        }
        const { map } = sceneState()
        // Fase E: com golpe na mira, as casas dele no chão e o alcance de andar some (como no protótipo).
        // Grade hexagonal e imagem exportada: sem casas (a mira só diz o número).
        const miras = exportScene !== null || map.gridShape === 'hex' || !batalhaLigadaRef.current ? [] : mirasParaDesenhar(useMiraNoMapa.getState())
        alcanceDoGolpe.desenhar(miras, camera.scale)
        const casasDoAlcance = alcanceDoGolpe.temMira() ? null : ultimasCasas
        alcanceDaBatalha.desenhar(casasDoAlcance, map.grid, camera.scale)
        // L7 (MUR): as casas do alcance de andar desenhado ("col,row" por espaço; vazio = nenhum), para a jornada conferir a Muralha.
        const textoDoAlcance = casasDoAlcance === null ? '' : casasDoAlcance.map((casa) => `${casa.col},${casa.row}`).join(' ')
        if (app.canvas.dataset.alcanceDeAndar !== textoDoAlcance) app.canvas.dataset.alcanceDeAndar = textoDoAlcance
        // D9: o raio das auras, pelos selos da batalha da cena aberta (a imagem exportada e a grade hexagonal saem sem).
        const selosDaCena = useBatalhaStore.getState().cenas[useAdventureStore.getState().activeSceneId ?? map.id]?.turnos.selos
        aurasDaBatalha.desenhar(exportScene !== null || map.gridShape === 'hex' ? [] : aurasNoMapa(selosDaCena, map.tokens, map.grid, useCondicoesPropriasStore.getState().catalogo), camera.scale)
        desenharZonasNaCamada(aurasDaBatalha.camada, exportScene !== null || map.gridShape === 'hex' ? [] : zonasNoMapa(useBatalhaStore.getState().cenas[useAdventureStore.getState().activeSceneId ?? map.id]?.turnos.zonas, map.tokens, map.grid), camera.scale, { ticker: app.ticker, reducedMotion: prefersReducedMotion })
      }
      const pararDeOuvirAMira = useMiraNoMapa.subscribe((estado, antes) => {
        if (estado.local !== antes.local || estado.remotas !== antes.remotas || estado.foco !== antes.foco) redesenharAlcance(null)
      })
      /** O campo do último desenho das fichas: o pan e o zoom refazem os fios com ele, sem reler a batalha. */
      let ultimoCampo: CampoDaBatalha = CAMPO_VAZIO
      const redesenharFios = (campo: CampoDaBatalha) => {
        ultimoCampo = campo
        const { map } = sceneState()
        fiosDaBatalha.desenhar(
          campo.fios,
          (tokenId) => {
            const token = map.tokens.find((t) => t.id === tokenId)
            return token === undefined ? null : { x: token.x, y: token.y, raio: (map.grid * token.size) / 2 }
          },
          camera.scale,
        )
      }
      const portaoDaMoldura = criarPortaoDaVista()
      const redrawMapBounds = () => {
        const { map } = sceneState()
        const pixel = pixelGrid(camera.scale, app.renderer.resolution)
        const viewport = computeViewport()
        // DESEMPENHO (F8): mesmo gatilho (toda câmera e todo tamanho de tela): as pílulas
        // de nome inteiras fora da vista saem do desenho. Exportando, a vista é a cena inteira.
        nomesDosLugares.recortarNaVista(viewport)
        // MODO BATALHA (B5): o mesmo gatilho e o mesmo portão com folga; a imagem exportada sai sem a grade de batalha.
        gradeDaBatalha.definir(batalhaLigadaRef.current, map)
        gradeDaBatalha.ajustarAVista(exportScene === null ? viewport : null, camera.scale, app.renderer.resolution)
        // Os fios têm traço em px de tela: o zoom refaz (sem mudança, a chave deles não desenha).
        redesenharFios(ultimoCampo)
        redesenharAlcance(null)
        if (exportScene !== null) {
          portaoDaMoldura.esquecer()
          drawMapBounds(mapBoundsGraphics, map, viewport, pixel)
          return
        }
        // DESEMPENHO (F8): desenhada com uma tela de folga para cada lado; o pan
        // dentro da folga não refaz o Graphics (nem o lote do mundo). Ver vistaCoberta.ts.
        const vista = portaoDaMoldura.precisa(`${camera.scale}|${app.renderer.resolution}|${map.width}|${map.height}|${map.grid}`, viewport)
        if (vista !== null) drawMapBounds(mapBoundsGraphics, map, vista, pixel)
      }

      /**
       * Prévia (ainda não aplicada) de "Alinhar grade à imagem" — desenhada
       * por cima da grade real, cor distinta (drawGridAlignOverlay.ts). Só é
       * chamada por `gridAlignOverlayRedrawRef` (prop `gridAlignPreview`
       * mudando) e uma vez aqui no fim do `setup()`, nunca pelas subscriptions
       * de grid/shapes — não depende de nenhuma mutação do mapa.
       */
      const redrawGridAlignOverlay = (draft: GridAlignResult | null) => {
        if (!draft) {
          gridAlignOverlayGraphics.clear()
          return
        }
        const viewport = computeViewport()
        drawGridAlignOverlay(gridAlignOverlayGraphics, computeAlignedGridLines(draft.cellSize, draft.offset, viewport), viewport)
      }

      /**
       * Paredes e portas têm espessura fixa em px de TELA (drawWalls.ts,
       * drawDoors.ts): recebem escala e resolução e redesenham quando qualquer
       * uma muda. Camada `walls` de `redrawShapes`: no zoom é das poucas que
       * repinta (ver `shapesLayerDeps` em shapesRedraw.ts).
       *
       * PORTA ANIMADA: as portas passam pelo animador, que toca a animação
       * escolhida quando `open` muda e repinta sozinho no relógio do Pixi
       * enquanto alguma anda (`animadorDePortas.ts`).
       */
      const movimentoDasPortas = { ticker: desenho.relogio, reducedMotion: prefersReducedMotion, som: tocarSomDePorta }
      const animadorDePortas = createAnimadorDePortas(movimentoDasPortas, { comParedeDesenhada: true })
      // CAMADAS: o animador guarda o último Graphics que pintou; nó criado tem o dele.
      const animadoresDePortas = criarPorNo<Container, ReturnType<typeof createAnimadorDePortas>>(
        doorsGraphics,
        animadorDePortas,
        () => createAnimadorDePortas(movimentoDasPortas, { comParedeDesenhada: true }),
        (animador) => animador.cancelar(),
      )
      aoDescartarNo.push((no) => animadoresDePortas.soltar(no))
      const paredesPorNo = criarPorNo<Container, PintorDeParedes>(wallsGraphics, criarPintorDeParedes(), criarPintorDeParedes, (pintor) => pintor.destroy())
      aoDescartarNo.push((no) => paredesPorNo.soltar(no))
      aoDescartarNo.push((no) => caminhos.soltar(no))
      const paintWallsAndDoors = () => {
        const { map, selection } = sceneState()
        const single = selectionSingle(selection)
        const camadas = contextoDeCamadas(map)
        const deParede = (w: Wall) => camadas.camadaDe('parede', w)
        const walls = visibleWalls(map.walls, map)
        const selectedWallId = single?.kind === 'wall' ? single.id : null
        const res = app.renderer.resolution
        // Cada nó da faixa com as paredes da camada dele; mapa de hoje = um nó, a mesma lista.
        for (const { no, itens } of distribuir(walls, pilha.nosDaFaixa('wallsGraphics'), deParede)) {
          // Sala selecionada: o contorno segue as paredes (sob elas o da Região some).
          paredesPorNo.de(no).desenhar(no, { walls: itens, selectedWallId, cameraScale: camera.scale, rendererResolution: res, highlightedRegionId: single?.kind === 'region' ? single.id : null, marcarPassagem: true, grid: map.grid })
        }
        for (const { no, itens } of distribuir(walls, pilha.nosDaFaixa('doorsGraphics'), deParede)) {
          if (no instanceof Graphics) animadoresDePortas.de(no).desenhar(no, itens, selectedWallId, camera.scale, res)
        }
      }

      /**
       * Obstáculos que barram a luz, memorizados por REFERÊNCIA de `walls` e
       * `floor` (a store é imutável). `visionSegments` devolve um array novo a
       * cada chamada, e `paintLights` roda em todo passo de zoom: sem este
       * memo, o recorte por raycast de cada luz seria refeito a cada quadro do
       * zoom, com o mapa parado. A mesma referência é o que deixa o renderer
       * de luzes pular o halo inteiro e refazer só o marcador.
       */
      const SEM_OBSTACULOS_DE_LUZ: Segment[] = []
      let lightOccluders: { walls: MapData['walls']; floor: MapData['floor']; props: MapData['props']; segments: Segment[] } | null = null
      const lightOccludersOf = (map: MapData): Segment[] => {
        // O chão que LIMITA (`chaoQueLimita`): trocar o "Fora do Chão" da cena troca a referência e refaz.
        const floor = chaoQueLimita(map)
        // CONSTRUÇÕES (12/11/2026): a construção que tapa a visão segura a luz; mexer num objeto (a chave, o lugar) refaz.
        if (lightOccluders !== null && lightOccluders.walls === map.walls && lightOccluders.floor === floor && lightOccluders.props === map.props) {
          return lightOccluders.segments
        }
        const segments = visionSegments(map)
        lightOccluders = { walls: map.walls, floor, props: map.props, segments }
        return segments
      }

      /** Tarde e noite com tinta (Luz L4b): quem acende o mapa é o mapa de luz, e o halo de sempre some. */
      let luzesSemHalo = false

      /** Luz com gradiente e marcador de tamanho fixo na tela: no zoom, o renderer refaz só o marcador. */
      const paintLights = () => {
        const { map, selection } = sceneState()
        const single = selectionSingle(selection)
        const camadas = contextoDeCamadas(map)
        // Mesmos obstáculos da visão: a luz para onde o olho pararia.
        // ITEM QUE ILUMINA (`lib/luzDoItem.ts`): o item no chão e o aceso na mochila, com halo e sem marcador.
        const dosItens = luzesDosItensLembradas(map)
        const luzes = dosItens.length === 0 ? visibleLights(map.lights, map) : [...visibleLights(map.lights, map), ...visibleLights(dosItens, map)]
        // DESEMPENHO (F8): sem luz, nada recorta a luz; os obstáculos (contorno do chão) não são calculados ao abrir.
        const opcoes = {
          selectedLightId: single?.kind === 'light' ? single.id : null,
          cameraScale: camera.scale,
          occluders: luzes.length === 0 ? SEM_OBSTACULOS_DE_LUZ : lightOccludersOf(map),
          semHalo: luzesSemHalo,
          semMarcador: ehLuzDeItem,
        }
        for (const { no, itens } of distribuir(luzes,pilha.nosDaFaixa('lightsContainer'), (l: Light) => camadas.camadaDe('luz', l))) {
          luzesPorNo.de(no).draw(no, itens, opcoes)
        }
        // Para o e2e: gradientes vivos (1 textura cada) não podem crescer com trocas de intensidade.
        el.dataset.lightGradients = String(luzesPorNo.todos().reduce((soma, renderer) => soma + renderer.liveGradients(), 0))
      }

      /**
       * Regiões e desenhos recebem `camera.scale` para o contorno de seleção
       * manter espessura fixa na tela. O renderer de regiões só repinta a sala
       * que mudou (referência, destaque ou, na selecionada, a espessura).
       */
      const paintRegions = () => {
        const { map, selection } = sceneState()
        const single = selectionSingle(selection)
        const regioes = visibleRegions(map.regions, map.hiddenLayers)
        regionsRenderer.draw(regionLayers, regioes, resolveHighlightedRegionId(map.walls, single), camera.scale)
        paintTelhados(regioes, map.id)
      }

      /** TELHADOS no editor: o olho do mestre da camada Telhados e o atalho Transparente (`stores/telhadosNoEditor.ts`). */
      const paintTelhados = (regioes: Region[], mapaId: string) => {
        const { transparentes } = useTelhadosNoEditor.getState()
        const camadas = contextoDeCamadas(sceneState().map)
        // IMAGEM PARA OS JOGADORES (decisão 31 do mestre, 12/11/2026): o telhado sai CHEIO, como na tela de quem está
        // fora — o olho e a opacidade dos jogadores, sem o "Transparente" do editor, tudo no container dos Telhados
        // (a `exportImage` o deixa à mostra). O interior já saiu do mapa da imagem (`lib/mapImageExport.ts`).
        const paraJogadores = exportScene?.paraJogadores === true
        const ligados = paraJogadores ? camadas.jogadorVe('telhados') : camadas.mestreVe('telhados')
        telhadosContainer.visible = ligados
        // Opacidade da camada Telhados vezes o atalho "Transparente" (a pilha usa a mesma conta).
        telhadosContainer.alpha = paraJogadores ? camadas.alfa('telhados') : alfaDoTelhadoNoEditor(camadas.alfa('telhados'), transparentes)
        // CAMADAS (fatia 3b): o telhado de camada escolhida desenha no nó dela, com o olho do mestre dela.
        const daSala = (r: Region) => camadas.camadaDe('telhado', r)
        const noDoTelhado = noDoItem(pilha.nosDaFaixa('telhadosContainer'), daSala)
        const salas = regioes.filter(
          (r) => roomHasRoof(r.room) && r.points.length >= 3 && (paraJogadores ? camadas.jogadorVeItem('telhado', r) : camadas.mestreVe(daSala(r))),
        )
        telhadosRenderer.desenhar(
          salas.map((r) => telhadoParaDesenhar(r, noDoTelhado === undefined || paraJogadores ? telhadosContainer : noDoTelhado(r))),
          mapaId,
          sceneState().map.grid,
        )
      }

      const paintDrawings = () => {
        const { map, selection } = sceneState()
        const single = selectionSingle(selection)
        const camadas = contextoDeCamadas(map)
        const drawings = visibleDrawings(map.drawings, map)
        const selectedDrawingId = single?.kind === 'drawing' ? single.id : null
        // Os do botão Desenho por baixo da borda da sala; o Caminho por cima
        // dela (o Texto tem renderer próprio e `drawDrawings` o pula).
        const sobAsSalas = drawings.filter(desenhoFicaSobAsSalas)
        const sobreAsSalas = drawings.filter((d) => !desenhoFicaSobAsSalas(d))
        const pintar = (faixa: string, lista: Drawing[]) => {
          for (const { no, itens } of distribuir(lista, pilha.nosDaFaixa(faixa), (d: Drawing) => camadas.camadaDe('desenho', d))) {
            if (no instanceof Graphics) drawDrawings(no, itens, selectedDrawingId, camera.scale)
          }
        }
        // O Caminho: o traço chapado e, no Desenhado, a trilha do pacote por cima (`caminhoDesenhado.ts`).
        const pintarCaminhos = (faixa: string, lista: Drawing[]) => {
          const contexto = contextoDoPiso()
          for (const { no, itens } of distribuir(lista, pilha.nosDaFaixa(faixa), (d: Drawing) => camadas.camadaDe('desenho', d))) {
            caminhos.pintar(no, itens, (traco) => drawDrawings(traco, itens, selectedDrawingId, camera.scale), contexto)
          }
        }
        pintar('drawingsGraphics', sobAsSalas.filter((d) => !d.secret))
        pintar('secretDrawingsGraphics', sobAsSalas.filter((d) => d.secret))
        pintarCaminhos('pathsGraphics', sobreAsSalas.filter((d) => !d.secret))
        pintarCaminhos('secretPathsGraphics', sobreAsSalas.filter((d) => d.secret))
      }

      /** Escadas também têm contorno de seleção em px de tela: redesenham no zoom. */
      const paintStairs = () => {
        const { map, selection } = sceneState()
        const single = selectionSingle(selection)
        const camadas = contextoDeCamadas(map)
        const stairs = visibleStairs(map.stairs, map)
        const selectedStairId = single?.kind === 'stair' ? single.id : null
        const res = app.renderer.resolution
        const pintar = (faixa: string, lista: Stair[]) => {
          for (const { no, itens } of distribuir(lista, pilha.nosDaFaixa(faixa), (s: Stair) => camadas.camadaDe('escada', s))) {
            if (no instanceof Graphics) drawStairs(no, itens, selectedStairId, camera.scale, res)
          }
        }
        pintar('stairsGraphics', stairs.filter((s) => !s.secret))
        pintar('secretStairsGraphics', stairs.filter((s) => s.secret))
      }

      // Girar sala pela alça (bolinha acima da sala selecionada). Nasce antes do
      // redesenho das alças porque ele pergunta se o giro está em curso.
      const roomRotateGesture = createRoomRotateGesture()
      // Alças da escada selecionada: ponta (comprimento), lateral (largura) e meio (curva).
      const stairHandleGesture = createStairHandleGesture()
      // Alça de curvar da cerca selecionada (meio do fio), o mesmo gesto da curva da escada.
      const cercaCurvaGesture = createCercaCurvaGesture()
      // Alças de ponta da porta selecionada: alargam ou estreitam o vão ao longo da parede.
      const doorEndGesture = createDoorEndGesture()
      // Chips de canto do carimbo selecionado: mudam o tamanho (o giro é do `roomRotateGesture`).
      const carimboAlcaGesture = createCarimboAlcaGesture()
      // PAPEL NO CHÃO (20/11/2026): segurar o corpo (toque abre a ficha, arrasto move) e o chip de canto (tamanho).
      const papelGesture = createPapelNoMapaGesture(TRAVEL_CLICK_SLOP_PX)
      // SELO DO DESAFIO (21/11/2026): o mesmo molde do papel — segurar o corpo (toque abre a ficha, arrasto move) e o chip de canto (tamanho).
      const seloGesture = createSeloNoMapaGesture(TRAVEL_CLICK_SLOP_PX)

      /**
       * Alças de edição (os quadradinhos amarelos) da seleção de UM item.
       *
       * Mora numa função própria porque as alças seguem TRÊS assinaturas
       * diferentes da store — formas, tokens e props —, e antes só o redraw de
       * formas as redesenhava. Resultado medido no passeio cego de 16/09/2026:
       * depois de arrastar um token, as quatro alças continuavam desenhadas na
       * posição ANTIGA (144 pixels amarelos fantasma) até a pessoa clicar fora.
       * Quem chama é `redrawEditHandles`, pelo portão da camada `handles`.
       */
      const paintEditHandles = () => {
        const { map, selection, activeTool } = sceneState()
        drawEditHandles(handlesGraphics, map, selectionSingle(selection), activeTool, {
          cameraScale: camera.scale,
          rendererResolution: app.renderer.resolution,
          rotating: roomRotateGesture.isActive(),
          pinos: pinosDaCena(map),
        })
        // O papel no chão escolhido: contorno e chips de canto por cima (só com o Selecionar, como as alças).
        const papel = activeTool === 'select' && exportScene === null ? papelEscolhidoNoPiso(map) : undefined
        if (papel !== undefined) drawPapelSelecionado(handlesGraphics, papel, map.grid, camera.scale)
        // O selo do desafio aberto na página Jogos: contorno e chips de canto, do mesmo jeito.
        const selo = activeTool === 'select' && exportScene === null ? seloEscolhidoNoPiso(map) : undefined
        if (selo !== undefined) {
          drawSeloSelecionado(handlesGraphics, selo, pinSizeScale(camera.scale), pinSizeFloor(camera.scale), camera.scale)
          // A alça de girar (pedido de 21/11/2026: "e até o ângulo"), a mesma do objeto, em cima da caixa girada do selo.
          const caixaGirada = seloParaGirar(selo, pinSizeScale(camera.scale), pinSizeFloor(camera.scale))
          drawRotateHandle(handlesGraphics, propRotateHandle(caixaGirada, camera.scale), { cameraScale: camera.scale, rendererResolution: app.renderer.resolution, rotating: seloGesture.girando() })
        }
      }

      /** O papel escolhido como o canvas o desenha agora (o piso em edição; o objeto onde ele está pode ter andado). */
      const papelEscolhidoNoPiso = (map: MapData) => {
        const id = useDocumentosDoMestreStore.getState().papelSelecionado
        if (id === null) return undefined
        return papeisDoMestre(map, papeisDaBiblioteca(useDocumentosStore.getState().documentos), useMapStore.getState().pisoAtivo, null).find((papel) => papel.id === id)
      }

      /**
       * Pinos do mestre. Pino "Oculto no editor" some daqui como qualquer outro
       * item do mestre; pino de viagem sem par sai apagado — e o par mora em
       * OUTRA cena, então quem pede este redesenho é também a assinatura da
       * aventura (ver `unsubscribeTravelLinks`), não só `map.pins`.
       */
      /** O desafio aberto na ficha da página Jogos, com a página à vista: o selo dele acende. */
      const seloAberto = (): string | null => (useLivroDoMestreStore.getState().pagina === 'jogos' ? useDesafiosStore.getState().aberto : null)
      /** Os selos dos desafios do piso em edição, como pinos derivados (`lib/desafios.ts`). */
      const selosDoPiso = (map: MapData): Pin[] => {
        const piso = useMapStore.getState().pisoAtivo
        return pinosDosDesafios(map, 'mestre').filter((pin) => (pin.piso ?? 0) === piso)
      }
      /** O selo do desafio aberto na página Jogos, como o canvas o desenha agora (o piso em edição): é o que ganha os chips de canto. */
      const seloEscolhidoNoPiso = (map: MapData): Pin | undefined => {
        const id = seloAberto()
        if (id === null) return undefined
        return visiblePins(selosDoPiso(map), map).find((pin) => pin.id === id && !pin.hidden)
      }

      const paintPins = () => {
        const { map, selectedPinId } = sceneState()
        const camadas = contextoDeCamadas(map)
        const semPar = unlinkedTravelPinIds(useAdventureStore.getState(), map)
        // CAMADAS (fatia 3b): o pino de camada escolhida desenha no nó dela, com renderer próprio.
        // DESAFIOS: o selo de cada desafio com lugar no mapa sai junto, com o nome do mestre (`lib/desafios.ts`).
        const pinos = visiblePins([...map.pins, ...selosDoPiso(map)], map).filter((pin) => !pin.hidden)
        for (const { no, itens } of distribuir(pinos, pilha.nosDaFaixa('pinsContainer'), (p: Pin) => camadas.camadaDe('pino', p))) {
          // O piso do pino reduzido segue o da assinatura (`shapesRedraw`): só com pino reduzido no mapa.
          pinosPorNo.de(no).draw(no, itens, selectedPinId ?? seloAberto(), semPar, pinSizeScale(camera.scale), pinSizeFloorFor(pinos, camera.scale), pinNameScale(camera.scale))
        }
        // BILHETE NO LUGAR: o mestre vê toda marca que os jogadores deixaram,
        // por baixo dos pinos (índice 0 do mesmo container).
        if (marksGraphics.parent !== pinsContainer) pinsContainer.addChildAt(marksGraphics, 0)
        drawMarcas(marksGraphics, map.marcas ?? [])
        // DOCUMENTOS: o papel no chão, por baixo dos pinos e das marcas. O pego sai apagado; o aberto na página acende.
        if (documentosGraphics.parent !== pinsContainer) pinsContainer.addChildAt(documentosGraphics, 0)
        const docAceso = useLivroDoMestreStore.getState().pagina === 'documentos' ? useDocumentosDoMestreStore.getState().aberto : null
        drawDocumentos(
          documentosGraphics,
          papeisDoMestre(map, papeisDaBiblioteca(useDocumentosStore.getState().documentos), useMapStore.getState().pisoAtivo, docAceso),
          map.grid,
        )
        // BAÚ, CAIXA E BARRIL (21/11/2026, "não aparece o ícone do diamante... para mim
        // e para o jogador"): o mesmo selo que o jogador vê sobre o objeto com o minigame
        // ligado e ainda fechado (`abrivelParaJogador`, a regra do recorte). Aqui sem a
        // regra da visão: o mestre vê o piso em edição inteiro.
        if (selosDosObjetosDoMestre.camada.parent !== pinsContainer) pinsContainer.addChild(selosDosObjetosDoMestre.camada)
        const kDoSelo = pinSizeScale(camera.scale)
        const objetosComSelo = visibleProps(map.props, map).filter((prop) => abrivelParaJogador(prop) === 'fechado')
        selosDosObjetosDoMestre.desenhar(selosAcimaDosObjetos(objetosComSelo, kDoSelo), kDoSelo)
      }

      // Chão por peças fica na camada 'salas', junto das Regiões.
      const paintFloor = () => {
        const { map } = sceneState()
        if (map.floorStyle.renderMode === 'raster') {
          floorGraphics.clear()
          redrawMapRaster(map)
          pisoDoChao.atualizar([], null)
          terreno.atualizar(null)
        } else {
          clearMapRaster()
          const chaoVisivel = contextoDeCamadas(map).mestreVe('chao') ? map.floor : EMPTY_FLOOR
          // O Liso aqui embaixo; a peça com material vai para o terreno, acima das texturas.
          floorRenderer.draw(floorGraphics, pecasLisas(chaoVisivel), map.floorStyle, mapFloorClip(map))
          // A exportação pinta o terreno da imagem à parte (`exportImage`), como as texturas.
          if (exportScene === null) {
            terreno.atualizar({ cena: `${map.id}|${useMapStore.getState().pisoAtivo}`, mapa: map, floor: chaoVisivel, importadas: map.texturasImportadas })
          }
          // Desenhado: o mesmo contorno e as mesmas camadas de cor, agora com o piso tingido.
          const contexto = contextoDoPiso()
          pisoDoChao.atualizar(contexto === null ? [] : formasDoPisoDoChao(floorRenderer.polygons(), floorRenderer.camadas(), map.floorStyle.fillColor), contexto)
        }
      }

      const paintFloorSelection = () => {
        const { map, selection } = sceneState()
        const single = selectionSingle(selection)
        floorRenderer.drawSelection(
          floorSelectionGraphics,
          single?.kind === 'floor' && contextoDeCamadas(map).mestreVe('chao') ? map.floor.find((p) => p.id === single.id) ?? null : null,
          map.floorStyle.sampleStep,
        )
      }

      const paintMapLines = () => {
        const { map } = sceneState()
        const rasterMode = map.floorStyle.renderMode === 'raster'
        const camadas = contextoDeCamadas(map)
        const daLinha = (linha: MapData['lines'][number]) => camadas.camadaDe('linha', linha)
        const doMarcador = (marcador: MapData['markers'][number]) => camadas.camadaDe('marcador', marcador)
        // Linhas e marcadores dividem a faixa; cada nó dela leva os da camada dele.
        const nos = pilha.nosDaFaixa('mapLinesGraphics')
        // Nada oculto: o mestre vê toda camada, então a lista vai inteira (sem filtro, sem perguntar a camada de cada item).
        const nadaOculto = map.hiddenLayers.length === 0
        const linhas = rasterMode ? [] : nadaOculto ? map.lines : map.lines.filter((l) => camadas.mestreVe(daLinha(l)))
        const marcadores = rasterMode ? [] : nadaOculto ? map.markers : map.markers.filter((m) => camadas.mestreVe(doMarcador(m)))
        const baldesDeLinhas = distribuir(linhas, nos, daLinha)
        const baldesDeMarcadores = distribuir(marcadores, nos, doMarcador)
        nos.forEach(({ no }, i) => {
          if (!(no instanceof Graphics)) return
          no.clear()
          if (baldesDeLinhas[i].itens.length > 0) drawMapLines(no, baldesDeLinhas[i].itens)
          if (baldesDeMarcadores[i].itens.length > 0) drawMapMarkers(no, baldesDeMarcadores[i].itens)
        })
      }

      /** O que as camadas vetoriais leem, no momento do redesenho (store, aventura, câmera, gesto). */
      const shapesSnapshot = (): ShapesSnapshot => {
        const { map, selection, activeTool, selectedConcealZoneId, selectedPinId } = sceneState()
        const adventure = useAdventureStore.getState()
        return {
          map,
          selection,
          activeTool,
          selectedConcealZoneId,
          // O desafio aberto na página Jogos acende o selo como o pino selecionado.
          selectedPinId: selectedPinId ?? seloAberto(),
          papelSelecionado: exportScene === null ? useDocumentosDoMestreStore.getState().papelSelecionado : null,
          seloEscolhido: exportScene === null ? seloAberto() : null,
          // O tipo do papel mora na biblioteca e o anel no documento aberto: os dois repintam o papel no chão (`paintPins`).
          documentosDoPapel: [
            useDocumentosStore.getState().documentos,
            useLivroDoMestreStore.getState().pagina === 'documentos' ? useDocumentosDoMestreStore.getState().aberto : null,
          ],
          travel: [adventure.cache, adventure.adventure, adventure.activeSceneId],
          miniaturasDosPinos: [miniaturasLigadas(), versaoDasMiniaturas],
          cameraScale: camera.scale,
          rendererResolution: app.renderer.resolution,
          rotatingRoom: roomRotateGesture.isActive(),
          posseDasFichas: useDonosDasFichasStore.getState().posse,
          filtroFaccoes: useTerritorioStore.getState().filtroLigado,
          pontoDaPatrulhaAberto: usePatrulhaAndandoStore.getState().pontoAberto,
          camadas: pilha.assinaturaDa,
          estilo: versaoDoEstilo(),
        }
      }

      // Onda 4, item 24 — `selection` é um SelectionSet; o destaque POR
      // ENTIDADE só faz sentido pro caso de 1 item (`selectionSingle`). Grupo
      // (2+ itens) ganha o contorno de bounding-box (`areaOutline`). Onda 3,
      // item 22 — a sala acende também quando a selecionada é a PAREDE-dona
      // (`resolveHighlightedRegionId`, drawRegions.ts).
      //
      // Redesenho PARCIAL: cada camada passa pelo portão dela e só repinta
      // quando uma entrada DELA muda (shapesRedraw.ts). Arrastar uma sala
      // repinta a sala, o nome, as paredes, a máscara da grade e a luz que ela
      // barra; selecionar repinta o destaque; o zoom repinta só o que tem
      // espessura em px de tela.
      /** O que o relevo desenha deste mapa: as salas e os desenhos à vista, e os riscos de penhasco. */
      const entradaDoRelevo = (map: MapData): EntradaDoRelevo => ({
        cena: map.id,
        mapa: map,
        // ÁGUA: fora do continente, região de água não é terra (`regioesDaTerra`).
        regioes: regioesDaTerra(map, visibleRegions(map.regions, map.hiddenLayers)),
        desenhos: visibleDrawings(map.drawings, map),
        // PENHASCO: os riscos do mestre; a parede nasce na costa debaixo deles.
        penhascos: map.penhascos,
        // TEXTURAS: o chão do alto da borda do penhasco Desenhado (só a malha; a textura do relevo não muda).
        texturas: map.texturas,
      })
      /** O que a camada das texturas pinta deste mapa: os passos e as formas que o balde enche. */
      const entradaDasTexturas = (map: MapData): EntradaDasTexturas => ({
        // PISOS: cada piso é uma pintura própria. Trocar de piso cai em "cena nova" e
        // a pintura do piso anterior sai NA HORA, em vez de ficar ~250 ms por cima da
        // planta do outro (a espera é da edição, não da troca).
        cena: `${map.id}|${useMapStore.getState().pisoAtivo}`,
        mapa: map,
        passos: map.texturas,
        importadas: map.texturasImportadas,
        regioes: visibleRegions(map.regions, map.hiddenLayers),
        desenhos: visibleDrawings(map.drawings, map),
      })
      const redrawLayers = createShapesRedrawer({
        floor: paintFloor,
        gridMask: redrawGridMask,
        floorSelection: paintFloorSelection,
        mapLines: paintMapLines,
        mapFrame: () => redrawMapFrame(sceneState().map.frame),
        regions: paintRegions,
        perigos: () => {
          const { map } = sceneState()
          drawPerigos(perigosGraphics, visibleRegions(map.regions, map.hiddenLayers), map.perigos ?? [])
        },
        drawings: paintDrawings,
        // RELEVO: gerado das mesmas salas e dos mesmos desenhos que esta tela
        // desenha (os preenchidos sobre a terra dão as divisas pintadas); o
        // renderer espera a mão parar e solta a textura da cena anterior na hora.
        relevo: () => {
          // A exportação não mexe no relevo do palco: a imagem leva um gerado à
          // parte (`exportImage`), e o do mestre fica onde está.
          if (exportScene !== null) return
          const { map } = sceneState()
          relevo.atualizar(relevoLigado(map) ? entradaDoRelevo(map) : null)
        },
        // CARIMBOS: síncrono (os desenhos já estão prontos na tela do mestre), então
        // a exportação SEM os itens do mestre também desenha o mapa dela
        // (`mapForImageExport` já tirou o objeto da sala secreta e da zona oculta).
        carimbos: () => {
          const { map } = sceneState()
          carimbos.atualizar(map.carimbos === undefined ? null : { cena: map.id, mapa: map, carimbos: map.carimbos, importados: map.carimbosImportados })
        },
        // TEXTURAS: das mesmas salas e desenhos que esta tela desenha (o balde
        // enche a forma deles); o renderer espera a mão parar e troca de cena na hora.
        texturas: () => {
          // A exportação não repinta as texturas: o renderer é assíncrono (espera a mão
          // parar) e o PNG sai na mesma chamada. Ver o `exportImage`.
          if (exportScene !== null) return
          const { map } = sceneState()
          texturas.atualizar(map.texturas === undefined ? null : entradaDasTexturas(map))
        },
        // ZONA DE PERIGO: camada Salas escondida esconde a sala; o perigo dela vai junto.
        hazards: () => {
          const { map } = sceneState()
          drawHazardAreas(hazardsGraphics, map.hiddenLayers.includes('salas') ? [] : hazardAreas(map))
        },
        // GATILHO DE ÁREA: gatilho de região em camada escondida sai junto com ela.
        areaTriggers: () => {
          const { map } = sceneState()
          drawAreaTriggers(areaTriggersGraphics, areaTriggerAreas({ gatilhos: map.gatilhos, regions: visibleRegions(map.regions, map.hiddenLayers) }))
        },
        faccoes: () => {
          const { map } = sceneState()
          drawFaccoes(faccoesGraphics, useTerritorioStore.getState().filtroLigado ? pinturaDeFaccoes(map) : [])
        },
        // ESTEIRA: a camada Salas escondida esconde a sala e a esteira dela junto.
        conveyors: () => {
          const { map } = sceneState()
          drawConveyorMarks(conveyorsGraphics, map.hiddenLayers.includes('salas') ? NO_CONVEYOR_MARKS : conveyorMarks(map), camera.scale, app.renderer.resolution)
        },
        roomNames: () => {
          const { map } = sceneState()
          // Com "Nomes dos lugares" ligada, o nome com pílula não sai também na plaquinha.
          const regioes = regioesSemPilula(visibleRegions(map.regions, map.hiddenLayers), nomesDosLugaresLigados(map))
          roomNamesRenderer.draw(roomNamesContainer, regioes, map.grid, camera.scale)
        },
        // NOMES DOS LUGARES: das salas e dos desenhos que esta tela mostra (a cor
        // da pílula é a do chão pintado no lugar). O mestre vê o olho de "ver
        // através das paredes" junto do nome, como na plaquinha.
        nomesDosLugares: () => {
          const { map } = sceneState()
          nomesDosLugares.setCameraScale(camera.scale)
          nomesDosLugares.atualizar(
            nomesDosLugaresLigados(map)
              ? {
                  cena: map.id,
                  lugares: lugaresComNome(visibleRegions(map.regions, map.hiddenLayers), visibleDrawings(map.drawings, map), {
                    textoDe: roomLabelText,
                  }),
                  animar: true,
                }
              : null,
          )
        },
        walls: paintWallsAndDoors,
        stairs: paintStairs,
        // NUVENS: só a medida (o tamanho do mapa) e a chave; o andar é do relógio do renderer.
        nuvens: () => {
          const { map } = sceneState()
          nuvens.setTela(camera.scale, app.screen.width)
          nuvens.atualizar(nuvensLigadas(map) ? { cena: map.id, mapa: map } : null)
        },
        lights: paintLights,
        // OLHOS DO GUARDA: parede nova, porta aberta ou guarda andando mudam o cone.
        watchCones: () => drawWatchCones(watchConesGraphics, sceneState().map),
        // ROTA DE PATRULHA: a rota muda junto com a ficha (marcar ponto, avançar patrulha).
        patrolRoutes: () => drawPatrolRoutes(patrolRoutesGraphics, sceneState().map, usePatrulhaAndandoStore.getState().pontoAberto),
        concealZones: () => {
          const { map, selectedConcealZoneId } = sceneState()
          concealZonesRenderer.draw(concealZonesContainer, map.concealZones, map.grid, selectedConcealZoneId)
        },
        pins: paintPins,
        textLabels: () => {
          const { map, selection } = sceneState()
          const single = selectionSingle(selection)
          textLabelsRenderer.draw(textLabelsContainer, visibleDrawings(map.drawings, map), single?.kind === 'drawing' ? single.id : null)
        },
        handles: paintEditHandles,
        // N3 (agora genérico, não só marquee): contorno do GRUPO — só com 2+
        // itens (1 item já tem o próprio destaque; 0 não desenha nada).
        areaOutline: () => {
          const { map, selection } = sceneState()
          // O CARIMBO sozinho também (Fase 2): ele não tem alça nem destaque próprio.
          // Fase 4: o pino, a zona, a água e o risco do Barranco da seleção comum, idem; e o abismo.
          // O mesmo teste abre o portão da camada (`shapesRedraw.ts`), senão o item sozinho nunca a acordava.
          drawAreaSelectionOutline(
            areaSelectionOutlineGraphics,
            contornoDoGrupoAparece(selection) ? areaSelectionBounds(map, selectionToAreaSelection(selection)) : null,
          )
        },
      })

      /**
       * TROCA DE CENA RÁPIDA: o que cada camada adiada desenha. Enquanto a
       * camada espera o quadro dela, fica escondida — senão os nomes e pinos
       * da cena anterior apareceriam por cima das paredes da nova. As camadas
       * da primeira fatia (chão, salas, paredes, escadas) nunca se escondem.
       */
      const objetosDaCamada: Partial<Record<ShapesLayer, readonly Container[]>> = {
        floorSelection: [floorSelectionGraphics],
        perigos: [perigosGraphics],
        drawings: [drawingsGraphics, secretDrawingsGraphics, pathsContainer, secretPathsContainer],
        texturas: [texturas.camada],
        carimbos: [carimbos.camada],
        relevo: [relevoContainer],
        hazards: [hazardsGraphics],
        areaTriggers: [areaTriggersGraphics],
        roomNames: [roomNamesContainer],
        nomesDosLugares: [nomesDosLugaresContainer],
        nuvens: [nuvensContainer],
        lights: [lightsContainer],
        watchCones: [watchConesGraphics],
        patrolRoutes: [patrolRoutesGraphics],
        concealZones: [concealZonesContainer],
        pins: [pinsContainer],
        textLabels: [textLabelsContainer],
        handles: [handlesGraphics],
        areaOutline: [areaSelectionOutlineGraphics],
      }
      /** As faixas das camadas adiadas que distribuem itens por nó da pilha (os outros tipos ficam no container de hoje). */
      const faixasDividasDaCamada: Partial<Record<ShapesLayer, readonly string[]>> = {
        drawings: ['drawingsGraphics', 'secretDrawingsGraphics', 'pathsGraphics', 'secretPathsGraphics'],
        lights: ['lightsContainer'],
        pins: ['pinsContainer'],
      }
      // Andar denso: o clique pinta paredes e salas, o resto chega uma fatia
      // por quadro (montagemEmFatias.ts). `aria-busy` no editor enquanto monta.
      const montagemDaCena = createMontadorEmFatias(redrawLayers, {
        ler: shapesSnapshot,
        agendar: (tarefa) => {
          const pedido = requestAnimationFrame(() => {
            // O componente pode ter desmontado entre o agendamento e o quadro.
            if (!destroyed) tarefa()
          })
          return () => cancelAnimationFrame(pedido)
        },
        esconder: (camada, oculta) => {
          // Só as camadas adiadas estão no mapa; a primeira fatia não tem o que esconder.
          for (const objeto of objetosDaCamada[camada] ?? []) objeto.visible = !oculta
          // E os nós criados da pilha nas faixas dela (camada livre, faixa separada): o par que existe nas duas cenas mostraria a anterior.
          for (const no of nosCriadosDasFaixas(pilha, faixasDividasDaCamada[camada] ?? [])) no.visible = !oculta
        },
        aoPintar: (pintadas) => {
          if (paintedTextLayer(pintadas)) syncTextResolution()
        },
        aoMudarMontagem: (montando) => {
          if (montando) el.setAttribute('aria-busy', 'true')
          else el.removeAttribute('aria-busy')
        },
      })

      /** Pinta as camadas pedidas (todas, sem `only`) que mudaram; Text novo nasce na resolução do renderer e é ajustado ao zoom atual. */
      const redrawShapeLayers = (only?: readonly ShapesLayer[]) => {
        // Par que ganhou ou perdeu nó: as camadas daqui repintam pelo portão da faixa; os móveis, logo depois, só se o nó deles mudou.
        const { moveis } = atualizarPilha()
        if (paintedTextLayer(montagemDaCena.redesenhar(shapesSnapshot(), only))) syncTextResolution()
        if (moveis) redrawProps()
      }

      const redrawShapes = () => redrawShapeLayers()
      // Mesmo portão das camadas do redesenho inteiro: quem só mexe nas alças
      // (arrasto de ficha, giro de sala) ou nos pinos não repinta o resto.
      const redrawEditHandles = () => redrawShapeLayers(['handles'])
      const redrawPins = () => redrawShapeLayers(['pins'])

      /**
       * BATALHA F3 (fatia J): o Judge na posição da batalha, virado para a ficha
       * da vez (que pode ter acabado de andar). Vez sem ficha neste mapa: fica
       * olhando para onde estava. Barato sem mudança: `definir` só troca o
       * quadro quando a direção muda.
       */
      const redrawJudge = () => {
        if (exportScene !== null) return
        const { map } = sceneState()
        const vez = vezTokenIdRef.current
        const ficha = vez === null ? undefined : map.tokens.find((token) => token.id === vez)
        judgeDoMapa.definir({ judge: judgeRef.current, tamanhoDaCasa: map.grid, alvo: ficha === undefined ? null : { x: ficha.x, y: ficha.y } })
      }

      const redrawTokens = () => {
        const pilhaMudou = atualizarPilha()
        if (pilhaMudou.formas) redrawShapes()
        if (pilhaMudou.moveis) redrawProps()
        const { map, selection } = sceneState()
        const single = selectionSingle(selection)
        // VOLTO JÁ: selo de ausente na ficha de quem saiu da mesa. A imagem
        // exportada é do mapa, não da sessão: sai sem selo.
        const awayTokenIds = exportScene === null ? useAwayTokensStore.getState().tokenIds : undefined
        // Passo do JOGADOR desliza; o do mestre vai direto. A marca é consumida
        // a cada redraw, desenhe ou não a ficha marcada (lib/movimentoRemoto.ts).
        // A imagem exportada sai com as fichas paradas no lugar final.
        const remoteMoveIds = consumirMovimentosRemotos()
        // ESTÁTUAS NO MAPA: a ficha que empurra uma estátua anda na curva da pedra, junto com ela.
        const empurradas = estatuasEmpurradasAgora()
        const glide = exportScene === null ? { sceneId: cenaAberta(), remoteMoveIds, ...(empurradas.size === 0 ? {} : { pesadas: new Set(empurradas.values()) }) } : undefined
        // CAMADAS (fatia 3b): a ficha de camada escolhida desenha no nó dela, e some com o olho do mestre dela.
        const camadasDasFichas = contextoDeCamadas(map)
        const noDaFicha = noDoItem(pilha.nosDaFaixa('tokensContainer'), (t: Token) => camadasDasFichas.camadaDe('ficha', t))
        const campo = campoDaCena()
        // CONDIÇÕES NA FICHA (E4b): o token com ficha acende as pastilhas da ficha (no NPC, da cópia dele), como na tela do jogador.
        const pastilhas = pastilhasDasFichasDoMapa(map.tokens, personagensAtivos(useAdventureStore.getState()), useCondicoesPropriasStore.getState().catalogo)
        // Transformações (M4, D8): a forma ligada com aura acende a dela no lugar da do token (nada gravado no token).
        const aurasDasFormas = exportScene === null ? aurasDasFormasDoMapaAgora(map) : undefined
        const changedLabels = tokensRenderer.draw(
          tokensContainer,
          tokensComAsAurasDasFormas(tokensComAsPastilhas(visibleTokens(map.tokens, map), pastilhas), aurasDasFormas),
          map.grid,
          single?.kind === 'token' ? single.id : null,
          camera.scale,
          awayTokenIds,
          glide,
          pinosDaCena(map),
          vidasDoMapa(map),
          noDaFicha,
          // BATALHA F1: a imagem exportada é do mapa, não da sessão: sai sem o anel da vez.
          // CAMPO DE BATALHA: o anel cheio vai em quem age agora (quem contra-ataca, senão a vez).
          exportScene === null ? (campo.quemAge ?? vezTokenIdRef.current) : null,
          // BATALHA F3: idem para a imagem da forma e os selos.
          exportScene === null ? (fotoDaFormaRef.current ?? undefined) : undefined,
          exportScene === null ? (selosNasFichasRef.current ?? undefined) : undefined,
          // OLHOS DO GUARDA: "?" e "!" em cima do guarda que tem ficha de jogador no olhar, com a sala aberta ou fechada.
          exportScene === null ? alertasNoEditor(map, personagensAtivos(useAdventureStore.getState()), useDonosDasFichasStore.getState().posse) : undefined,
          campo.fichas,
        )
        redesenharFios(campo)
        redesenharAlcance(campo)
        // O cone acompanha o guarda no arrasto e a direção escolhida no painel, e
        // a rota acompanha a patrulha (pelo portão do redesenho: sem guarda, sem
        // patrulha ou sem ficha mudada, nada repinta).
        redrawShapeLayers(['watchCones', 'patrolRoutes'])
        // As alças do token acompanham o token: `moveTokenLive` (arrasto) e
        // `moveSelectionBy` (setas) só acordam ESTE redraw, nunca o de formas.
        redrawEditHandles()
        // Só nome que nasceu (na resolução do renderer) ou mudou de texto pede
        // o ajuste ao zoom, como as camadas de texto acima (`paintedTextLayer`):
        // ele percorre TODO Text do mundo, e este redraw roda a cada passo do
        // arrasto (1200 textos: ~30 ms num arrasto de 30 passos, medido no dev
        // em 01/10/2026).
        if (changedLabels > 0) syncTextResolution()
        // O fantasma da ficha de teste segue a ficha de verdade: a cara, o
        // tamanho e a ponta da ligação dela.
        redrawFantasma()
        // O Judge acompanha a ficha da vez que anda (e a vez que troca).
        redrawJudge()
      }

      /**
       * VISÃO DE JOGADOR: o fantasma da ficha de teste, só na cena aberta igual
       * à do teste — com a ficha nela, ou, se o teste a trouxe de outra cena,
       * com a cara de onde ela ficou (`fantasmaNaCena`). Barato a cada passo de
       * arrasto: o renderer só repinta o que mudou. A imagem exportada não leva
       * fantasma — a camada dele já sai escondida, e aqui nem se desenha.
       */
      const redrawFantasma = () => {
        if (exportScene !== null) return
        const { map } = sceneState()
        // A cena INTEIRA, e não o piso em edição: ficha daqui noutro piso não é de outra cena.
        const deOutraCena = { ficha: fichaDoFantasmaRef.current ?? null, cena: useMapStore.getState().map }
        fantasmaRenderer.draw(
          fantasmaNaCena(fantasmaDeTesteRef.current ?? null, map, deOutraCena),
          map.grid,
          `${cenaAberta()}|${useMapStore.getState().pisoAtivo}`,
          camera.scale,
        )
      }

      // ESTRELA DO ITEM (`estrelasDosItens.ts`): uma para a tela toda, dividida
      // pelos nós de objetos. No `app.ticker`, não no `relogio`: só a estrela na
      // vista anima, a 30 quadros por segundo, e o desenho sob pedido vê a mudança.
      const estrelasDosItens = createEstrelasDosItens({
        movimento: { ticker: app.ticker, reducedMotion: prefersReducedMotion },
        aoMudar: (estado) => {
          el.dataset.estrelas = String(estado.estrelas)
          el.dataset.estrelasNaVista = String(estado.naVista)
          el.dataset.estrelasAnimando = String(estado.animando)
        },
      })
      pisosNaVista.push(estrelasDosItens)
      // A chama das fogueiras anima no relógio do Pixi, só com fogueira no mapa
      // e movimento normal; por quadro mudam só escala, posição e alpha.
      const propsRenderer = createPropsRenderer(
        {
          movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion },
          aoMudar: (estado) => {
            el.dataset.chamas = String(estado.chamas)
            el.dataset.chamasAnimando = String(estado.animando)
            el.dataset.mexem = String(estado.mexem)
          },
        },
        estrelasDosItens,
      )
      // CAMADAS: móvel numa camada que não é a de hoje (ou Objetos e Decoração com
      // opacidades diferentes) desenha no nó dela, com cache de sprite próprio.
      const propsPorNo = criarPorNo<Container, ReturnType<typeof createPropsRenderer>>(
        propsContainer,
        propsRenderer,
        () => createPropsRenderer({ movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion } }, estrelasDosItens),
        (renderer) => renderer.destruir(),
      )
      aoDescartarNo.push((no) => propsPorNo.soltar(no))
      const textLabelsRenderer = createTextLabelsRenderer()
      const angleIndicatorRenderer = createAngleIndicatorRenderer()
      const measurementIndicatorRenderer = createMeasurementIndicatorRenderer()
      // Quantos quadrados a ficha já andou, mostrado DURANTE o arrasto. É o
      // MESMO desenhista da ferramenta Medir (linha fina + rótulo discreto),
      // numa instância própria: o cache de Graphics/Text é fechado por closure
      // dentro de `createMeasurementIndicatorRenderer`, então compartilhar a
      // instância faria um gesto apagar o rótulo do outro.
      const tokenDragDistanceRenderer = createMeasurementIndicatorRenderer()
      // O mestre vê tudo, sempre: a marca do teto é DELE, e só existe no editor.
      // Com os telhados desenhados à mostra, a marca do teto sai (os dois diriam a mesma coisa).
      // Cada abertura do editor começa com os telhados transparentes; mostrar ou não é o olho do mestre da camada Telhados.
      useTelhadosNoEditor.getState().reiniciar()
      const regionsRenderer = createRegionsRenderer({ roofMarker: () => !contextoDeCamadas(sceneState().map).mestreVe('telhados'), piso: contextoDoPiso })
      pisosNaVista.push(regionsRenderer)
      regionsRenderer.ajustarAVista(vistaDaCamera(camera, app.screen))
      const telhadosRenderer = createTelhadosRenderer()
      const roomNamesRenderer = createRoomNamesRenderer()
      // O campo de nome sobre o canvas imita a plaquinha: enquanto ele está aberto,
      // nem a plaquinha nem a pílula da sala aparecem (o nome velho por trás dele).
      editingRoomRef.current = (regionId) => {
        roomNamesRenderer.setEditingRegion(regionId)
        nomesDosLugares.setLugarEmEdicao(regionId)
      }
      const concealZonesRenderer = createConcealZonesRenderer()
      // O editor é o único que desenha o nome só do mestre ao lado do pino.
      // E o único que mostra a miniatura da imagem na cabeça do pino (a tela do jogador fica no "!").
      const pinsRenderer = createPinsRenderer({ showNames: true, miniaturas: miniaturasDosPinos })
      const pinosPorNo = criarPorNo<Container, ReturnType<typeof createPinsRenderer>>(
        pinsContainer,
        pinsRenderer,
        () => createPinsRenderer({ showNames: true, miniaturas: miniaturasDosPinos }),
        () => {},
      )
      aoDescartarNo.push((no) => pinosPorNo.soltar(no))
      const marksGraphics = new Graphics()
      const documentosGraphics = new Graphics()
      documentosGraphics.eventMode = 'none'
      // O selo do baú, da caixa e do barril com o minigame ligado (o da tela do jogador); não pega o ponteiro.
      const selosDosObjetosDoMestre = criarSelosDosObjetos()
      const floorRenderer = createFloorRenderer()
      // Gradientes de luz nascem POR RENDERER e morrem no teardown.
      const lightsRenderer = createLightsRenderer()
      // CAMADAS: luz numa camada que não é a de hoje desenha no nó dela, com renderer (e gradientes) próprio.
      const luzesPorNo = criarPorNo<Container, ReturnType<typeof createLightsRenderer>>(lightsContainer, lightsRenderer, createLightsRenderer, (renderer) => renderer.destroy())
      aoDescartarNo.push((no) => luzesPorNo.soltar(no))

      /**
       * MAPA DE LUZ (Luz L4b): a tinta do período da cena aberta. O mestre a vê
       * a 50% (D5); "Ver como jogador" (painel Período) põe a tinta cheia e só
       * as luzes que os jogadores veem. Mora logo acima dos telhados: fichas,
       * pinos e telhados escurecem; alças, fantasma de teste e o desenho em
       * curso ficam por cima, legíveis. O mapa se refaz só quando muda luz,
       * parede, período, ambiente ou vista (a chave fica dentro dele).
       */
      // Só entra no mundo com tinta (abaixo): de dia o mundo tem os mesmos filhos de antes da Luz.
      const mapaDeLuz = criarMapaDeLuz(app.renderer)
      const revisaoDoMapaDeLuz = criarRevisao()
      // NEBLINA (`neblinaNoEditor.ts`): logo ACIMA da tinta, para a bruma seguir à vista de noite.
      const neblinaDoEditor = criarNeblinaDoEditor({
        renderer: app.renderer,
        ticker: desenho.relogio,
        reducedMotion: prefersReducedMotion,
        mundo: world,
        // CHÃO MOLHADO: a faixa logo acima do terreno; o chão secando pede quadro sozinho (sem desenhar todo quadro).
        chao: chaoMolhadoContainer,
        // TELHADO MOLHADO: o Ambiente veste a chuva e a neve nos telhados (o mesmo nível do chão).
        telhados: telhadosRenderer,
        pedir: () => desenho.pedir(),
        aoMudar: (estado) => {
          el.dataset.neblina = estado.ligada ? (estado.movendo ? 'andando' : 'parada') : 'desligada'
          el.dataset.neblinaMascara = estado.mascara
        },
      })
      // PARTÍCULAS DA CENA (`particulasDoMapa.ts`): fumaça e brasas dos fogos, no palco logo acima do mundo.
      const particulasDoMapa = criarParticulasDoMapa(
        { ticker: desenho.relogio, reducedMotion: prefersReducedMotion, mundo: world, tela: () => app.screen },
        {
          aoMudar: (estado) => {
            el.dataset.particulas = estado.ligadas ? String(estado.vivas) : 'desligadas'
          },
        },
      )
      app.stage.addChildAt(particulasDoMapa.camada, app.stage.getChildIndex(world) + 1)
      // O que as partículas leram do mapa: só refazem a entrada quando uma destas referências muda.
      let particulasLidas: { cena: string; particulas: MapData['particulas']; props: MapData['props']; grid: number } | null = null
      let ultimaTintaEscrita = ''
      /** O que a neblina leu no último quadro: mudou, o quadro desenha (O10). */
      let neblinaLida: { map: MapData | null; piso: number; periodo: string | null } = { map: null, piso: -1, periodo: null }
      /** As águas que a água leu no último quadro (`aguaDoMapa.ts`): a lista nova refaz o campo. */
      let aguasLidas: { aguas: MapData['aguas']; cena: string; piso: number; grid: number; entorno: EntornoDaAgua | undefined } = { aguas: undefined, cena: '', piso: -1, grid: 0, entorno: undefined }
      const tickMapaDeLuz = () => {
        const map = useMapStore.getState().map
        if (particulasLidas === null || particulasLidas.cena !== map.id || particulasLidas.particulas !== map.particulas || particulasLidas.props !== map.props || particulasLidas.grid !== map.grid) {
          particulasLidas = { cena: map.id, particulas: map.particulas, props: map.props, grid: map.grid }
          // O mestre tem a cena inteira: ele mesmo vê se há fogo (`particulasDoMestre`).
          particulasDoMapa.atualizar(map.id, particulasDoMestre(map))
        }
        const sessao = periodoDaSessao(useAdventureStore.getState())
        const { comoJogador, previa } = useTintaNoEditor.getState()
        // PRÉVIA (Luz L4c, painel "Ambiente da cena"): a cena aberta vista noutro período, só aqui no editor.
        const cena = previa === null ? map : { externa: map.externa, periodoFixo: previa, ambientePorPeriodo: map.ambientePorPeriodo }
        const pisoAtivo = useMapStore.getState().pisoAtivo
        // TEMA DO AMBIENTE (17/11/2026): o do piso em edição (o dele, senão o do mapa), no mesmo sprite da tinta.
        const tinta = tintaDaCena(cena, sessao, comoJogador ? 1 : TINTA_NO_EDITOR, temaDoPiso(map, pisoAtivo))
        // As luzes, as paredes e os objetos do PISO em edição (em cache, `mapaDoPiso`): a tocha do térreo
        // não fura o escuro do 1º piso. Mapa de um piso só volta ele mesmo.
        const doPiso = mapaDoPiso(map, pisoAtivo)
        // A SOMBRA ÚNICA (Fase 6, `lib/sombra.ts`): mais fraca à tarde e à noite; sem tinta é dia.
        definirPeriodoDaSombra(tinta?.periodo ?? 'dia')
        // A neblina fica logo abaixo do fantasma de teste, e a tinta logo abaixo dela.
        const tetoDaTinta = neblinaDoEditor.quadro(map, pisoAtivo, fantasmaDeTesteContainer)
        const periodoDaNeblina = tinta?.periodo ?? null
        neblinaDoEditor.renderer.setPeriodo(periodoDaNeblina)
        // ÁGUA: as do piso em edição (a camada Chão escondida do mestre esconde a água); só refaz o campo quando a lista muda.
        const aguasDoPiso = contextoDeCamadas(map).mestreVe('chao') ? mapaDoPiso(map, pisoAtivo).aguas : undefined
        // O mapa e o que fica por cima da água (as salas e o Chão Liso desenhados, as construções): guardado
        // pela referência, só muda quando um deles muda (`lib/agua/entorno.ts`).
        const doPisoDaAgua = mapaDoPiso(map, pisoAtivo)
        const entornoDasAguas =
          aguasDoPiso === undefined
            ? undefined
            : entornoDaAgua({
                largura: map.width * map.grid,
                altura: map.height * map.grid,
                regioes: doPisoDaAgua.regions,
                ocultas: doPisoDaAgua.hiddenLayers,
                // As peças lisas que o Chão desenha (`paintFloor`): cada uma fica por cima só da água em que mais da metade dela está.
                chao: map.floorStyle.renderMode === 'raster' ? SEM_CHAO_DA_AGUA : pecasLisas(doPisoDaAgua.floor),
                passo: map.floorStyle.sampleStep,
                props: doPisoDaAgua.props,
              })
        if (aguasDoPiso !== aguasLidas.aguas || map.id !== aguasLidas.cena || pisoAtivo !== aguasLidas.piso || map.grid !== aguasLidas.grid || entornoDasAguas !== aguasLidas.entorno) {
          aguasLidas = { aguas: aguasDoPiso, cena: map.id, piso: pisoAtivo, grid: map.grid, entorno: entornoDasAguas }
          aguaDoMapa.atualizar({ cena: `${map.id}|${pisoAtivo}`, aguas: aguasDoPiso ?? [], grid: map.grid, entorno: entornoDasAguas })
        }
        // As pontes que a água cobre na Alta (com a camada Objetos à vista do mestre; a mesma lista não refaz nada).
        aguaDoMapa.setPontes(aguasDoPiso !== undefined && contextoDeCamadas(map).mestreVe('objetos') ? doPisoDaAgua.props : undefined)
        // A CACHOEIRA: as águas do piso nos abismos do piso (as listas guardadas pela referência; igual, nada refaz).
        cachoeiraDoMapa.atualizar(aguasDoPiso === undefined ? null : { cena: `${map.id}|${pisoAtivo}`, aguas: aguasDoPiso, abismos: abismosDoMapa(map), piso: pisoAtivo, grid: map.grid })
        aguaDoMapa.setPeriodo(periodoDaNeblina)
        // O10: a neblina muda por número de shader (cor do período, densidade), que o Pixi não vê: pede o quadro.
        if (map !== neblinaLida.map || pisoAtivo !== neblinaLida.piso || periodoDaNeblina !== neblinaLida.periodo) {
          neblinaLida = { map, piso: pisoAtivo, periodo: periodoDaNeblina }
          desenho.pedir()
        }
        // Para o e2e ler a tinta aplicada no quadro em que ela mudou (o gesto da força no painel).
        const textoDaTinta = tinta === null ? 'nenhuma' : `${tinta.periodo} ${tinta.rgb.toString(16).padStart(6, '0')} ${tinta.alfa}`
        if (textoDaTinta !== ultimaTintaEscrita) {
          ultimaTintaEscrita = textoDaTinta
          el.dataset.mapaDeLuzTinta = textoDaTinta
        }
        // A troca de período ligou ou desligou a tinta: o halo de sempre volta ou some junto (o marcador fica).
        if ((tinta !== null) !== luzesSemHalo) {
          luzesSemHalo = tinta !== null
          paintLights()
        }
        if (tinta === null) {
          mapaDeLuz.atualizar(null)
          return
        }
        // Logo abaixo da neblina (que está logo abaixo do fantasma de teste): a pilha pode ter mexido nos nós desde o último quadro.
        const fantasma = world.getChildIndex(tetoDaTinta)
        if (world.children[fantasma - 1] !== mapaDeLuz.sprite) {
          if (mapaDeLuz.sprite.parent !== null) mapaDeLuz.sprite.removeFromParent()
          world.addChildAt(mapaDeLuz.sprite, world.getChildIndex(tetoDaTinta))
        }
        const refeitosAntes = mapaDeLuz.medidas.refeitos
        mapaDeLuz.atualizar({
          tinta,
          // ITEM QUE ILUMINA: a lista lembrada só muda quando muda o conteúdo (a ficha que leva a luz andou, o item saiu).
          // Os pinos só na prévia "como jogador": o "Oculto para jogadores" de um item no chão muda a luz que ela mostra, e a lista lembrada não o vê.
          revisao: revisaoDoMapaDeLuz.de([doPiso.lights, luzesDosItensLembradas(doPiso), doPiso.walls, chaoQueLimita(doPiso), doPiso.props, comoJogador ? doPiso.pins : null, map.hiddenLayers, map.ocultasDoJogador, map.modeloCamadas, map.externa, map.periodoFixo, sessao, comoJogador, previa]),
          luzes: () => {
            const camadas = contextoDeCamadas(doPiso)
            // PRÉVIA "COMO JOGADOR": as luzes dos itens saem como o jogador as recebe (`doJogador`), sem a do
            // item "Oculto para jogadores" — a prévia acendia uma luz que o jogador real não vê (análise de 18/11/2026).
            // A `revisao` acima já muda com elas: a lista lembrada é refeita quando objeto, pino ou ficha mudam.
            const dosItens = comoJogador ? luzesDosItens(doPiso, { doJogador: true }) : luzesDosItensLembradas(doPiso)
            const todas = [...doPiso.lights, ...dosItens]
            const daCamada = comoJogador ? todas.filter((l) => camadas.jogadorVeItem('luz', l)) : visibleLights(todas, doPiso)
            // `hidden` não vai ao jogador (`fogFilter.ts`); `acesaEm` decide se acende no período (L3).
            return daCamada.filter((l) => l.hidden !== true && luzAcesaNoPeriodo(l, cena, sessao))
          },
          // O mesmo mapa do halo (`paintLights` lê o piso em edição): a cache dos obstáculos serve aos dois.
          obstaculos: () => lightOccludersOf(doPiso),
          mapa: { largura: map.width * map.grid, altura: map.height * map.grid },
          vista: { x: world.position.x, y: world.position.y, escala: world.scale.x, largura: app.screen.width, altura: app.screen.height },
          fichas: [],
          // O objeto Fogo acende luz de fogo (`mapaDeLuz.ts`).
          fogos: doPiso.props,
          // Os carimbos que iluminam (os cogumelos que brilham, a rocha vulcânica), juntos por célula.
          // ABISMO: o fundo que brilha empresta a luz da fenda em brasa ou dos cristais verdes (`carimbosComOsAbismos`),
          // nos contornados à mão e nos pintados por pincel (`abismosDoMapa`).
          carimbos: carimbosComOsAbismos(doPiso.carimbos, abismosDoMapa(map), map.grid, pisoAtivo),
          casa: map.grid,
        })
        const { refeitos, ultimoMs, maiorMs } = mapaDeLuz.medidas
        // Para o e2e medir o refazer; só quando refez (atributo por quadro custaria à toa).
        if (refeitos !== refeitosAntes) {
          el.dataset.mapaDeLuzRefeitos = String(refeitos)
          el.dataset.mapaDeLuzMs = ultimoMs.toFixed(2)
          el.dataset.mapaDeLuzMaiorMs = maiorMs.toFixed(2)
        }
      }
      app.ticker.add(tickMapaDeLuz)
      // Render fiel: re-rasteriza só quando alguma entrada muda de referência (a store é imutável).
      let lastRaster: {
        floor: MapData['floor']
        lines: MapData['lines']
        markers: MapData['markers']
        style: MapData['floorStyle']
        hidden: MapData['hiddenLayers']
        width: number
        height: number
      } | null = null
      const replaceRasterTexture = (texture: Texture) => {
        const old = mapRasterSprite.texture
        mapRasterSprite.texture = texture
        if (old !== Texture.EMPTY) old.destroy(true)
      }
      const clearMapRaster = () => {
        if (!lastRaster) return
        lastRaster = null
        replaceRasterTexture(Texture.EMPTY)
      }
      const redrawMapRaster = (map: MapData) => {
        const width = map.width * map.grid
        const height = map.height * map.grid
        const same =
          lastRaster !== null &&
          lastRaster.floor === map.floor &&
          lastRaster.lines === map.lines &&
          lastRaster.markers === map.markers &&
          lastRaster.style === map.floorStyle &&
          lastRaster.hidden === map.hiddenLayers &&
          lastRaster.width === width &&
          lastRaster.height === height
        if (same) return
        lastRaster = { floor: map.floor, lines: map.lines, markers: map.markers, style: map.floorStyle, hidden: map.hiddenLayers, width, height }
        const style = map.floorStyle
        const hidden = map.hiddenLayers
        const rgba = rasterizeMinimap(
          {
            originX: 0,
            originY: 0,
            width,
            height,
            floor: contextoDeCamadas(map).mestreVe('chao') && map.floor.length > 0 ? compileFloor(map.floor) : null,
            lines: hidden.includes('paredes') ? [] : map.lines,
            markers: hidden.includes('portas') ? [] : map.markers,
          },
          {
            background: [0, 0, 0],
            floor: hexToRgb(style.fillColor),
            stroke: style.strokeColor ? hexToRgb(style.strokeColor) : null,
            strokeAlpha: style.strokeAlpha ?? 1,
            strokeWidth: style.strokeWidth,
            lineAlpha: style.lineAlpha ?? 1,
            samples: MINIMAP_RASTER_SAMPLES,
            // Borda do chão por área exata (mesmo modo que venceu na recriação dos mapas de referência).
            pattern: 'analytic',
          },
        )
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.putImageData(new ImageData(rgba, width, height), 0, 0)
        replaceRasterTexture(Texture.from(canvas))
      }

      // Moldura recriada só quando `map.frame` muda de referência: tem um Text do Pixi dentro.
      let lastMapFrame: MapFrame | null | undefined
      const redrawMapFrame = (frame: MapFrame | null) => {
        if (frame === lastMapFrame) return
        lastMapFrame = frame
        for (const child of mapFrameContainer.removeChildren()) child.destroy({ children: true })
        if (!frame) return
        const layout = layoutMapFrame(frame.w, frame.h, frame.title)
        const drawn = drawMapFrame(layout, frame.titleFont)
        drawn.position.set(frame.x - layout.content.x, frame.y - layout.content.y)
        mapFrameContainer.addChild(drawn)
      }
      // Ficha na mão, anel da vez e passo do jogador animam no relógio do Pixi
      // — e só enquanto alguma coisa anima (tokensRenderer.ts).
      // A AURA DA FICHA bate no relógio cru: fora da tela ela não muda nada, e a tela não desenha por ela.
      const tokensRenderer = createTokensRenderer({ ticker: desenho.relogio, reducedMotion: prefersReducedMotion, quadros: app.ticker, tela: () => app.screen })
      // D4 da batalha: o recuo e o tombo da ficha atingida (`impactoNasFichas.ts`).
      const soltarImpactoDasFichas = registrarFichasDoImpacto((tokenId) => tokensRenderer.involucroDe?.(tokenId) ?? null, desenho.relogio)
      const fantasmaRenderer = createFantasmaDeTesteRenderer(fantasmaDeTesteContainer, { ticker: desenho.relogio, reducedMotion: prefersReducedMotion })
      redrawFantasmaRef.current = redrawFantasma
      // Onda 2, item 16 (Frente C) — número ao vivo durante o arrasto de forma.
      const dimensionLabelRenderer = createDimensionLabelRenderer()

      /** Algum objeto é móvel desenhado (o único cujo desenho depende do zoom)? */
      const hasDrawnFurniture = () => sceneState().map.props.some((prop) => prop.mobilia !== undefined)

      // ESTÁTUAS NO MAPA (01/12): a estátua que o JOGADOR empurrou desliza até a casa nova
      // (`puzzles/estatuas/deslizeDaEstatua.ts`); a que o mestre mexeu pula, como a ficha.
      // Só a posição do nó dela muda por quadro, e o relógio entra e sai com o deslize.
      const rastroDasEstatuas = criarRastroDasEstatuas()
      let estatuasNoRelogio = false
      const deslocarEstatua = (id: string, dx: number, dy: number) => {
        for (const renderer of propsPorNo.todos()) renderer.deslocar(id, dx, dy)
      }
      const quadroDasEstatuas = () => {
        const { emCurso, chegaram } = avancarDeslizes(rastroDasEstatuas, performance.now())
        for (const { id, dx, dy } of emCurso) deslocarEstatua(id, dx, dy)
        for (const id of chegaram) deslocarEstatua(id, 0, 0)
        if (rastroDasEstatuas.deslizes.size === 0 && estatuasNoRelogio) {
          app.ticker.remove(quadroDasEstatuas)
          estatuasNoRelogio = false
        }
      }
      const acompanharEstatuasDoMestre = (map: MapData) => {
        const ids = idsDasEstatuasNoMapa(map)
        if (ids.size === 0 && rastroDasEstatuas.posicoes.size === 0) return
        const empurradas = estatuasEmpurradasAgora()
        const antes = [...rastroDasEstatuas.deslizes.keys()]
        const comecaram = acompanharEstatuas(rastroDasEstatuas, map.props.filter((p) => ids.has(p.id)), {
          grade: map.grid,
          mapaId: cenaAberta(),
          agora: performance.now(),
          animar: (id) => exportScene === null && empurradas.has(id) && !prefersReducedMotion(),
        })
        // A que parou no meio (a mão do mestre por cima): volta ao lugar na hora.
        for (const id of antes) if (!rastroDasEstatuas.deslizes.has(id)) deslocarEstatua(id, 0, 0)
        if (comecaram.length > 0 && !estatuasNoRelogio) {
          app.ticker.add(quadroDasEstatuas)
          estatuasNoRelogio = true
        }
      }

      const redrawProps = () => {
        // Par que ganhou ou perdeu nó por causa de um móvel: paredes, linhas e cia. repintam pelos portões.
        if (atualizarPilha().formas) redrawShapes()
        const { map, selection } = sceneState()
        acompanharEstatuasDoMestre(map)
        const single = selectionSingle(selection)
        // O fio do móvel desenhado é em px de tela: sem zoom e resolução ele
        // cairia em 1 px de mundo e engrossaria com o zoom (4 px no máximo).
        const camadas = contextoDeCamadas(map)
        // A VISTA DOS MÓVEIS da cena (Meio-Termo) vai junto, como no jogador.
        const vista = { cameraScale: camera.scale, rendererResolution: app.renderer.resolution, vistaDosMoveis: map.vistaDosMoveis, gradeDoMapa: map.grid }
        const propsVisiveis = visibleProps(map.props, map)
        for (const { no, itens } of distribuir(propsVisiveis, pilha.nosDaFaixa('propsContainer'), (p: Prop) => camadas.camadaDe('objeto', p))) {
          propsPorNo.de(no).draw(no, itens, single?.kind === 'prop' ? single.id : null, vista)
        }
        // Já no lugar deste instante: o primeiro quadro não pode mostrar a estátua na casa nova.
        if (rastroDasEstatuas.deslizes.size > 0) quadroDasEstatuas()
        // As chamas do objeto Fogo, na camada delas por cima dos telhados (o mesmo fantasma do móvel).
        fogos.sincronizar(propsVisiveis, { cameraScale: camera.scale, grade: map.grid, alfa: (p) => (isHidden(p) ? HIDDEN_PROP_GHOST_ALPHA : p.secret ? SECRET_ITEM_ALPHA : 1) })
        // Mesmo motivo do redraw de tokens: `movePropLive` não acorda o redraw
        // de formas, e sem isto as alças ficam na posição de onde o prop saiu.
        redrawEditHandles()
      }

      let backgroundLoadToken = 0

      const redrawBackground = async () => {
        const { map } = useMapStore.getState()
        const loadToken = (backgroundLoadToken += 1)

        if (map.background.type !== 'image' || !map.background.src) {
          backgroundSprite.texture = Texture.EMPTY
          onBackgroundImageSizeChange?.(null)
          return
        }

        try {
          const url = convertFileSrc(map.background.src)
          // Mipmaps: sem eles a imagem afastada (zoom < 100%) pula texels e
          // serrilha/faz moiré (medido a 50%). Filtro já é 'linear' por padrão.
          const texture = await Assets.load<Texture>({ src: url, data: { autoGenerateMipmaps: true } })
          if (loadToken !== backgroundLoadToken) return
          backgroundSprite.texture = texture
          // Dimensões NATURAIS da textura (não afetadas por camera.scale) —
          // é o que GridAlignControls precisa pra derivar cellSize a partir
          // de colunas/linhas contadas na imagem (contrato do agente C5).
          onBackgroundImageSizeChange?.({ width: texture.width, height: texture.height })
        } catch {
          if (loadToken !== backgroundLoadToken) return
          backgroundSprite.texture = Texture.EMPTY
          onBackgroundImageSizeChange?.(null)
        }
      }

      redrawGrid()
      redrawMapBounds()
      redrawShapes()
      redrawTokens()
      redrawProps()
      void redrawBackground()
      gridAlignOverlayRedrawRef.current = redrawGridAlignOverlay
      redrawGridAlignOverlay(gridAlignPreview)
      gradeDaBatalhaRedrawRef.current = (ligada) => gradeDaBatalha.definir(ligada, sceneState().map)
      redrawTokensRef.current = redrawTokens
      redrawJudgeRef.current = redrawJudge
      // A primeira leitura da fila é só a base: entrar no meio da batalha não reprisa a carta.
      judgeDoMapa.lerFila(gestoDoJudgeRef.current)
      lerFilaDoJudgeRef.current = (seq) => judgeDoMapa.lerFila(seq)

      /** Tudo o que depende do mapa ou da câmera, na ordem da montagem. */
      // TERRENO ALTO: editando o piso 1 ou acima, o piso de baixo borrado por baixo (pixi/pisoDeBaixoNoEditor.ts); no terreo, nada.
      // Na "Exportar imagem" também nada: a planta é guia do editor, e o PNG é o piso em edição (o `redrawScene` de
      // depois da exportação a põe de volta, sem refazer a textura).
      const redrawPisoDeBaixo = () => {
        const { map, pisoAtivo } = useMapStore.getState()
        pisoDeBaixo.atualizar(pisoAtivo < 1 || exportScene !== null ? null : { mapa: mapaDoPiso(map, pisoAtivo - 1), altura: alturaDoPiso(map, pisoAtivo) })
      }
      const redrawScene = () => {
        redrawPisoDeBaixo()
        redrawGrid()
        redrawMapBounds()
        redrawShapes()
        redrawTokens()
        redrawProps()
      }

      /** O arquivo do fundo importado da cena, ou `null` sem imagem de fundo. */
      const arquivoDoFundo = (map: MapData): string | null => (map.background.type === 'image' && map.background.src ? map.background.src : null)

      /**
       * A IMAGEM DE UMA CENA, desenhada pelos MESMOS renderers do editor — chão,
       * grade, paredes, fichas saem como o mestre vê: o "Exportar imagem" (a cena
       * inteira num PNG, `exportImage`) e a miniatura da lista de Cenas (o pedaço
       * com conteúdo, `gerarMiniatura`). Da troca da cena no palco até a volta não
       * há `await`: a tela do mestre nunca pinta a cena da imagem (o `extract`
       * desenha num alvo próprio e de forma síncrona, antes de devolver).
       *
       * Fica de fora o que é ferramenta do editor, não mapa: alças, contorno de
       * seleção, prévia de desenho, guias, sombra fora do mapa, sinais e laser.
       */
      const desenharImagemDaCena = async <T,>(pedido: {
        /** O mapa da imagem, com as opções já aplicadas e um piso só. */
        mapa: MapData
        /** O pedaço do mundo que sai na imagem, em px de mundo. */
        quadro: { x: number; y: number; width: number; height: number }
        /** px da imagem por px de mundo. */
        scale: number
        /** A imagem é dos jogadores (sem "Incluir objetos só do mestre"): o telhado fica, cheio (`paintTelhados`). */
        paraJogadores: boolean
        /** A chave do terreno pintado à parte: a exportação e a miniatura não dividem a pintura uma da outra. */
        cenaDoTerreno: string
        /** O que só esta imagem esconde, além das camadas de trabalho (a miniatura: os nomes, borrão numa caixa de 40 px). */
        esconderTambem: readonly Container[]
        /** Tira a imagem do palco já trocado (`frame` em px da imagem). Roda UMA vez, dentro da troca. */
        extrair: (frame: Rectangle) => T
      }): Promise<T> => {
        const { mapa: mapaDaImagem, quadro, scale, paraJogadores } = pedido
        // RELEVO e TEXTURAS da imagem: os dois renderers são assíncronos (esperam
        // a mão parar), e o que está no palco é o do mestre — com a sala secreta
        // e a pincelada na zona oculta. Os da imagem saem do mapa DELA, gerados
        // à parte ANTES de trocar a cena: da troca ao `extract` não há `await`.
        // `allSettled`: um dos dois que falhe não derruba a exportação (o PNG sai sem
        // ele, como antes), e o que deu certo ainda chega ao `finally` e é destruído.
        const [relevoGerado, texturasPintadas, terrenoPintado] = await Promise.allSettled([
          relevoLigado(mapaDaImagem) ? relevo.gerarAParte(entradaDoRelevo(mapaDaImagem)) : Promise.resolve(null),
          mapaDaImagem.texturas === undefined ? Promise.resolve(null) : texturas.pintarAParte(entradaDasTexturas(mapaDaImagem)),
          // TERRENO DO CHÃO: o da imagem sai das peças DELA (sem as escondidas e as da zona oculta).
          terreno.pintarAParte({ cena: pedido.cenaDoTerreno, mapa: mapaDaImagem, floor: contextoDeCamadas(mapaDaImagem).mestreVe('chao') ? mapaDaImagem.floor : EMPTY_FLOOR, importadas: mapaDaImagem.texturasImportadas }),
        ])
        const relevoDaImagem = valorOuNada(relevoGerado, '[exportar] o relevo da imagem falhou')
        const texturasDaImagem = valorOuNada(texturasPintadas, '[exportar] as texturas da imagem falharam')
        const terrenoDaImagem = valorOuNada(terrenoPintado, '[exportar] o terreno do chão da imagem falhou')
        // O mapa fechou durante a espera: o palco já não existe para trocar.
        if (destroyed) {
          for (const pintura of [texturasDaImagem, terrenoDaImagem]) {
            if (pintura === null) continue
            soltarPintura(pintura)
            pintura.destroy()
          }
          if (relevoDaImagem !== null) {
            const textura = relevoDaImagem.texture
            relevoDaImagem.destroy()
            textura.destroy(true)
          }
          throw new Error('o mapa fechou antes de a imagem ficar pronta')
        }
        // A espera acima deixa a montagem da cena andar: ela termina aqui, perto da troca.
        if (paintedTextLayer(montagemDaCena.concluir())) syncTextResolution()
        // OUTRA CENA (a miniatura de uma cena de fundo), conferida aqui, já perto da troca: a montagem em fatias
        // (`montagemDaCena`) começaria a dela e, na volta, de novo a do mestre — as duas terminam na hora, sem
        // quadro pela metade. E o fundo importado do palco é o da aberta: só fica na imagem se for o mesmo arquivo.
        const aberta = useMapStore.getState().map
        const outraCena = mapaDaImagem.id !== aberta.id
        const escondeOFundo = outraCena && arquivoDoFundo(mapaDaImagem) !== arquivoDoFundo(aberta)
        const editorCamera = camera
        // Camadas de trabalho do editor: o fundo (sombra fora do mapa), a
        // prévia do alinhamento e tudo o que a montagem põe depois dos pinos.
        const overlays = [
          mapBoundsGraphics,
          gridAlignOverlayGraphics,
          // Pelo nome da faixa, não pela altura no `world`: a lista de camadas pode descer Anotações.
          ...nosDeTrabalho(FAIXAS_EDITOR, baseDaFaixa).filter((no) => !(paraJogadores && no === telhadosContainer)),
          // E o telhado de camada escolhida (fatia 3b), que mora num nó criado da mesma faixa.
          ...nosCriadosDasFaixas(pilha, ['telhadosContainer']),
          signalsLayer,
          laserLayer,
          // VISÃO DOS JOGADORES: é a sessão de agora, não o mapa.
          visaoDosJogadores.camada,
          // O relevo e as texturas do palco são os do mestre: na imagem entram os gerados à parte.
          texturas.camada,
          terreno.camada,
          relevo.camada,
          // A parede Desenhada do palco também é a do mestre: a imagem leva a do relevo gerado à parte (no Atual).
          relevo.penhasco,
          // NUVENS fora da imagem: o mapa exportado é o chão, não um instante do céu
          // (a sombra de uma nuvem viraria uma mancha parada no papel).
          nuvensContainer,
          // A tinta do período também: é a hora da sessão, não o mapa (e está posta para a câmera do editor).
          mapaDeLuz.sprite,
          // A NEBLINA também: é clima andando, como as nuvens.
          neblinaDoEditor.renderer.camada,
          // E o CHÃO MOLHADO e a neve juntada: é a chuva de agora, não o chão.
          chaoMolhadoContainer,
          // E a ÁGUA animada: a do mestre tem a água secreta, e a imagem dos jogadores não pode levá-la.
          aguaDoMapa.camada,
          aguaDoMapa.camadaSobreAsPontes,
          cachoeiraDoMapa.camada,
          // E as PARTÍCULAS: fumaça e brasa são um instante, e moram no palco, na câmera do editor.
          particulasDoMapa.camada,
          // E a CHUVA, a NEVE e o resto do Ambiente, pelo mesmo motivo; e o pincel do Ambiente que mora na sala
          // secreta, na zona oculta ou na casa de teto fechado sairia desenhado na imagem dos jogadores (FX-NEVOA2-062).
          neblinaDoEditor.ambiente,
          ...pedido.esconderTambem,
        ]
        const wasVisible = overlays.map((overlay) => overlay.visible)
        const fundoVisivel = backgroundSprite.visible
        // O TELHADO sai seco, como o chão: a neve do pincel que mora dentro da casa cobria o telhado dela na imagem.
        const climaDosTelhados = telhadosRenderer.clima()
        try {
          exportScene = {
            map: mapaDaImagem,
            viewport: { left: quadro.x, top: quadro.y, right: quadro.x + quadro.width, bottom: quadro.y + quadro.height },
            paraJogadores,
          }
          // No lugar das camadas do mestre, na mesma altura: a textura por baixo da luz do relevo.
          if (texturasDaImagem !== null) texturas.camada.parent?.addChildAt(texturasDaImagem, texturas.camada.parent.getChildIndex(texturas.camada) + 1)
          if (terrenoDaImagem !== null) terreno.camada.parent?.addChildAt(terrenoDaImagem, terreno.camada.parent.getChildIndex(terreno.camada) + 1)
          if (relevoDaImagem !== null) relevoContainer.addChild(relevoDaImagem)
          // O canto do quadro vai para o canto da imagem.
          camera = { x: -quadro.x * scale, y: -quadro.y * scale, scale }
          world.position.set(camera.x, camera.y)
          world.scale.set(scale)
          roomNamesRenderer.setCameraScale(scale)
          tokensRenderer.setCameraScale(scale)
          // A pílula sai no tamanho do PNG e já assentada, mesmo no meio da cascata.
          nomesDosLugares.setCameraScale(scale)
          nomesDosLugares.concluirAparicao()
          for (const overlay of overlays) overlay.visible = false
          if (escondeOFundo) backgroundSprite.visible = false
          telhadosRenderer.setClima(null)
          redrawScene()
          // Outra cena densa: as camadas que a montagem adiou saem agora, antes do `extract`.
          if (outraCena && paintedTextLayer(montagemDaCena.concluir())) syncTextResolution()
          // Telhado cheio na imagem dos jogadores: a pilha (`atualizarPilha`, em `redrawTokens`) pode repor o alfa do
          // "Transparente" do editor depois de `paintTelhados`; aqui vale a opacidade da camada, como na tela deles.
          if (paraJogadores) telhadosContainer.alpha = contextoDeCamadas(mapaDaImagem).alfa('telhados')
          // A escala do mundo mudou para a do PNG: o texto é rasterizado nela
          // (sem isto o nome sairia na resolução do zoom do editor, esticado).
          syncTextResolution()
          return pedido.extrair(new Rectangle(0, 0, Math.max(1, Math.round(quadro.width * scale)), Math.max(1, Math.round(quadro.height * scale))))
        } finally {
          exportScene = null
          if (texturasDaImagem !== null) {
            soltarPintura(texturasDaImagem)
            texturasDaImagem.destroy()
          }
          if (terrenoDaImagem !== null) {
            soltarPintura(terrenoDaImagem)
            terrenoDaImagem.destroy()
          }
          if (relevoDaImagem !== null) {
            const textura = relevoDaImagem.texture
            relevoDaImagem.destroy()
            textura.destroy(true)
          }
          camera = editorCamera
          positionWorld()
          world.scale.set(camera.scale)
          roomNamesRenderer.setCameraScale(camera.scale)
          tokensRenderer.setCameraScale(camera.scale)
          nomesDosLugares.setCameraScale(camera.scale)
          overlays.forEach((overlay, i) => {
            overlay.visible = wasVisible[i]
          })
          backgroundSprite.visible = fundoVisivel
          telhadosRenderer.setClima(climaDosTelhados)
          redrawScene()
          // A cena do mestre volta inteira no mesmo quadro (a montagem em fatias recomeçaria por ela).
          if (outraCena) montagemDaCena.concluir()
          // E de volta à resolução do zoom do editor.
          syncTextResolution()
        }
      }

      /**
       * "Exportar imagem": a cena inteira (`width*grid` × `height*grid`) num PNG,
       * o piso em edição como o mestre o vê (ver `desenharImagemDaCena`).
       */
      const exportImage = async (options: ImageExportOptions): Promise<Uint8Array> => {
        // Exportar logo depois de trocar de andar: a cena precisa estar inteira nesta chamada.
        if (paintedTextLayer(montagemDaCena.concluir())) syncTextResolution()
        // O piso em edição, como o mestre o vê: os pisos empilhados sairiam um por cima do outro.
        const source = doPisoEmEdicao(useMapStore.getState().map)
        const width = source.width * source.grid
        const height = source.height * source.grid
        const base64 = await desenharImagemDaCena({
          mapa: mapForImageExport(source, options),
          quadro: { x: 0, y: 0, width, height },
          scale: imageExportScale(width, height),
          // Sem "Incluir objetos só do mestre", a imagem é dos jogadores: o telhado fica, cheio (`paintTelhados`).
          paraJogadores: !options.masterOnly,
          cenaDoTerreno: `${source.id}|imagem`,
          esconderTambem: [],
          extrair: (frame) => app.renderer.extract.base64({ target: app.stage, frame, resolution: 1, clearColor: EDITOR_BACKGROUND_COLOR, format: 'png' }),
        })
        return dataUrlToBytes(base64)
      }
      onImageExporterChangeRef.current?.(exportImage)

      /**
       * MINIATURA DA LISTA DE CENAS (25/11/2026): o pedaço de `cena` que tem
       * conteúdo (`planoDaMiniatura`: o térreo ou o primeiro piso com algo, como
       * os jogadores o veem e sem fichas), sem os nomes, pintado no dobro e
       * reduzido a 256 × 192 em WebP. `null` = cena sem nada desenhado.
       */
      const gerarMiniatura: FabricanteDeMiniatura = async (cena) => {
        if (destroyed) throw new Error('o mapa fechou antes da miniatura')
        // A cena aberta no meio de uma montagem em fatias: termina antes, como no Exportar imagem.
        if (paintedTextLayer(montagemDaCena.concluir())) syncTextResolution()
        const plano = planoDaMiniatura(cena)
        if (plano === null) return null
        const fonte = await desenharImagemDaCena({
          mapa: plano.mapa,
          quadro: plano.quadro,
          scale: (MINIATURA_LARGURA_PX * MINIATURA_SUPERAMOSTRA) / plano.quadro.width,
          paraJogadores: true,
          cenaDoTerreno: `${plano.mapa.id}|miniatura`,
          esconderTambem: [roomNamesContainer, nomesDosLugaresContainer, textLabelsContainer],
          extrair: (frame) => app.renderer.extract.canvas({ target: app.stage, frame, resolution: 1, clearColor: EDITOR_BACKGROUND_COLOR }),
        })
        return reduzirParaMiniatura(fonte)
      }
      aoMudarFabricanteDeMiniaturaRef.current?.(gerarMiniatura)
      // BATALHA F2 (S4): onde a ficha da cena aberta está na tela, pela câmera de agora. A
      // posição é a da store: a ficha do jogador que ainda desliza já responde no ponto final.
      const fichaNaTela = (tokenId: string): { x: number; y: number; raio: number } | null => {
        if (destroyed) return null
        const map = doPisoEmEdicao(useMapStore.getState().map)
        const token = visibleTokens(map.tokens, map.hiddenLayers).find((candidato) => candidato.id === tokenId)
        if (token === undefined) return null
        const caixa = app.canvas.getBoundingClientRect()
        return { x: caixa.left + camera.x + token.x * camera.scale, y: caixa.top + camera.y + token.y * camera.scale, raio: tokenRadiusOf(token, map.grid) * camera.scale }
      }
      consultaDaFichaRef.current = fichaNaTela
      onFichaNaTelaRef.current?.(fichaNaTela)
      // Onda 3, item 21 — a moldura depende do MESMO gatilho que a grade
      // (câmera/showGrid/grid/gridShape, ver comentário de
      // `unsubscribeGridOffset` abaixo): sem `width`/`height` na assinatura
      // de `subscribeToGridRedraw` porque nenhuma UI desta fase edita as
      // dimensões do mapa depois de criado — se isso mudar, este é o ponto a
      // revisitar.
      // Um redesenho por quadro: durante um arrasto de vista a câmera muda
      // várias vezes dentro do mesmo quadro, e a grade só precisa do último
      // valor (ver `umaVezPorQuadro`).
      const unsubscribeGrid = subscribeToGridRedraw(
        umaVezPorQuadro(() => {
          redrawGrid()
          redrawMapBounds()
        }),
      )
      // Grade e sombra fora do mapa são recortadas ao viewport (app.screen):
      // quando o renderer muda de tamanho, redesenha as duas sem mexer na
      // câmera. Sem isso a área nova ao maximizar ficava sem grade/sombra.
      app.renderer.on('resize', () => {
        if (destroyed) return
        redrawGrid()
        redrawMapBounds()
        // A textura repetida também é recortada à vista (`ajustarAVista`, drawTexturas.ts).
        texturas.ajustarAVista(vistaDaCamera(camera, app.screen))
        fogos.ajustarAVista(vistaDaCamera(camera, app.screen))
        judgeDoMapa.ajustarAVista(vistaDaCamera(camera, app.screen))
        for (const piso of pisosNaVista) piso.ajustarAVista(vistaDaCamera(camera, app.screen))
      })
      // O ResizePlugin do Pixi só escuta 'resize' da janela; o container pode
      // mudar de tamanho sem esse evento (layout, WebView2 maximizando) e o
      // canvas ficava preso no tamanho antigo, deixando o fundo da página à mostra.
      const containerResizeObserver = new ResizeObserver(() => {
        if (!destroyed) app.resize()
      })
      containerResizeObserver.observe(el)
      // Janela arrastada para outro monitor ou zoom do navegador: troca a
      // resolução (textos se refazem pelo runner resolutionChange) e o resize
      // emite 'resize', que redesenha grade e moldura acima.
      const stopWatchingResolution = watchDevicePixelRatio((resolution) => {
        if (destroyed) return
        app.renderer.resolution = resolution
        app.resize()
        // Pixel físico mudou de tamanho: reposiciona o world e realinha escada,
        // paredes, portas e alças — as camadas cujo portão lê a resolução
        // (grade e moldura já redesenham no 'resize' acima).
        positionWorld()
        redrawShapes()
        if (hasDrawnFurniture()) redrawProps()
        // Text com resolução fixa não segue o runner resolutionChange do Pixi.
        textResolutionTask.flush()
      })
      const unsubscribeShapes = subscribeToShapesRedraw(redrawShapes)
      // BARRANCO: refaz só quando a entrada muda (barranco, piso, grade, risco escolhido), comparada por referência.
      const atualizarBarranco = () => desenhoDoBarranco.atualizar(gestoDoBarranco.entrada())
      atualizarBarranco()
      const unsubscribeBarranco = useMapStore.subscribe(atualizarBarranco)
      // ABISMO: o mesmo molde; o escolhido mora na loja da ferramenta.
      const atualizarAbismo = () => desenhoDoAbismo.atualizar(gestoDoAbismo.entrada())
      atualizarAbismo()
      const unsubscribeAbismo = useMapStore.subscribe(atualizarAbismo)
      const unsubscribeEscolhaDoAbismo = useFerramentaDoAbismo.subscribe(atualizarAbismo)
      // O par de um pino de viagem mora numa cena de FUNDO: ligar, desligar ou
      // apagar o par muda o cache da aventura sem tocar em `map.pins` daqui, e
      // o pino daqui precisa acender ou apagar mesmo assim.
      const unsubscribeTravelLinks = useAdventureStore.subscribe((state, previous) => {
        if (state.cache !== previous.cache || state.adventure !== previous.adventure || state.activeSceneId !== previous.activeSceneId) {
          redrawPins()
        }
      })
      // DESAFIOS: abrir ou fechar a ficha de um desafio (ou a página Jogos) acende ou apaga o selo dele.
      // O selo aberto também ganha (ou perde) os chips de canto do tamanho.
      const unsubscribeSeloAberto = useDesafiosStore.subscribe((state, previous) => {
        if (state.aberto !== previous.aberto) {
          redrawPins()
          redrawEditHandles()
        }
      })
      const unsubscribePaginaDoSelo = useLivroDoMestreStore.subscribe((state, previous) => {
        if (state.pagina !== previous.pagina) {
          redrawPins()
          redrawEditHandles()
        }
      })
      // DOCUMENTOS: o papel no chão segue o tipo do documento na biblioteca (fora do mapa), e o aberto na página acende.
      const unsubscribeBibliotecaDosDocumentos = useDocumentosStore.subscribe((state, previous) => {
        if (state.documentos !== previous.documentos) redrawPins()
      })
      // MINIATURA NO PINO: ligar e desligar o "Ver como jogador" troca a imagem pelo "!" e de volta.
      const unsubscribeMiniaturasComoJogador = useTintaNoEditor.subscribe((state, previous) => {
        if (state.comoJogador !== previous.comoJogador) redrawPins()
      })
      const unsubscribeDocumentoAberto = useDocumentosDoMestreStore.subscribe((state, previous) => {
        if (state.aberto !== previous.aberto) redrawPins()
        if (state.papelSelecionado !== previous.papelSelecionado) redrawEditHandles()
      })
      // O papel escolhido sai da escolha quando outra coisa entra nela (o conjunto,
      // o pino, a zona), quando a ferramenta ou o piso trocam: senão o Delete de
      // depois tiraria do mapa um papel que o mestre já não via escolhido.
      const unsubscribePapelEscolhido = useMapStore.subscribe((state, previous) => {
        if (useDocumentosDoMestreStore.getState().papelSelecionado === null) return
        const outraEscolha =
          (state.selection !== previous.selection && state.selection.length > 0) ||
          (state.selectedPinId !== previous.selectedPinId && state.selectedPinId !== null) ||
          (state.selectedConcealZoneId !== previous.selectedConcealZoneId && state.selectedConcealZoneId !== null)
        if (outraEscolha || state.activeTool !== previous.activeTool || state.pisoAtivo !== previous.pisoAtivo) {
          useDocumentosDoMestreStore.getState().selecionarPapel(null)
        }
      })
      // FILTRO "QUEM MANDA AQUI": ligar ou desligar pinta a camada de facções
      // pelo mesmo portão do redesenho parcial (só ela repinta).
      // Os botões dos telhados repintam as salas (marca do teto) e os telhados.
      const unsubscribeTelhados = useTelhadosNoEditor.subscribe(() => {
        if (!destroyed) paintRegions()
      })
      // MOSTRAR PAREDES TORTAS (17/11/2026): o laranja por cima das paredes de
      // 1° a 5° fora da reta, do piso em edição. Refaz ao ligar e desligar, e,
      // ligado, quando as paredes, as salas (a redonda não conta) ou o piso
      // mudam — a parede consertada perde o laranja na hora. Desligado não faz
      // conta nenhuma. A largura é em px de tela: o zoom passa por
      // `redrawScaleDependentLayers`, logo abaixo.
      //
      // As MESMAS paredes tortas na mesma escala não redesenham: puxar a ponta
      // de uma parede reta troca `map.walls` a cada pointermove, mas as tortas
      // continuam sendo os mesmos objetos. Medido no arrasto de ponta com 150
      // salas e 200 paredes tortas marcadas (17/11/2026, headless): redesenhar
      // sempre custava +18 ms na maior tarefa e +16 ms no quadro p95.
      let paredesTortasDesenhadas: readonly { x1: number; y1: number; x2: number; y2: number }[] = []
      let escalaDasParedesTortas = 0
      const redrawParedesTortas = (): void => {
        if (destroyed) return
        if (!useParedesTortas.getState().mostrar) {
          if (paredesTortasDesenhadas.length > 0) paredesTortasGraphics.clear()
          paredesTortasDesenhadas = []
          return
        }
        const { map, pisoAtivo } = useMapStore.getState()
        const tortas = paredesTortasDoPiso(map, pisoAtivo)
        const asMesmas = camera.scale === escalaDasParedesTortas && tortas.length === paredesTortasDesenhadas.length && tortas.every((parede, i) => parede === paredesTortasDesenhadas[i])
        if (asMesmas) return
        drawParedesTortas(paredesTortasGraphics, tortas, camera.scale)
        paredesTortasDesenhadas = tortas
        escalaDasParedesTortas = camera.scale
      }
      const unsubscribeParedesTortas = useParedesTortas.subscribe(redrawParedesTortas)
      const unsubscribeParedesTortasDoMapa = useMapStore.subscribe((state, previous) => {
        if (!useParedesTortas.getState().mostrar) return
        if (state.map.walls !== previous.map.walls || state.map.regions !== previous.map.regions || state.pisoAtivo !== previous.pisoAtivo) redrawParedesTortas()
      })
      const unsubscribeTerritorio = useTerritorioStore.subscribe((state, previous) => {
        if (state.filtroLigado !== previous.filtroLigado) redrawShapes()
      })
      // MACRO POR PONTO: abrir outro ponto no painel move o anel de destaque da rota.
      const unsubscribePontoAberto = usePatrulhaAndandoStore.subscribe((state, previous) => {
        if (state.pontoAberto !== previous.pontoAberto) redrawShapeLayers(['patrolRoutes'])
      })
      const unsubscribeTokens = subscribeToTokensRedraw(redrawTokens)
      // A store só troca de referência quando o conjunto de fichas fora da mesa muda.
      const unsubscribeAwayTokens = useAwayTokensStore.subscribe((state, previous) => {
        if (state.tokenIds !== previous.tokenIds) redrawTokens()
      })
      // CAMPO DE BATALHA: a vez, o golpe lançado, a reação e o contra-ataque mudam as marcas das fichas.
      const unsubscribeCampo = useBatalhaStore.subscribe((state, previous) => {
        if (state.cenas !== previous.cenas) redrawTokens()
      })
      // MAPA DE CONTINENTE: trocar o "Tipo de mapa" da cena ou a posse da sala troca disco por pino.
      const unsubscribeContinente = useMapStore.subscribe(
        (state) => state.map.continente === true || state.map.worldMap === true,
        () => redrawTokens(),
      )
      const unsubscribeDonos = useDonosDasFichasStore.subscribe((state, previous) => {
        if (state.posse !== previous.posse) redrawTokens()
      })
      // OLHOS DO GUARDA: porta que abre ou parede que muda troca o que o guarda vê, e a
      // marca (?, !) em cima dele acompanha. Mapa sem guarda não repinta ficha nenhuma.
      const unsubscribeOlharDoGuarda = useMapStore.subscribe((state, previous) => {
        if (state.map.walls === previous.map.walls && chaoQueLimita(state.map) === chaoQueLimita(previous.map)) return
        if (haGuardaNoMapa(state.map)) redrawTokens()
      })
      // BARRA DE VIDA: a ficha mudou (o dano digitado pelo mestre ou pela sala, a
      // transformação ligada) ou o sistema trocou — a barra repinta na hora. O
      // renderer só repinta o token cuja vida mudou de valor.
      const unsubscribeVidaDasFichas = useAdventureStore.subscribe((state, previous) => {
        if (personagensAtivos(state) !== personagensAtivos(previous) || sistemaAtivo(state) !== sistemaAtivo(previous)) redrawTokens()
      })
      const unsubscribeSistemas = useRpgStore.subscribe((state, previous) => {
        if (state.biblioteca !== previous.biblioteca) redrawTokens()
      })
      // CONDIÇÕES NA FICHA (E4b): a condição criada mudou de cor ou de símbolo — a pastilha das fichas repinta.
      const unsubscribeCondicoesCriadas = useCondicoesPropriasStore.subscribe((state, previous) => {
        if (state.catalogo !== previous.catalogo) redrawTokens()
      })
      const unsubscribeProps = subscribeToPropsRedraw(redrawProps)
      const unsubscribeBackground = subscribeToBackgroundRedraw(() => {
        void redrawBackground()
      })
      // `subscribeToGridRedraw` (stores/gridSubscription.ts, fora do escopo
      // deste integrador) assina [camera, showGrid, grid, gridShape] — não
      // `gridOffset` (campo novo, F3). Assinatura extra só pra isso, mesmo
      // padrão de unsubscribeHiddenLayersForTokensAndProps logo abaixo:
      // sem ela, mudar SÓ o deslocamento (sem mudar cellSize junto) em
      // GridAlignControls não redesenharia a grade real.
      const unsubscribeGridOffset = useMapStore.subscribe(
        (state) => state.map.gridOffset,
        () => redrawGrid(),
      )
      // Só a escala importa para o piso de 1 px das paredes e para o contorno
      // de seleção (px de tela): pan não muda a largura na tela, então não
      // redesenha a cada movimento de arrasto. Um por quadro: uma rolada de
      // roda entrega vários eventos dentro do mesmo quadro. A escala vem da
      // store na hora de desenhar, não do argumento do listener, pra valer
      // sempre a última (ver `umaVezPorQuadro`).
      //
      // O zoom passa pelo MESMO portão de `redrawShapes`: repinta só as
      // camadas cuja pintura lê a escala — paredes e portas, escadas, o
      // marcador das luzes (o halo fica), e, com algo selecionado, o contorno
      // da sala ou do desenho selecionado e as alças. Chão, salas não
      // selecionadas, nomes, zonas, pinos e rótulos ficam parados.
      //
      // Durante o giro da roda nem esse portão roda: o `world` só escala e a
      // geometria é refeita uma vez quando a roda para (zoomDaRoda.ts). Os
      // nomes seguem por quadro: só mudam a escala do próprio texto.
      const redrawScaleDependentLayers = () => {
        redrawShapes()
        // Móvel desenhado tem fio em px de tela, como a parede. Objeto de
        // imagem não muda com o zoom: mapa sem móvel não redesenha nada aqui.
        if (hasDrawnFurniture()) redrawProps()
        // O anel de hover também é de px de tela. Sem alvo, só limpa o que já
        // estava vazio. `redrawHover` mora junto do estado de hover, mais
        // abaixo: esta função só roda depois da montagem (roda parada ou
        // quadro seguinte), nunca durante ela.
        redrawHover()
        // Anel e ligação do fantasma da ficha de teste: traço e ponto em px de tela.
        redrawFantasma()
        // Faixa e anel das paredes tortas: px de tela. Desligado, só limpa o que já estava vazio.
        redrawParedesTortas()
      }
      const zoomDaRoda = createZoomDaRoda({
        redesenhar: () => {
          if (!destroyed) redrawScaleDependentLayers()
        },
        redesenharNoQuadro: umaVezPorQuadro(redrawScaleDependentLayers),
      })
      // "Ir até lá" deslizando (ver o pedido de câmera, lá em cima): o zoom do
      // deslize passa pelo zoom adiado, e a geometria é refeita uma vez no fim.
      const glideDaCamera = createGlideDaCamera({
        lerCamera: () => camera,
        aplicar: (next) => applyCamera(next, 'pedido'),
        redesenhar: () => {
          if (!destroyed) redrawScaleDependentLayers()
        },
        zoom: zoomDaRoda,
        ticker: desenho.relogio,
      })
      // D7 da batalha (`cameraDaBatalha.ts`): a ficha da vez fora da tela ou na borda vem para a vista, sem zoom.
      // Seguindo um jogador, o mestre não é puxado.
      const soltarCameraDaBatalha = registrarCameraDaBatalha({
        pontoDaFicha: (tokenId) => {
          const ficha = tokensRenderer.involucroDe?.(tokenId) ?? null
          return ficha === null || ficha.destroyed ? null : ficha.getGlobalPosition()
        },
        camera: () => camera,
        tela: () => ({ width: app.screen.width, height: app.screen.height }),
        // T4: à vista = sem painel, faixa da ordem ou menu da vez por cima da ficha.
        elemento: () => app.canvas,
        irPara: (alvo) => {
          if (useFollowStore.getState().playerId !== null) return
          if (prefersReducedMotion()) applyCamera(alvo, 'pedido')
          else glideDaCamera.deslizar(alvo)
        },
        destino: () => glideDaCamera.destino(),
      })
      const syncLabelsToScale = umaVezPorQuadro(() => {
        const { scale } = useMapStore.getState().camera
        // Nomes de sala/token: tamanho mínimo na tela e somem abaixo de 30% (screenLabel.ts).
        roomNamesRenderer.setCameraScale(scale)
        tokensRenderer.setCameraScale(scale)
        // Pílula dos lugares: tamanho fixo na tela, e a colisão refeita em px de tela.
        nomesDosLugares.setCameraScale(scale)
        // A etiqueta "Teste" do fantasma escala como os nomes das fichas.
        fantasmaRenderer.setCameraScale(scale)
        // De perto, o corpo da nuvem esmaece (a sombra não): só opacidade.
        nuvens.setTela(scale, app.screen.width)
      })
      const unsubscribeCameraScaleForWalls = useMapStore.subscribe(
        (state) => state.camera.scale,
        () => {
          syncLabelsToScale()
          zoomDaRoda.escalaMudou()
        },
      )
      // tokensSubscription.ts/propsSubscription.ts (fora do escopo deste
      // integrador) só assinam [map.tokens/map.props, selection] — nenhum dos
      // dois vê `map.hiddenLayers` mudar, então ocultar a camada 'tokens' ou
      // 'objetos'/'decoracao' pelo LayersPanel não redesenharia essas camadas
      // sozinho. Assinatura extra, só pra isso, sem duplicar a lógica de redraw.
      // TERRENO (fatia 6): o olho do mestre da camada esconde texturas, relevo,
      // carimbos e nuvens (presos em Terreno, sem camada por item). Por
      // `renderable`, não `visible`: o `visible` dessas camadas é da montagem em
      // fatias da troca de cena, e os dois não podem brigar.
      const aplicarOlhoDoTerreno = () => {
        const mostra = contextoDeCamadas(sceneState().map).mestreVe('terreno')
        for (const no of [texturas.camada, relevoContainer, carimbos.camada, nuvensContainer]) no.renderable = mostra
      }
      aplicarOlhoDoTerreno()
      const unsubscribeHiddenLayersForTokensAndProps = useMapStore.subscribe(
        (state) => state.map.hiddenLayers,
        () => {
          redrawTokens()
          redrawProps()
          aplicarOlhoDoTerreno()
        },
      )
      // VISTA DOS MÓVEIS (Meio-Termo): trocar a vista da cena não toca em `map.props`; os móveis repintam com ela.
      const unsubscribeVistaDosMoveis = useMapStore.subscribe((state) => state.map.vistaDosMoveis, () => redrawProps())
      // ESTILO DO MAPA (Atual, Simples, Desenhado): trocar no seletor, desfazer, ou
      // abrir outra cena repinta tudo; as camadas passam pelo portão do estilo
      // (`ShapesSnapshot.estilo`) e o barranco compara o estilo dele.
      const unsubscribeEstiloDoMapa = useMapStore.subscribe(
        (state) => estiloDoMapa(state.map),
        (estilo) => {
          if (!definirEstiloDaCena(estilo)) return
          redrawScene()
          atualizarBarranco()
        },
      )
      // CAMADAS: mover uma camada na lista ou mudar a opacidade dela não toca nas
      // listas do mapa, então nenhuma assinatura acima acorda. A pilha remonta
      // (troca os containers de lugar, ajusta o alpha) sem repintar. Só quando um
      // par ganha ou perde nó (faixa dividida que se separa, camada livre que
      // some) repintam as camadas que dividem itens por nó, pelos portões delas.
      const unsubscribeCamadas = useMapStore.subscribe((state, previous) => {
        if (state.map.modeloCamadas === previous.map.modeloCamadas && state.map.opacidadeDasCamadas === previous.map.opacidadeDasCamadas) return
        const pilhaMudou = atualizarPilha()
        if (pilhaMudou.formas) redrawShapes()
        if (pilhaMudou.moveis) redrawProps()
      })
      // PISOS NA MESMA CENA: outro piso em edição é outra planta inteira na tela.
      const unsubscribePisoAtivo = useMapStore.subscribe((state) => state.pisoAtivo, () => redrawScene())
      // TERRENO ALTO: a "Altura" do piso em edição (painel do piso, ou o Ctrl+Z dela) só muda a planta borrada de baixo.
      const unsubscribeAlturaDoPiso = useMapStore.subscribe((state) => alturaDoPiso(state.map, state.pisoAtivo), () => redrawPisoDeBaixo())
      // TERRENO ALTO: a ficha do térreo que anda (jogador, host) entra na planta de baixo com folga: no máximo uma
      // vez a cada FOLGA_DA_PLANTA_MS, com o lugar mais novo, e só a textura das fichas (pixi/pisoDeBaixoNoEditor.ts).
      let plantaDasFichasTimer: ReturnType<typeof setTimeout> | null = null
      const unsubscribeFichasDaPlanta = useMapStore.subscribe(
        (state) => state.map.tokens,
        () => {
          if (plantaDasFichasTimer !== null || useMapStore.getState().pisoAtivo < 1) return
          plantaDasFichasTimer = setTimeout(() => {
            plantaDasFichasTimer = null
            redrawPisoDeBaixo()
          }, FOLGA_DA_PLANTA_MS)
        },
      )
      // ENDIREITAR (pedido 5, fatia 4): a store não avisa que endireitou, então
      // cada mudança dela é comparada com a anterior (`tracosDoEndireitar`; o
      // caminho comum é comparação de referência). O `data-` conta os traços na
      // tela para o e2e ver um fantasma que vive 150 ms.
      el.dataset.straightenGhost = '0'
      const straightenGhost = criarFantasmaDoEndireitar({
        graphics: straightenGhostGraphics,
        ticker: desenho.relogio,
        movimentoReduzido: prefersReducedMotion,
        escalaDaCamera: () => camera.scale,
        resolucao: () => app.renderer.resolution,
        aoMudar: (tracos) => {
          el.dataset.straightenGhost = String(tracos)
        },
      })
      const unsubscribeStraightenGhost = useMapStore.subscribe((state, previous) => {
        const tracos = tracosDoEndireitar(previous, state)
        if (tracos !== null) straightenGhost.mostrar(tracos)
      })

      let mode: ModoDoGesto = 'idle'
      // SINAL DE GESTO EM CURSO (análise de 18/11/2026): com o botão apertado num
      // arrasto, a store barra Ctrl+Z, Ctrl+Y, Delete, Ctrl+D e as setas — o
      // desfazer no meio do arrasto tirava a ação ANTERIOR e, ao soltar, o
      // arrasto empilhava o mapa de antes e zerava o refazer. Mover a vista
      // (`panning`) não mexe no mapa e não barra nada.
      const desligarSinalDeGesto = ligarSinalDeGesto(() => gestoMexeNoMapa(mode))
      let lastPoint = { x: 0, y: 0 }
      let draggingTokenId: string | null = null
      let draggingPinId: string | null = null
      /**
       * Distância entre a PONTA do pino e o ponto onde o dedo o pegou. Sem ela
       * o pino saltaria para debaixo do cursor no primeiro pointermove: a
       * pessoa quase sempre pega pela CABEÇA, que fica `PIN_HEAD_OFFSET` px de
       * mundo acima da ponta cravada (lib/pins.ts).
       */
      let pinDragOffset: Point | null = null
      /**
       * Pino de VIAGEM apertado com a Selecionar, em px de tela. Enquanto o
       * ponteiro não passa de `TRAVEL_CLICK_SLOP_PX`, o pino não se move; se o
       * botão sobe ali, o clique atravessa (`onTravelPin`). `moved` = o gesto
       * já virou arrasto e não atravessa mais.
       */
      let travelPress: { pinId: string; x: number; y: number; moved: boolean } | null = null
      let wallDraftStart: Point | null = null
      let regionDraftPoints: Point[] = []
      /**
       * As duas ferramentas que desenham canto a canto com `regionDraftPoints`:
       * Região e Sala livre. A Sala livre reusa o MESMO rascunho de propósito —
       * a prévia até o cursor, o Enter/duplo clique que fecha e o
       * Backspace/Ctrl+Z que tira o último canto já moram nele, e duas receitas
       * de "traçado ponto a ponto" divergiriam na primeira correção. O que
       * muda entre as duas é só o que NASCE no fim (ver `finishRegion`).
       */
      const usaTracadoPontoAPonto = (tool: DrawingTool): boolean => tool === 'region' || tool === 'roomFree'
      // Ferramenta Região: o pointerdown NÃO decide mais nada sozinho. Guarda
      // o ponto (snapado, para virar vértice; e bruto, para medir o arrasto) e
      // quem decide entre "um ponto do traçado" e "um retângulo inteiro" é o
      // pointerup, pela distância percorrida — mesmo padrão de decisão tardia
      // que a ferramenta Luz já usa (lightDraftRawStart/LIGHT_CLICK_THRESHOLD).
      // Antes, arrastar com a Região só deixava um pontinho no início e nada
      // ao soltar: 0 de 2 tentativas no passeio cego de 16/09/2026.
      let regionDraftStart: Point | null = null
      let regionDraftRawStart: Point | null = null
      let freehandDraftPoints: Point[] = []
      let lineDraftStart: Point | null = null
      let circleDraftCenter: Point | null = null
      let rectDraftStart: Point | null = null
      let ellipseDraftCenter: Point | null = null
      let polygonDraftPoints: Point[] = []
      /**
       * Caminho: os pontos já clicados da trilha em construção. Sem `mode`,
       * pelo mesmo motivo de `regionDraftPoints`/`polygonDraftPoints` — cada
       * clique é um pointerdown independente, e quem fecha é o duplo clique
       * ou o Enter.
       */
      let pathDraftPoints: Point[] = []
      // A guia do Caminho em curso (conferência guias-4e5): as candidatas e as
      // guias do último ponto clicado, refeitas a cada clique. O Caminho é
      // feito de cliques soltos, e o `draftGuide` dos outros desenhos morre no
      // pointerup de cada um. `null` fora de um Caminho.
      let pathGuide: DraftGuide | null = null
      let lightDraftCenter: Point | null = null
      // Ponto bruto (sem snap) do pointerdown da ferramenta Luz — usado SO para
      // medir dragDistance no pointerup. lightDraftCenter e sempre snapado (para
      // preview e para o centro final da luz); comparar worldPoint bruto do
      // pointerup contra um lightDraftCenter snapado inflava dragDistance em ate
      // ~metade da diagonal da celula, fazendo clique simples virar "arrasto".
      let lightDraftRawStart: Point | null = null
      let curveDraftPoints: Point[] = []
      let draggingCurveId: string | null = null
      let draggingCurvePointIndex = 0
      // `map` capturado no pointerdown de um arrasto de ponto ou corpo de
      // Curva, ANTES de qualquer mutação do gesto — usado só pra fechar um
      // Ctrl+Z único no pointerup/pointerupoutside (ver commitDragHistory no
      // mapStore). Fica null quando o "arrasto" na verdade começou com um
      // insertCurvePoint (midpoint), que já empurra seu próprio snapshot de
      // undo no pointerdown; nesse caso o gesto de arrastar o ponto recém-
      // inserido não deve gerar uma SEGUNDA entrada de histórico.
      let curveDragSnapshot: MapData | null = null
      // Alça de ponto-chave do traço do Pincel e do polígono (lib/pontosChave.ts).
      let draggingKeyPointDrawingId: string | null = null
      // Índice em `pontosChaveDoDesenho`, não em `points`.
      let draggingKeyPointIndex = 0
      // Mapa de quando o arrasto começou (já com o ponto novo, se veio da
      // bolinha vazada): cada pointermove recalcula a partir dele, senão o
      // peso suave do trecho se acumularia passo a passo.
      let keyPointDragBase: MapData | null = null
      // Mapa de ANTES do gesto, para o Ctrl+Z único no pointerup. `null` quando
      // o gesto começou criando o ponto: `insertDrawingKeyPoint` já foi o passo.
      let keyPointDragSnapshot: MapData | null = null
      // Alça menos ponteiro no pointerdown: a alça não pula para baixo do cursor.
      let keyPointGrabOffset: Point = { x: 0, y: 0 }
      // Polígono anda na grade e nas guias como o vértice da sala livre; o
      // traço do Pincel nasce sem grade e continua sem.
      let keyPointDragSnaps = false
      let roomDraftStart: Point | null = null
      // Ferramenta Token: ponto do clique. O campo de nome só abre no
      // pointerup — aberto no pointerdown, o mousedown seguinte no canvas
      // tirava o foco do campo e confirmava o nome sugerido na hora.
      let tokenPlacementPoint: Point | null = null
      // A5 — canto inicial (com snap) e ponto bruto do clique da Zona oculta.
      let concealDraftStart: Point | null = null
      let concealDraftRawStart: Point | null = null
      let polygonDraftCenter: Point | null = null
      let polygonDraftSides = ROOM_CIRCLE_SIDES
      let stairDraftStart: Point | null = null
      // Chão por peças: início do arrasto (retângulo/elipse/polígono) e os
      // pontos do corredor em construção — este sem `mode`, como
      // regionDraftPoints: cada clique é um pointerdown independente.
      let floorDraftStart: Point | null = null
      let corridorDraftPoints: Point[] = []
      // CAMINHO do Chão (CHÃO E CAMINHO, 12/11/2026): os mesmos pontos do corredor, mas o
      // botão apertado arrastando também traça; soltar depois de arrastar termina o caminho.
      let caminhoArrastando = false
      let caminhoPontosNoArrasto = 0
      // Estado do arrasto de canto de Sala retangular (resize) — mesmo padrão
      // de curveDragSnapshot/lightRadiusDragSnapshot: `roomCornerDragSnapshot`
      // é o `map` de ANTES do gesto (pointerdown), usado só pra fechar um
      // Ctrl+Z único no pointerup/pointerupoutside, já que os pointermoves do
      // meio usam resizeRoomCornerLive (sem histórico).
      let resizingRoomId: string | null = null
      let resizingCorner: RoomCorner | null = null
      let roomCornerDragSnapshot: MapData | null = null
      // Ponto inicial do arrasto da ferramenta "Medir" — régua efêmera, não
      // nasce entidade nenhuma. Independente de `mode` de propósito (mesmo
      // padrão de regionDraftPoints/polygonDraftPoints no fim do pointermove):
      // pointerdown/move/up checam `activeTool === 'measure'` direto.
      let measureDraftStart: Point | null = null
      // Onde a ficha ESTAVA quando o arrasto começou — a origem de "quantos
      // quadrados ela já andou". Guarda a posição da PEÇA, não a do ponteiro:
      // quem pega o disco pela borda não pode ver um quadrado a mais.
      let tokenDragOrigin: Point | null = null
      // MAPA DE CONTINENTE: de onde o ponteiro pegou o pino (ficha − ponteiro,
      // em mundo). O pino se pega pela cabeça, bem acima do ponto da ficha; sem
      // isto o pé pulava para baixo do ponteiro no primeiro passo. Disco segue
      // centrado no ponteiro, como sempre: `{0, 0}`.
      let tokenDragPegada: Point = { x: 0, y: 0 }
      // Último rótulo+ponto já desenhados, para o pointermove não remexer em
      // Graphics/Text quando o snap devolve a mesma célula — arrastar ficha é
      // o gesto mais usado do app e a maioria dos moves não muda nada aqui.
      let tokenDragLastShown: string | null = null
      // A ficha deste arrasto já saiu da célula de origem e foi levantada da
      // mesa (`tokensRenderer.levantar`). Clique sem arrasto nunca levanta:
      // selecionar uma ficha é a ação mais frequente do mapa e não pulsa.
      let tokenDragLifted = false
      let draggingWallPointId: string | null = null
      let draggingWallPointIndex: 0 | 1 = 0
      let draggingRegionId: string | null = null
      let draggingRegionPointIndex = 0
      // Arrasto de ponta de parede e de vértice de sala (17/11/2026): o `map`
      // de ANTES do gesto, para fechar UM Ctrl+Z no pointerup — os pointermoves
      // usam `updateWallPointLive`/`updateRegionPointLive`, sem histórico. Fica
      // `null` quando o gesto começou criando o vértice (o `insertRegionPoint`
      // já é o passo). `pointDragAnchors`: de onde o traço puxado sai — a outra
      // ponta da parede, ou os dois vizinhos do vértice —, parados o gesto inteiro.
      let pointDragSnapshot: MapData | null = null
      let pointDragAnchors: Point[] = []
      let draggingWallBodyId: string | null = null
      let draggingRegionBodyId: string | null = null
      // Alt+arrastar de Sala: id da sala original da cópia arrastada (senão `null`).
      let altDragRegionSource: string | null = null
      // Alt+arrastar armado no pointerdown e ainda sem cópia (`PendingAltClone`). `null` fora disso.
      let pendingAltClone: PendingAltClone | null = null
      // Arrasto de corpo com guias (pedido 3): sala, parede, escada, desenho,
      // objeto, chão e seleção de vários. `null` fora do gesto.
      let bodyGuideDrag: BodyGuideDrag | null = null
      // Arrasto de ponto com guias (ponta, vértice, ficha): as candidatas do
      // gesto, montadas no pointerdown. Vazia fora do gesto.
      let pointGuideBoxes: AreaBounds[] = []
      // Desenho com guias (fatia 4): as candidatas do traço em curso e as
      // guias do ponto de partida. `null` fora de um desenho.
      let draftGuide: DraftGuide | null = null
      // O que a camada das guias mostra agora (guias e vãos), e em que zoom (ver `showGuides`).
      let guidesShown: GuideOverlay = { guides: [], gaps: [] }
      let guidesShownScale = 0
      // A medida do Alt segurado (fatia 5) usa a MESMA camada e os mesmos números
      // das guias: as duas nunca estão na tela juntas, porque a medida só existe
      // com o canvas parado e o clique que começa um gesto a cancela. `null` =
      // a camada não está com a medida (ver `refreshAltMeasure`).
      let altMeasureShown: AltMeasure | null = null
      let altMeasureShownScale = 0
      let draggingLineId: string | null = null
      let draggingLinePointIndex: 0 | 1 = 0
      let draggingLightId: string | null = null
      // `map` capturado no pointerdown do arrasto da alça de raio da Luz, ANTES
      // da mutação — mesmo padrão de curveDragSnapshot acima, pra fechar o
      // gesto inteiro (pointermove usa updateLightRadiusLive, sem histórico)
      // num Ctrl+Z só no pointerup/pointerupoutside.
      let lightRadiusDragSnapshot: MapData | null = null
      // B3 (bug3 "mover e redimensionar") — resize por canto, mesmo padrão de
      // roomCornerDragSnapshot acima: snapshot de ANTES do gesto, pra fechar
      // um Ctrl+Z só no pointerup/pointerupoutside (pointermove usa as
      // variantes *Live, sem histórico).
      let resizingDrawingId: string | null = null
      let resizingDrawingCorner: Corner | null = null
      let resizingDrawingSnapshot: MapData | null = null
      let resizingTokenId: string | null = null
      let resizingTokenSnapshot: MapData | null = null
      let resizingPropId: string | null = null
      let resizingPropCorner: Corner | null = null
      let resizingPropSnapshot: MapData | null = null
      // N3 "ferramenta de seleção de área" — ponto inicial do marquee
      // (coordenadas de mundo), e o snapshot do arrasto do grupo já fechado,
      // mesmo padrão de roomCornerDragSnapshot (o passo é do `bodyGuideDrag`).
      let areaMarqueeStart: Point | null = null
      // Peça sob o cursor quando o laço abriu com Ctrl em cima dela: um
      // Ctrl+clique parado a seleciona, como o clique comum (pointerup).
      let areaMarqueeClickItem: SelectionItem | null = null
      // A ficha sob o aperto com Ctrl (`ctrlPressPicksToken`): o gesto nasce
      // laço, e o clique parado segue sendo dele; passada a folga de arrasto
      // vira o arrasto DESTA ficha, que atravessa parede. `pegouEm` é o ponto
      // de mundo do aperto, para a pegada do pino.
      let ctrlTokenPress: { tokenId: string; pressScreen: Point; pegouEm: Point } | null = null
      let areaSelectionDragBefore: MapData | null = null
      // A4 — arrasto do nome da Sala (`rotuloDaSalaNoEditor.ts`): preso à sala, um Ctrl+Z por arrasto.
      const arrastoDoRotulo = criarArrastoDoRotulo()

      // Onda 1, item 3 (Frente F, "rede de segurança do undo") — snapshot de
      // ANTES do gesto pra fechar mover-corpo de Token/Prop/Wall/Region/
      // Stair/Drawing num Ctrl+Z só, mesmo padrão de curveDragSnapshot/
      // roomCornerDragSnapshot acima. `bodyDragSnapshot` é COMPARTILHADO
      // pelos modos `dragging-{wall,region,stair,line,floor}-body` — espelha
      // `bodyGuideDrag`, que o arquivo já compartilha entre eles.
      let tokenDragSnapshot: MapData | null = null
      let propDragSnapshot: MapData | null = null
      let bodyDragSnapshot: MapData | null = null
      let pinDragSnapshot: MapData | null = null

      // Onda 1, item 1 (cursor vivo) — estado de hover em `mode === 'idle'`,
      // recalculado a cada pointermove ocioso (ver `resolveHoverAtIdle`
      // abaixo). Item 8 (pan universal) — Espaço pressionado, maior
      // prioridade que qualquer ferramenta/hover.
      let hoverKind: HoverKind = 'none'
      let hoverCorner: ResizeCorner | null = null
      // Onda 2, item 15 (Frente B) — entidade (kind+id) sob o cursor em
      // `mode === 'idle'`, `null` fora dela ou quando já é a seleção atual.
      let hoverTarget: HoverTarget | null = null
      /**
       * Onde o hover ocioso caiu dentro da caixa de uma seleção de vários
       * ('area-selection': o clique ali arrasta o grupo, e o hover não aponta
       * peça nenhuma). Só a medida do Alt olha por baixo desse atalho
       * (`altMeasureTarget`), e só quando mede: guardar o ponto, e não a peça,
       * poupa o hit-test a quem não segura o Alt. Zerado junto com
       * `hoverTarget`, nos mesmos lugares: hover que não vale mais não mede.
       */
      let hoverGroupPoint: Point | null = null
      /**
       * O anel de hover no alvo de agora, com a espessura do zoom de agora (px
       * de tela, `drawHover`). Chamado no pointermove ocioso e quando a
       * geometria que depende da escala é refeita: a roda não dispara
       * pointermove, e sem isto o anel ficaria com a espessura do zoom antigo
       * até o mouse se mexer.
       */
      const redrawHover = () => {
        const map = doPisoEmEdicao(useMapStore.getState().map)
        drawHover(hoverGraphics, map, hoverTarget, camera.scale, pinosNoToque(map))
        // CAMPO DE BATALHA: a vida da ficha sob o mouse aparece (na batalha, só na hora).
        tokensRenderer.mostrarVidaDe?.(hoverTarget?.kind === 'token' ? hoverTarget.id : null)
      }
      let spaceHeld = false
      // 17/09/2026 — a pessoa já moveu a vista pelo botão do meio ou por
      // Espaço+arrastar pelo menos uma vez nesta sessão do canvas. A dica
      // dentro do marquee ("Espaço ou botão do meio move a vista") existe
      // porque o arrasto no vazio deixou de panar; quem já achou o caminho
      // não precisa mais dela, e dica que insiste depois de aprendida vira
      // ruído em cima do próprio gesto.
      let panPathLearned = false

      /**
       * RÓTULO RECÉM-CRIADO RECEBENDO O TECLADO (achado 2 do passeio de
       * 20/09/2026; jornada `texto-recebe-o-que-se-digita`). Com a ferramenta
       * Texto, clicar no mapa criava um rótulo escrito "Rótulo" e NADA ligava
       * o teclado a ele: cada letra caía em `resolveShortcut` e virava atalho
       * de ferramenta (S=Escada, A=Polígono). Quem digitava `SAIDA` escrevia
       * nada e trocava de ferramenta quatro vezes, sem aviso nenhum.
       *
       * A trava mora AQUI e não em `lib/keymap.ts` de propósito: a guarda de
       * lá (`isEditableTarget`) só reconhece INPUT/TEXTAREA/SELECT, e o rótulo
       * é um `PIXI.Text` desenhado no canvas, não um campo do DOM. Quem sabe
       * que existe um rótulo em edição é este módulo — e só enquanto ele
       * souber disso a letra deixa de ser atalho. Fora da edição
       * (`textEditingId === null`, o estado normal), nada muda: a tecla segue
       * exatamente o mesmo caminho de antes.
       */
      let textEditingId: string | null = null
      /**
       * O conteúdo com que o rótulo nasceu ("Rótulo") ainda está inteiro
       * "selecionado": a próxima letra o SUBSTITUI, em vez de se somar a ele.
       * É a convenção de Excalidraw e Figma — quem crava e digita `SAIDA`
       * termina com `SAIDA`, não com `RótuloSAIDA`.
       */
      let textEditingReplacesAll = false

      const endTextEditing = () => {
        textEditingId = null
        textEditingReplacesAll = false
      }

      /**
       * Enquanto o rótulo recém-criado edita, letra é letra e não atalho.
       * Devolve `true` quando consumiu a tecla — aí `onKeyDown` para ali e
       * `resolveShortcut` nem chega a ser consultado. Devolve `false` quando
       * a tecla não é digitação (ou quando não há mais edição de pé), e a
       * tecla segue o caminho normal de atalho.
       */
      const handleTextEditingKey = (event: KeyboardEvent): boolean => {
        const id = textEditingId
        if (id === null) return false

        // O rótulo pode ter sumido debaixo da edição — um Ctrl+Z no meio da
        // digitação desfaz a própria criação. Escrever num id morto seria
        // silêncio puro: a edição morre junto e a tecla volta a valer.
        const label = useMapStore.getState().map.drawings.find((d) => d.id === id)
        if (label === undefined || label.kind !== 'text') {
          endTextEditing()
          return false
        }

        // A edição vale só enquanto o rótulo continua sendo O selecionado. Se
        // a seleção mudou por outro caminho (Ctrl+A, painel de camadas), quem
        // digita não está mais escrevendo nele e a tecla volta a ser atalho.
        const { selection } = useMapStore.getState()
        const primeiro = selection.length === 1 ? selection[0] : undefined
        if (primeiro === undefined || primeiro.kind !== 'drawing' || primeiro.id !== id) {
          endTextEditing()
          return false
        }

        // Ctrl/Cmd seguem globais: Ctrl+Z, Ctrl+S e Ctrl+O valem digitando,
        // como valem dentro de qualquer campo de texto do painel.
        if (event.ctrlKey || event.metaKey) return false

        const escrever = (texto: string) => {
          useMapStore.getState().updateTextLabel(id, { text: texto })
          textEditingReplacesAll = false
        }

        // Enter e Escape FECHAM a edição — daí em diante a letra é atalho de
        // novo. São consumidos: o Enter reacionaria o botão da barra que ainda
        // tem o foco, e o Escape largaria a seleção no mesmo gesto em que
        // fecha a edição (dois efeitos numa tecla só).
        if (event.key === 'Enter' || event.key === 'Escape') {
          event.preventDefault()
          endTextEditing()
          return true
        }

        // Backspace e Delete NÃO podem cair no `deleteSelected`: o selecionado
        // é justamente o rótulo que está sendo escrito, e apagá-lo inteiro no
        // meio da digitação é o pior desfecho possível. Backspace tira a
        // última letra; Delete não tem para onde apagar (não há cursor de
        // texto no mapa) e fica sem efeito, de propósito.
        if (event.key === 'Backspace') {
          event.preventDefault()
          escrever(textEditingReplacesAll ? '' : label.text.slice(0, -1))
          return true
        }
        if (event.key === 'Delete') {
          event.preventDefault()
          return true
        }

        // Só tecla que PRODUZ caractere entra no rótulo. `key.length === 1`
        // cobre letra, dígito, pontuação e o espaço (que fora daqui armaria o
        // pan); deixa de fora `ArrowLeft`, `Tab`, `F5` e companhia, que seguem
        // para quem já as tratava.
        if (event.key.length !== 1) return false
        event.preventDefault()
        escrever(textEditingReplacesAll ? event.key : label.text + event.key)
        return true
      }

      const toWorldPoint = (globalX: number, globalY: number) => ({
        x: (globalX - camera.x) / camera.scale,
        y: (globalY - camera.y) / camera.scale,
      })

      /** Com o pincel de blocos o botão direito APAGA (decisão de 15/09/2026):
       *  ali ele não abre menu de porta nem é engolido por ele. */
      const direitoApagaBlocos = (): boolean => {
        const { activeTool, floorShapeKind } = useMapStore.getState()
        return activeTool === 'floor' && floorShapeKind === 'blocos'
      }

      /**
       * `target` escolhe QUAL toggle de `snapTargets` consultar (Token gruda no
       * centro da célula; Parede/Objeto — e todo o resto sem toggle próprio,
       * ver CONTRATO do A4 — grudam no vértice/aresta, via snapPointForTarget).
       * `altKey` INVERTE o resultado desse toggle só neste gesto: Alt segurado
       * desliga o snap se estava ligado, e liga se estava desligado — mesmo
       * padrão de "modificador temporário" que Ctrl já usa pra travar ângulo
       * (constrainToAngleStep). Os dois parâmetros são OBRIGATÓRIOS de
       * propósito (PLANO-FASES.md §5, risco nº 4): assinatura opcional
       * deixaria um call site esquecido compilar limpo e silenciosamente sem
       * snap por alvo nem Alt — obrigatório faz o `tsc --noEmit` listar todo
       * call site que ainda não foi atualizado.
       *
       * `tokenCells` é o lado da ficha em quadrados, e é o ÚNICO parâmetro com
       * default aqui: `1` é exatamente o que todo call site fazia antes de
       * existir escolha de tamanho, então quem não passa nada continua com o
       * comportamento de sempre. Só a ficha de lado PAR muda de regra — ela
       * assenta na linha da grade, não no centro da célula (`seatTokenCenter`,
       * lib/tokenSize.ts), senão um disco de 2 quadrados fica meio fora dos
       * quatro quadrados que deveria cobrir.
       */
      /** O encaixe de `target` neste gesto: a chave do painel, invertida pelo Alt. */
      const snapLigado = (target: SnapTargetKind, altKey: boolean): boolean => {
        const { snapTargets } = useMapStore.getState()
        return altKey ? !snapTargets[target] : snapTargets[target]
      }

      const applySnap = (point: Point, gridSize: number, target: SnapTargetKind, altKey: boolean, tokenCells = 1): Point => {
        const { map } = useMapStore.getState()
        if (!snapLigado(target, altKey)) return point
        const snapped = snapPointForTarget(target, map.gridShape, point.x, point.y, gridSize)
        // Só na grade quadrada: hex e triângulo têm centro de célula próprio
        // (`snapToHexGrid`/`triGrid.ts`), e "linha da grade" ali não é a
        // mesma coisa.
        if (map.gridShape !== 'square') return snapped
        return seatTokenCenter(point, snapped, gridSize, tokenCells)
      }

      /**
       * Onda 3, item 13 (Alt+arrastar duplica) — clona `input` com offset
       * ZERO (a cópia nasce exatamente sobre o original), insere no mapa via
       * `insertClonedEntityLive` (SEM histórico — quem fecha o Ctrl+Z é o
       * `commitDragHistory` do pointerup do gesto de arrasto já em
       * andamento, com o snapshot de ANTES desta clonagem) e devolve o id da
       * cópia, pra o chamador arrastar ELA em vez do original.
       *
       * Nota sobre conflito com Alt="inverter snap" (já usado por
       * `applySnap` em todo drag de corpo): os dois significados NÃO se
       * atropelam porque são lidos em momentos diferentes do mesmo gesto —
       * o Alt do POINTERDOWN decide se o arrasto que está para começar
       * duplica ou não (`startPieceDrag`), e esta função roda UMA VEZ, quando o
       * gesto passa da folga de clique; o `event.altKey` que os
       * pointermoves seguintes passam pra `applySnap` continua sendo lido a
       * cada frame, do jeito que já era antes desta fase, sem saber (nem
       * precisar saber) que o gesto começou como uma duplicação. Segurar Alt
       * durante o arrasto inteiro (comum neste tipo de gesto) então tem os
       * dois efeitos ao mesmo tempo — dispara a cópia no início E inverte o
       * snap durante o arrasto — mas nenhum dos dois cancela o outro.
       */
      const cloneForAltDrag = (input: CloneableEntity): string => {
        const cloned = cloneEntity(input, { dx: 0, dy: 0 })
        // Sala: as paredes vinculadas vão junto (senão a cópia sai só com o chão).
        // Token de NPC: a cópia ganha ficha própria (cada um com a própria vida), sem passo, no Ctrl+Z do gesto.
        comFichaPropriaNasCopias(() => useMapStore.getState().insertClonedEntityLive(cloned, input.kind === 'region' ? input.entity.id : undefined))
        return cloned.entity.id
      }

      /**
       * Começa o arrasto da peça clicada. `drag(id)` liga o gesto a ela: o id
       * que o pointermove move e as guias dela. Sem Alt, já com a peça
       * clicada. Com Alt, a peça só ARMA a cópia (`PendingAltClone`), e `drag`
       * roda com o id da cópia quando o gesto passar da folga de clique — até
       * lá não há guia nem passo. `clone` é `null` quando a peça não existe no
       * mapa: aí nem o Alt duplica.
       */
      const startPieceDrag = (
        event: { altKey: boolean; global: Point },
        id: string,
        clone: CloneableEntity | null,
        drag: (draggedId: string) => void,
      ): void => {
        if (event.altKey && clone !== null) {
          bodyGuideDrag = null
          pendingAltClone = { source: clone, pressScreen: { x: event.global.x, y: event.global.y }, drag }
          return
        }
        drag(id)
      }

      /**
       * O passo de um arrasto com a cópia do Alt ainda armada: dentro da folga
       * de clique ainda é Alt+CLIQUE e o passo não anda (`false`); além dela, a
       * cópia nasce exatamente sobre a original e o gesto segue com ela
       * (`true`). Sem cópia armada, o passo segue sempre.
       */
      const startAltCloneOnceDragging = (screen: Point): boolean => {
        const pending = pendingAltClone
        if (pending === null) return true
        if (Math.hypot(screen.x - pending.pressScreen.x, screen.y - pending.pressScreen.y) < ALT_CLONE_DRAG_SCREEN_PX) return false
        pendingAltClone = null
        pending.drag(cloneForAltDrag(pending.source))
        return true
      }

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
        if (camera.scale === guidesShownScale && sameOverlay(overlay, guidesShown)) return
        drawSmartGuides(guidesGraphics, overlay, camera.scale, app.renderer.resolution)
        guideLabels.show(gapLabels(overlay.gaps), camera.scale, app.renderer.resolution)
        guidesShown = overlay
        guidesShownScale = camera.scale
      }

      /** Fim do gesto: a guia e os números somem da tela, e as candidatas dele também. */
      const endGuides = (): void => {
        bodyGuideDrag = null
        pointGuideBoxes = []
        draftGuide = null
        guidesGraphics.clear()
        guideLabels.hide()
        guidesShown = { guides: [], gaps: [] }
        // A camada acabou de ser limpa: se a medida do Alt estava nela, não está mais.
        altMeasureShown = null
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
        if (altMeasureShown === null) return
        altMeasureShown = null
        guidesGraphics.clear()
        guideLabels.hide()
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
        if (hoverTarget !== null || hoverGroupPoint === null) return hoverTarget
        const { map, pisoAtivo, activeTool } = useMapStore.getState()
        // Sem seleção, a cadeia do hover pula as alças e o atalho do grupo e cai direto na peça sob o ponto.
        return hoverNoPiso({ map, selection: null, areaSelection: null, activeTool, worldPoint: hoverGroupPoint, cameraScale: camera.scale, pinos: pinosNoToque(map) }, pisoAtivo).target
      }

      /**
       * O que medir agora: da caixa da seleção até a da peça sob o mouse
       * (`altMeasureTarget`). `null` = nada a medir. Só olha a store quando o
       * Alt já está medindo: o pointermove de quem não segura o Alt não paga
       * nada disto.
       */
      const altMeasureNow = (): AltMeasure | null => {
        // `laserPointer` é o ponteiro sobre o canvas: fora dele, o alvo do hover é velho.
        if (mode !== 'idle' || laserPointer === null) return null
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
        if (altMeasureShown !== null && altMeasureShownScale === camera.scale && sameAltMeasure(measure, altMeasureShown)) return
        drawAltMeasure(guidesGraphics, measure, camera.scale, app.renderer.resolution)
        guideLabels.show(gapLabels(measure.gaps), camera.scale, app.renderer.resolution)
        altMeasureShown = measure
        altMeasureShownScale = camera.scale
      }

      const pararDeOuvirOAlt = ouvirAltDeMedir(window, medidorDoAlt, { ocioso: () => mode === 'idle', aoMudar: refreshAltMeasure })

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
        const viewport = computeViewport()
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
          return { startPointer: drag.startAnchor, pointer: applySnap(destino, gridSize, grid, altKey) }
        }
        return { startPointer: applySnap(drag.startPointer, gridSize, grid, altKey), pointer: applySnap(worldPoint, gridSize, grid, altKey) }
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
          tolerance: screenPxToWorld(SMART_GUIDE_SCREEN_PX, camera.scale),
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
        const doPiso = doPisoEmEdicao(useMapStore.getState().map)
        const startBounds = areaSelectionBounds(doPiso, { ...EMPTY_AREA_SELECTION, regions: [...subtreeIds(doPiso.regions, regionId)] })
        return startBodyGuideDrag(pointer, startBounds, { regions: [regionId] }, 'wall', {
          anchor: () => useMapStore.getState().map.regions.find((r) => r.id === regionId)?.points.at(0) ?? null,
          move: (dx, dy) => useMapStore.getState().moveRegionLive(regionId, dx, dy),
        })
      }

      /** Parede solta. A de sala leva a sala inteira (`startRoomGuideDrag`). */
      const startWallGuideDrag = (wallId: string, pointer: Point): BodyGuideDrag | null => {
        const wallNow = () => useMapStore.getState().map.walls.find((w) => w.id === wallId)
        const wall = wallNow()
        return startBodyGuideDrag(pointer, wall === undefined ? null : boundsOfWall(wall), { walls: [wallId] }, 'wall', {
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
       */
      const startPropGuideDrag = (propId: string, pointer: Point): BodyGuideDrag | null => {
        const propNow = () => useMapStore.getState().map.props.find((p) => p.id === propId)
        const prop = propNow()
        const drag = startBodyGuideDrag(pointer, prop === undefined ? null : guideBoxOfProp(prop), { props: [propId] }, 'prop', {
          anchor: () => {
            const atual = propNow()
            return atual === undefined ? null : { x: atual.x, y: atual.y }
          },
          move: (dx, dy) => {
            const atual = propNow()
            if (atual !== undefined) useMapStore.getState().movePropLive(propId, atual.x + dx, atual.y + dy)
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
       * peça só para ler. Este arrasto nunca teve grade.
       */
      const startSelectionGuideDrag = (pointer: Point): BodyGuideDrag | null => {
        const { map, selection, pisoAtivo } = useMapStore.getState()
        const box = guideBoxOfSelection(map, selectionToAreaSelection(selection), pisoAtivo)
        let andou: Point = { x: 0, y: 0 }
        const drag = startBodyGuideDrag(pointer, box ?? pointBox(pointer), {}, null, {
          anchor: () => andou,
          move: (dx, dy) => {
            // O total andado vai junto: a peça de chão de blocos acompanha o conjunto em célula inteira.
            const depois = { x: andou.x + dx, y: andou.y + dy }
            useMapStore.getState().moveSelectionLive(dx, dy, { antes: andou, depois })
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
       */
      const startPointGuides = (moving: Partial<AreaSelection>, points: GuidePointKind): AreaBounds[] => {
        const { map } = useMapStore.getState()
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
        pointGuideBoxes = guidePointsForDrag(map, 'token-centers', guideSearch({ tokens: junto }))
      }

      /** Um passo do arrasto de ponto: `point` já vem com a grade do gesto, e `gridTarget` diz qual grade ela é. */
      const pointWithGuides = (point: Point, gridTarget: SnapTargetKind, event: GuideKeys): Point => {
        const result = dragPointWithGuides({
          point,
          others: pointGuideBoxes,
          tolerance: screenPxToWorld(SMART_GUIDE_SCREEN_PX, camera.scale),
          mode: guideModeForDrag({ free: isFreeMoveModifier(event), altKey: event.altKey, gridBySetting: useMapStore.getState().snapTargets[gridTarget] }),
        })
        // Ponto não mede vão (fatia 3 é do arrasto de corpo): só a guia.
        showGuides({ guides: result.guides, gaps: [] })
        return result.point
      }

      /** O menor traço, em px de mundo, que o grude de ângulo aceita (`GRUDA_COMPRIMENTO_MINIMO_TELA_PX` pelo zoom de agora). */
      const comprimentoMinimoDoGrude = (): number => screenPxToWorld(GRUDA_COMPRIMENTO_MINIMO_TELA_PX, camera.scale)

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
        const exatas = dragPointWithGuides({ point: grude.ponto, others: candidatas, tolerance: screenPxToWorld(SMART_GUIDE_SCREEN_PX, camera.scale), mode: 'gridExact' })
        return { point: grude.ponto, guides: exatas.guides }
      }

      /** Um passo do arrasto de ponta ou de vértice: grade (já em `point`), guia e, por último, o grude de ângulo nas âncoras do gesto. */
      const pontaComGuiaEGrude = (point: Point, event: GuideKeys): Point => {
        const guiado = dragPointWithGuides({
          point,
          others: pointGuideBoxes,
          tolerance: screenPxToWorld(SMART_GUIDE_SCREEN_PX, camera.scale),
          mode: guideModeForDrag({ free: isFreeMoveModifier(event), altKey: event.altKey, gridBySetting: useMapStore.getState().snapTargets.wall }),
        })
        const final = pontoComGrude(guiado, pointDragAnchors, pointGuideBoxes, event)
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
          tracosRetosGraphics,
          tracos.filter(([de, ate]) => Math.hypot(ate.x - de.x, ate.y - de.y) >= minimo && segmentoReto(de, ate)),
          camera.scale,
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
        angleIndicatorRenderer.show(angleIndicatorContainer, ancoras[0], ponta, rotulo, computeViewport())
      }

      /** O rótulo do traço e o verde saem juntos: os dois vivem só enquanto o botão está apertado. */
      const esconderPontaPuxada = (): void => {
        angleIndicatorRenderer.hide()
        tracosRetosGraphics.clear()
      }

      /**
       * Fim do arrasto de ponta de parede ou de vértice de sala, no pointerup e
       * no pointerupoutside (o mouse pode sair do canvas no meio do gesto): os
       * passos `...Live` do meio viram UM Ctrl+Z. Sem snapshot quando o gesto
       * começou criando o vértice — o `insertRegionPoint` já é o passo. Não
       * olha o `mode`: o snapshot só existe entre o pointerdown e este fim, e
       * mudança `...Live` sem passo de desfazer é pior que um passo a mais
       * (`commitDragHistory` não grava nada quando o mapa não mudou).
       */
      const fecharArrastoDePonta = (): void => {
        if (pointDragSnapshot !== null) useMapStore.getState().commitDragHistory(pointDragSnapshot)
        pointDragSnapshot = null
        pointDragAnchors = []
      }

      /**
       * Um passo do arrasto da ficha até `worldPoint` (o ponteiro). Vem do
       * pointermove e também do teclado: apertar ou soltar o Ctrl com o
       * ponteiro parado refaz o passo na hora, com as teclas novas.
       *
       * ATRAVESSAR (pedido do mestre de 10/11/2026: "passar ele por parede ao
       * apertar Ctrl"): o Ctrl já era a tecla do movimento LIVRE de todo
       * arrasto — solta a guia de alinhamento (`isFreeMoveModifier`). Na ficha
       * ele também solta a parede, a porta e o barranco (`moveTokenLive`), e a
       * grade continua sendo do Alt. Vale com o Ctrl apertado no meio do
       * arrasto e também antes de pegar a ficha: em cima de ficha NÃO
       * selecionada o aperto abre o laço, e passada a folga o gesto vira o
       * arrasto dela (`pegarFichaDoApertoComCtrl`); no vazio e em cima de
       * outra peça o laço segue. Este canvas é só do mestre: o jogador anda
       * pela tela dele e o host confere o pedido.
       */
      const passoDoArrastoDaFicha = (tokenId: string, worldPoint: Point, teclas: GuideKeys): void => {
        const { map } = useMapStore.getState()
        // O tamanho da ficha arrastada decide ONDE ela assenta: a de lado
        // par gruda na linha da grade, a de lado ímpar no centro da célula.
        const cells = tokenSizeInSquares(map.tokens.find((token) => token.id === tokenId))
        // Ficha alinha pelo CENTRO com o centro das outras fichas (pedido 3, fatia 2).
        const pegado = { x: worldPoint.x + tokenDragPegada.x, y: worldPoint.y + tokenDragPegada.y }
        const destino = pointWithGuides(applySnap(pegado, map.grid, 'token', teclas.altKey, cells), 'token', teclas)
        const atravessando = isFreeMoveModifier(teclas)
        // L7 (MUR): na batalha, a Muralha de pé da cena aberta segura a ficha como a parede (só na grade quadrada,
        // onde ela é desenhada: `zonasNoMapa` abaixo); o Ctrl passa por cima, como em toda parede.
        const muralha = map.gridShape === 'hex' ? undefined : casasDaMuralha(useBatalhaStore.getState().cenas[useAdventureStore.getState().activeSceneId ?? map.id]?.turnos.zonas)
        useMapStore.getState().moveTokenLive(tokenId, destino.x, destino.y, atravessando, muralha)
        // A ficha andou de fato (saiu da célula de origem): sai da mesa. Depois
        // do moveTokenLive, que já desenhou o wrapper — o clone do Alt+arrastar
        // inclusive — no lugar novo.
        if (!tokenDragLifted && tokenDragOrigin && (destino.x !== tokenDragOrigin.x || destino.y !== tokenDragOrigin.y)) {
          tokenDragLifted = true
          tokensRenderer.levantar(tokenId)
        }
        // Quantos quadrados a ficha já andou, enquanto o botão está apertado.
        // A conta é a da ferramenta Medir (`measureCells`, via
        // `rotuloDeQuadradosAndados`) e o desenho é o desenhista dela, com o
        // modo de medição da própria mesa — duas réguas divergentes seriam
        // pior que nenhuma. `tokenDragOrigin` é a posição de ANTES do gesto.
        // Com o Ctrl, o mesmo rótulo diz "atravessando" (`rotuloDoArrastoDaFicha`).
        if (tokenDragOrigin) {
          const rotulo = rotuloDoArrastoDaFicha(
            rotuloDeQuadradosAndados(tokenDragOrigin, destino, map.grid, map.gridShape, map.measurementMode),
            atravessando,
          )
          // Sem mexer em Graphics/Text quando nada mudou: entre dois centros
          // de célula cabem dezenas de pointermove idênticos, e este é o
          // gesto mais usado do app.
          const assinatura = rotulo === null ? null : `${rotulo}@${destino.x},${destino.y}`
          if (assinatura !== tokenDragLastShown) {
            if (rotulo === null) {
              tokenDragDistanceRenderer.hide()
            } else {
              // Logo acima do disco, nunca por dentro dele: o raio sai de
              // `tokenRadiusOf` (lib/doorReach.ts), a mesma conta que o
              // desenho e o hit-test usam, então ficha grande não engole o
              // número. O nome da peça é desenhado ABAIXO do disco, então
              // acima está livre.
              const arrastada = map.tokens.find((t) => t.id === tokenId)
              const raio = arrastada ? tokenRadiusOf(arrastada, map.grid) : map.grid / 2
              const nasceu = tokenDragDistanceRenderer.show(angleIndicatorContainer, tokenDragOrigin, destino, rotulo, {
                x: destino.x,
                y: destino.y - raio - FOLGA_DO_ROTULO_DE_QUADRADOS,
              })
              // O rótulo é de mundo e nasce na resolução do renderer: ajusta
              // ao zoom uma vez (o zoom seguinte o mantém, ele fica guardado).
              if (nasceu) syncTextResolution()
            }
            tokenDragLastShown = assinatura
          }
        }
      }

      /**
       * O Ctrl (ou o Cmd) mudou no meio do arrasto da ficha, sem o ponteiro
       * andar: refaz o passo onde o ponteiro está, para o atravessar ligar ou
       * desligar na hora. Fora do arrasto, ou com a cópia do Alt ainda armada
       * (a ficha nem começou a andar), não faz nada.
       */
      const refazerPassoDaFichaPeloTeclado = (event: KeyboardEvent): void => {
        if (event.key !== 'Control' && event.key !== 'Meta') return
        if (mode !== 'dragging-token' || draggingTokenId === null || pendingAltClone !== null || laserPointer === null) return
        passoDoArrastoDaFicha(draggingTokenId, laserPointer, event)
      }

      /**
       * O aperto com Ctrl em cima da ficha passou da folga: o laço aberto sai
       * de cena e o gesto vira o arrasto da ficha, como o do clique comum —
       * ela fica selecionada sozinha, o snapshot de antes fecha o arrasto num
       * Ctrl+Z só. Sem cópia do Alt aqui: com o Ctrl o gesto é de passar, não
       * de duplicar. `false` se a ficha sumiu no meio (o laço segue).
       */
      const pegarFichaDoApertoComCtrl = (aperto: { tokenId: string; pegouEm: Point }): boolean => {
        const { map, setSelection } = useMapStore.getState()
        const token = map.tokens.find((t) => t.id === aperto.tokenId)
        if (token === undefined) return false
        areaMarqueeStart = null
        areaMarqueeClickItem = null
        areaMarqueeGraphics.clear()
        marqueeHint.hide()
        setSelection(selectionOfItem({ kind: 'token', id: token.id }))
        mode = 'dragging-token'
        tokenDragSnapshot = map
        tokenDragOrigin = { x: token.x, y: token.y }
        tokenDragPegada = pinosDaCena(map).has(token.id) ? { x: token.x - aperto.pegouEm.x, y: token.y - aperto.pegouEm.y } : { x: 0, y: 0 }
        tokenDragLastShown = null
        tokenDragLifted = false
        draggingTokenId = token.id
        segurarNoArrasto([{ kind: 'token', id: token.id }])
        startTokenGuides(token.id)
        updateCursor()
        return true
      }

      /**
       * Começa o arrasto de uma alça de ponto-chave (traço do Pincel, polígono).
       * `snapshot` é o mapa de antes do gesto, ou `null` quando o gesto começou
       * criando o ponto pela bolinha vazada (a criação já foi o passo de
       * desfazer). A base do arrasto é o mapa da store AGORA — depois da criação.
       */
      const startKeyPointDrag = (drawing: DesenhoPorPontos, chave: number, alca: Point, pegouEm: Point, snapshot: MapData | null): void => {
        mode = 'dragging-drawing-key-point'
        draggingKeyPointDrawingId = drawing.id
        draggingKeyPointIndex = chave
        keyPointDragBase = useMapStore.getState().map
        keyPointDragSnapshot = snapshot
        keyPointGrabOffset = { x: alca.x - pegouEm.x, y: alca.y - pegouEm.y }
        keyPointDragSnaps = drawing.kind === 'polygon'
        if (keyPointDragSnaps) pointGuideBoxes = startPointGuides({ drawings: [drawing.id] }, 'wall-ends')
      }

      /** Ímã de vértice em px de TELA, pelo zoom de agora (`VERTEX_MAGNET_SCREEN_PX`). */
      const vertexMagnetTolerance = (): number => screenPxToWorld(VERTEX_MAGNET_SCREEN_PX, camera.scale)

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
        const search: GuideBoxesOptions = { ...guideReach(), exclude: EMPTY_AREA_SELECTION }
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
          : dragPointWithGuides({ point, others: boxes, tolerance: screenPxToWorld(SMART_GUIDE_SCREEN_PX, camera.scale), mode: draftGuideMode(event, 'wall') })
        draftGuide = { boxes, endBoxes: options.endAlignsWithStart ? [...boxes, pointBox(start.point)] : boxes, startGuides: start.guides }
        return start.point
      }

      /**
       * Começo de Parede, Linha e Escada: o ímã de vértice primeiro (a ponta de
       * outra parede é o ponto exato, sem grade por cima), senão a grade e a
       * guia. A ponta puxada alinha também com o começo: o traço deitado ou em pé.
       */
      const startStrokeDraft = (worldPoint: Point, event: GuideKeys): Point => {
        const { map } = useMapStore.getState()
        const magnet = findNearestExistingVertex(doPisoEmEdicao(map), worldPoint, vertexMagnetTolerance())
        const point = magnet ?? applySnap(worldPoint, map.grid, 'wall', event.altKey)
        return startDraftGuides(point, event, { fromMagnet: magnet !== null, endAlignsWithStart: true })
      }

      /**
       * Começo de forma: o canto de Sala e Retângulo, o centro de Elipse,
       * Círculo e das salas de raio. `endAlignsWithStart` só nas de raio (o raio
       * na reta do centro deixa a sala em pé); nas de canto, o canto oposto
       * alinhado com o primeiro daria uma forma de largura zero.
       */
      const startShapeDraft = (worldPoint: Point, event: GuideKeys, endAlignsWithStart: boolean): Point =>
        startDraftGuides(applySnap(worldPoint, useMapStore.getState().map.grid, 'wall', event.altKey), event, { fromMagnet: false, endAlignsWithStart })

      /**
       * O ponto puxado nas candidatas do desenho: guia, grade exata ou nada
       * (`draftGuideMode`). `point` já vem com a grade do gesto, e `gridTarget`
       * diz qual grade ela é — `null` quando o ponto não passou por grade.
       */
      const draftPointWithGuides = (point: Point, gridTarget: 'wall' | null, event: GuideKeys): DraftEnd => {
        // Sem desenho começado não há candidata: o ponto fica onde a grade o pôs.
        const others = draftGuide === null ? [] : draftGuide.endBoxes
        const result = dragPointWithGuides({
          point,
          others,
          tolerance: screenPxToWorld(SMART_GUIDE_SCREEN_PX, camera.scale),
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
        const magnet = findNearestExistingVertex(doPisoEmEdicao(map), worldPoint, vertexMagnetTolerance())
        if (magnet) return { end: magnet, guides: [] }
        const guided = draftPointWithGuides(applySnap(worldPoint, map.grid, 'wall', event.altKey), 'wall', event)
        const final = pontoComGrude({ point: guided.end, guides: guided.guides }, [start], draftGuide === null ? [] : draftGuide.endBoxes, event)
        return { end: final.point, guides: final.guides }
      }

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
        if (draftGuideMode(event, 'wall') === 'free' || draftGuide === null) return { end, guides: [] }
        // 'gridExact': só a guia do alinhamento que já é exato, sem mover o canto.
        const exact = dragPointWithGuides({ point: end, others: draftGuide.endBoxes, tolerance: screenPxToWorld(SMART_GUIDE_SCREEN_PX, camera.scale), mode: 'gridExact' })
        return { end, guides: exact.guides }
      }

      /**
       * As guias do desenho na tela: as do ponto de partida (que passou pela
       * grade de parede), fixas, e as do ponto puxado. Com o Ctrl (guia solta)
       * nenhuma aparece, nem a do começo.
       */
      const showDraftGuides = (endGuides: readonly SmartGuide[], event: GuideKeys): void => {
        const startGuides = draftGuide === null || draftGuideMode(event, 'wall') === 'free' ? [] : draftGuide.startGuides
        showGuides({ guides: [...startGuides, ...endGuides], gaps: [] })
      }

      /**
       * Os 3 caminhos de Sala (retângulo, circular, polígono) passam por aqui:
       * sala desenhada dentro de outra vira sub-sala (cor da mãe, sem parede
       * duplicada, desenhada por cima) — `lib/roomNesting.ts`. Com "Criar sala
       * dentro" armado e a sala fora da mãe, avisa e cria sala normal.
       */
      const addRoomWithNesting = (draft: { region: Region; walls: Wall[] }) => {
        const store = useMapStore.getState()
        // Só as salas do piso em edição acolhem a sala nova: a do térreo, logo abaixo, não vira mãe da do 1º piso.
        const doPiso = doPisoEmEdicao(store.map)
        const placed = placeNewRoom(doPiso.regions, doPiso.walls, draft, store.pendingParentRoomId)
        store.addRoom(placed.region, placed.walls)
        store.setPendingParentRoom(null)
        if (placed.missedParent) {
          const name = placed.missedParent.room?.name.trim() ?? ''
          useToastStore.getState().push('info', name === '' ? 'A sala ficou fora da sala' : `A sala ficou fora de ${name}`)
        }
      }

      /**
       * `findSelectableAt` (lib/selectionHitTest.ts) já filtra por CAMADA
       * OCULTA (`map.hiddenLayers`, o toggle do LayersPanel) — mas não pelo
       * campo `hidden` POR ITEM (Token/Prop, F3, agente C4, outro eixo:
       * "oculto no editor" sem estar numa camada escondida) nem por CAMADA
       * TRAVADA (`map.lockedLayers`, Onda 4, Frente D — CONTRATO: "item numa
       * camada travada continua VISÍVEL mas não pode ser selecionado nem
       * movido"). `lib/selectionHitTest.ts` é de outro agente (fora da minha
       * lista de escrita) — filtrar ANTES de entrar nele, em vez de editá-lo,
       * mantém a mudança inteira dentro deste arquivo. Os 7 `kind` passam
       * pelo mesmo `podeMexer` (`lib/camadas/consulta.ts`) que
       * `lib/areaSelection.ts` usa pro marquee — mesma regra, dois caminhos.
       */
      // UM PONTO SÓ (fase 3, fatia 5): a camada de cada item e o cadeado vêm de
      // `contextoDeCamadas` — a camada escolhida do item conta, e no mapa v2
      // Desenhos e Chão deixam de seguir Anotações e Salas. `podeMexer` = item
      // não travado E camada dele destravada (desenho não tem `locked`).
      const interagiveis = (map: MapData): MapData => {
        const camadas = contextoDeCamadas(map)
        return {
          ...map,
          walls: map.walls.filter((wall) => camadas.podeMexer('parede', wall)),
          lights: map.lights.filter((light) => camadas.podeMexer('luz', light)),
          regions: map.regions.filter((region) => camadas.podeMexer('regiao', region)),
          stairs: map.stairs.filter((stair) => camadas.podeMexer('escada', stair)),
          drawings: map.drawings.filter((drawing) => camadas.podeMexer('desenho', drawing)),
          tokens: map.tokens.filter((token) => !isHidden(token) && camadas.podeMexer('ficha', token)),
          props: map.props.filter((prop) => !isHidden(prop) && camadas.podeMexer('objeto', prop)),
        }
      }
      /** O mesmo filtro, só no piso em edição: o que está em outro piso não se vê e não se pega. */
      const hitTestMap = (map: MapData): MapData => interagiveis(doPisoEmEdicao(map))

      /**
       * Clique de seleção: igual a `hitTestMap`, mas token TRAVADO e token
       * OCULTO NO EDITOR continuam clicáveis — é o único jeito de chegar aos
       * toggles do painel para destravar ou mostrar. Travado não se move (o
       * arrasto abaixo já checa `canInteract`); oculto aparece como fantasma
       * (`tokensRenderer.ts`). Só a camada travada tira o token do clique.
       * Objeto oculto no editor também fica clicável (fantasma em drawProps.ts),
       * e objeto TRAVADO também (bug de 15/11/2026: a geladeira travada saía
       * do clique, o clique pegava a sala de baixo e não sobrava caminho para
       * o cadeado). Travado abre a ficha mas não se move: arrasto, alças e
       * giro já checam `canInteract`. Só a camada travada tira o objeto.
       */
      /**
       * Pino sob o ponto do mundo, respeitando camada oculta e o "oculto no
       * editor" do próprio pino. Camada TRAVADA não tira o pino daqui: o
       * pino travado é barreira (`gestoNoPino` em `abrirETalvezArrastarPino`),
       * senão o clique atravessava e pegava a sala de baixo. A folga é em px
       * de TELA dividida pelo zoom: longe o pino fica pequeno, mas o alvo do
       * dedo não encolhe junto. Mesma ideia do `DOOR_TAP_TOLERANCE_PX` do
       * lado do jogador.
       */
      /** O selo de desafio sob o clique, com o mesmo alvo do pino (`findPinAt`). */
      const seloAt = (map: MapData, point: Point): Pin | null => {
        const selos = visiblePins(selosDoPiso(map), map).filter((pin) => !pin.hidden)
        return findPinAt(selos, point, pinTapTolerance(PIN_TAP_TOLERANCE_PX, camera.scale), pinSizeScale(camera.scale), pinSizeFloor(camera.scale))
      }

      /** DOCUMENTOS: o papel no chão sob o clique, entre os que o canvas desenha agora (o piso em edição, o pego também). */
      const papelAt = (map: MapData, point: Point) => {
        const desenhados = papeisDoMestre(map, papeisDaBiblioteca(useDocumentosStore.getState().documentos), useMapStore.getState().pisoAtivo, null)
        const tocado = papelNoPonto(desenhados, point, raioDoToqueNoPapel(map.grid))
        return tocado === null ? undefined : documentosDoMapa(map).find((papel) => papel.id === tocado.id)
      }

      /**
       * DESAFIOS: o clique do "Marcar no mapa" (um ponto) ou do "Escolher no
       * mapa" (um objeto) da página Jogos. Sem marcação em curso, `false`: o
       * gesto segue o de sempre. No modo objeto, clicar fora de um objeto não
       * marca nada e o modo continua (o Esc da página cancela).
       */
      const marcarDesafioNoClique = (map: MapData, ponto: Point): boolean => {
        const marcando = useDesafiosStore.getState().marcando
        if (marcando === null) return false
        const { pisoAtivo, updateDesafio } = useMapStore.getState()
        // O ponto 2 ou 3 da cooperação: o lugar vai para `outrosLugares`, e o do desafio fica.
        const outro = marcando.ponto
        const desafio = outro === undefined ? undefined : desafiosDo(map).find((d) => d.id === marcando.id)
        const marcarLugar = (lugar: LugarDoDesafio, piso: number | undefined) => {
          if (outro === undefined) updateDesafio(marcando.id, { lugar, piso })
          else if (desafio !== undefined) updateDesafio(marcando.id, patchDoOutroLugar(desafio, outro, piso === undefined ? { lugar } : { lugar, piso }))
        }
        if (marcando.modo === 'ponto') {
          marcarLugar({ tipo: 'ponto', x: Math.round(ponto.x), y: Math.round(ponto.y) }, pisoAtivo === 0 ? undefined : pisoAtivo)
        } else {
          const prop = findPropAt(doPisoEmEdicao(map).props, ponto, map)
          // Fora de um objeto: o modo continua, e a ficha diz por que nada marcou (B25 das NOTAS do editor).
          if (prop === null) {
            useDesafiosStore.getState().avisarCliqueForaDoObjeto()
            return true
          }
          // O piso do ponto de antes sai: o selo segue o objeto (e o piso dele, `pontoDoDesafio`). B30.
          marcarLugar({ tipo: 'objeto', propId: prop.id }, undefined)
        }
        useDesafiosStore.getState().pararDeMarcar()
        return true
      }

      /**
       * DOCUMENTOS: o "Marcar no mapa" da página Documentos (o papel novo, ou o
       * "Mudar de lugar" de um que já está no chão). Mesmas regras do desafio:
       * sem marcação, `false`; no modo objeto, clicar fora de um objeto não marca
       * e o modo continua (o Esc da página cancela).
       */
      const marcarPapelNoClique = (map: MapData, ponto: Point): boolean => {
        const marcando = useDocumentosDoMestreStore.getState().marcando
        if (marcando === null) return false
        const { pisoAtivo, addPapelNoMapa, mudarPapelNoMapa } = useMapStore.getState()
        let lugar: LugarDoDocumento
        if (marcando.modo === 'ponto') {
          lugar = { tipo: 'ponto', x: Math.round(ponto.x), y: Math.round(ponto.y) }
        } else {
          const prop = findPropAt(doPisoEmEdicao(map).props, ponto, map)
          if (prop === null) return true
          lugar = { tipo: 'objeto', propId: prop.id }
        }
        const { papelId } = marcando
        if (papelId === null) addPapelNoMapa(novoPapelNoMapa(novoIdDoPapel(), marcando.docId, lugar, pisoAtivo))
        else mudarPapelNoMapa(papelId, (papel) => papelNoLugar(papel, lugar, pisoAtivo))
        useDocumentosDoMestreStore.getState().pararDeMarcar()
        return true
      }

      const pinAt = (map: MapData, point: Point) => {
        // Com o mapa (não só `hiddenLayers`): o olho do mestre na camada do PINO, a escolhida ou Anotações.
        const clickable = visiblePins(doPisoEmEdicao(map).pins, map).filter((pin) => !pin.hidden)
        // O alvo é o pino como aparece: crescido no zoom afastado, com a folga limitada ao tamanho dele.
        return findPinAt(clickable, point, pinTapTolerance(PIN_TAP_TOLERANCE_PX, camera.scale), pinSizeScale(camera.scale), pinSizeFloor(camera.scale))
      }

      /**
       * Abre o pino no painel e, se ele não estiver travado, começa o arrasto
       * que o leva para outro lugar (pedido do usuário em 18/09/2026: "poder
       * mover ele depois de colocado").
       *
       * Seleciona SEMPRE, mesmo travado — é como a pessoa alcança o
       * interruptor "Travado" do painel para destravar; só o MODO de arrasto é
       * condicionado a `canInteract`, exatamente como o Token faz mais abaixo.
       * Pino travado fica com `mode` parado em 'idle' e nenhum branch de
       * pointermove reage: ele não se move, mas continua clicável.
       *
       * Camada travada é outra coisa: nada abre, nada se move, o gesto para
       * aqui com o aviso de qual camada segurou. Devolve `false` nesse caso.
       */
      const abrirETalvezArrastarPino = (map: MapData, pin: Pin, worldPoint: Point): boolean => {
        const gesto = gestoNoPino(map, pin)
        if (gesto.tipo === 'barrado') {
          mode = 'idle'
          avisarCamadaTravada(gesto.camada)
          return false
        }
        useMapStore.getState().setSelectedPin(pin.id)
        if (gesto.tipo === 'abrir') {
          mode = 'idle'
          return true
        }
        mode = 'dragging-pin'
        // Snapshot de ANTES do gesto: fecha o arrasto inteiro (dezenas de
        // pointermove via `movePinLive`, que não empurra histórico) num
        // Ctrl+Z só no pointerup/pointerupoutside.
        pinDragSnapshot = map
        draggingPinId = pin.id
        pinDragOffset = { x: pin.x - worldPoint.x, y: pin.y - worldPoint.y }
        return true
      }

      /**
       * FASE 4: o item do Terreno que o clique no "vazio" do Selecionar pega —
       * a zona oculta (só com Shift: sem ele, a zona já abriu no painel), o
       * risco do Barranco ou a água. Camada travada não entrega nada (o laço
       * segue, como no vazio).
       */
      const itemDoTerrenoNoClique = (map: MapData, worldPoint: Point, comShift: boolean): SelectionItem | null => {
        const doPiso = doPisoEmEdicao(map)
        if (comShift) {
          const zona = findConcealZoneForSelect(doPiso, worldPoint, pinosNoToque(map))
          if (zona !== null) return { kind: 'zone', id: zona.id }
        }
        const achado = terrenoNoPonto(doPiso, useMapStore.getState().pisoAtivo, worldPoint, true)
        if (achado === null || achado.travada !== null || achado.acerto.kind === 'carimbo') return null
        return achado.acerto
      }

      const clickSelectMap = (inteiro: MapData): MapData => clickSelectDoPiso(doPisoEmEdicao(inteiro))
      const clickSelectDoPiso = (map: MapData): MapData => {
        const camadas = contextoDeCamadas(map)
        return {
          ...interagiveis(map),
          tokens: map.tokens.filter((token) => !camadas.travada(camadas.camadaDe('ficha', token))),
          props: map.props.filter((prop) => !camadas.travada(camadas.camadaDe('objeto', prop))),
          // Região/Sala TRAVADA continua clicável, pelo mesmo motivo do token
          // travado acima — e por um que só aparece aqui: Região é o kind mais
          // EMBAIXO da cadeia de prioridade (selectionHitTest.ts), então tirá-la
          // do array não deixa o clique sem alvo, deixa o clique pegar o que
          // está por baixo. Pedido de 18/09/2026: o mestre tinha uma Sala-ilha
          // sobre o chão-mar; clicar na ilha travada selecionava o mar e o
          // arrasto levava o MAR junto, sem caminho de volta pra destravar.
          // Continua não se movendo — quem cobra isso é `canInteract` em cada
          // branch de arrasto/edição de vértice abaixo.
          regions: map.regions.filter((region) => !camadas.travada(camadas.camadaDe('regiao', region))),
          // Desenho TRAVADO (caça 12/11, E2) também: o gramado travado segue clicável para chegar
          // ao interruptor, e o clique nele não pega o que está por baixo. Quem segura o arrasto é
          // `canInteract` no ramo do desenho; a borracha usa `hitTestMap`, que o tira.
          drawings: map.drawings.filter((drawing) => !camadas.travada(camadas.camadaDe('desenho', drawing))),
        }
      }

      /**
       * Agrupar objetos (Ctrl+G): o que um clique em `item` seleciona — o grupo
       * inteiro ou só ele. Membro alcançável é o que o Ctrl+A pegaria (camada
       * visível e destravada, item não travado, token não oculto): membro
       * apagado ou travado fica onde está, como fica no laço. Sem grupo no
       * mapa, nem varre o mapa.
       */
      const selectionOnClick = (map: MapData, item: SelectionItem): SelectionSet => {
        const groups = useMapStore.getState().itemGroups[map.id] ?? NO_GROUPS
        if (groups.length === 0) return selectionOfItem(item)
        const reachable = selectionFromAreaSelection(selectEntitiesInArea(hitTestMap(map), SELECT_ALL_RECT, undefined, useMapStore.getState().pisoAtivo))
        return expandToGroup(groups, item, (member) => selectionHas(reachable, member))
      }

      /**
       * "O círculo da borracha encostou no CONTORNO desta Região/Sala?" — as
       * `n` arestas de `region.points`, cada uma testada como o segmento que
       * é. Diferente de `eraseDecisionForRegion` (lib/eraseGeometry.ts), que
       * responde `remove` também com o círculo inteiramente DENTRO do
       * polígono; ver a docstring de `eraseAt` logo abaixo para o porquê de a
       * borracha "Só uma parte" precisar da leitura estrita.
       *
       * Reusa `eraseDecisionForWall` com uma parede-sonda em vez de repetir a
       * conta círculo↔segmento aqui: é a MESMA tolerância que o ramo `wall` do
       * `eraseAt` usa duas linhas adiante, e manter uma implementação só evita
       * que borda de Sala e parede de Sala passem a responder diferente. Os
       * campos da sonda fora da geometria (`id`, `blocksLight`, `blocksMove`,
       * `door`) não são lidos por `eraseDecisionForWall` — ela só olha
       * `x1,y1,x2,y2` — e a sonda nunca entra no `map`.
       *
       * Região com menos de 3 pontos (não deveria existir; defensivo, igual ao
       * guard de `eraseDecisionForRegion`) não tem contorno fechado: nunca some
       * por toque.
       */
      const circleTouchesRegionOutline = (region: Region, center: Point, radius: number): boolean => {
        const n = region.points.length
        if (n < 3) return false
        return region.points.some((from, index) => {
          const to = region.points[(index + 1) % n]
          const probe: Wall = {
            id: 'erase-outline-probe',
            x1: from.x,
            y1: from.y,
            x2: to.x,
            y2: to.y,
            blocksLight: false,
            blocksMove: false,
            door: null,
          }
          return eraseDecisionForWall(probe, center, radius) === 'remove'
        })
      }

      /**
       * Hit-test da borracha: reaproveita a mesma cadeia de prioridade da
       * ferramenta "Selecionar" (token > prop > light > drawing > wall >
       * region — drawing já cobre texto/linha/círculo/curva/pincel) e decide
       * o que fazer com o que estiver mais "por cima" sob o cursor, se houver
       * algo.
       *
       * Fase 5, N1 "apagar parte ou objeto todo": `eraseMode === 'objeto'`
       * (default, comportamento IDÊNTICO ao de antes desta fase) remove a
       * entidade inteira, como sempre. `eraseMode === 'parte'` recorta
       * freehand/curve/line pelo círculo (`eraseFromDrawing`,
       * lib/eraseGeometry.ts) e, pros kinds sem recorte possível
       * (wall/region/stair/token/prop — formas fechadas/segmento único),
       * decide remove/mantém pelo mesmo círculo em vez de remover
       * incondicionalmente. Light fica de fora da tabela de decisão do
       * agente D (não documentada no contrato); cai no comportamento
       * "objeto inteiro" mesmo em modo "parte" — mais seguro que não fazer
       * nada com o clique.
       *
       * CONTORNO, NÃO INTERIOR (correção do gesto "apaguei um risco dentro do
       * saguão e a sala inteira sumiu"): `eraseDecisionForRegion` responde por
       * `circleOverlapsPolygon`, que trata "círculo CONTIDO no polígono" como
       * toque. Numa Sala isso significa que qualquer pincelada no MEIO do
       * cômodo — justamente onde estão os riscos que a borracha "Só uma parte"
       * existe para recortar — decidia `remove`, e `mapFactory.removeRegion`
       * apaga em cascata a subárvore inteira de Salas MAIS todas as paredes
       * com `regionId` nelas (mapFactory.ts:144-151) — ou seja, o cômodo, as
       * paredes dele e as portas cravadas nessas paredes, de uma vez. O menu
       * da ferramenta promete outra coisa: "formas fechadas somem só se o
       * círculo TOCAR". Tocar é encostar no contorno. `circleTouchesRegionOutline`
       * abaixo implementa exatamente essa leitura, e só ela, no modo "parte" —
       * e, para SALA (`region.room`), nem isso: ver o comentário no ramo
       * `region` do `eraseAt`. Arrastar sobre a borda continua apagando a
       * PAREDE encostada, que ganha o hit-test antes da região (wall > region
       * em `findErasableAt`); Região solta, sem parede, segue sumindo ao
       * encostar no próprio contorno. O modo "objeto" (default) não muda em
       * nada — lá o clique é deliberado e removedor por definição.
       *
       * `findErasableAt`, não `findSelectableAt`: no clique a parede passou na
       * frente do desenho (pedido de 08/10/2026), mas a borracha segue achando
       * o desenho primeiro — passar a borracha na tinta rente à parede tem de
       * tirar a tinta, não a parede.
       */
      const eraseAt = (point: Point) => {
        const { map, eraseMode, pisoAtivo } = useMapStore.getState()
        // Camada travada é BARREIRA, como no clique de seleção: `hitTestMap`
        // tira o item travado da lista e a borracha seguiria até o item de
        // baixo, apagando-o sem aviso. Quem está por cima no mapa CRU decide.
        const travada = camadaTravadaNaBorrachaNoPiso(map, pisoAtivo, point, pinosNoToque(map))
        if (travada !== null) {
          avisarCamadaTravada(travada)
          return
        }
        const hit = findErasableAt(hitTestMap(map), point, pinosNoToque(map))
        // FASE 4 — A BORRACHA GERAL NO TERRENO: o carimbo e o risco do Barranco
        // estão por cima da sala na tela, então ganham dela; a água (área
        // grande, por baixo) só onde não há sala nem nada apagável. Camada
        // travada é barreira, como no resto. No modo "Só uma parte" só o
        // carimbo sai (pequeno, inteiro): a água e o risco esperam o modo
        // "Objeto inteiro", ou a borracha da ferramenta deles.
        if (hit === null || hit.kind === 'region') {
          const terreno = terrenoNoPonto(doPisoEmEdicao(map), pisoAtivo, point, hit === null)
          if (terreno !== null && terreno.travada !== null) {
            avisarCamadaTravada(terreno.travada)
            return
          }
          if (terreno !== null && (eraseMode !== 'parte' || terreno.acerto.kind === 'carimbo')) {
            useMapStore.getState().apagarItemDoTerreno(terreno.acerto)
            return
          }
        }
        if (!hit) {
          // Nada apagável aqui, mas pode haver CHÃO: `findErasableAt` nunca
          // devolve peça de chão, que só vira alvo por `floorHitAt`. A
          // borracha não apaga chão por decisão (22/09/2026) — só que calar
          // fazia a pessoa achar que errou o alvo. Vale nos dois modos: nenhum
          // deles alcança chão.
          if (floorHitAt(map, point)) passadaDaBorracha.avisarQueNaoApagaChao()
          return
        }

        if (eraseMode === 'parte') {
          const radius = map.grid * ERASE_PART_RADIUS_RATIO
          if (hit.kind === 'drawing') {
            useMapStore.getState().erasePartOfDrawing(hit.id, point, radius)
            return
          }
          if (hit.kind === 'wall') {
            const wall = map.walls.find((w) => w.id === hit.id)
            if (wall && eraseDecisionForWall(wall, point, radius) === 'remove') useMapStore.getState().removeWall(hit.id)
            return
          }
          if (hit.kind === 'region') {
            const region = map.regions.find((r) => r.id === hit.id)
            // SALA NUNCA MORRE AQUI (`region.room`): apagar uma Sala é apagar o
            // chão, as paredes dela, as portas cravadas nessas paredes e a
            // subárvore de sub-salas (`mapFactory.removeRegion`) — o oposto de
            // "só uma parte", em qualquer leitura. Passada de borracha que
            // encosta na borda continua apagando a PAREDE encostada (o ramo
            // `wall` acima ganha o hit-test antes deste), que é de fato uma
            // parte da sala; o cômodo inteiro sai pelo modo "Objeto inteiro" ou
            // por selecionar e apagar, onde o gesto é deliberado. Região SOLTA
            // (sem `room`) segue a regra de forma fechada prometida no menu:
            // some ao tocar o contorno.
            if (region && !region.room && circleTouchesRegionOutline(region, point, radius)) {
              useMapStore.getState().removeRegion(hit.id)
            }
            return
          }
          if (hit.kind === 'stair') {
            const stair = map.stairs.find((s) => s.id === hit.id)
            if (stair && eraseDecisionForStair(stair, point, radius) === 'remove') useMapStore.getState().removeStair(hit.id)
            return
          }
          if (hit.kind === 'token') {
            const token = map.tokens.find((t) => t.id === hit.id)
            if (token && eraseDecisionForToken(token, point, radius) === 'remove') useMapStore.getState().removeToken(hit.id)
            return
          }
          if (hit.kind === 'prop') {
            const prop = map.props.find((p) => p.id === hit.id)
            if (prop && eraseDecisionForProp(prop, point, radius) === 'remove') useMapStore.getState().removeProp(hit.id)
            return
          }
          // Sobrou `light` — sem função de decisão dedicada, ver docstring
          // acima. O `if` explícito (em vez de cair direto no removeLight) é
          // para que um `kind` novo em `SelectionKind`, ou um `floor` vindo de
          // `findSelectableAt`, não seja apagado como se fosse uma luz: id de
          // outra entidade passado para `removeLight` apagaria a coisa errada
          // em silêncio. Kind desconhecido não apaga nada.
          if (hit.kind === 'light') useMapStore.getState().removeLight(hit.id)
          return
        }

        // Sem `floor` na tabela: `findSelectableAt` nunca devolve chão, então a
        // entrada `removeFloorPiece` que existia aqui nunca rodava — e se um
        // dia rodasse, contradiria a decisão de a borracha não apagar chão. O
        // `if` abaixo mantém a tabela exaustiva no tipo sem fingir que o caso
        // existe; chão é respondido pelo aviso no topo desta função.
        // Sem o Terreno também: a cadeia da borracha (`findErasableAt`) não o
        // acha — o carimbo, a água e o risco saem pelo ramo do Terreno, acima.
        const removers: Record<Exclude<SelectionKind, 'floor' | TipoDoTerrenoNaBorracha>, (id: string) => void> = {
          token: useMapStore.getState().removeToken,
          wall: useMapStore.getState().removeWall,
          light: useMapStore.getState().removeLight,
          region: useMapStore.getState().removeRegion,
          stair: useMapStore.getState().removeStair,
          prop: useMapStore.getState().removeProp,
          drawing: useMapStore.getState().removeDrawing,
        }
        if (hit.kind === 'floor' || ehTipoDoTerrenoNaBorracha(hit.kind)) return
        removers[hit.kind](hit.id)
      }

      // BORRACHA (`passadaDaBorracha.ts`): uma passada = um Ctrl+Z; o corte no ponto é o `eraseAt` acima.
      const passadaDaBorracha = criarPassadaDaBorracha({ apagar: (ponto) => eraseAt(ponto) })

      /** Mostra o aviso de um gesto, se ele já não estiver na tela. */
      const avisarSemRepetir = (texto: string) => {
        const toasts = useToastStore.getState()
        if (!toasts.toasts.some((toast) => toast.text === texto)) toasts.push('instrucao', texto)
      }

      // PINCEL DE REVELAR e PENHASCO (`pinceisNoEditor.ts`): o traço em curso fica no gesto e só vira mapa ao soltar.
      const gestoDoPincelDeRevelar = criarGestoDoPincelDeRevelar({ rascunho: draftGraphics, avisar: avisarSemRepetir })
      const gestoDoPenhasco = criarGestoDoPenhasco({ rascunho: draftGraphics, avisar: avisarSemRepetir })

      /**
       * Anel do pincel de Texturas: o tamanho do pincel em volta do ponteiro,
       * escuro por fora e claro por dentro (lê-se na neve e na floresta). Some
       * com o balde (que não tem tamanho) e fora da ferramenta.
       */
      const desenharAnelDoPincel = (centro: Point | null) => {
        anelDoPincelGraphics.clear()
        if (centro === null) return
        const { activeTool, texturaModo, texturaTamanho, carimboLargura, carimboModo, map } = useMapStore.getState()
        // Carimbos: o anel é a largura do spray (e da borracha) — onde os objetos vão cair. No Traço os
        // objetos caem no caminho da mão, sem largura: o anel só aparece na borracha do Alt, durante o gesto.
        const apagandoNoTraco = mode === 'painting-carimbo' && gestoDoCarimbo.semSpray()
        const raio =
          activeTool === 'carimbos'
            ? carimboModo === 'traco' && !apagandoNoTraco
              ? null
              : raioDoSpray(unidadeDoRelevo(map), carimboLargura)
            : activeTool === 'texturas' && texturaModo !== 'balde'
              ? raioDoPincelDeTextura(unidadeDoRelevo(map), texturaTamanho)
              : activeTool === 'neblina'
                ? raioDoPincelDeNeblina(map, usePincelDaNeblina.getState().tamanho)
                : activeTool === 'agua'
                  ? // Água: o pincel da escolhida (Mais/Menos água, areia); sem pincel, as bolinhas, sem anel.
                    gestoDaAgua.raioDoPincel()
                  : activeTool === 'abismo'
                    ? // Abismo: o pincel que cava (e tapa com Alt); no Contornar, sem anel.
                      gestoDoAbismo.raioDoPincel()
                    : null
        if (raio === null) return
        const px = 1 / camera.scale
        anelDoPincelGraphics.circle(centro.x, centro.y, raio).stroke({ width: 3 * px, color: 0x000000, alpha: 0.4 })
        anelDoPincelGraphics.circle(centro.x, centro.y, raio).stroke({ width: 1.25 * px, color: 0xffffff, alpha: 0.85 })
      }

      // TEXTURAS (`pinceisNoEditor.ts`): a pincelada (ou o balde); o anel do pincel segue a mão.
      const gestoDaTextura = criarGestoDaTextura({
        rascunho: draftGraphics,
        avisar: avisarSemRepetir,
        ladrilhoParaPrevia: (id, importadas) => texturas.ladrilhoParaPrevia(id, importadas),
        anel: (p) => desenharAnelDoPincel(p),
      })
      // CARIMBOS (`carimboNoEditor.ts`): o clique, o spray, o traço ou a borracha; a prévia mora no renderer dos carimbos.
      const gestoDoCarimbo = criarGestoDoCarimbo({
        previa: { mostrar: (novos, apagando, importados) => carimbos.mostrarPrevia(novos, apagando, importados), limpar: () => carimbos.limparPrevia() },
        doPiso: doPisoEmEdicao,
        anel: (p) => desenharAnelDoPincel(p),
        avisar: avisarSemRepetir,
      })
      // PINCEL DE BLOCOS do Chão (`blocosNoEditor.ts`): as células do traço só viram mapa ao soltar.
      const gestoDosBlocos = criarGestoDosBlocos({ rascunho: draftGraphics })

      /**
       * Chão fica por baixo de tudo: só vira alvo de clique quando nada acima
       * dele (`findSelectableAt`) foi acertado. Camada/hidden/locked já são
       * tratados em `findFloorPieceAt`.
       */
      const floorHitAt = (map: MapData, point: Point): SelectableHit | null => {
        const pisoAtivo = useMapStore.getState().pisoAtivo
        // ABISMO: a boca é um buraco no chão; o clique nela é do abismo (`itemDoTerrenoNoClique`), não da peça de baixo.
        // Vale para o contornado e para o pintado por pincel (a ilha dele é chão: o clique nela é da peça).
        if (abismoNoPonto(abismosDoMapa(map), pisoAtivo, point) !== null) return null
        // Só o chão do piso em edição: a peça do térreo não se vê do 1º piso.
        const piece = pecaDeChaoNoPiso(map, pisoAtivo, point)
        return piece ? { kind: 'floor', id: piece.id, draggable: true } : null
      }

      const clearDrafts = () => {
        wallDraftStart = null
        regionDraftPoints = []
        regionDraftStart = null
        regionDraftRawStart = null
        freehandDraftPoints = []
        lineDraftStart = null
        circleDraftCenter = null
        rectDraftStart = null
        ellipseDraftCenter = null
        polygonDraftPoints = []
        pathDraftPoints = []
        lightDraftCenter = null
        lightDraftRawStart = null
        curveDraftPoints = []
        roomDraftStart = null
        concealDraftStart = null
        concealDraftRawStart = null
        gestoDoPincelDeRevelar.descartar()
        // Penhasco: Esc ou troca de ferramenta com o botão ainda apertado
        // encerra o GESTO, não só o rascunho. Sem isso o próximo movimento
        // recomeçava o risco e o soltar o gravava no mapa (com passo no
        // desfazer) depois de cancelado, ou já com outra ferramenta na mão.
        gestoDoPenhasco.descartar()
        if (mode === 'painting-penhasco') mode = 'idle'
        // Barranco: idem — o traço da área cancelado não vira passo, e o risco cancelado não entra.
        gestoDoBarranco.cancelar()
        if (mode === 'painting-barranco') mode = 'idle'
        // Abismo: idem — a boca cancelada não nasce; sem traço, solta o escolhido.
        gestoDoAbismo.cancelar()
        if (mode === 'painting-abismo') mode = 'idle'
        // Água: idem — o traço cancelado não vira água.
        gestoDaAgua.cancelar()
        if (mode === 'painting-agua') mode = 'idle'
        // Muro de fogo: idem — o traço cancelado não vira muro.
        gestoDoMuroDeFogo.cancelar()
        if (mode === 'painting-muro-de-fogo') mode = 'idle'
        // Texturas: idem — a pincelada cancelada não vira passo no mapa.
        gestoDaTextura.descartar()
        if (mode === 'painting-textura') mode = 'idle'
        // Neblina: idem.
        gestoDaNeblina.cancelar()
        if (mode === 'painting-neblina') mode = 'idle'
        // Carimbos: idem — o spray (ou a borracha) cancelado não vira passo no mapa.
        gestoDoCarimbo.descartar()
        if (mode === 'painting-carimbo') mode = 'idle'
        anelDoPincelGraphics.clear()
        polygonDraftCenter = null
        stairDraftStart = null
        measureDraftStart = null
        floorDraftStart = null
        corridorDraftPoints = []
        gestoDosBlocos.descartar()
        draftGraphics.clear()
        esconderPontaPuxada()
        measurementIndicatorRenderer.hide()
        tokenDragDistanceRenderer.hide()
        tokenDragOrigin = null
        tokenDragLastShown = null
        dimensionLabelRenderer.hide()
        hoverGraphics.clear()
        hoverTarget = null
        hoverGroupPoint = null
        // Rascunho cancelado (Esc, troca de ferramenta) no meio do arrasto: a
        // guia do desenho some junto, sem esperar o botão subir. Só com desenho
        // em curso: no meio de um arrasto de peça a guia é dele. O Caminho,
        // feito de cliques soltos, tem a guia própria entre um clique e outro.
        const comGuiaDeDesenho = draftGuide !== null || pathGuide !== null
        pathGuide = null
        if (comGuiaDeDesenho) endGuides()
        // Água: o rascunho limpo acima levava junto o contorno da escolhida (e as bolinhas); a ferramenta Água o põe de volta.
        gestoDaAgua.redesenhar()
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
        const snapped = applySnap(rawEnd, map.grid, 'wall', altKey)
        const end = floorShapeKind === 'polygon' ? snapped : constrainDraft(start, snapped, floorShapeKind, { shift: shiftKey, alt: altKey })
        const result = buildFloorShapeFromDrag(floorShapeKind, start, end, floorPolygonSides)
        const piece = result ? pecaNaCamada(buildFloorPiece('draft', result.shape, floorOp, result.rotation), floorCamada) : null
        const dimension: DimensionDraft =
          floorShapeKind === 'rect'
            ? { tool: 'rect', start, end }
            : floorShapeKind === 'ellipse'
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
        const points = cursor ? [...corridorDraftPoints, cursor] : corridorDraftPoints
        const shape = formaDoTraco(points)
        if (!shape) {
          drawRegionDraft(draftGraphics, corridorDraftPoints, null)
          return
        }
        // CAMINHO: a prévia é a faixa da curva, sem contorno (barata a cada movimento da mão).
        if (floorShapeKind === 'caminho' && shape.kind === 'corridor') {
          const curva = pontosDoCorredor(shape)
          draftGraphics.clear()
          draftGraphics.moveTo(curva[0].x, curva[0].y)
          for (let i = 1; i < curva.length; i += 1) draftGraphics.lineTo(curva[i].x, curva[i].y)
          draftGraphics.stroke({ width: shape.points[0].width, color: map.floorStyle.fillColor, alpha: 0.45, cap: 'round', join: 'round' })
          return
        }
        drawFloorDraft(draftGraphics, pecaNaCamada(buildFloorPiece('draft', shape, floorOp), floorCamada), map.floorStyle.fillColor)
      }

      /** A forma do traço ponto a ponto: o Caminho (curva, largura e terreno da ferramenta) ou o Corredor de sempre. */
      const formaDoTraco = (points: readonly Point[], forma: FloorShapeKind = useMapStore.getState().floorShapeKind): FloorShape | null => {
        const { map } = useMapStore.getState()
        return forma === 'caminho'
          ? buildCaminhoShape(points, useTerrenoStore.getState().larguraEmCasas * map.grid, map.grid)
          : buildCorridorShape(points, map.grid * FLOOR_CORRIDOR_WIDTH_RATIO)
      }

      /** Mão arrastando no Caminho: o ponto entra se andou o bastante desde o último. */
      const acrescentarAoCaminho = (ponto: Point) => {
        const { map } = useMapStore.getState()
        const ultimo = corridorDraftPoints[corridorDraftPoints.length - 1]
        if (ultimo !== undefined && Math.hypot(ponto.x - ultimo.x, ponto.y - ultimo.y) < PASSO_DO_TRACO_EM_CASAS * map.grid) return
        corridorDraftPoints = [...corridorDraftPoints, ponto]
        caminhoPontosNoArrasto += 1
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

        const points = normalizeDraftPolygonPoints(regionDraftPoints)

        if (points.length < 3) {
          clearDrafts()
          return
        }

        if (activeTool === 'roomFree') commitFreeRoom(tracadoDaSalaLivre(regionDraftPoints, 'sala', roomFreeRounded).pontos)
        else commitRegion(points)
        regionDraftPoints = []
        draftGraphics.clear()
        // O rótulo e o verde do lado em curso saem junto: o Enter fecha sem pointerup, que é quem os esconde.
        esconderPontaPuxada()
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
        const { pontos, fechado } = tracadoDaSalaLivre(regionDraftPoints, 'parede', roomFreeRounded)
        if (!isValidFreeWallDraft(pontos)) {
          clearDrafts()
          return
        }

        addWalls(buildFreeWallsFromPoints(() => crypto.randomUUID(), pontos, fechado, wallKind))
        regionDraftPoints = []
        draftGraphics.clear()
        esconderPontaPuxada()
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
      const commitFreeRoom = (points: Point[]) => {
        const { roomFillColor, regionFillPattern } = useMapStore.getState()
        if (!isValidFreeRoomDraft(points)) return
        const wallIds = points.map(() => crypto.randomUUID())
        const result = buildFreeRoomFromPoints(crypto.randomUUID(), wallIds, points, roomFillColor, regionFillPattern)
        addRoomWithNesting(result)
        // Traçado fechado = gesto terminado, volta para Selecionar. As outras
        // Salas são um arrasto só (soltar o botão já termina, e o próximo
        // arrasto é outra sala); esta tem um FIM explícito — Enter ou duplo
        // clique — e depois dele todo clique no mapa viraria canto de um
        // polígono novo: nem dá pra tirar a seleção clicando no vazio, nem dá
        // pra arrastar o que acabou de nascer. `setActiveTool('select')`
        // preserva a seleção (mapStore: "Selecionar mantém"), então o painel
        // continua no que a pessoa acabou de desenhar.
        useMapStore.getState().setActiveTool('select')
        // Caça 12/11 (E7, decisão 15): nada é selecionado ao pôr; o painel fica na ferramenta.
        onRoomCreatedRef.current?.(result.region.id)
        if (result.region.room) openNameEditor({ kind: 'room', regionId: result.region.id, value: result.region.room.name })
      }

      /** Duplo clique ou Enter: vira peça se houver 2+ pontos distintos; sempre limpa o rascunho. */
      const finishCorridor = (forma?: FloorShapeKind) => {
        const { floorOp, floorCamada, addFloorPiece } = useMapStore.getState()
        // Na troca de forma com o traço aberto, vale a forma em que ele foi feito.
        const shape = formaDoTraco(corridorDraftPoints, forma)
        if (shape) addFloorPiece(comTerreno(pecaNaCamada(buildFloorPiece(crypto.randomUUID(), shape, floorOp), floorCamada), useTerrenoStore.getState()))
        corridorDraftPoints = []
        caminhoArrastando = false
        caminhoPontosNoArrasto = 0
        draftGraphics.clear()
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
        const points = normalizeDraftPolygonPoints(polygonDraftPoints)
        if (!isValidPolygonDraft(points)) return false

        const { addDrawing, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
        addDrawing(buildPolygonDrawing(crypto.randomUUID(), points, drawColor, drawWidth, drawFilled, drawFillAlpha))
        polygonDraftPoints = []
        draftGraphics.clear()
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
        const points = normalizeDraftPolygonPoints(pathDraftPoints)
        if (!isValidPathDraft(points)) return false

        const { addDrawing, pathColor, pathWidthCells, map } = useMapStore.getState()
        addDrawing(buildPathDrawing(crypto.randomUUID(), points, pathColor, pathWidthCells, map.grid))
        pathDraftPoints = []
        draftGraphics.clear()
        // O rótulo e a guia do segmento em curso saem junto: o Enter fecha sem pointerup, que é quem os esconde.
        angleIndicatorRenderer.hide()
        endPathGuides()
        return true
      }

      /** Prévia do caminho em construção: pontos já clicados + cursor. */
      const drawPathPreview = (cursor: Point | null) => {
        const { pathColor, pathWidthCells, map } = useMapStore.getState()
        drawPathDraft(draftGraphics, pathDraftPoints, cursor, pathColor, pathWidthCells * map.grid)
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
          tolerance: screenPxToWorld(SMART_GUIDE_SCREEN_PX, camera.scale),
          mode: draftGuideMode(event, null),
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
        const boxes = drawingGuideBoxes()
        const isFirst = pathGuide === null
        const placed = pathPointWithGuides(worldPoint, pathGuide === null ? boxes : pathGuide.endBoxes, event)
        pathDraftPoints = [...pathDraftPoints, placed.end]
        pathGuide = { boxes, endBoxes: [...boxes, ...pathDraftPoints.map(pointBox)], startGuides: isFirst ? placed.guides : [] }
      }

      /**
       * A prévia do segmento em curso, até o cursor: o traço, as guias e o
       * rótulo. No primeiro segmento a guia do ponto de partida fica junto da
       * guia da ponta, como na Linha (`addPathPoint`); com o Ctrl, nenhuma.
       */
      const showPathPreview = (worldPoint: Point, event: GuideKeys): void => {
        const last = pathDraftPoints.at(-1)
        if (last === undefined || pathGuide === null) {
          // Sem ponto (Ctrl+Z tirou o último): o rótulo do segmento não tem de onde medir.
          angleIndicatorRenderer.hide()
          return
        }
        const preview = pathPointWithGuides(worldPoint, pathGuide.endBoxes, event)
        drawPathPreview(preview.end)
        const startGuides = draftGuideMode(event, null) === 'free' ? [] : pathGuide.startGuides
        showGuides({ guides: [...startGuides, ...preview.guides], gaps: [] })
        angleIndicatorRenderer.show(angleIndicatorContainer, last, preview.end, strokeLabel(last, preview.end), computeViewport())
      }

      /** O Caminho acabou (fechado ou cancelado): a guia dele sai da tela. */
      const endPathGuides = (): void => {
        if (pathGuide === null) return
        pathGuide = null
        endGuides()
      }

      /**
       * Ctrl+Z tirou o último ponto do Caminho: ele sai das candidatas, e a guia
       * na tela, que era dele, some até o próximo passo do mouse.
       */
      const forgetLastPathPoint = (): void => {
        if (pathGuide === null) return
        if (pathDraftPoints.length === 0) {
          endPathGuides()
          return
        }
        pathGuide = { ...pathGuide, endBoxes: [...pathGuide.boxes, ...pathDraftPoints.map(pointBox)], startGuides: [] }
        endGuides()
      }

      /**
       * Prévia do traçado ponto a ponto (Região e Sala livre): pontos já
       * clicados + cursor. Com "Arredondar" ligado na Sala livre, a prévia
       * desenha o contorno de `tracadoDaSalaLivre` — a MESMA função que
       * `finishRegion` e `finishFreeWall` gravam no fim —, para a prévia não
       * prometer uma forma e o mapa receber outra. A Região não arredonda.
       */
      const drawRegionDraftPreview = (cursor: Point | null) => {
        const { activeTool, roomFreeKind, roomFreeRounded } = useMapStore.getState()
        const salaLivre = activeTool === 'roomFree' ? { modo: roomFreeKind, arredondar: roomFreeRounded } : null
        drawRegionDraft(draftGraphics, regionDraftPoints, cursor, salaLivre)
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
       *  2. Senão o GRUDE DE ÂNGULO (`pontoComGrude`), com o canto anterior de
       *     âncora: a menos de 5° de 0°, 45° ou 90° o lado vai para a reta. O
       *     Ctrl solta; a grade continua sendo do interruptor e do Alt.
       * Até 17/11/2026 só a grade valia aqui, e a sala desenhada clique a
       * clique saía com lados a 3° (auditoria 2026-11-17b).
       */
      const cantoDoTracado = (naGrade: Point, bruto: Point, event: GuideKeys): Point => {
        const primeiro = regionDraftPoints[0]
        const anterior = regionDraftPoints.at(-1)
        if (primeiro === undefined || anterior === undefined) return naGrade
        const noPrimeiro = (naGrade.x === primeiro.x && naGrade.y === primeiro.y) || Math.hypot(bruto.x - primeiro.x, bruto.y - primeiro.y) <= vertexMagnetTolerance()
        if (noPrimeiro) return primeiro
        return pontoComGrude({ point: naGrade, guides: [] }, [anterior], [], event).point
      }

      /**
       * A prévia do traçado até o cursor, já no canto que o clique gravaria ali
       * (`cantoDoTracado`), com o rótulo "90° · 4,2 m" e o verde do lado em
       * curso — o mesmo par da Parede (`mostrarPontaPuxada`).
       */
      const mostrarPreviaDoTracado = (worldPoint: Point, event: GuideKeys): void => {
        const cursor = cantoDoTracado(applySnap(worldPoint, useMapStore.getState().map.grid, 'wall', event.altKey), worldPoint, event)
        drawRegionDraftPreview(cursor)
        const anterior = regionDraftPoints.at(-1)
        if (anterior !== undefined) mostrarPontaPuxada([anterior], cursor)
      }

      /** Rascunho feito clique a clique aberto: Região, Área poligonal, Caminho ou Chão corredor. */
      const hasPointDraft = () =>
        regionDraftPoints.length > 0 ||
        polygonDraftPoints.length > 0 ||
        pathDraftPoints.length > 0 ||
        corridorDraftPoints.length > 0 ||
        gestoDaAgua.cantosDoTracado() > 0 ||
        gestoDoMuroDeFogo.pontosDoTracado() > 0

      /** O Muro de fogo ponto a ponto está na mão (a ferramenta Objeto com ele escolhido e a forma "Ponto a ponto")? */
      const tracaMuroDeFogoPontoAPonto = (): boolean =>
        useMapStore.getState().mobiliaTipo === 'muroDeFogo' && useFerramentaDoMuroDeFogo.getState().forma === 'pontos'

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
        tool === 'path' || tool === 'polygon' || tool === 'floor' || tool === 'agua' || usaTracadoPontoAPonto(tool) || (tool === 'mobilia' && tracaMuroDeFogoPontoAPonto())

      const contagemDoTracado = (tool: DrawingTool): { tem: number; minimo: number; oQue: string } | null => {
        if (tool === 'mobilia') {
          // Muro de fogo ponto a ponto (`muroDeFogoNoEditor.ts`): dois cantos já dão um muro.
          const tem = gestoDoMuroDeFogo.pontosDoTracado()
          return tem > 0 ? { tem, minimo: 2, oQue: 'O muro de fogo' } : null
        }
        if (tool === 'path') {
          const tem = normalizeDraftPolygonPoints(pathDraftPoints).length
          return tem > 0 ? { tem, minimo: 2, oQue: 'O caminho' } : null
        }
        if (tool === 'polygon') {
          const tem = normalizeDraftPolygonPoints(polygonDraftPoints).length
          return tem > 0 ? { tem, minimo: 3, oQue: 'O polígono' } : null
        }
        if (tool === 'floor') {
          const tem = normalizeDraftPolygonPoints(corridorDraftPoints).length
          return tem > 0 ? { tem, minimo: 2, oQue: 'O corredor' } : null
        }
        if (tool === 'agua') {
          // Água ponto a ponto (`aguaNoEditor.ts`): o lago e o mar fecham com 3 cantos, o rio termina com 2 pontos.
          const tem = gestoDaAgua.cantosDoTracado()
          const tipo = useFerramentaDaAgua.getState().tipo
          return tem > 0 ? { tem, minimo: pontosMinimos(tipo), oQue: tipo === 'rio' ? 'O rio' : tipo === 'mar' ? 'O mar' : 'O lago' } : null
        }
        if (usaTracadoPontoAPonto(tool)) {
          const tem = normalizeDraftPolygonPoints(regionDraftPoints).length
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

        if (tool === 'path') finishPath()
        else if (tool === 'polygon') finishPolygon()
        else if (tool === 'floor') finishCorridor()
        else if (tool === 'agua') gestoDaAgua.fecharPontoAPonto()
        else if (tool === 'mobilia') gestoDoMuroDeFogo.fechar()
        else finishRegion()
        return true
      }

      /**
       * O último toque SOLTO sobre o canvas com uma ferramenta de traçado
       * ponto a ponto na mão: onde ele caiu (px de tela) e quando o botão
       * subiu. É contra ele que o toque seguinte se mede para virar, ou não,
       * um fechamento — ver `FECHAMENTO_DOIS_TOQUES_JANELA_MS`.
       */
      let ultimoToqueDoTracado: { x: number; y: number; soltoEmMs: number } | null = null

      /**
       * Quando o gesto de dois toques fechou a forma pela última vez. O
       * `dblclick` do navegador chega LOGO DEPOIS do segundo toque (a janela
       * dele, ~500 ms, cabe inteira dentro da nossa) e não pode repetir o
       * fechamento nem descartar o rascunho que a pessoa já começou a seguir.
       * O evento nativo continua ligado de propósito: é a rede de segurança
       * para o caso de o gesto daqui não reconhecer o toque.
       */
      let fechadoPorDoisToquesEmMs = Number.NEGATIVE_INFINITY

      /**
       * Este `pointerdown` é o SEGUNDO toque de um duplo clique no mesmo
       * ponto? Mesma pergunta que o sistema operacional faz — pausa curta E
       * mesmo lugar —, só que com a régua do Windows em vez da do Chromium.
       */
      const eSegundoToqueNoMesmoPonto = (x: number, y: number): boolean => {
        const anterior = ultimoToqueDoTracado
        if (anterior === null) return false
        if (performance.now() - anterior.soltoEmMs > FECHAMENTO_DOIS_TOQUES_JANELA_MS) return false
        return Math.hypot(x - anterior.x, y - anterior.y) <= FECHAMENTO_DOIS_TOQUES_TOLERANCIA_PX
      }

      /**
       * Ctrl+Z/Backspace com rascunho aberto: tira o último ponto e redesenha a
       * prévia até o cursor. Sem ponto sobrando o rascunho some. Nunca mexe no
       * histórico do mapa — o ponto ainda não é mapa.
       */
      const undoDraftPoint = () => {
        const { map, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
        const cursor = laserPointer ? applySnap(laserPointer, map.grid, 'wall', false) : null
        draftGraphics.clear()
        if (regionDraftPoints.length > 0) {
          regionDraftPoints = regionDraftPoints.slice(0, -1)
          if (regionDraftPoints.length > 0) drawRegionDraftPreview(cursor)
          // O rótulo media do canto que saiu; o próximo passo do mouse o refaz do canto de agora.
          esconderPontaPuxada()
        }
        if (polygonDraftPoints.length > 0) {
          polygonDraftPoints = polygonDraftPoints.slice(0, -1)
          if (polygonDraftPoints.length > 0) drawPolygonDraft(draftGraphics, polygonDraftPoints, cursor, drawColor, drawWidth, drawFilled, drawFillAlpha)
        }
        if (pathDraftPoints.length > 0) {
          pathDraftPoints = pathDraftPoints.slice(0, -1)
          if (pathDraftPoints.length > 0) drawPathPreview(cursor)
          forgetLastPathPoint()
        }
        if (corridorDraftPoints.length > 0) {
          corridorDraftPoints = corridorDraftPoints.slice(0, -1)
          if (corridorDraftPoints.length > 0) drawCorridorDraft(cursor)
        }
        gestoDaAgua.tirarUltimoCanto()
        gestoDoMuroDeFogo.tirarUltimoPonto()
      }

      // Onda 1, item 1 (Frente A, "cursor vivo") — `updateCursor` não recebe
      // mais `tool`: sempre lê `activeTool` fresco de `useMapStore.getState()`,
      // e delega toda a tabela de decisão pra `resolveCursor` (pixi/
      // cursorPolicy.ts, módulo puro com teste próprio), que cobre os 33
      // `mode` e os 21 `DrawingTool` — antes só conhecia 2 estados
      // ('crosshair' pra Borracha, 'default' pro resto).
      const updateCursor = () => {
        // B2 — laser ou ruído armado fora de pan: mira, qualquer que seja a ferramenta.
        // Conta-gotas armado: a mesma mira — o próximo clique é da pipeta.
        if ((isLaserArmed(useLaserStore.getState()) || useNoiseStore.getState().armed || contaGotasArmado()) && mode === 'idle' && !spaceHeld) {
          el.style.cursor = 'crosshair'
          return
        }
        el.style.cursor = resolveCursor({
          mode,
          activeTool: useMapStore.getState().activeTool,
          hoverKind,
          corner: hoverCorner,
          spaceHeld,
        })
      }
      updateCursor()
      const unsubscribeLaserCursor = useLaserStore.subscribe((state, previous) => {
        if (isLaserArmed(state) === isLaserArmed(previous)) return
        hoverGraphics.clear()
        hoverTarget = null
        hoverGroupPoint = null
        updateCursor()
      })
      const unsubscribeNoiseCursor = useNoiseStore.subscribe((state, previous) => {
        if (state.armed === previous.armed) return
        hoverGraphics.clear()
        hoverTarget = null
        hoverGroupPoint = null
        updateCursor()
      })
      // O anel de hover sai também por isto: ele é desenhado no stage e a
      // pipeta leria a cor dele em vez da do mapa.
      const unsubscribeContaGotasCursor = useContaGotasStore.subscribe((state, previous) => {
        if ((state.donoId === null) === (previous.donoId === null)) return
        hoverGraphics.clear()
        hoverTarget = null
        hoverGroupPoint = null
        updateCursor()
      })

      /**
       * Hit-test LEVE de hover em `mode === 'idle'` — só o suficiente pra
       * `resolveCursor` escolher entre alça de resize (cursor direcional) e
       * "algo clicável" (cursor `pointer`); não desenha anel de hover (isso é
       * o item #15, Onda 2). Espelha a MESMA cadeia de prioridade do
       * `pointerdown` logo abaixo (alça de resize de drawing/token/prop >
       * vértice/raio > canto de sala > grupo de área > `findSelectableAt`
       * genérico) — reaproveita as funções já importadas no topo do arquivo,
       * nenhuma nova.
       */
      // Onda 2, item 15 (Frente B) — a cadeia de prioridade inteira foi
      // extraída pra `lib/hoverHitTest.ts` (`resolveHoverHit`, módulo puro
      // com teste próprio) e ganhou o campo `target` (kind+id sob o cursor,
      // usado por `drawHover` pra desenhar o anel). Este wrapper só junta o
      // estado da store com o `worldPoint` do gesto.
      const resolveHoverAtIdle = (worldPoint: Point): HoverHit => {
        const { map, activeTool: tool } = useMapStore.getState()
        // PAPEL NO CHÃO: o chip de canto do escolhido e o corpo de qualquer papel
        // prometem no cursor o gesto que o clique faz (redimensionar, mover).
        const papelEscolhido = tool === 'select' ? papelEscolhidoNoPiso(map) : undefined
        const cantoDoPapel = papelEscolhido === undefined ? null : findBoxCornerHandleAt(caixaDoPapel(papelEscolhido, map.grid), worldPoint, camera.scale)
        if (cantoDoPapel !== null) return { kind: 'resize-corner', corner: cantoDoPapel, target: null }
        // SELO DO DESAFIO: o chip de canto do selo aberto na página Jogos promete o redimensionar, como o do papel.
        const seloEscolhido = tool === 'select' ? seloEscolhidoNoPiso(map) : undefined
        if (seloEscolhido !== undefined && isOnPropRotateHandle(seloParaGirar(seloEscolhido, pinSizeScale(camera.scale), pinSizeFloor(camera.scale)), worldPoint, camera.scale)) {
          return { kind: 'rotate', corner: null, target: null }
        }
        const cantoDoSelo = seloEscolhido === undefined ? null : findBoxCornerHandleAt(caixaDoSelo(seloEscolhido, pinSizeScale(camera.scale), pinSizeFloor(camera.scale)), worldPoint, camera.scale)
        if (cantoDoSelo !== null) return { kind: 'resize-corner', corner: cantoDoSelo, target: null }
        const noPiso = resolveHoverNoPiso(worldPoint)
        if (noPiso.kind === 'none' && tool === 'select' && (papelAt(map, worldPoint) !== undefined || seloAt(map, worldPoint) !== null)) return { kind: 'selectable', corner: null, target: null }
        return noPiso
      }

      const resolveHoverNoPiso = (worldPoint: Point): HoverHit => {
        const { map, pisoAtivo, selection, activeTool: tool } = useMapStore.getState()
        // Onda 4, item 24 — `resolveHoverHit` (fora da minha lista) só
        // entende "um item" (alça de resize/vértice) e "grupo por campo
        // plural" (bbox do grupo pra cursor de arrastar-tudo); os dois vêm
        // do mesmo `selection` agora, convertidos na borda.
        // Só o piso em edição: o item de outro piso não se vê e o clique não o pega.
        return hoverNoPiso(
          {
            map,
            selection: selectionSingle(selection),
            areaSelection: selection.length > 1 ? selectionToAreaSelection(selection) : null,
            activeTool: tool,
            worldPoint,
            cameraScale: camera.scale,
            pinos: pinosNoToque(map),
          },
          pisoAtivo,
        )
      }

      const unsubscribeActiveTool = useMapStore.subscribe((state) => state.activeTool, () => {
        clearDrafts()
        // Trocar de ferramenta é sair de vez do rótulo: com a Escada na mão,
        // a próxima tecla tem de voltar a ser atalho.
        endTextEditing()
        updateCursor()
        redrawShapes()
      })

      // Trocar de forma no menu do Chão com um Corredor ABERTO (achado 7 do
      // passeio de 20/09/2026): o traço ficava pendurado e morria calado no
      // `clearDrafts()` da próxima troca de ferramenta. Agora a troca resolve
      // o traço na hora — vira chão se já é corredor (a mesma saída do Enter),
      // ou some COM aviso se tinha um ponto só. A regra é pura e testada em
      // `corridorDraftOnShapeChange`.
      const unsubscribeFloorShape = useMapStore.subscribe((state) => state.floorShapeKind, (_forma, formaAnterior) => {
        const decisao = corridorDraftOnShapeChange(corridorDraftPoints)
        if (decisao === 'finalizar') {
          finishCorridor(formaAnterior)
          return
        }
        if (decisao === 'descartar') {
          corridorDraftPoints = []
          draftGraphics.clear()
          useToastStore.getState().push('info', CORRIDOR_DISCARDED_TEXT)
        }
      })

      // RASCUNHO PONTO A PONTO É DA CENA E DO PISO EM QUE NASCEU (análise de
      // 18/11/2026): só a troca de ferramenta o limpava. Trocar de cena ou de
      // piso com cantos já marcados e apertar Enter criava a sala (o polígono,
      // o corredor, a água) com os cantos de antes, no lugar errado. Saiu da
      // cena ou do piso: o traçado some, com aviso quando havia cantos.
      const descartarRascunhoDeOutroLugar = () => {
        const haviaTracado = hasPointDraft()
        clearDrafts()
        redrawShapes()
        if (haviaTracado) useToastStore.getState().push('info', TRACADO_DE_OUTRO_LUGAR_TEXT)
      }
      const unsubscribeCenaDoRascunho = useMapStore.subscribe((state) => state.map.id, descartarRascunhoDeOutroLugar)
      const unsubscribePisoDoRascunho = useMapStore.subscribe((state) => state.pisoAtivo, descartarRascunhoDeOutroLugar)

      app.stage.on('pointerdown', (event) => {
        // Conta-gotas armado + botão esquerdo: o clique só lê a cor do mapa e
        // a entrega ao campo que pediu. Antes de TUDO, inclusive de encerrar a
        // edição de rótulo e de parar a câmera: nada no mapa muda, nem a
        // seleção (o painel com o campo continua aberto).
        if (!spaceHeld && contaGotasGesture.pointerDown(event.button, event.global.x, event.global.y)) return

        // Clicar em qualquer lugar do mapa encerra a edição do rótulo
        // anterior. O bloco da ferramenta Texto, mais abaixo, religa a edição
        // no rótulo que ESTE mesmo clique cria.
        endTextEditing()

        // Onda 2, item 15 (Frente B) — o anel de hover só existe em
        // `mode === 'idle'`; qualquer gesto que comece agora entra num modo
        // que não roda mais `resolveHoverAtIdle`, então sem isto o anel
        // ficaria "grudado" na tela até o próximo pointermove ocioso.
        hoverGraphics.clear()
        hoverTarget = null
        hoverGroupPoint = null
        // Clicar no mapa com o "Ir até lá" ainda correndo: a câmera para onde
        // está, e o gesto mira no que a pessoa vê agora, não num mapa andando.
        glideDaCamera.parar()
        // Todo gesto novo começa sem travessia pendente: só o ramo do pino de
        // viagem, mais abaixo, arma uma — e só para ESTE aperto.
        travelPress = null
        // Nem cópia de Alt armada: só o arrasto de peça, mais abaixo, arma uma.
        pendingAltClone = null

        // Ruído armado + botão esquerdo: o clique é do ruído (um só) e a ferramenta ativa não roda.
        if (!spaceHeld && noiseGesture.pointerDown(event.button, toWorldPoint(event.global.x, event.global.y))) return
        // B2 — laser armado + botão esquerdo: o traço é do laser e a ferramenta ativa não roda.
        if (!spaceHeld && laserGesture.pointerDown(event.button, toWorldPoint(event.global.x, event.global.y))) return
        // BATALHA F3: o Judge agarrado (botão esquerdo no corpo dele) não seleciona, não move ficha nem faz pan.
        if (!spaceHeld && judgeGesture.pointerDown(event.button, toWorldPoint(event.global.x, event.global.y))) return

        // Botao do meio (scroll wheel) sempre faz pan, independente da ferramenta
        // ativa ou do que estiver sob o cursor. Precisa vir antes de qualquer
        // outro if de ferramenta e sair com "return" pra nao rodar selecao/desenho.
        if (event.button === 1) {
          mode = 'panning'
          panPathLearned = true
          lastPoint = { x: event.global.x, y: event.global.y }
          return
        }

        // Item #8 do plano — Espaço+arrastar pana em QUALQUER ferramenta.
        // Segunda maior prioridade, logo depois do botão do meio: mesma
        // regra ("vem antes de qualquer if de ferramenta, sai com return")
        // pra não disparar desenho/seleção por baixo do gesto de pan.
        if (spaceHeld) {
          mode = 'panning'
          panPathLearned = true
          lastPoint = { x: event.global.x, y: event.global.y }
          updateCursor()
          return
        }

        // BATALHA F2 (S4): a MIRA armada fica com o botão esquerdo, com qualquer ferramenta:
        // na ficha, escolhe o alvo; fora dela, nada (nem seleção, nem desenho por baixo).
        // INVOCAÇÃO F3: o Colocar armado fica com o botão esquerdo: a casa clicada é onde o invocado nasce.
        const colocar = aoEscolherCasaRef.current
        if (colocar !== undefined && event.button === 0) {
          mode = 'idle'
          const { map } = sceneState()
          const ponto = toWorldPoint(event.global.x, event.global.y)
          const meia = map.grid / 2
          const x = Math.min(Math.max(ponto.x, meia), Math.max(meia, map.width * map.grid - meia))
          const y = Math.min(Math.max(ponto.y, meia), Math.max(meia, map.height * map.grid - meia))
          colocar(snapPointForTarget('token', map.gridShape, x, y, map.grid))
          return
        }

        const mira = aoEscolherFichaRef.current
        if (mira !== undefined && event.button === 0) {
          mode = 'idle'
          const mapaDaMira = doPisoEmEdicao(useMapStore.getState().map)
          const alvo = findTokenAt(visibleTokens(mapaDaMira.tokens, mapaDaMira.hiddenLayers), toWorldPoint(event.global.x, event.global.y), mapaDaMira.grid, pinosNoToque(mapaDaMira))
          if (alvo !== null) mira(alvo.id)
          return
        }

        // Botão direito no token que tem menu (o de jogador): quem age é o
        // menu dele, aberto pelo `contextmenu` logo depois. A ferramenta não
        // roda — nem seleção, nem arrasto, nem traço de parede por baixo.
        if (event.button === 2 && !direitoApagaBlocos() && tokenComMenuEm(toWorldPoint(event.global.x, event.global.y)) !== null) {
          mode = 'idle'
          return
        }

        // Botão direito em cima de parede é o gesto do menu da parede
        // (`onContextMenu`): não pode começar, por baixo, um traço de parede,
        // uma seleção ou um arrasto. O pincel de blocos fica de fora — nele o
        // botão direito apaga.
        if (botaoDireitoEhDaParede(useMapStore.getState(), event.button, toWorldPoint(event.global.x, event.global.y), camera.scale)) return

        const worldPoint = toWorldPoint(event.global.x, event.global.y)
        const { map, activeTool, selection, setSelection } = useMapStore.getState()
        // Onda 4, item 24 — os blocos de alça/edição abaixo (resize de
        // drawing/token/prop, vértice de curve/line/wall, canto de sala) só
        // fazem sentido pra seleção de EXATAMENTE 1 item — `single` é essa
        // borda, mesma forma que `selection` tinha antes da migração.
        const single = selectionSingle(selection)

        // Botão direito numa porta: quem age é o menu da porta, aberto pelo
        // `contextmenu` que vem logo depois. A ferramenta não roda — sem isto
        // a ferramenta Porta punha outra porta ali e o Selecionar pegava a
        // parede para arrastar.
        if (event.button === 2 && !direitoApagaBlocos() && findDoorAt(doPisoEmEdicao(map), worldPoint) !== null) {
          mode = 'idle'
          return
        }

        // Caça 12/11 (E1): o botão direito só abre menu. Nenhuma ferramenta
        // desenha, põe peça, marca ponto ou arrasta com ele (antes 21 de 32
        // faziam o mesmo que o esquerdo, e o Selecionar movia a peça). A
        // seleção pelo direito é do `onContextMenu`. Só o pincel de blocos
        // do Chão segue apagando com o direito (decisão de 15/09/2026).
        if (event.button === 2 && !direitoApagaBlocos()) {
          mode = 'idle'
          return
        }

        // DESAFIOS: "Marcar no mapa" da página Jogos. Com qualquer ferramenta,
        // o clique marca o lugar do desafio e o gesto para aqui.
        if (marcarDesafioNoClique(map, worldPoint)) {
          mode = 'idle'
          return
        }
        // DOCUMENTOS: o "Marcar no mapa" da página Documentos, do mesmo jeito.
        if (marcarPapelNoClique(map, worldPoint)) {
          mode = 'idle'
          return
        }

        // DUPLO CLIQUE QUE FECHA A FORMA, no ritmo de quem mira. A dica da
        // tela promete "Duplo clique fecha" (labels.ts) e até 21/09/2026 quem
        // cumpria a promessa era só o evento `dblclick` do navegador, de
        // janela FIXA (~500 ms): dois toques a 700 ms — duplo clique legítimo
        // na régua do Windows — não fechavam nada e nada era dito.
        //
        // O gesto mora AQUI, antes de qualquer if de ferramenta, porque ele
        // precisa decidir ANTES de o toque virar mais um vértice: o segundo
        // toque de um duplo clique não é um canto novo, é o fim do traçado.
        // Só vale com botão esquerdo, e só quando o toque anterior caiu no
        // MESMO ponto (`eSegundoToqueNoMesmoPonto`) — dois cliques em lugares
        // diferentes continuam sendo dois vértices, por mais rápidos que
        // sejam.
        if (event.button === 0 && eSegundoToqueNoMesmoPonto(event.global.x, event.global.y)) {
          if (fecharTracadoPontoAPonto(activeTool)) {
            ultimoToqueDoTracado = null
            fechadoPorDoisToquesEmMs = performance.now()
            updateCursor()
            return
          }
        }

        if (activeTool === 'wall') {
          mode = 'drawing-wall'
          // Ímã primeiro: se a ponta inicial cai perto de um vértice já
          // existente, usa ele direto (sem grid-snap por cima — o vértice
          // pode não estar exatamente numa célula da grade). Só cai no
          // applySnap normal, e na guia (fatia 4), quando não há vértice perto.
          wallDraftStart = startStrokeDraft(worldPoint, event)
          return
        }

        if (activeTool === 'stair') {
          mode = 'drawing-stair'
          // Mesmo ímã e mesma guia dos blocos de Parede/Linha — ver `startStrokeDraft`.
          stairDraftStart = startStrokeDraft(worldPoint, event)
          return
        }

        if (activeTool === 'door') {
          // Tolerância maior que o padrão de seleção (8px, ver WALL_HIT_TOLERANCE
          // em selectionHitTest.ts): clicar exatamente em cima de uma linha fina é
          // difícil, e aqui não há preview de arrasto pra corrigir a mira.
          // Filtrado por camada visível (mesmo filtro do render/hit-test de
          // seleção) — não cria porta em cima de parede que o LayersPanel escondeu.
          // Caça 12/11 (E6): clique EM CIMA de uma porta seleciona a parede dela (a ficha da porta
          // abre), em vez de espremer uma segunda porta colada no trecho vizinho.
          const portaNoClique = findDoorAt(doPisoEmEdicao(map), worldPoint)
          if (portaNoClique !== null) {
            setSelection(selectionOfItem({ kind: 'wall', id: portaNoClique.id }))
            return
          }
          const paredesDoPiso = visibleWalls(doPisoEmEdicao(map).walls, map.hiddenLayers)
          // Parede presa a um desenho ("Paredes ao redor") é refeita a partir
          // dele: a porta partiria a parede e sumiria na edição seguinte do
          // desenho. Ela fica de fora, e o clique nela explica o caminho.
          const wall = findWallAt(paredesDoPiso.filter((parede) => parede.desenhoId === undefined), worldPoint, 16)
          const presa = wall === null ? findWallAt(paredesDoPiso, worldPoint, 16) : null
          if (presa !== null) {
            useToastStore.getState().push('info', 'Esta parede é de um desenho: selecione o desenho e use "Soltar paredes" para pôr porta ou vão nela.')
            return
          }
          // Sem parede sob o clique: não cria porta flutuando no vazio. `kind`
          // vem da preferência de ferramenta (doorKind/setDoorKind no store,
          // ver DoorKindControls) — antes desta fase era um comprimento fixo
          // (DOOR_LENGTH); agora addDoorOnWall calcula o comprimento pelo tipo.
          if (wall) {
            const store = useMapStore.getState()
            // `doorMode` decide o que o clique abre: a porta de sempre ou o
            // VÃO ABERTO, que tira o trecho da parede e deixa passagem livre
            // (DoorModeControls, no painel da Porta).
            if (store.doorMode === 'vao') store.addOpeningOnWall(wall.id, worldPoint)
            else store.addDoorOnWall(wall.id, worldPoint, store.doorKind)
          } else {
            // Passeio cego de 16/09/2026: o clique que erra a parede não criava
            // porta e o app não dizia NADA — sem cursor diferente, sem realce,
            // sem mensagem. A pessoa clicava de novo, no mesmo lugar, achando
            // que o clique não tinha "pegado". Agora a tela responde ao gesto.
            useToastStore
              .getState()
              .push(
                'info',
                useMapStore.getState().doorMode === 'vao'
                  ? 'Nenhuma parede aqui: clique em cima da linha da parede para abrir o vão.'
                  : 'Nenhuma parede aqui: clique em cima da linha da parede para pôr a porta.',
              )
          }
          return
        }

        if (activeTool === 'room') {
          mode = 'drawing-room'
          roomDraftStart = startShapeDraft(worldPoint, event, false)
          return
        }

        if (activeTool === 'pin') {
          // Sem snap: o pino é anotação, e o usuário pediu que ele apareça
          // ONDE ele clicou — não no centro da célula mais próxima.
          const existing = pinAt(map, worldPoint)
          // "Pôr no mapa" de uma fala do Prelúdio (P5): no "?" que já existe, ela junta-se a ele.
          if (existing && juntarFalaDaColocacao(existing)) {
            mode = 'idle'
            return
          }
          if (existing) {
            // Clicar num pino que já existe abre ele no painel em vez de
            // empilhar um segundo em cima (o de baixo ficaria inalcançável) —
            // e arrastar ali mesmo o move. A ferramenta Pino continua na mão
            // logo depois de cravar, e é ali que a pessoa tenta corrigir a
            // posição antes de pensar em trocar de ferramenta.
            abrirETalvezArrastarPino(map, existing, worldPoint)
            lastPoint = { x: event.global.x, y: event.global.y }
            updateCursor()
            return
          }
          // `?? undefined`: `pinIcon` é `null` quando o mestre não escolheu
          // ícone, e `buildPin` trata a AUSÊNCIA como "pino de hoje".
          const pin = buildPin(
            crypto.randomUUID(),
            worldPoint,
            useMapStore.getState().pinKind,
            useMapStore.getState().pinIcon ?? undefined,
          )
          // Camada travada: o pino não nasce e nada fica selecionado (o aviso diz qual camada segurou).
          // "Pôr no mapa" do Prelúdio (P3): com uma seção esperando, o pino nasce ligado a ela.
          const doPreludio = pinoDaColocacao(pin)
          if (cravarPinoPeloGesto(doPreludio) && doPreludio !== pin) terminarColocacao('posto')
          return
        }

        if (activeTool === 'concealZone') {
          mode = 'drawing-conceal-zone'
          concealDraftStart = applySnap(worldPoint, map.grid, 'wall', event.altKey)
          concealDraftRawStart = worldPoint
          return
        }

        if (activeTool === 'revealBrush') {
          // Sem snap: o pincel segue a mão, como o Pincel de desenho. Alt
          // INVERTE o modo do painel só neste traço (revelar ⇄ esconder) e é
          // lido aqui, no começo: soltar o Alt no meio não troca o traço.
          mode = 'painting-reveal-brush'
          gestoDoPincelDeRevelar.comecar(worldPoint, event.altKey, map)
          return
        }

        if (activeTool === 'barranco') {
          // BARRANCO (`barrancoNoEditor.ts`): risco, área alta ou rampa, pelo modo do painel; Alt desce a área.
          if (gestoDoBarranco.comecar(worldPoint, event.altKey)) mode = 'painting-barranco'
          return
        }

        if (activeTool === 'abismo') {
          // ABISMO (`abismoNoEditor.ts`): arrastar contorna a boca e o clique escolhe o abismo no ponto; no Pincel, o traço cava e o Alt tapa.
          if (gestoDoAbismo.comecar(worldPoint, event.altKey)) mode = 'painting-abismo'
          return
        }

        if (activeTool === 'agua') {
          // ÁGUA (`aguaNoEditor.ts`): a forma do painel traça a água (à mão, retângulo, ponto a ponto); clicar escolhe a água no ponto.
          gestoDaAgua.comecar(worldPoint, event.altKey)
          mode = 'painting-agua'
          return
        }

        if (activeTool === 'penhasco') {
          // Sem snap, como o Pincel de revelar; Alt INVERTE o modo do painel só
          // neste risco, lido no começo. O raio segue o tamanho do mapa, como a
          // própria parede (`raioDoPincelDePenhasco`). A altura também é a do
          // começo do risco: o risco inteiro desce a mesma parede.
          mode = 'painting-penhasco'
          gestoDoPenhasco.comecar(worldPoint, event.altKey, map)
          return
        }

        if (activeTool === 'texturas') {
          // Balde: um clique enche a área fechada por paredes (ou a forma) debaixo dele; não há arrasto.
          // Alt + clique tira a textura dela, como o Alt troca pincel e borracha no arrasto.
          if (useMapStore.getState().texturaModo === 'balde') {
            gestoDaTextura.encher(worldPoint, event.altKey)
            return
          }
          // Sem snap, como o penhasco; Alt troca pincel e borracha só nesta pincelada.
          mode = 'painting-textura'
          gestoDaTextura.comecar(worldPoint, event.altKey, map)
          return
        }

        // NEBLINA: sem snap, como as Texturas; Alt troca pincel e borracha só nesta pincelada.
        if (activeTool === 'neblina') {
          gestoDaNeblina.comecar(worldPoint, event.altKey)
          mode = 'painting-neblina'
          return
        }

        // Carimbos: sem snap (o objeto cai onde o mestre apontou); Alt troca
        // carimbo e borracha só neste gesto.
        if (activeTool === 'carimbos') {
          mode = 'painting-carimbo'
          gestoDoCarimbo.comecar(worldPoint, { x: event.global.x, y: event.global.y }, event.altKey)
          return
        }

        if (activeTool === 'roomCircle') {
          mode = 'drawing-polygon-room'
          polygonDraftCenter = startShapeDraft(worldPoint, event, true)
          polygonDraftSides = ROOM_CIRCLE_SIDES
          return
        }

        if (activeTool === 'roomPolygon') {
          mode = 'drawing-polygon-room'
          polygonDraftCenter = startShapeDraft(worldPoint, event, true)
          polygonDraftSides = useMapStore.getState().polygonSides
          return
        }

        if (activeTool === 'light') {
          // Caça 12/11 (E17, decisão 19): clicar numa luz que já existe a seleciona, como o
          // Objeto; Ctrl (Cmd) + clique põe outra por cima.
          const luzNoClique = isFreeMoveModifier(event) ? null : findSelectableAt(clickSelectMap(map), worldPoint, pinosNoToque(map))
          if (luzNoClique !== null && luzNoClique.kind === 'light') {
            setSelection(selectionOfItem({ kind: 'light', id: luzNoClique.id }))
            mode = 'idle'
            return
          }
          mode = 'drawing-light'
          lightDraftCenter = applySnap(worldPoint, map.grid, 'wall', event.altKey)
          lightDraftRawStart = worldPoint
          return
        }

        // Ferramenta Token (K): clique no vazio pede o nome e cria o token ali
        // (pointerup abre o campo; o App cria pelo caminho do "Adicionar
        // token"). Clique sobre um token existente segue o fluxo de sempre.
        if (activeTool === 'token' && findSelectableAt(clickSelectMap(map), worldPoint, pinosNoToque(map))?.kind !== 'token') {
          tokenPlacementPoint = applySnap(worldPoint, map.grid, 'token', event.altKey)
          return
        }

        // MURO DE FOGO ponto a ponto com o traçado ABERTO (15/11/2026): o clique é mais um canto, mesmo em cima de
        // uma alça ou de outro objeto — o mestre está no meio do traço, e largar o traço para selecionar o que
        // está embaixo perderia os cantos já postos.
        if (event.button === 0 && activeTool === 'mobilia' && gestoDoMuroDeFogo.pontosDoTracado() > 0) {
          comecarMuroDeFogo(worldPoint, event.altKey)
          return
        }

        // Alças do objeto selecionado: com o Selecionar e, desde a caça de 12/11 (E9), com a
        // ferramenta Objeto, que já está com a peça na mão. ANTES do ramo que põe objeto: a
        // bolinha de girar fica fora do corpo, e o clique nela poria outro objeto ali.
        if ((activeTool === 'select' || activeTool === 'mobilia' || activeTool === 'construcao') && single?.kind === 'prop') {
          const prop = map.props.find((p) => p.id === single.id)
          if (prop && canInteract(prop)) {
            const corner = findPropCornerHandleAt(prop, worldPoint, camera.scale)
            if (corner !== null) {
              mode = 'resizing-prop-corner'
              resizingPropId = prop.id
              resizingPropCorner = corner
              resizingPropSnapshot = map
              return
            }
            // Cerca: a bolinha do meio do fio curva (pixi/cercaCurvaGesture.ts) — antes do
            // arrasto do corpo, que pegaria a cerca inteira e a moveria.
            if (event.button === 0 && cercaCurvaGesture.begin(prop.id, worldPoint, camera.scale)) {
              mode = 'curving-fence'
              updateCursor()
              return
            }
            // Alça de girar do objeto (bolinha acima dele, a mesma da sala): depois do canto e
            // da curva da cerca, que seguem como eram; antes do clique no que está embaixo dela.
            if (event.button === 0 && roomRotateGesture.beginProp(prop.id, worldPoint, camera.scale)) {
              mode = 'rotating-room'
              redrawEditHandles()
              updateCursor()
              return
            }
          }
        }

        // Objetos: clique esquerdo num objeto JÁ POSTO é ele que o mestre quer
        // (pedido de 12/11/2026): segue o fluxo de sempre, mais abaixo — o
        // objeto fica selecionado (a ficha dele abre) e o mesmo gesto o
        // arrasta, como o clique da ferramenta Token num token. Nada nasce
        // por cima dele. Duas exceções põem por cima mesmo assim: o objeto de
        // CHÃO (tapete, píer, palco…) existe para receber coisas em cima e não
        // prende o clique de um objeto comum (o de outro objeto de chão ele
        // prende: píer em píer abre a ficha); e Ctrl (Cmd no Mac) + clique põe
        // por cima de qualquer objeto. Não é o Alt: neste gesto ele já inverte
        // o encaixe.
        if ((activeTool === 'mobilia' || activeTool === 'construcao') && !(event.button === 0 && !isFreeMoveModifier(event) && objetoPrendeOCliqueDePor(map, worldPoint))) {
          // Objetos: o móvel da setinha nasce no clique, com o MESMO encaixe da
          // Peça (os dois são objeto do mapa; Alt inverte). Giro da sala,
          // seleção, camada e o passo do desfazer moram em `porMovelNoPonto`.
          // Só o botão esquerdo põe, como no Balde: um clique só, sem arrasto,
          // e o direito não pode largar um móvel por baixo do menu do navegador.
          // A Construção (12/11/2026) põe do mesmo jeito, com a escolha dela.
          const tipo = tipoQueOCliquePoe()
          // O Muro de fogo (15/11/2026) não nasce de um clique: é traçado, à mão ou ponto a ponto.
          if (event.button === 0 && tipo === 'muroDeFogo') comecarMuroDeFogo(worldPoint, event.altKey)
          else if (event.button === 0 && tipo !== null) {
            porMovelNoPonto(tipo, applySnap(worldPoint, map.grid, 'prop', event.altKey))
          }
          return
        }

        // Caça 12/11 (E10): na aba Imagem, como na aba Móvel, o clique num objeto já posto é dele
        // (fluxo de sempre, mais abaixo: a ficha abre); o seletor de arquivo só no vazio.
        if (activeTool === 'prop' && !(!isFreeMoveModifier(event) && objetoPrendeOCliqueDePor(map, worldPoint))) {
          const point = applySnap(worldPoint, map.grid, 'prop', event.altKey)
          void (async () => {
            // Passeio cego de 17/09/2026: este bloco era um `void (async ...)()`
            // SEM try/catch. Qualquer rejeição (o caso comum: o seletor de
            // imagem não existe fora do aplicativo) virava unhandled rejection
            // calada — a tela ficava muda, a Peça seguia marcada como ativa e a
            // pessoa clicava de novo achando que tinha errado o alvo.
            try {
              const sourcePath = await pickImageFile()
              // `null` é cancelamento: a pessoa fechou o diálogo de propósito.
              // Não é falha, então nada de aviso e a Peça continua ativa.
              if (!sourcePath) return
              const propId = crypto.randomUUID()
              const mapDir = await mapDirFor(map.id)
              const imported = await importPropImage(sourcePath, mapDir, propId)
              useMapStore.getState().addProp({
                id: propId,
                src: imported.destPath,
                x: point.x,
                y: point.y,
                width: imported.width,
                height: imported.height,
                linkedMapPath: null,
              })
            } catch (err) {
              // A tela DIZ o que houve, com a razão junto — mesmo formato de
              // `reportFileError` em App.tsx:57, que é o texto de erro de
              // arquivo que o resto do app já usa.
              const message = err instanceof Error ? err.message : String(err)
              useToastStore.getState().push('error', `Não foi possível pôr o objeto: ${message}`)
              // E a pessoa não fica presa numa ferramenta que não funciona: a
              // marcação de ativo volta para Selecionar, que é o estado de onde
              // dá para fazer qualquer outra coisa. Mesmo caminho de
              // `setActiveTool` já usado neste arquivo (linha ~4045).
              useMapStore.getState().setActiveTool('select')
            }
          })()
          return
        }

        if (activeTool === 'brush' && useMapStore.getState().brushMode === 'balde') {
          // Balde do Pincel: um clique enche a área fechada de uma vez. Só o
          // que está no piso em edição cerca a tinta.
          const { drawColor, pintarComBalde } = useMapStore.getState()
          const pintura = baldeDeTintaNoPonto(doPisoEmEdicao(map), worldPoint, drawColor, crypto.randomUUID())
          if (pintura) pintarComBalde(pintura)
          else useToastStore.getState().push('info', 'Nada para encher aqui: clique dentro do mapa, fora dos traços.')
          return
        }

        if (activeTool === 'brush') {
          mode = 'drawing-freehand'
          freehandDraftPoints = [worldPoint]
          return
        }

        if (activeTool === 'line') {
          mode = 'drawing-line'
          // Mesmo ímã e mesma guia do bloco de Parede acima — ver `startStrokeDraft`.
          lineDraftStart = startStrokeDraft(worldPoint, event)
          return
        }

        if (activeTool === 'circle') {
          mode = 'drawing-circle'
          circleDraftCenter = startShapeDraft(worldPoint, event, true)
          return
        }

        if (activeTool === 'rect') {
          mode = 'drawing-rect'
          rectDraftStart = startShapeDraft(worldPoint, event, false)
          return
        }

        if (activeTool === 'ellipse') {
          mode = 'drawing-ellipse'
          ellipseDraftCenter = startShapeDraft(worldPoint, event, false)
          return
        }

        if (activeTool === 'polygon') {
          mode = 'drawing-polygon'
          const point = applySnap(worldPoint, map.grid, 'wall', event.altKey)
          polygonDraftPoints = [...polygonDraftPoints, point]
          const { drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
          drawPolygonDraft(draftGraphics, polygonDraftPoints, null, drawColor, drawWidth, drawFilled, drawFillAlpha)
          return
        }

        if (activeTool === 'path') {
          // SEM applySnap, de propósito: o caminho atravessa a sala, não a
          // grade — prendê-lo aos vértices da célula faria a trilha andar em
          // degraus e sair de baixo do ponto onde a pessoa clicou. É a mesma
          // escolha do pincel de blocos, que também ignora o snap. A guia, sim
          // (conferência guias-4e5): ela move o ponto poucos px de TELA, e só
          // para onde a prévia já mostrava (`addPathPoint`).
          addPathPoint(worldPoint, event)
          drawPathPreview(null)
          return
        }

        if (activeTool === 'curve') {
          mode = 'drawing-curve'
          curveDraftPoints = [worldPoint]
          return
        }

        if (usaTracadoPontoAPonto(activeTool)) {
          // Só guarda o início; ponto-a-ponto vs. retângulo se decide no
          // pointerup (ver `regionDraftStart`).
          regionDraftStart = applySnap(worldPoint, map.grid, 'wall', event.altKey)
          regionDraftRawStart = worldPoint
          return
        }

        if (activeTool === 'floor') {
          const { floorShapeKind, floorOp } = useMapStore.getState()
          // Pincel de blocos: sem applySnap: a célula sai do ponto bruto, e é a
          // CÉLULA inteira que pinta — é isso que separa "preso à grade" de
          // "fita centrada no ponteiro".
          if (floorShapeKind === 'blocos') {
            mode = 'painting-floor-blocks'
            // Botão direito OU operação Subtrair apagam: ver `pincelDeBlocosApaga`.
            gestoDosBlocos.comecar(worldPoint, pincelDeBlocosApaga(floorOp, event.button), map.grid)
            return
          }
          // Balde é um clique só: não há arrasto para acompanhar.
          if (floorShapeKind === 'balde') {
            if (event.button === 0) encherAreaFechada(worldPoint)
            return
          }
          // CAMINHO: o ponto da mão, sem ímã (a curva segue o gesto). Apertar começa um
          // arrasto; soltar sem ter andado deixa o ponto, como o clique do corredor.
          if (floorShapeKind === 'caminho') {
            if (event.button !== 0) return
            corridorDraftPoints = [...corridorDraftPoints, worldPoint]
            caminhoArrastando = true
            caminhoPontosNoArrasto = 0
            drawCorridorDraft(null)
            return
          }
          const point = applySnap(worldPoint, map.grid, 'wall', event.altKey)
          if (floorShapeKind === 'corridor') {
            corridorDraftPoints = [...corridorDraftPoints, point]
            drawCorridorDraft(null)
            return
          }
          mode = 'drawing-floor'
          floorDraftStart = point
          return
        }

        if (activeTool === 'text') {
          // Caça 12/11 (E17, decisão 19): clicar num texto que já existe entra em edição NELE
          // (o teclado continua o texto); Ctrl (Cmd) + clique põe outro por cima.
          const textoNoClique = isFreeMoveModifier(event) ? null : findSelectableAt(clickSelectMap(map), worldPoint, pinosNoToque(map))
          if (textoNoClique !== null && textoNoClique.kind === 'drawing' && map.drawings.some((d) => d.id === textoNoClique.id && d.kind === 'text')) {
            setSelection(selectionOfItem({ kind: 'drawing', id: textoNoClique.id }))
            textEditingId = textoNoClique.id
            textEditingReplacesAll = false
            return
          }
          const point = applySnap(worldPoint, map.grid, 'wall', event.altKey)
          const id = crypto.randomUUID()
          const { addDrawing, drawColor, drawFontSize, drawFontFamily, setSelection: select } = useMapStore.getState()
          addDrawing(buildTextDrawing(id, point, drawColor, drawFontSize, drawFontFamily))
          select(selectionOfItem({ kind: 'drawing', id }))
          // O rótulo nasce PRONTO para receber o teclado, com o conteúdo
          // inicial ainda inteiro "selecionado" — a primeira letra o
          // substitui. É o gesto de todo editor de desenho: clicar com a
          // ferramenta Texto e sair digitando.
          textEditingId = id
          textEditingReplacesAll = true
          return
        }

        if (activeTool === 'eraser') {
          mode = 'erasing'
          passadaDaBorracha.abrir()
          passadaDaBorracha.cortar(worldPoint)
          return
        }

        if (activeTool === 'measure') {
          // Régua efêmera — não muda `mode` de propósito (mesmo padrão de
          // regionDraftPoints/polygonDraftPoints): pointermove/pointerup
          // checam `activeTool === 'measure' && measureDraftStart` direto,
          // sem depender da state machine de `mode`.
          measureDraftStart = applySnap(worldPoint, map.grid, 'wall', event.altKey)
          return
        }

        if (activeTool === 'select' && single?.kind === 'drawing') {
          // Travado (E2): nenhuma alça pega o desenho.
          const drawing = map.drawings.find((d) => d.id === single.id && canInteract(d))

          // B3 (bug3 "mover e redimensionar"): alça de canto de rect/ellipse,
          // ANTES de curve/line abaixo — um clique numa alça tem prioridade
          // sobre qualquer outro gesto dessa seleção. O polígono saiu daqui em
          // 08/10/2026: tem alça de vértice, logo abaixo.
          if (drawing && (drawing.kind === 'rect' || drawing.kind === 'ellipse')) {
            const box = drawingBoundingBox(drawing)
            const corner = box ? findBoxCornerHandleAt(box, worldPoint, camera.scale) : null
            if (corner !== null) {
              mode = 'resizing-drawing-corner'
              resizingDrawingId = single.id
              resizingDrawingCorner = corner
              resizingDrawingSnapshot = map
              return
            }
          }

          // Traço do Pincel e polígono (forma Polígono e pintura do balde):
          // alças de ponto-chave, como a sala livre (lib/pontosChave.ts). A
          // cheia arrasta o ponto e o trecho em volta acompanha; a vazada cria
          // um ponto-chave no meio do trecho e já sai arrastando, num Ctrl+Z só.
          if (drawing && editavelPorPontos(drawing)) {
            const alcas = alcasDoDesenho(drawing, camera.scale)
            const vertice = findNearestVertexHandleAt(alcas.vertices, worldPoint, camera.scale)
            if (vertice !== null) {
              const alca = alcas.vertices[vertice]
              startKeyPointDrag(drawing, alca.chave, alca, worldPoint, map)
              return
            }
            const meio = findNearestVertexHandleAt(alcas.meios, worldPoint, camera.scale)
            if (meio !== null) {
              const alca = alcas.meios[meio]
              const chave = useMapStore.getState().insertDrawingKeyPoint(single.id, alca.depoisDaChave)
              if (chave !== null) {
                startKeyPointDrag(drawing, chave, alca, worldPoint, null)
                return
              }
            }
          }

          // Onda 3, item 18 (Frente B) — círculo era o único Drawing sem
          // alça NENHUMA. Mesma alça de raio da Luz (drawLightRadiusHandle,
          // generalizada em drawEditHandles.ts), adaptando cx/cy pra x/y via
          // `circleDrawingRadiusHandle`.
          if (drawing && drawing.kind === 'circle' && isOnRadiusHandle(circleDrawingRadiusHandle(drawing), worldPoint, camera.scale)) {
            mode = 'resizing-drawing-radius'
            resizingDrawingId = single.id
            resizingDrawingSnapshot = map
            return
          }

          if (drawing && drawing.kind === 'curve') {
            const index = findVertexHandleAt(drawing.points, worldPoint, camera.scale)
            if (index !== null) {
              mode = 'dragging-curve-point'
              draggingCurveId = single.id
              draggingCurvePointIndex = index
              curveDragSnapshot = map
              return
            }

            // Ponto médio de cada trecho consecutivo (i, i+1) — Curva NÃO fecha
            // como polígono, então são length-1 midpoints, não length. Achou um
            // perto do clique: insere o ponto ali (mapFactory.insertCurvePoint)
            // e já entra arrastando ele, mesmo padrão "insere e já arrasta" do
            // midpoint de aresta de Região logo abaixo.
            const midpoints: Point[] = []
            for (let i = 0; i < drawing.points.length - 1; i += 1) {
              const a = drawing.points[i]
              const b = drawing.points[i + 1]
              midpoints.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
            }
            const midpointIndex = findVertexHandleAt(midpoints, worldPoint, camera.scale)
            if (midpointIndex !== null) {
              const midpoint = midpoints[midpointIndex]
              useMapStore.getState().insertCurvePoint(single.id, midpointIndex, midpoint.x, midpoint.y)
              mode = 'dragging-curve-point'
              draggingCurveId = single.id
              draggingCurvePointIndex = midpointIndex + 1
              // insertCurvePoint acima já empurrou seu próprio snapshot (o `map`
              // de antes da inserção) pro `past` — o drag do ponto recém-criado
              // que começa agora não deve commitar um segundo, senão um Ctrl+Z
              // só desfaria o arrasto e deixaria o ponto inserido (sem forma) pra
              // trás, exigindo um segundo Ctrl+Z pra remover a inserção em si.
              curveDragSnapshot = null
              return
            }
          }

          if (drawing && drawing.kind === 'line') {
            const index = findVertexHandleAt(
              [{ x: drawing.x1, y: drawing.y1 }, { x: drawing.x2, y: drawing.y2 }],
              worldPoint,
              camera.scale,
            )
            if (index !== null) {
              mode = 'dragging-line-point'
              draggingLineId = single.id
              // findVertexHandleAt é genérico sobre number; o array de entrada
              // tem exatamente 2 pontos (x1,y1 e x2,y2), então o índice retornado
              // só pode ser 0 ou 1 — o mesmo par que updateLinePoint espera.
              draggingLinePointIndex = index as 0 | 1
              pointGuideBoxes = startPointGuides({ drawings: [single.id] }, 'wall-ends')
              return
            }
          }
        }

        // Alças da escada selecionada: antes do arrasto do corpo (o hit-test
        // genérico lá embaixo pegaria a escada e a moveria inteira). Escada
        // travada, ou na camada travada, não começa nada aqui.
        if (activeTool === 'select' && single?.kind === 'stair' && event.button === 0 && stairHandleGesture.begin(single.id, worldPoint, camera.scale)) {
          mode = 'resizing-stair'
          updateCursor()
          return
        }
        // Alça de girar da escada (a bolinha da sala e do objeto, acima da caixa dela):
        // depois das alças de tamanho e curva, que seguem como eram.
        if (activeTool === 'select' && single?.kind === 'stair' && event.button === 0 && roomRotateGesture.beginStair(single.id, worldPoint, camera.scale)) {
          mode = 'rotating-room'
          redrawEditHandles()
          updateCursor()
          return
        }

        if (activeTool === 'select' && single?.kind === 'light') {
          const light = map.lights.find((l) => l.id === single.id)
          if (light && isOnRadiusHandle(light, worldPoint, camera.scale)) {
            mode = 'dragging-light-radius'
            draggingLightId = light.id
            lightRadiusDragSnapshot = map
            return
          }
        }

        // Alça de ponta da PORTA selecionada (pixi/doorEndGesture.ts): antes das
        // bolinhas da parede solta e das alças da sala dona — o chip da ponta é
        // o que está por cima ali.
        if (activeTool === 'select' && single?.kind === 'wall' && event.button === 0 && doorEndGesture.begin(single.id, worldPoint, camera.scale)) {
          mode = 'resizing-door'
          updateCursor()
          return
        }

        if (activeTool === 'select' && single?.kind === 'wall') {
          const wall = map.walls.find((w) => w.id === single.id)
          // A porta não tem bolinha de ponta: a ponta dela anda pela alça da porta, ao longo da parede.
          if (wall && wall.regionId === undefined && wall.door === null) {
            const index = findVertexHandleAt(
              [{ x: wall.x1, y: wall.y1 }, { x: wall.x2, y: wall.y2 }],
              worldPoint,
              camera.scale,
            )
            if (index !== null) {
              mode = 'dragging-wall-point'
              draggingWallPointId = wall.id
              // findVertexHandleAt é genérico sobre number; o array de entrada
              // tem exatamente 2 pontos (x1,y1 e x2,y2), então o índice retornado
              // só pode ser 0 ou 1 — o mesmo par que updateWallPoint espera.
              draggingWallPointIndex = index as 0 | 1
              // A outra ponta fica parada o gesto inteiro: é a âncora do grude
              // de ângulo e entra nas candidatas da guia, como o ponto de partida
              // ao desenhar (`DraftGuide.endBoxes`) — a guia magenta acende
              // quando a ponta puxada cai na reta dela.
              const outraPonta = index === 0 ? { x: wall.x2, y: wall.y2 } : { x: wall.x1, y: wall.y1 }
              pointDragSnapshot = map
              pointDragAnchors = [outraPonta]
              pointGuideBoxes = [...startPointGuides({ walls: [wall.id] }, 'wall-ends'), pointBox(outraPonta)]
              return
            }
          }
        }

        // B3 (bug3 "mover e redimensionar"): alça de canto de Token/Prop.
        // Respeita `canInteract` (item travado não ganha alça de resize),
        // mesmo padrão de dragging-token/dragging-prop mais abaixo.
        if (activeTool === 'select' && single?.kind === 'token') {
          const token = map.tokens.find((t) => t.id === single.id)
          // Ficha-pino (MAPA DE CONTINENTE) não tem alça de canto (`drawEditHandles`): o aperto ali arrasta o pino.
          if (token && canInteract(token) && !pinosDaCena(map).has(token.id)) {
            const corner = findBoxCornerHandleAt(tokenBoundingBox(token, map.grid), worldPoint, camera.scale)
            if (corner !== null) {
              mode = 'resizing-token'
              resizingTokenId = token.id
              resizingTokenSnapshot = map
              return
            }
          }
        }

        // ALÇAS DO CARIMBO (16/11/2026): o chip de canto muda o tamanho e a bolinha gira,
        // como no objeto — antes do arrasto do corpo, que pegaria o carimbo e o moveria.
        // Travado, ou na camada travada, não começa nada aqui (os dois `begin` conferem).
        if (activeTool === 'select' && single?.kind === 'carimbo' && event.button === 0) {
          if (carimboAlcaGesture.begin(single.id, worldPoint, camera.scale)) {
            mode = 'resizing-carimbo'
            updateCursor()
            return
          }
          if (roomRotateGesture.beginCarimbo(single.id, worldPoint, camera.scale)) {
            mode = 'rotating-room'
            redrawEditHandles()
            updateCursor()
            return
          }
        }

        if (activeTool === 'select') {
          let editRegionId: string | null = null
          if (single?.kind === 'region') {
            editRegionId = single.id
          } else if (single?.kind === 'wall') {
            const wall = map.walls.find((w) => w.id === single.id)
            if (wall && wall.regionId !== undefined) editRegionId = wall.regionId
          }

          if (editRegionId !== null) {
            const region = map.regions.find((r) => r.id === editRegionId)
            // `canInteract`: travada agora fica SELECIONADA, então as alças de
            // canto/vértice/midpoint passariam a ser alcançáveis. Travado vale
            // pra geometria também, não só pro corpo.
            if (region && canInteract(region)) {
              // Alça de girar (bolinha acima da Sala): antes do canto — ela
              // fica FORA da sala, e é o que está por cima nesse ponto.
              if (region.room && roomRotateGesture.begin(editRegionId, worldPoint, camera.scale)) {
                mode = 'rotating-room'
                redrawEditHandles()
                updateCursor()
                return
              }
              // Sala retangular (Region.room?.shape === 'rect'): resize SÓ
              // pelos 4 cantos (findRoomCornerHandleAt, lib/handleHitArea.ts) — nunca cai
              // no arrasto de vértice/midpoint genérico abaixo, que deixaria a
              // sala virar um quadrilátero torto e dessincronizaria as 4
              // paredes vinculadas (resizeRoomCornerLive já cuida da sync,
              // ver mapFactory.ts). Girada torta, o canto estica no eixo
              // dela (`hasRoomCornerHandles`, pedido de 11/11/2026).
              if (region.room?.shape === 'rect') {
                const corner = hasRoomCornerHandles(region.points) ? findRoomCornerHandleAt(region.points, worldPoint, camera.scale) : null
                if (corner !== null) {
                  mode = 'resizing-room-corner'
                  resizingRoomId = editRegionId
                  resizingCorner = corner
                  roomCornerDragSnapshot = map
                  return
                }
              } else {
                const vertexIndex = findVertexHandleAt(region.points, worldPoint, camera.scale)
                if (vertexIndex !== null) {
                  mode = 'dragging-region-point'
                  draggingRegionId = editRegionId
                  draggingRegionPointIndex = vertexIndex
                  pointDragSnapshot = map
                  pointDragAnchors = vizinhosDoVertice(region.points, vertexIndex)
                  pointGuideBoxes = [...startPointGuides({ regions: [editRegionId] }, 'room-vertices'), ...pointDragAnchors.map(pointBox)]
                  return
                }

                const midpoints = regionEdgeMidpoints(region.points)
                const midpointIndex = findVertexHandleAt(midpoints, worldPoint, camera.scale)
                if (midpointIndex !== null) {
                  const midpoint = midpoints[midpointIndex]
                  useMapStore.getState().insertRegionPoint(editRegionId, midpointIndex, midpoint.x, midpoint.y, crypto.randomUUID())
                  mode = 'dragging-region-point'
                  draggingRegionId = editRegionId
                  draggingRegionPointIndex = midpointIndex + 1
                  // Sem `pointDragSnapshot`: o `insertRegionPoint` acima já é o
                  // passo de desfazer deste gesto (um Ctrl+Z tira o vértice
                  // novo, onde quer que ele tenha parado). Os vizinhos do
                  // vértice novo são as duas pontas do lado em que ele nasceu.
                  pointDragSnapshot = null
                  const depoisDoLado = region.points[(midpointIndex + 1) % region.points.length]
                  pointDragAnchors = [
                    { x: region.points[midpointIndex].x, y: region.points[midpointIndex].y },
                    { x: depoisDoLado.x, y: depoisDoLado.y },
                  ]
                  pointGuideBoxes = [...startPointGuides({ regions: [editRegionId] }, 'room-vertices'), ...pointDragAnchors.map(pointBox)]
                  return
                }
              }
            }
          }
        }

        // A4 — arrastar o nome da Sala move só o rótulo, e só quando a Sala
        // JÁ ESTÁ SELECIONADA. Vem antes do hit-test de corpo: o nome fica
        // dentro da sala, e sem esta exceção o gesto arrastaria a sala.
        //
        // A condição "já selecionada" é nova (passeio de 17/09/2026). O nome
        // nasce no MEIO da sala, então quem pega o cômodo pelo meio para
        // levá-lo a outro canto — o gesto que a dica da ferramenta promete,
        // "Arraste o corpo do item para mover" — caía aqui: a sala ficava
        // parada e só marcada de amarelo, enquanto o nome escapulia dela e
        // ia parar por cima do cômodo vizinho. Só um SEGUNDO arrasto movia,
        // e movia porque o nome já tinha saído de baixo do cursor. Agora o
        // primeiro arrasto seleciona E move a sala no mesmo gesto (cai no
        // `dragging-region-body` lá embaixo), e o ajuste fino do rótulo
        // continua sendo o segundo gesto, com a sala destacada.
        //
        // Com grupo (2+) o arrasto do grupo continua valendo, e Shift
        // continua sendo "somar à seleção".
        if (activeTool === 'select' && !event.shiftKey && single?.kind === 'region') {
          // Nome em pílula não tem plaquinha a arrastar: o arrasto ali move a sala.
          const labelRegion = findRoomLabelAt(
            regioesSemPilula(visibleRegions(doPisoEmEdicao(map).regions, map.hiddenLayers), nomesDosLugaresLigados(map)),
            worldPoint,
            map.grid,
            camera.scale,
          )
          if (labelRegion?.room && labelRegion.id === single.id) {
            setSelection(selectionOfItem({ kind: 'region', id: labelRegion.id }))
            if (canInteract(labelRegion)) {
              mode = 'dragging-room-label'
              arrastoDoRotulo.comecar(labelRegion.id, map, worldPoint, labelRegion.room.labelOffset ?? { x: 0, y: 0 })
            } else {
              mode = 'idle'
            }
            lastPoint = { x: event.global.x, y: event.global.y }
            updateCursor()
            return
          }
        }

        // N3 "ferramenta de seleção de área": clicar DENTRO do bounding box
        // de um grupo já fechado por um marquee anterior arrasta o grupo
        // inteiro — tem prioridade sobre o hit-test de item único logo
        // abaixo, mesmo quando o clique cai exatamente sobre uma das
        // entidades do grupo (é assim que "arrastar o grupo" continua
        // funcionando clicando em qualquer parte dele, não só no vazio entre
        // os itens).
        // Onda 4, item 24 — clicar DENTRO do bounding box de um grupo (2+
        // itens JÁ selecionados, Shift+clique ou marquee mesclado) arrasta o
        // grupo inteiro. Tem prioridade sobre o hit-test de item único logo
        // abaixo, mesmo quando o clique cai exatamente sobre uma das
        // entidades do grupo (é assim que "arrastar o grupo" continua
        // funcionando clicando em qualquer parte dele, não só no vazio entre
        // os itens). Com 0 ou 1 item selecionado não há "grupo" — cai direto
        // no hit-test normal.
        if (activeTool === 'select' && selection.length > 1) {
          const bounds = areaSelectionBounds(map, selectionToAreaSelection(selection))
          if (
            bounds &&
            worldPoint.x >= bounds.minX &&
            worldPoint.x <= bounds.maxX &&
            worldPoint.y >= bounds.minY &&
            worldPoint.y <= bounds.maxY
          ) {
            mode = 'dragging-area-selection'
            areaSelectionDragBefore = map
            segurarNoArrasto(selection)
            bodyGuideDrag = startSelectionGuideDrag(worldPoint)
            lastPoint = { x: event.global.x, y: event.global.y }
            return
          }
        }

        // Ctrl (Cmd) segurado: o laço de seleção abre mesmo em cima de sala,
        // caminho, pino ou zona — o mapa cheio quase não deixa vazio para
        // começar o retângulo. Em cima do que já está selecionado o gesto segue
        // sendo mover livre das guias (`ctrlStartsMarquee`). Depois das alças
        // e do arrasto de grupo de propósito: esses só pegam o que já está
        // selecionado. Em cima de FICHA não selecionada o laço abre, mas o
        // arrasto é dela (`ctrlPressPicksToken`, pedido do mestre de 10/11/2026).
        if (activeTool === 'select' && isFreeMoveModifier(event)) {
          const ctrlHit = findSelectableAt(clickSelectMap(map), worldPoint, pinosNoToque(map)) ?? floorHitAt(map, worldPoint)
          const pressedOnSelected = ctrlHit ? selectionHas(selection, { kind: ctrlHit.kind, id: ctrlHit.id }) : false
          if (ctrlStartsMarquee(event, pressedOnSelected)) {
            const travada = camadaTravadaNoPiso(map, useMapStore.getState().pisoAtivo, worldPoint, pinosNoToque(map)) !== null
            areaMarqueeClickItem = ctrlHit && !travada ? { kind: ctrlHit.kind, id: ctrlHit.id } : null
            const fichaSobCtrl = ctrlHit?.kind === 'token' && !travada ? map.tokens.find((t) => t.id === ctrlHit.id) : undefined
            ctrlTokenPress =
              fichaSobCtrl !== undefined && ctrlPressPicksToken(event, canInteract(fichaSobCtrl))
                ? { tokenId: fichaSobCtrl.id, pressScreen: { x: event.global.x, y: event.global.y }, pegouEm: worldPoint }
                : null
            mode = 'area-marquee-drag'
            areaMarqueeStart = worldPoint
            lastPoint = { x: event.global.x, y: event.global.y }
            updateCursor()
            return
          }
        }

        // Pino antes do hit-test geral: ele é desenhado POR CIMA de tudo, e o
        // que está por cima é o que o dedo acerta. Fica fora de `selection`
        // (igual à zona oculta), então abre o painel — e, destravado, o gesto
        // segue como arrasto do próprio pino em vez de encerrar aqui.
        if (activeTool === 'select') {
          // PAPEL NO CHÃO (20/11/2026): o chip de canto do papel escolhido muda o
          // tamanho. Antes do selo e do pino: o chip é desenhado por cima de tudo,
          // na camada das alças, e só existe no papel que o mestre escolheu.
          const papelEscolhido = useDocumentosDoMestreStore.getState().papelSelecionado
          const cantoDoPapel = papelEscolhido !== null && event.button === 0 ? papelGesture.comecarAlca(papelEscolhido, worldPoint, map.grid, camera.scale) : null
          if (cantoDoPapel !== null) {
            mode = 'resizing-papel'
            hoverCorner = cantoDoPapel
            lastPoint = { x: event.global.x, y: event.global.y }
            updateCursor()
            return
          }
          // SELO DO DESAFIO (21/11/2026, "não consigo mudar de lugar... aumentar e
          // diminuir de tamanho"): o chip de canto do selo aberto na página Jogos
          // muda o tamanho. Antes do corpo: o chip é desenhado na camada das alças.
          const seloEscolhido = event.button === 0 ? seloEscolhidoNoPiso(map) : undefined
          // A alça de girar do selo escolhido, antes do chip (fica acima da caixa, sem disputa).
          if (seloEscolhido !== undefined && seloGesture.comecarGiro(seloEscolhido.id, worldPoint, pinSizeScale(camera.scale), pinSizeFloor(camera.scale), camera.scale)) {
            mode = 'rotating-selo'
            lastPoint = { x: event.global.x, y: event.global.y }
            updateCursor()
            redrawEditHandles()
            return
          }
          const cantoDoSelo =
            seloEscolhido === undefined ? null : seloGesture.comecarAlca(seloEscolhido.id, worldPoint, pinSizeScale(camera.scale), pinSizeFloor(camera.scale), camera.scale)
          if (cantoDoSelo !== null) {
            mode = 'resizing-selo'
            hoverCorner = cantoDoSelo
            lastPoint = { x: event.global.x, y: event.global.y }
            updateCursor()
            return
          }
          // DESAFIOS: o selo também é desenhado por cima de tudo. Como o papel no
          // chão: o botão esquerdo SEGURA o selo posto num ponto; soltar sem andar
          // é o toque, que abre a ficha na página Jogos, e andar além da folga é
          // arrasto, que leva o selo e não abre nada (`seloNoMapaGesture.ts`). O
          // selo num objeto anda com o objeto: o clique abre a ficha na hora.
          const selo = seloAt(map, worldPoint)
          if (selo !== null) {
            // O selo é exclusivo, como o papel escolhido: o conjunto, o pino e o papel soltam.
            const escolha = useMapStore.getState()
            if (escolha.selection.length > 0) escolha.setSelection(EMPTY_SELECTION)
            if (escolha.selectedPinId !== null) escolha.setSelectedPin(null)
            useDocumentosDoMestreStore.getState().selecionarPapel(null)
            lastPoint = { x: event.global.x, y: event.global.y }
            if (event.button === 0 && seloGesture.apertar(selo.id, worldPoint, { x: event.global.x, y: event.global.y })) {
              mode = 'dragging-selo'
              updateCursor()
              return
            }
            // O selo do ponto 2 ou 3 da cooperação abre a ficha do desafio dele.
            useDesafiosStore.getState().abrir(seloDoPonto(selo.id).desafioId)
            useLivroDoMestreStore.getState().abrirPagina('jogos')
            updateCursor()
            return
          }
          const pin = pinAt(map, worldPoint)
          // FASE 4: Shift+clique no pino o soma (ou tira) da seleção comum, como
          // qualquer item: pino, água e carimbo num conjunto só. O pino da
          // escada anda com a escada e fica de fora; a camada travada barra.
          if (pin && event.shiftKey && event.button === 0) {
            const gesto = gestoNoPino(map, pin)
            if (gesto.tipo === 'barrado') avisarCamadaTravada(gesto.camada)
            else if (!isStairPin(pin)) useMapStore.getState().alternarNaSelecao({ kind: 'pin', id: pin.id })
            mode = 'idle'
            lastPoint = { x: event.global.x, y: event.global.y }
            updateCursor()
            return
          }
          if (pin) {
            const abriu = abrirETalvezArrastarPino(map, pin, worldPoint)
            // Pino de viagem: soltar sem arrastar atravessa a passagem (no
            // pointerup); arrastar continua movendo o pino, como qualquer pino.
            travelPress = abriu && pin.kind === 'viagem' && event.button === 0 ? { pinId: pin.id, x: event.global.x, y: event.global.y, moved: false } : null
            lastPoint = { x: event.global.x, y: event.global.y }
            updateCursor()
            return
          }
          // DOCUMENTOS: o papel no chão. Depois do pino: o papel é desenhado por baixo dele.
          // Pedido de 20/11/2026 ("não consigo mover o documento"): o botão esquerdo
          // ESCOLHE o papel (contorno e chips de canto; o Delete o tira do mapa) e o
          // segura. Soltar sem andar é o toque, que abre a ficha do documento na
          // página Documentos, como o selo abre a do desafio em Jogos; andar além
          // da folga é arrasto, que leva o papel e não abre nada (`papelNoMapaGesture.ts`).
          const papel = papelAt(map, worldPoint)
          if (papel !== undefined && event.button === 0 && papelGesture.apertar(papel.id, worldPoint, { x: event.global.x, y: event.global.y })) {
            // O papel escolhido é exclusivo, como o pino aberto: o conjunto e o pino soltam.
            const escolha = useMapStore.getState()
            if (escolha.selection.length > 0) escolha.setSelection(EMPTY_SELECTION)
            if (escolha.selectedPinId !== null) escolha.setSelectedPin(null)
            useDocumentosDoMestreStore.getState().selecionarPapel(papel.id)
            mode = 'dragging-papel'
            lastPoint = { x: event.global.x, y: event.global.y }
            updateCursor()
            return
          }
          // Clique fora do papel escolhido o solta (o conjunto solta pelo caminho de sempre, abaixo).
          useDocumentosDoMestreStore.getState().selecionarPapel(null)
          if (papel !== undefined) {
            useDocumentosDoMestreStore.getState().abrir(papel.docId)
            useLivroDoMestreStore.getState().abrirPagina('documentos')
            lastPoint = { x: event.global.x, y: event.global.y }
            updateCursor()
            return
          }
        }

        // Zona oculta na frente da sala e do chão: o clique no "tapete" abre a
        // ZONA no painel ("Zona oculta"), sem trocar para a ferramenta Zona.
        // Ficha, objeto, parede e escada dentro dela seguem ganhando o clique
        // (`findConcealZoneForSelect`). Antes da camada travada: a zona não
        // mora em camada, então uma sala travada embaixo não a esconde.
        // Shift segue construindo o conjunto — a zona fica fora de `selection`.
        if (activeTool === 'select' && event.button === 0 && !event.shiftKey) {
          const zona = findConcealZoneForSelect(doPisoEmEdicao(map), worldPoint, pinosNoToque(map))
          if (zona !== null) {
            useMapStore.getState().setSelectedConcealZone(zona.id)
            mode = 'idle'
            lastPoint = { x: event.global.x, y: event.global.y }
            updateCursor()
            return
          }
        }

        // NOMES DOS LUGARES: a pílula fica por cima do chão (só ficha, zona e pino
        // por cima dela), então o clique nela é no LUGAR que ela nomeia: seleciona
        // a sala e abre o painel. Arrastar não move nada — a pílula não é alça, e
        // um continente arrastado pelo nome seria um susto. Shift segue somando.
        if (activeTool === 'select' && event.button === 0 && !event.shiftKey) {
          const naPilula = nomesDosLugares.lugarEm(event.global.x, event.global.y)
          const fichaPorCima = naPilula !== null && findSelectableAt(clickSelectMap(map), worldPoint, pinosNoToque(map))?.kind === 'token'
          if (naPilula !== null && !fichaPorCima) {
            if (map.lockedLayers.includes('salas')) avisarCamadaTravada('salas')
            else setSelection(selectionOfItem({ kind: 'region', id: naPilula }))
            mode = 'idle'
            lastPoint = { x: event.global.x, y: event.global.y }
            updateCursor()
            return
          }
        }

        // Camada travada barra o GESTO, não só a seleção.
        //
        // `clickSelectMap`/`hitTestMap` tiram do mapa os itens de camada
        // travada ANTES do hit-test — e com o item fora do array a cadeia de
        // prioridade seguia em frente e acertava o que estava EMBAIXO dele.
        // Quem travava a camada Tokens justamente para não esbarrar num token
        // arrastava a SALA inteira por baixo dele: luz, escada e rótulo iam
        // junto, sem aviso nenhum (jornada e2e/task-jornada-camada-travada).
        // `findLockedLayerAt` pergunta, no mapa CRU do piso em edição, quem
        // está por cima neste ponto (item de outro piso não se vê e não barra); se a camada desse item estiver travada, o gesto para aqui:
        // `mode` fica 'idle' (nenhum branch de pointermove reage), a seleção
        // de antes continua de pé e o aviso diz POR QUE nada aconteceu.
        //
        // Só no caminho do hit-test genérico de propósito: alça de resize,
        // vértice de sala e arrasto de grupo, acima, trabalham sobre itens JÁ
        // selecionados — e travar uma camada remove os itens dela da seleção
        // (mapStore.toggleLayerLock), então nenhum deles alcança item travado.
        const lockedLayer = camadaTravadaNoPiso(map, useMapStore.getState().pisoAtivo, worldPoint, pinosNoToque(map))
        if (lockedLayer !== null) {
          mode = 'idle'
          avisarCamadaTravada(lockedLayer)
          lastPoint = { x: event.global.x, y: event.global.y }
          updateCursor()
          return
        }

        const hit = findSelectableAt(clickSelectMap(map), worldPoint, pinosNoToque(map)) ?? floorHitAt(map, worldPoint)
        if (hit && event.shiftKey) {
          // Onda 4, item 24 — Shift+clique soma/tira ESTE item da seleção,
          // sem iniciar nenhum arrasto neste gesto (o gesto de Shift+clique é
          // "construir o conjunto"; mover o conjunto é um clique separado,
          // dentro do bounding box acima, ou Shift+arrastar pra somar uma
          // área inteira — ver 'area-marquee-drag' mais abaixo). `mode` fica
          // 'idle': nenhum branch de pointermove reage a um clique parado.
          // Fase 4: o pino e a zona abertos no painel entram no conjunto (`alternarNaSelecao`).
          useMapStore.getState().alternarNaSelecao({ kind: hit.kind, id: hit.id })
          mode = 'idle'
          lastPoint = { x: event.global.x, y: event.global.y }
          updateCursor()
          return
        }
        // Agrupar objetos (Ctrl+G): um clique num membro pega o grupo inteiro,
        // e o mesmo gesto já arrasta todos juntos — o arrasto da seleção de
        // vários logo acima, só que sem precisar laçar de novo. Alt+arrastar
        // segue duplicando só o item (Onda 3, item 13).
        if (hit && !event.altKey) {
          const grupo = selectionOnClick(map, { kind: hit.kind, id: hit.id })
          if (grupo.length > 1) {
            setSelection(grupo)
            mode = 'dragging-area-selection'
            areaSelectionDragBefore = map
            segurarNoArrasto(grupo)
            bodyGuideDrag = startSelectionGuideDrag(worldPoint)
            lastPoint = { x: event.global.x, y: event.global.y }
            updateCursor()
            return
          }
        }
        if (hit) {
          // Seleciona SEMPRE, mesmo travado — é como o usuário alcança o
          // toggle "Travado" em ItemTransformControls pra destravar. Só o
          // MODO de arrasto abaixo é condicionado a `canInteract` (F3,
          // contrato do agente C4): item travado permanece com `mode`
          // parado em 'idle' (valor já vigente entre gestos), então nenhum
          // branch de pointermove reage e o item não se move. Clique SEM
          // Shift SUBSTITUI o conjunto por este item só (mesmo comportamento
          // de sempre) — o caso Shift já retornou acima.
          setSelection(selectionOfItem({ kind: hit.kind, id: hit.id }))
          if (hit.kind === 'token') {
            const token = map.tokens.find((t) => t.id === hit.id)
            if (token && canInteract(token)) {
              mode = 'dragging-token'
              // Onda 1, item 3 (Frente F) — snapshot de ANTES do gesto (e de
              // qualquer clonagem por Alt logo abaixo), pra fechar o arrasto
              // inteiro (40 pointermove) num Ctrl+Z só no pointerup/
              // pointerupoutside (moveTokenLive não empurra histórico).
              tokenDragSnapshot = map
              // Origem do contador de quadrados: onde a PEÇA está agora. Vale
              // igual no Alt+arrastar — a cópia nasce exatamente aqui.
              tokenDragOrigin = { x: token.x, y: token.y }
              tokenDragPegada = pinosDaCena(map).has(token.id) ? { x: token.x - worldPoint.x, y: token.y - worldPoint.y } : { x: 0, y: 0 }
              tokenDragLastShown = null
              tokenDragLifted = false
              // Onda 3, item 13 (Alt+arrastar duplica) — o Alt arma a cópia, e
              // o gesto arrasta a CÓPIA assim que passa da folga de clique; o
              // original fica onde estava (`startPieceDrag`). Ver
              // `cloneForAltDrag` para a nota sobre Alt="inverter snap".
              startPieceDrag(event, hit.id, { kind: 'token', entity: token }, (id) => {
                draggingTokenId = id
                segurarNoArrasto([{ kind: 'token', id }])
                startTokenGuides(id)
              })
            }
          } else if (hit.kind === 'prop') {
            const prop = map.props.find((p) => p.id === hit.id)
            if (prop && canInteract(prop)) {
              mode = 'dragging-prop'
              propDragSnapshot = map
              startPieceDrag(event, hit.id, { kind: 'prop', entity: prop }, (id) => {
                bodyGuideDrag = startPropGuideDrag(id, worldPoint)
              })
            }
          } else if (hit.kind === 'wall') {
            mode = 'dragging-wall-body'
            bodyDragSnapshot = map
            const wall = map.walls.find((w) => w.id === hit.id)
            startPieceDrag(event, hit.id, wall === undefined ? null : { kind: 'wall', entity: wall }, (id) => {
              draggingWallBodyId = id
              // Parede de sala leva a sala inteira (`moveWall` → `moveRegion`): o
              // arrasto é o da sala, com guias pela caixa dela. A cópia do
              // Alt+arrastar (outro id) nasce solta (`cloneWall`) e segue como parede solta.
              const salaDaParede = id === hit.id ? wall?.regionId : undefined
              bodyGuideDrag = salaDaParede === undefined ? startWallGuideDrag(id, worldPoint) : startRoomGuideDrag(salaDaParede, worldPoint)
            })
          } else if (hit.kind === 'region') {
            // `canInteract`: desde que `clickSelectMap` passou a deixar a
            // Região travada chegar no hit-test, é ESTE ponto que segura o
            // "não move" — mesmo padrão das alças de Token/Prop acima. Sem a
            // checagem aqui, travar só teria tirado o item do clique, que é
            // exatamente o defeito que estamos consertando.
            const region = map.regions.find((r) => r.id === hit.id)
            if (region && canInteract(region)) {
              mode = 'dragging-region-body'
              bodyDragSnapshot = map
              altDragRegionSource = null
              startPieceDrag(event, hit.id, { kind: 'region', entity: region }, (id) => {
                draggingRegionBodyId = id
                // A cópia (outro id) lembra de que sala veio: no pointerup ela não vira filha da original.
                if (id !== hit.id) altDragRegionSource = region.id
                bodyGuideDrag = startRoomGuideDrag(id, worldPoint)
              })
            }
          } else if (hit.kind === 'stair') {
            // B3 (bug3 "mover e redimensionar"): wiring que faltava — a ação
            // já existia na store (moveStair), só não tinha gesto nenhum a
            // chamando (selectionHitTest.ts documenta isso explicitamente).
            mode = 'dragging-stair-body'
            bodyDragSnapshot = map
            const stair = map.stairs.find((s) => s.id === hit.id)
            startPieceDrag(event, hit.id, stair === undefined ? null : { kind: 'stair', entity: stair }, (id) => {
              bodyGuideDrag = startStairGuideDrag(id, worldPoint)
            })
          } else if (hit.kind === 'floor') {
            // Mesmo esquema de corpo de wall/region/stair: snapshot de antes
            // do gesto, pointermove com moveFloorPieceLive, 1 undo no pointerup.
            mode = 'dragging-floor-body'
            bodyDragSnapshot = map
            const piece = map.floor.find((p) => p.id === hit.id)
            startPieceDrag(event, hit.id, piece === undefined ? null : { kind: 'floor', entity: piece }, (id) => {
              bodyGuideDrag = startFloorGuideDrag(id, worldPoint)
            })
          } else if (hit.kind === 'carimbo') {
            // CARIMBO (Fase 2, 15/11/2026): anda pelo MESMO arrasto da seleção de
            // vários (`moveSelectionLive`), um passo no Ctrl+Z ao soltar. O
            // travado é selecionado (o cadeado está na ficha) mas não anda.
            const carimbo = carimboPorId(map.carimbos, hit.id)
            if (carimbo !== undefined && carimboDestravado(carimbo)) {
              mode = 'dragging-area-selection'
              areaSelectionDragBefore = map
              segurarNoArrasto([])
              bodyGuideDrag = startSelectionGuideDrag(worldPoint)
            }
          } else if (hit.kind === 'drawing') {
            // Caça 12/11 (E2): desenho travado é selecionado (o interruptor está na ficha) mas não anda.
            const drawing = map.drawings.find((d) => d.id === hit.id && canInteract(d))
            if (drawing && drawing.kind === 'curve') {
              mode = 'dragging-curve-body'
              curveDragSnapshot = map
              startPieceDrag(event, hit.id, { kind: 'drawing', entity: drawing }, (id) => {
                bodyGuideDrag = startDrawingGuideDrag(id, worldPoint, useMapStore.getState().moveCurveLive)
              })
            } else if (drawing) {
              // line/circle/text/freehand/rect/ellipse/polygon: todos movem
              // via moveDrawing genérico (mapFactory.ts) — B3 (bug3 "mover e
              // redimensionar"), mesmo mecanismo que só 'line' usava antes
              // desta fase. Nome do mode/variáveis ficou "line-body" por não
              // tocar a union `mode` mais do que o necessário.
              mode = 'dragging-line-body'
              bodyDragSnapshot = map
              startPieceDrag(event, hit.id, { kind: 'drawing', entity: drawing }, (id) => {
                bodyGuideDrag = startDrawingGuideDrag(id, worldPoint, useMapStore.getState().moveDrawingLive)
              })
            } else {
              mode = 'idle'
            }
          } else {
            mode = 'idle'
          }
          // Clique SEM Shift já substituiu `selection` por este item só,
          // logo acima — nada a mais a invalidar aqui (antes disto existia
          // um segundo campo `areaSelection` paralelo que precisava ser
          // limpo à parte; não existe mais).
        } else {
          // Clique/arrasto em espaço vazio (o caso "dentro do grupo já
          // fechado" já foi resolvido ANTES do hit-test, acima).
          //
          // 17/09/2026 — com a ferramenta Selecionar, ESTE gesto é o
          // retângulo de seleção, com ou sem Shift. Antes, o retângulo só
          // nascia com Shift no pointerdown e o mesmo arrasto sem Shift
          // panava a câmera E limpava a seleção; ninguém descobria o Shift
          // sozinho, e o pedido do usuário era literalmente "capacidade de
          // selecionar tudo com mouse".
          //
          // O que cada um significa é decidido no pointerup, por
          // `classifyMarqueeGesture` (lib/areaSelection.ts) — aqui o gesto
          // ainda não tem tamanho: quase parado = clique no vazio (larga a
          // seleção, como sempre foi); arrasto sem Shift = a área SUBSTITUI
          // a seleção; arrasto com Shift = a área SOMA. Por isso este bloco
          // NÃO chama mais `setSelection(EMPTY_SELECTION)`: limpar aqui
          // apagaria a seleção que um Shift+arrasto vem justamente somar.
          //
          // Mover a vista não morreu e não mudou de lugar: botão do meio e
          // Espaço+arrastar continuam panando em QUALQUER ferramenta, os dois
          // lá em cima, antes de qualquer if de ferramenta (cobertos por
          // e2e/task-middle-button-pan.spec.ts). Enquanto o retângulo está
          // aberto, `marqueeHint` diz isso dentro dele.
          //
          // Errar o token JÁ selecionado por poucos px não pode custar a
          // seleção nem o enquadramento (passeio cego de 16/09/2026: virava
          // arrasto da vista E limpava a seleção, sem aviso). Dentro da folga,
          // o gesto é o que a pessoa quis — arrastar o token destacado.
          const selectedToken = single?.kind === 'token' ? map.tokens.find((t) => t.id === single.id) ?? null : null
          const grabBox = selectedToken ? tokenBoundingBox(selectedToken, map.grid) : null
          const nearSelectedToken =
            grabBox !== null &&
            worldPoint.x >= grabBox.minX - SELECTED_TOKEN_GRAB_SLOP &&
            worldPoint.x <= grabBox.maxX + SELECTED_TOKEN_GRAB_SLOP &&
            worldPoint.y >= grabBox.minY - SELECTED_TOKEN_GRAB_SLOP &&
            worldPoint.y <= grabBox.maxY + SELECTED_TOKEN_GRAB_SLOP

          if (
            activeTool === 'select' &&
            !event.shiftKey &&
            selectedToken &&
            nearSelectedToken &&
            canInteract(selectedToken)
          ) {
            // Shift continua tendo prioridade sobre a folga do token (era a
            // ordem de antes: o `if` do Shift vinha primeiro) — com Shift o
            // gesto é sempre construir conjunto, nunca arrastar um item.
            mode = 'dragging-token'
            tokenDragSnapshot = map
            draggingTokenId = selectedToken.id
            segurarNoArrasto([{ kind: 'token', id: selectedToken.id }])
            // Mesma origem do ramo de cima: pegar a ficha pela folga em volta
            // do disco não pode contar quadrado que ela não andou.
            tokenDragOrigin = { x: selectedToken.x, y: selectedToken.y }
            tokenDragLastShown = null
            tokenDragLifted = false
            startTokenGuides(selectedToken.id)
          } else if (activeTool === 'select') {
            // FASE 4: a água, o risco do Barranco e (com Shift) a zona debaixo do
            // ponto. São áreas grandes: arrastar em cima deles continua sendo o
            // laço; o CLIQUE os seleciona (`areaMarqueeClickItem`, no pointerup).
            // Já selecionado sozinho, apertar nele e arrastar o move (um Ctrl+Z).
            const doTerreno = itemDoTerrenoNoClique(map, worldPoint, event.shiftKey)
            const jaEscolhido = doTerreno !== null && single !== null && single.kind === doTerreno.kind && single.id === doTerreno.id
            if (jaEscolhido && !event.shiftKey) {
              mode = 'dragging-area-selection'
              areaSelectionDragBefore = map
              segurarNoArrasto([])
              bodyGuideDrag = startSelectionGuideDrag(worldPoint)
            } else {
              mode = 'area-marquee-drag'
              areaMarqueeStart = worldPoint
              areaMarqueeClickItem = doTerreno
              ctrlTokenPress = null
            }
          } else {
            // Nenhuma ferramenta de desenho chega aqui (todas saem com
            // `return` bem acima); sobra a Selecionar. Este ramo é a rede de
            // segurança pra uma ferramenta futura sem gesto próprio no vazio.
            mode = 'panning'
            setSelection(EMPTY_SELECTION)
          }
        }
        lastPoint = { x: event.global.x, y: event.global.y }
        updateCursor()
      })

      app.stage.on('pointerup', (event) => {
        // O soltar do clique do ruído (e da pipeta) também é dele: a ferramenta não viu o apertar.
        if (contaGotasGesture.pointerUp()) return
        if (noiseGesture.pointerUp()) return
        // B2 — fim do traço do laser; o App manda `laser {off}` na transição.
        if (laserGesture.pointerUp()) return
        // BATALHA F3: soltou o Judge (encaixa na casa).
        if (judgeGesture.pointerUp()) return

        // Guarda ONDE e QUANDO este toque foi solto, para o toque seguinte
        // poder se medir contra ele e virar (ou não) um fechamento — ver
        // `eSegundoToqueNoMesmoPonto` no pointerdown. Só com a ferramenta de
        // traçado na mão e só com o botão esquerdo: o botão do meio pana e o
        // direito apaga blocos, nenhum dos dois é toque de vértice.
        if (event.button === 0 && fazTracadoPontoAPonto(useMapStore.getState().activeTool)) {
          ultimoToqueDoTracado = { x: event.global.x, y: event.global.y, soltoEmMs: performance.now() }
        } else {
          ultimoToqueDoTracado = null
        }
        if (tokenPlacementPoint) {
          openNameEditor({ kind: 'token', at: tokenPlacementPoint, value: nextTokenName(useMapStore.getState().map.tokens) })
          tokenPlacementPoint = null
        }
        if (mode === 'drawing-wall' && wallDraftStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { addWall } = useMapStore.getState()
          // Ímã, trava de ângulo, grade e guia: a MESMA conta do preview em
          // pointermove (`strokeDraftEnd`), então o que se viu é o que fica.
          const { end } = strokeDraftEnd(wallDraftStart, worldPoint, event)
          if (isValidWallDraft(wallDraftStart, end)) {
            addWall(buildWallFromDraft(crypto.randomUUID(), wallDraftStart, end, useMapStore.getState().wallKind))
          }
          wallDraftStart = null
          draftGraphics.clear()
        }

        if (mode === 'drawing-freehand') {
          const { addDrawing, drawColor, drawWidth, drawCap, drawTexture } = useMapStore.getState()
          if (isValidFreehandDraft(freehandDraftPoints)) {
            addDrawing(buildFreehandDrawing(crypto.randomUUID(), freehandDraftPoints, drawColor, drawWidth, drawCap, drawTexture))
          }
          freehandDraftPoints = []
          draftGraphics.clear()
        }

        if (mode === 'drawing-line' && lineDraftStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { addDrawing, drawColor, drawWidth, drawCap, drawDash } = useMapStore.getState()
          // Mesma conta do preview — ver o bloco de Parede acima.
          const { end } = strokeDraftEnd(lineDraftStart, worldPoint, event)
          if (isValidLineDraft(lineDraftStart, end)) {
            addDrawing(buildLineDrawing(crypto.randomUUID(), lineDraftStart, end, drawColor, drawWidth, drawCap, drawDash))
          }
          lineDraftStart = null
          draftGraphics.clear()
        }

        if (mode === 'drawing-circle' && circleDraftCenter) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { addDrawing, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
          // O ponto do raio passa pela guia, como no preview. Ele nunca teve
          // grade (`null`): com a grade ligada a guia encaixa do mesmo jeito.
          const { end } = draftPointWithGuides(worldPoint, null, event)
          const radius = Math.hypot(end.x - circleDraftCenter.x, end.y - circleDraftCenter.y)
          if (isValidCircleDraft(radius)) {
            addDrawing(buildCircleDrawing(crypto.randomUUID(), circleDraftCenter, radius, drawColor, drawWidth, drawFilled, drawFillAlpha))
          }
          circleDraftCenter = null
          draftGraphics.clear()
        }

        if (mode === 'drawing-rect' && rectDraftStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map, addDrawing, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
          // Onda 2, item 14 (Frente E) — Shift trava em quadrado, depois da
          // grade e da guia (`shapeDraftEnd`, a mesma conta do preview).
          const { end } = shapeDraftEnd(rectDraftStart, applySnap(worldPoint, map.grid, 'wall', event.altKey), 'rect', event)
          if (isValidRectDraft(rectDraftStart, end)) {
            addDrawing(buildRectDrawing(crypto.randomUUID(), rectDraftStart, end, drawColor, drawWidth, drawFilled, drawFillAlpha))
          }
          rectDraftStart = null
          draftGraphics.clear()
        }

        if (mode === 'drawing-ellipse' && ellipseDraftCenter) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map, addDrawing, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
          // Onda 2, item 14 (Frente E) — Shift trava em círculo (rx===ry), depois da grade e da guia.
          const { end } = shapeDraftEnd(ellipseDraftCenter, applySnap(worldPoint, map.grid, 'wall', event.altKey), 'ellipse', event)
          const rx = Math.abs(end.x - ellipseDraftCenter.x)
          const ry = Math.abs(end.y - ellipseDraftCenter.y)
          if (isValidEllipseDraft(rx, ry)) {
            addDrawing(buildEllipseDrawing(crypto.randomUUID(), ellipseDraftCenter, rx, ry, drawColor, drawWidth, drawFilled, drawFillAlpha))
          }
          ellipseDraftCenter = null
          draftGraphics.clear()
        }

        if (mode === 'drawing-light' && lightDraftCenter) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map, addLight } = useMapStore.getState()
          // Compara contra o ponto bruto do pointerdown (lightDraftRawStart), nao
          // contra lightDraftCenter (que pode estar snapado) — senao, com "Travar
          // na grade" ativo, um clique simples ja nasce com dragDistance inflado
          // pelo proprio offset de snap e perde o raio padrao por engano.
          // O "??" aqui é só pra TS aceitar o tipo (lightDraftRawStart é sempre
          // setado junto com lightDraftCenter no mesmo pointerdown, nunca um sem
          // o outro) — não é fallback pra ausência real; se algum dia divergirem,
          // cair no centro snapado no pior caso ainda é o comportamento antigo.
          const dragOrigin = lightDraftRawStart ?? lightDraftCenter
          const dragDistance = Math.hypot(worldPoint.x - dragOrigin.x, worldPoint.y - dragOrigin.y)
          // Clique simples (sem arrasto de verdade): o alcance da luz solta
          // (4 casas, proporcional ao grid; a tocha, o lampião e a fogueira
          // acendem pelo objeto desde a Fase 6). Arrasto real: usa a distancia
          // arrastada como raio novo.
          const light = dragDistance < LIGHT_CLICK_THRESHOLD
            ? luzSolta(crypto.randomUUID(), lightDraftCenter, map.grid)
            : luzSolta(crypto.randomUUID(), lightDraftCenter, map.grid, dragDistance)
          addLight(light)
          lightDraftCenter = null
          lightDraftRawStart = null
          draftGraphics.clear()
        }

        if (mode === 'drawing-curve') {
          const { addDrawing, drawColor, drawWidth, drawCap, drawDash } = useMapStore.getState()
          if (isValidCurveDraft(curveDraftPoints)) {
            addDrawing(buildCurveDrawing(crypto.randomUUID(), curveDraftPoints, drawColor, drawWidth, drawCap, drawDash))
          }
          curveDraftPoints = []
          draftGraphics.clear()
        }

        if (mode === 'drawing-room' && roomDraftStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map, roomFillColor, regionFillPattern } = useMapStore.getState()
          // Onda 2, item 14 (Frente E) — Shift trava em quadrado, depois da grade e da guia.
          const { end } = shapeDraftEnd(roomDraftStart, applySnap(worldPoint, map.grid, 'wall', event.altKey), 'room', event)
          if (isValidRoomDraft(roomDraftStart, end)) {
            const wallIds: [string, string, string, string] = [
              crypto.randomUUID(),
              crypto.randomUUID(),
              crypto.randomUUID(),
              crypto.randomUUID(),
            ]
            const result = buildRoomFromDraft(crypto.randomUUID(), wallIds, roomDraftStart, end, roomFillColor, regionFillPattern)
            addRoomWithNesting(result)
            // A3 — a Sala nova já nasce selecionada e pede o nome sobre ela
            // mesma (o mesmo campo do duplo clique), com o texto selecionado.
            // Caça 12/11 (E7, decisão 15): nada é selecionado ao pôr; o painel fica na ferramenta.
            onRoomCreatedRef.current?.(result.region.id)
            if (result.region.room) openNameEditor({ kind: 'room', regionId: result.region.id, value: result.region.room.name })
          }
          roomDraftStart = null
          draftGraphics.clear()
        }

        if (mode === 'drawing-conceal-zone' && concealDraftStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const store = useMapStore.getState()
          const end = applySnap(worldPoint, store.map.grid, 'wall', event.altKey)
          if (isValidRoomDraft(concealDraftStart, end)) {
            // Retângulo sem paredes: a zona esconde conteúdo, não bloqueia a visão.
            const zone = buildConcealZoneFromDraft(crypto.randomUUID(), concealDraftStart, end)
            store.addConcealZone(zone)
            // Caça 12/11 (E7, decisão 15): nada é selecionado ao pôr; o painel fica na ferramenta.
          } else {
            // Clique sem arrasto abre no painel a zona sob o cursor (ou fecha, no vazio).
            const hit = findConcealZoneAt(doPisoEmEdicao(store.map).concealZones, concealDraftRawStart ?? worldPoint)
            store.setSelectedConcealZone(hit?.id ?? null)
          }
          concealDraftStart = null
          concealDraftRawStart = null
          draftGraphics.clear()
        }

        if (mode === 'painting-reveal-brush') gestoDoPincelDeRevelar.soltar(toWorldPoint(event.global.x, event.global.y))
        if (mode === 'painting-penhasco') gestoDoPenhasco.soltar(toWorldPoint(event.global.x, event.global.y))
        if (mode === 'painting-barranco') gestoDoBarranco.soltar(toWorldPoint(event.global.x, event.global.y))
        if (mode === 'painting-abismo') gestoDoAbismo.soltar(toWorldPoint(event.global.x, event.global.y))
        if (mode === 'painting-agua') gestoDaAgua.soltar(toWorldPoint(event.global.x, event.global.y), { shift: event.shiftKey, ctrl: event.ctrlKey })
        if (mode === 'painting-muro-de-fogo') {
          const pontoDoMuro = toWorldPoint(event.global.x, event.global.y)
          gestoDoMuroDeFogo.soltar(pontoDoMuro, applySnap(pontoDoMuro, useMapStore.getState().map.grid, 'prop', event.altKey))
        }
        if (mode === 'painting-textura') gestoDaTextura.soltar(toWorldPoint(event.global.x, event.global.y))
        if (mode === 'painting-neblina') gestoDaNeblina.soltar(toWorldPoint(event.global.x, event.global.y))
        if (mode === 'painting-carimbo') gestoDoCarimbo.soltar({ world: toWorldPoint(event.global.x, event.global.y), screen: { x: event.global.x, y: event.global.y } })

        if (mode === 'drawing-polygon-room' && polygonDraftCenter) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map, roomFillColor, regionFillPattern } = useMapStore.getState()
          const { end } = shapeDraftEnd(polygonDraftCenter, applySnap(worldPoint, map.grid, 'wall', event.altKey), null, event)
          if (isValidRegularPolygonDraft(polygonDraftCenter, end)) {
            const wallIds = Array.from({ length: polygonDraftSides }, () => crypto.randomUUID())
            const result = buildRegularPolygonRoomFromDraft(
              crypto.randomUUID(),
              wallIds,
              polygonDraftCenter,
              end,
              polygonDraftSides,
              roomFillColor,
              regionFillPattern,
            )
            addRoomWithNesting(result)
            // Caça 12/11 (E7, decisão 15): nada é selecionado ao pôr; o painel fica na ferramenta.
            onRoomCreatedRef.current?.(result.region.id)
            if (result.region.room) openNameEditor({ kind: 'room', regionId: result.region.id, value: result.region.room.name })
          }
          polygonDraftCenter = null
          draftGraphics.clear()
        }

        if (mode === 'drawing-stair' && stairDraftStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map, addStair, stairSizePreset } = useMapStore.getState()
          // Mesma conta do preview — ver o bloco de Parede acima.
          const { end } = strokeDraftEnd(stairDraftStart, worldPoint, event)
          if (isValidStairDraft(stairDraftStart, end)) {
            // Fase 5, N1 "escada P/M/G": stepWidth da PRÓXIMA escada vem da
            // preferência de sessão `stairSizePreset` (default 'medium' ===
            // 1×grid, byte a byte o `map.grid` que este call site sempre usou
            // antes desta fase — nenhuma mudança de comportamento pra quem
            // não mexer na setinha).
            const stairId = crypto.randomUUID()
            addStair(buildStairFromDraft(stairId, stairDraftStart, end, stairStepWidthForPreset(stairSizePreset, map.grid)))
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
          stairDraftStart = null
          draftGraphics.clear()
        }

        if (mode === 'painting-floor-blocks') {
          // Clique parado também conta: uma célula pintada é uma peça válida
          // (ao contrário do arrasto de retângulo, que precisa de área).
          gestoDosBlocos.soltar()
        }

        // CAMINHO arrastado: soltar termina o traço; o clique parado só deixou um ponto.
        if (caminhoArrastando) {
          caminhoArrastando = false
          if (caminhoPontosNoArrasto >= 2) finishCorridor()
        }

        if (mode === 'drawing-floor' && floorDraftStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const draft = floorDraftFromDrag(floorDraftStart, worldPoint, event.shiftKey, event.altKey)
          // Clique sem arrasto dá `piece: null` — nada nasce. A peça leva o terreno da ferramenta (material, borda).
          if (draft?.piece) useMapStore.getState().addFloorPiece(comTerreno({ ...draft.piece, id: crypto.randomUUID() }, useTerrenoStore.getState()))
          floorDraftStart = null
          draftGraphics.clear()
        }

        // Região e Sala livre — o gesto só ganha significado aqui (ver
        // `regionDraftStart`). Não mexe em `mode` de propósito: as duas são
        // feitas de cliques soltos, mesmo padrão da régua logo abaixo.
        const toolDoTracado = useMapStore.getState().activeTool
        if (usaTracadoPontoAPonto(toolDoTracado) && regionDraftStart && regionDraftRawStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map } = useMapStore.getState()
          const dragged = Math.hypot(worldPoint.x - regionDraftRawStart.x, worldPoint.y - regionDraftRawStart.y)
          const start = regionDraftStart
          const rawStart = regionDraftRawStart
          regionDraftStart = null
          regionDraftRawStart = null

          // Arrasto com o traçado vazio: retângulo inteiro num gesto só, do
          // jeito que Sala, Retângulo e Chão já se comportam. Com traçado
          // aberto, um arrasto continua valendo como mais um ponto — misturar
          // as duas coisas no meio de um polígono não tem leitura possível.
          //
          // Atalho SÓ da Região: na Sala livre o retângulo de um arrasto já é
          // a ferramenta Sala (tecla N), e um arrasto sem querer viraria uma
          // sala retangular no lugar do primeiro canto do polígono — aqui o
          // arrasto sempre vale como mais um canto.
          if (toolDoTracado === 'region' && regionDraftPoints.length === 0 && dragged >= REGION_DRAG_THRESHOLD) {
            const end = applySnap(worldPoint, map.grid, 'wall', event.altKey)
            if (isValidRoomDraft(start, end)) commitRegion(rectFromCorners(start, end))
            draftGraphics.clear()
          } else {
            // O canto gruda na reta do anterior, como a prévia mostrou (`cantoDoTracado`).
            regionDraftPoints = [...regionDraftPoints, cantoDoTracado(start, rawStart, event)]
            drawRegionDraftPreview(null)
          }
        }

        if (useMapStore.getState().activeTool === 'measure' && measureDraftStart) {
          measurementIndicatorRenderer.hide()
          measureDraftStart = null
        }

        // Fecha o gesto de arrasto de Curva (ponto ou corpo) num Ctrl+Z só:
        // curveDragSnapshot é o `map` de ANTES do gesto (capturado no
        // pointerdown), e os pointermoves do meio usaram updateCurvePointLive/
        // moveCurveLive, que não tocam `past`. Fica null quando o gesto na
        // verdade já teve seu snapshot commitado pelo insertCurvePoint do
        // pointerdown (midpoint) — nesse caso não commita de novo.
        if ((mode === 'dragging-curve-point' || mode === 'dragging-curve-body') && curveDragSnapshot) {
          useMapStore.getState().commitDragHistory(curveDragSnapshot)
        }
        // Alça de ponto-chave (traço do Pincel, polígono): mesmo par da Curva.
        // Sem snapshot quando o gesto começou criando o ponto — já é um passo.
        if (mode === 'dragging-drawing-key-point' && keyPointDragSnapshot) {
          useMapStore.getState().commitDragHistory(keyPointDragSnapshot)
        }
        // Fecha o arrasto da alça de raio da Luz no mesmo padrão de Curva acima:
        // lightRadiusDragSnapshot é o `map` de ANTES do gesto (pointerdown); os
        // pointermoves do meio usaram updateLightRadiusLive, sem histórico.
        if (mode === 'dragging-light-radius' && lightRadiusDragSnapshot) {
          useMapStore.getState().commitDragHistory(lightRadiusDragSnapshot)
        }
        // Fecha o arrasto de canto de Sala retangular no mesmo padrão de Luz
        // acima: roomCornerDragSnapshot é o `map` de ANTES do gesto
        // (pointerdown); os pointermoves do meio usaram resizeRoomCornerLive,
        // sem histórico.
        if (mode === 'resizing-room-corner' && roomCornerDragSnapshot) {
          // Canto arrastado pode tirar a aresta de cima da parede da mãe (ou afastar a mãe das filhas).
          if (resizingRoomId !== null) useMapStore.getState().reparentAfterMoveLive(roomCornerDragSnapshot, [resizingRoomId])
          useMapStore.getState().commitDragHistory(roomCornerDragSnapshot)
        }
        fecharArrastoDePonta()
        // Giro da sala: sala de fora + ordem dos cantos, e o arrasto vira UM
        // Ctrl+Z. `mode` sai já aqui para a alça voltar a ser desenhada solta.
        if (mode === 'rotating-room') {
          roomRotateGesture.finish()
          mode = 'idle'
          redrawEditHandles()
        }
        // Alça da escada: o arrasto inteiro vira um Ctrl+Z (`stairHandleGesture.finish`).
        if (mode === 'resizing-stair') {
          stairHandleGesture.finish()
          mode = 'idle'
        }
        // Alça de curvar da cerca: o arrasto inteiro vira um Ctrl+Z (`cercaCurvaGesture.finish`).
        if (mode === 'curving-fence') {
          cercaCurvaGesture.finish()
          mode = 'idle'
        }
        // Alça de ponta da porta: o arrasto inteiro vira um Ctrl+Z (`doorEndGesture.finish`).
        if (mode === 'resizing-door') {
          doorEndGesture.finish()
          mode = 'idle'
        }
        // Chip de canto do carimbo: o arrasto inteiro vira um Ctrl+Z (`carimboAlcaGesture.finish`).
        if (mode === 'resizing-carimbo') {
          carimboAlcaGesture.finish()
          mode = 'idle'
        }
        // PAPEL NO CHÃO: o chip de canto vira um Ctrl+Z só; o corpo solto sem andar
        // é o toque, que abre a ficha do documento; arrastado, um Ctrl+Z só e nada abre.
        if (mode === 'resizing-papel') {
          papelGesture.soltarAlca()
          mode = 'idle'
        }
        if (mode === 'dragging-papel') {
          const solto = papelGesture.soltar()
          if (solto?.tipo === 'toque') {
            useDocumentosDoMestreStore.getState().abrir(solto.docId)
            useLivroDoMestreStore.getState().abrirPagina('documentos')
          }
          mode = 'idle'
        }
        // SELO DO DESAFIO: o mesmo do papel — o chip e o arrasto viram um Ctrl+Z só;
        // o corpo solto sem andar é o toque, que abre a ficha na página Jogos.
        if (mode === 'resizing-selo') {
          seloGesture.soltarAlca()
          mode = 'idle'
        }
        if (mode === 'rotating-selo') {
          seloGesture.soltarGiro()
          mode = 'idle'
          redrawEditHandles()
        }
        if (mode === 'dragging-selo') {
          const solto = seloGesture.soltar()
          if (solto?.tipo === 'toque') {
            useDesafiosStore.getState().abrir(solto.id)
            useLivroDoMestreStore.getState().abrirPagina('jogos')
          }
          mode = 'idle'
        }
        // B3 (bug3 "mover e redimensionar") — mesmo padrão de Sala acima,
        // pros 3 resizes novos desta fase (Drawing rect/ellipse/polygon,
        // Token, Prop). Onda 3, item 18 — 'resizing-drawing-radius' (alça de
        // raio do circle) reusa o MESMO par mode/snapshot do corner-resize.
        if ((mode === 'resizing-drawing-corner' || mode === 'resizing-drawing-radius') && resizingDrawingSnapshot) {
          useMapStore.getState().commitDragHistory(resizingDrawingSnapshot)
        }
        if (mode === 'resizing-token' && resizingTokenSnapshot) {
          useMapStore.getState().commitDragHistory(resizingTokenSnapshot)
        }
        if (mode === 'resizing-prop-corner' && resizingPropSnapshot) {
          useMapStore.getState().commitDragHistory(resizingPropSnapshot)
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
        if (mode === 'area-marquee-drag' && areaMarqueeStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const rect: AreaRect = { x1: areaMarqueeStart.x, y1: areaMarqueeStart.y, x2: worldPoint.x, y2: worldPoint.y }
          const gesture = classifyMarqueeGesture(rect, camera.scale, event.shiftKey)
          const store = useMapStore.getState()
          if (gesture === 'click' && areaMarqueeClickItem !== null) {
            const item = areaMarqueeClickItem
            if (event.shiftKey) store.alternarNaSelecao(item)
            else store.setSelection(selectionOnClick(store.map, item))
          } else if (gesture === 'click') {
            if (!event.shiftKey && store.selection.length > 0) store.setSelection(EMPTY_SELECTION)
            // A zona aberta pelo Selecionar (ver `findConcealZoneForSelect` no
            // pointerdown) fecha no clique no vazio, como fecha na ferramenta Zona.
            if (!event.shiftKey && store.selectedConcealZoneId !== null) store.setSelectedConcealZone(null)
          } else {
            // Só o piso em edição: o laço não leva o que está no mesmo lugar em outro piso.
            const encontrados = selecaoDoLacoNoPiso(store.map, store.pisoAtivo, rect, pinosNoToque(store.map))
            if (gesture === 'add') store.somarNaSelecao(encontrados)
            else store.setSelection(selectionFromItems(encontrados))
          }
          areaMarqueeGraphics.clear()
        }
        if (mode === 'dragging-area-selection' && areaSelectionDragBefore) {
          useMapStore.getState().reparentAfterMoveLive(areaSelectionDragBefore)
          useMapStore.getState().commitDragHistory(areaSelectionDragBefore)
        }
        // Onda 1, item 3 (Frente F) — fecha mover-corpo de Token/Prop/Wall/
        // Region/Stair/Drawing num Ctrl+Z só, mesmo padrão dos commits acima:
        // snapshot de ANTES do gesto (pointerdown), pointermoves do meio
        // usaram as variantes *Live (sem histórico).
        if (mode === 'dragging-token' && tokenDragSnapshot) {
          useMapStore.getState().commitDragHistory(tokenDragSnapshot)
          andarDoMestreNaBatalha(tokenDragSnapshot, draggingTokenId)
        }
        // Soltou a ficha: ela assenta na mesa. Sem arrasto de verdade, nada levantou e nada anima.
        if (mode === 'dragging-token') {
          tokensRenderer.levantar(null)
          tokenDragLifted = false
        }
        if (mode === 'dragging-prop' && propDragSnapshot) {
          // Tocha de parede solta perto de uma parede se prende nela (caça V5 b).
          // Ao vivo e ANTES de fechar o Ctrl+Z: o encaixe entra no passo do arrasto.
          encostarTochaArrastadaNaParede(propDragSnapshot)
          useMapStore.getState().commitDragHistory(propDragSnapshot)
        }
        // Mesmo par do Token: arrastar o pino inteiro vira UM Ctrl+Z.
        if (mode === 'dragging-pin' && pinDragSnapshot) {
          useMapStore.getState().commitDragHistory(pinDragSnapshot)
        }
        if (
          (mode === 'dragging-wall-body' || mode === 'dragging-region-body' ||
            mode === 'dragging-stair-body' || mode === 'dragging-line-body' || mode === 'dragging-floor-body') &&
          bodyDragSnapshot
        ) {
          // Sala arrastada (pelo corpo ou por uma parede dela) recalcula a sala de fora antes de fechar o Ctrl+Z.
          if (mode === 'dragging-region-body' && draggingRegionBodyId !== null) {
            const sources = altDragRegionSource === null ? undefined : { [draggingRegionBodyId]: altDragRegionSource }
            useMapStore.getState().reparentAfterMoveLive(bodyDragSnapshot, [draggingRegionBodyId], sources)
          }
          if (mode === 'dragging-wall-body' && draggingWallBodyId !== null) {
            const movedRegionId = useMapStore.getState().map.walls.find((w) => w.id === draggingWallBodyId)?.regionId
            if (movedRegionId !== undefined) useMapStore.getState().reparentAfterMoveLive(bodyDragSnapshot, [movedRegionId])
          }
          useMapStore.getState().commitDragHistory(bodyDragSnapshot)
        }
        // Passada de borracha: um Ctrl+Z desfaz o gesto inteiro (ver
        // `passadaDaBorracha.cortar`). Vale igual no pointerupoutside — soltar o
        // botão fora do canvas encerra a passada do mesmo jeito.
        if (mode === 'erasing') passadaDaBorracha.fechar()
        curveDragSnapshot = null
        keyPointDragSnapshot = null
        keyPointDragBase = null
        draggingKeyPointDrawingId = null
        lightRadiusDragSnapshot = null
        roomCornerDragSnapshot = null
        resizingRoomId = null
        resizingCorner = null
        resizingDrawingId = null
        resizingDrawingCorner = null
        resizingDrawingSnapshot = null
        resizingTokenId = null
        resizingTokenSnapshot = null
        resizingPropId = null
        resizingPropCorner = null
        resizingPropSnapshot = null
        areaMarqueeStart = null
        areaMarqueeClickItem = null
        ctrlTokenPress = null
        areaSelectionDragBefore = null
        tokenDragSnapshot = null
        propDragSnapshot = null
        bodyDragSnapshot = null
        pinDragSnapshot = null
        mode = 'idle'
        draggingTokenId = null
        segurarNoArrasto([])
        draggingPinId = null
        pinDragOffset = null
        draggingCurveId = null
        draggingWallPointId = null
        draggingRegionId = null
        draggingWallBodyId = null
        draggingRegionBodyId = null
        // Soltou dentro da folga: o Alt+clique não deixa cópia armada para o próximo gesto.
        pendingAltClone = null
        draggingLineId = null
        draggingLightId = null
        endGuides()
        arrastoDoRotulo.terminar()
        esconderPontaPuxada()
        // O número de quadrados é informação PASSAGEIRA: vive só enquanto o
        // botão está apertado. Mesmo choke point de `angleIndicatorRenderer`,
        // pra não precisar de um hide() por ramo de pointerup.
        tokenDragDistanceRenderer.hide()
        tokenDragOrigin = null
        tokenDragLastShown = null
        // Onda 2, item 16 (Frente C) — mesmo choke point de
        // angleIndicatorRenderer: cobre TODOS os pointerup de forma
        // (room/stair/polygon-room/rect/ellipse/circle) sem precisar de um
        // hide() por bloco.
        dimensionLabelRenderer.hide()
        // Mesmo choke point: a dica do marquee vive só enquanto o botão está
        // apertado. Sem isto ela ficaria "grudada" na tela depois de soltar,
        // o mesmo bug que os dois `hide()` acima documentam.
        marqueeHint.hide()
        updateCursor()

        // Clique num pino de viagem com a Selecionar: atravessa. Por último, com
        // o gesto já fechado — a travessia troca o mapa inteiro do editor. A
        // distância é medida de novo aqui porque o pino TRAVADO não entra no
        // modo de arrasto e nenhum pointermove marca `moved`.
        const travessia = travelPress
        travelPress = null
        if (
          travessia !== null &&
          !travessia.moved &&
          event.button === 0 &&
          Math.hypot(event.global.x - travessia.x, event.global.y - travessia.y) < TRAVEL_CLICK_SLOP_PX
        ) {
          onTravelPinRef.current?.(travessia.pinId)
        }
      })

      app.stage.on('pointerupoutside', () => {
        tokenPlacementPoint = null
        // Soltou fora do canvas: não é clique no pino, não atravessa.
        travelPress = null
        // O toque terminou FORA do canvas: ele não é mais a primeira metade de
        // um duplo clique, e o próximo toque dentro do mapa é um toque novo.
        ultimoToqueDoTracado = null
        if (contaGotasGesture.pointerUp()) return
        if (noiseGesture.pointerUp()) return
        if (laserGesture.pointerUp()) return
        if (judgeGesture.pointerUp()) return
        // Mesmo fechamento de gesto do pointerup acima — o mouse pode sair do
        // canvas no meio de um arrasto de Curva, e o gesto ainda precisa virar
        // uma entrada de undo só (senão as mudanças aplicadas via *Live ficam
        // sem NENHUMA entrada de histórico, e um Ctrl+Z pula direto pra antes
        // do gesto ainda mais anterior).
        if ((mode === 'dragging-curve-point' || mode === 'dragging-curve-body') && curveDragSnapshot) {
          useMapStore.getState().commitDragHistory(curveDragSnapshot)
        }
        if (mode === 'dragging-drawing-key-point' && keyPointDragSnapshot) {
          useMapStore.getState().commitDragHistory(keyPointDragSnapshot)
        }
        if (mode === 'dragging-light-radius' && lightRadiusDragSnapshot) {
          useMapStore.getState().commitDragHistory(lightRadiusDragSnapshot)
        }
        if (mode === 'resizing-room-corner' && roomCornerDragSnapshot) {
          // Canto arrastado pode tirar a aresta de cima da parede da mãe (ou afastar a mãe das filhas).
          if (resizingRoomId !== null) useMapStore.getState().reparentAfterMoveLive(roomCornerDragSnapshot, [resizingRoomId])
          useMapStore.getState().commitDragHistory(roomCornerDragSnapshot)
        }
        fecharArrastoDePonta()
        // Giro da sala solto fora do canvas: fecha igual ao pointerup.
        if (mode === 'rotating-room') {
          roomRotateGesture.finish()
          mode = 'idle'
          redrawEditHandles()
        }
        // Alça da escada: o arrasto inteiro vira um Ctrl+Z (`stairHandleGesture.finish`).
        if (mode === 'resizing-stair') {
          stairHandleGesture.finish()
          mode = 'idle'
        }
        // Alça de curvar da cerca: o arrasto inteiro vira um Ctrl+Z (`cercaCurvaGesture.finish`).
        if (mode === 'curving-fence') {
          cercaCurvaGesture.finish()
          mode = 'idle'
        }
        // Alça de ponta da porta solta fora do canvas: fecha igual ao pointerup.
        if (mode === 'resizing-door') {
          doorEndGesture.finish()
          mode = 'idle'
        }
        // Chip de canto do carimbo solto fora do canvas: fecha igual ao pointerup.
        if (mode === 'resizing-carimbo') {
          carimboAlcaGesture.finish()
          mode = 'idle'
        }
        // Papel no chão solto fora do canvas: o arrasto fecha igual; o toque fora não abre nada.
        if (mode === 'resizing-papel') {
          papelGesture.soltarAlca()
          mode = 'idle'
        }
        if (mode === 'dragging-papel') {
          papelGesture.soltar()
          mode = 'idle'
        }
        // Selo do desafio solto fora do canvas: o arrasto fecha igual; o toque fora não abre nada.
        if (mode === 'resizing-selo') {
          seloGesture.soltarAlca()
          mode = 'idle'
        }
        if (mode === 'rotating-selo') {
          seloGesture.soltarGiro()
          mode = 'idle'
          redrawEditHandles()
        }
        if (mode === 'dragging-selo') {
          seloGesture.soltar()
          mode = 'idle'
        }
        // B3/N3 — mesmo padrão de commit acima, ver comentário no pointerup.
        if ((mode === 'resizing-drawing-corner' || mode === 'resizing-drawing-radius') && resizingDrawingSnapshot) {
          useMapStore.getState().commitDragHistory(resizingDrawingSnapshot)
        }
        if (mode === 'resizing-token' && resizingTokenSnapshot) {
          useMapStore.getState().commitDragHistory(resizingTokenSnapshot)
        }
        if (mode === 'resizing-prop-corner' && resizingPropSnapshot) {
          useMapStore.getState().commitDragHistory(resizingPropSnapshot)
        }
        if (mode === 'dragging-area-selection' && areaSelectionDragBefore) {
          useMapStore.getState().reparentAfterMoveLive(areaSelectionDragBefore)
          useMapStore.getState().commitDragHistory(areaSelectionDragBefore)
        }
        // Soltar o botão fora do canvas no meio de um traço do pincel: o que já
        // foi pintado vira peça, em vez de sumir sem explicação. Precisa vir
        // ANTES do `mode = 'idle'` lá embaixo, como os commits vizinhos.
        if (mode === 'painting-floor-blocks') gestoDosBlocos.soltar()
        // CAMINHO arrastado e solto fora do canvas: o que já foi traçado vira caminho.
        if (caminhoArrastando) {
          caminhoArrastando = false
          if (caminhoPontosNoArrasto >= 2) finishCorridor()
        }
        // Pincel de revelar solto fora do canvas: o que já foi pintado vale,
        // como no pincel de blocos acima (o ponto de fora não entra no traço).
        if (mode === 'painting-reveal-brush') gestoDoPincelDeRevelar.soltar(null)
        if (mode === 'painting-penhasco') gestoDoPenhasco.soltar(null)
        if (mode === 'painting-barranco') gestoDoBarranco.soltar(null)
        if (mode === 'painting-abismo') gestoDoAbismo.soltar(null)
        if (mode === 'painting-agua') gestoDaAgua.soltar(null)
        if (mode === 'painting-muro-de-fogo') gestoDoMuroDeFogo.soltar(null, null)
        if (mode === 'painting-textura') gestoDaTextura.soltar(null)
        if (mode === 'painting-neblina') gestoDaNeblina.soltar(null)
        // Carimbos soltos fora do canvas: o que o spray já espalhou vale.
        if (mode === 'painting-carimbo') gestoDoCarimbo.soltar(null)
        // Onda 1, item 3 (Frente F) — mesmo padrão de commit acima, ver
        // comentário completo no pointerup.
        if (mode === 'dragging-token' && tokenDragSnapshot) {
          useMapStore.getState().commitDragHistory(tokenDragSnapshot)
          andarDoMestreNaBatalha(tokenDragSnapshot, draggingTokenId)
        }
        // Mesmo assentar do pointerup: soltar fora do canvas também larga a ficha.
        if (mode === 'dragging-token') {
          tokensRenderer.levantar(null)
          tokenDragLifted = false
        }
        if (mode === 'dragging-prop' && propDragSnapshot) {
          // O mesmo encaixe da tocha de parede do pointerup (caça V5 b): soltar fora do canvas também é soltar.
          encostarTochaArrastadaNaParede(propDragSnapshot)
          useMapStore.getState().commitDragHistory(propDragSnapshot)
        }
        // Mesmo par do Token: arrastar o pino inteiro vira UM Ctrl+Z.
        if (mode === 'dragging-pin' && pinDragSnapshot) {
          useMapStore.getState().commitDragHistory(pinDragSnapshot)
        }
        if (
          (mode === 'dragging-wall-body' || mode === 'dragging-region-body' ||
            mode === 'dragging-stair-body' || mode === 'dragging-line-body' || mode === 'dragging-floor-body') &&
          bodyDragSnapshot
        ) {
          // Sala arrastada (pelo corpo ou por uma parede dela) recalcula a sala de fora antes de fechar o Ctrl+Z.
          if (mode === 'dragging-region-body' && draggingRegionBodyId !== null) {
            const sources = altDragRegionSource === null ? undefined : { [draggingRegionBodyId]: altDragRegionSource }
            useMapStore.getState().reparentAfterMoveLive(bodyDragSnapshot, [draggingRegionBodyId], sources)
          }
          if (mode === 'dragging-wall-body' && draggingWallBodyId !== null) {
            const movedRegionId = useMapStore.getState().map.walls.find((w) => w.id === draggingWallBodyId)?.regionId
            if (movedRegionId !== undefined) useMapStore.getState().reparentAfterMoveLive(bodyDragSnapshot, [movedRegionId])
          }
          useMapStore.getState().commitDragHistory(bodyDragSnapshot)
        }
        // Passada de borracha: um Ctrl+Z desfaz o gesto inteiro (ver
        // `passadaDaBorracha.cortar`). Vale igual no pointerupoutside — soltar o
        // botão fora do canvas encerra a passada do mesmo jeito.
        if (mode === 'erasing') passadaDaBorracha.fechar()
        curveDragSnapshot = null
        keyPointDragSnapshot = null
        keyPointDragBase = null
        draggingKeyPointDrawingId = null
        lightRadiusDragSnapshot = null
        roomCornerDragSnapshot = null
        resizingRoomId = null
        resizingCorner = null
        resizingDrawingId = null
        resizingDrawingCorner = null
        resizingDrawingSnapshot = null
        resizingTokenId = null
        resizingTokenSnapshot = null
        resizingPropId = null
        resizingPropCorner = null
        resizingPropSnapshot = null
        areaSelectionDragBefore = null
        tokenDragSnapshot = null
        propDragSnapshot = null
        bodyDragSnapshot = null
        pinDragSnapshot = null
        mode = 'idle'
        draggingTokenId = null
        segurarNoArrasto([])
        draggingPinId = null
        pinDragOffset = null
        draggingCurveId = null
        draggingWallPointId = null
        draggingRegionId = null
        draggingWallBodyId = null
        draggingRegionBodyId = null
        // Soltou dentro da folga: o Alt+clique não deixa cópia armada para o próximo gesto.
        pendingAltClone = null
        draggingLineId = null
        draggingLightId = null
        endGuides()
        arrastoDoRotulo.terminar()
        updateCursor()
        // N3: o mouse saiu do canvas no meio de um marquee ainda ABERTO —
        // cancela sem fechar a seleção (mesmo padrão de wallDraftStart/
        // roomDraftStart abaixo: um draft "solto fora do canvas" descarta, não
        // commita com o último ponto conhecido).
        ctrlTokenPress = null
        if (areaMarqueeStart) {
          areaMarqueeStart = null
          areaMarqueeGraphics.clear()
          marqueeHint.hide()
        }
        if (wallDraftStart) {
          wallDraftStart = null
          draftGraphics.clear()
        }
        if (stairDraftStart) {
          stairDraftStart = null
          draftGraphics.clear()
        }
        // Arrasto de Região que terminou fora do canvas: descarta o retângulo
        // em curso e NÃO deixa o ponto virar vértice — mesma regra dos drafts
        // vizinhos. O traçado ponto a ponto já fechado (regionDraftPoints)
        // continua vivo de propósito: ele não é um gesto em curso.
        if (regionDraftStart) {
          regionDraftStart = null
          regionDraftRawStart = null
          if (regionDraftPoints.length === 0) draftGraphics.clear()
        }
        if (measureDraftStart) {
          measurementIndicatorRenderer.hide()
          measureDraftStart = null
        }
        if (roomDraftStart) {
          roomDraftStart = null
          draftGraphics.clear()
        }
        if (concealDraftStart) {
          concealDraftStart = null
          concealDraftRawStart = null
          draftGraphics.clear()
        }
        if (polygonDraftCenter) {
          polygonDraftCenter = null
          draftGraphics.clear()
        }
        if (rectDraftStart) {
          rectDraftStart = null
          draftGraphics.clear()
        }
        if (ellipseDraftCenter) {
          ellipseDraftCenter = null
          draftGraphics.clear()
        }
        if (floorDraftStart) {
          floorDraftStart = null
          draftGraphics.clear()
        }
        if (
          freehandDraftPoints.length > 0 ||
          lineDraftStart ||
          circleDraftCenter ||
          lightDraftCenter ||
          curveDraftPoints.length > 0 ||
          polygonDraftPoints.length > 0
        ) {
          draftGraphics.clear()
        }
        freehandDraftPoints = []
        lineDraftStart = null
        circleDraftCenter = null
        lightDraftCenter = null
        lightDraftRawStart = null
        curveDraftPoints = []
        polygonDraftPoints = []
        esconderPontaPuxada()
        // Soltar a ficha fora do canvas encerra o arrasto do mesmo jeito: o
        // número não pode ficar grudado na tela.
        tokenDragDistanceRenderer.hide()
        tokenDragOrigin = null
        tokenDragLastShown = null
        // Onda 2, item 16 (Frente C) — mesmo choke point acima: o mouse saiu
        // do canvas no meio de um arrasto de forma, o rótulo não pode ficar
        // "grudado" na tela.
        dimensionLabelRenderer.hide()
      })

      app.stage.on('pointermove', (event) => {
        // B2 — antes de qualquer gesto: guarda o ponteiro (L só arma sobre o canvas).
        laserPointer = toWorldPoint(event.global.x, event.global.y)
        // Fase E do alcance: com golpe na mira, o mouse diz a casa em foco e o lado da forma (a store só muda quando eles mudam).
        // Sobre um painel por cima do mapa (a própria mira, indo ao Lançar), a forma não vira (conserto de 27/11/2026).
        if (useMiraNoMapa.getState().local !== null) useMiraNoMapa.getState().apontar(laserPointer.x, laserPointer.y, event.nativeEvent.target === app.canvas)
        // Mexer o mouse com L apertado já arma o laser, sem esperar o tempo do toque.
        if (laserKeyTimer !== null) activateLaserKey()
        // Traço do laser em curso (botão esquerdo pressionado): consome o move.
        if (laserGesture.pointerMove(laserPointer)) return
        // BATALHA F3: o Judge arrastado segue o ponteiro (só nesta tela).
        if (judgeGesture.pointerMove(laserPointer)) return
        // Armado e ocioso: sem hover nem prévia da ferramenta, só a mira.
        if (mode === 'idle' && (isLaserArmed(useLaserStore.getState()) || useNoiseStore.getState().armed || contaGotasArmado())) return

        if (mode === 'panning') {
          const dx = event.global.x - lastPoint.x
          const dy = event.global.y - lastPoint.y
          lastPoint = { x: event.global.x, y: event.global.y }
          applyCamera(panBy(camera, dx, dy), 'gesto')
          return
        }

        // Onda 1, item 1 (cursor vivo) — só em `mode === 'idle'` existe
        // "hover" pra recalcular; todo outro `mode` já está no meio de um
        // gesto (o cursor dele é fixo, decidido por `resolveCursor` a partir
        // só do `mode`, ver docstring do módulo). Roda a cada pointermove
        // ocioso — 1 evento de atraso perceptível é imperceptível a 60fps.
        if (mode === 'idle') {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          // BARRANCO: a prévia da rampa segue o ponteiro ocioso.
          if (useMapStore.getState().activeTool === 'barranco') gestoDoBarranco.pairar(worldPoint)
          // ÁGUA: a prévia do ponto a ponto vai até o ponteiro ocioso.
          if (useMapStore.getState().activeTool === 'agua') gestoDaAgua.pairar(worldPoint)
          // MURO DE FOGO: a prévia do ponto a ponto vai até o ponteiro ocioso (com o encaixe do próximo canto).
          if (gestoDoMuroDeFogo.pontosDoTracado() > 0) gestoDoMuroDeFogo.pairar(applySnap(worldPoint, useMapStore.getState().map.grid, 'prop', event.altKey))
          const hover = resolveHoverAtIdle(worldPoint)
          hoverKind = hover.kind
          hoverCorner = hover.corner
          hoverTarget = hover.target
          hoverGroupPoint = hover.kind === 'area-selection' ? worldPoint : null
          updateCursor()
          // Onda 2, item 15 (Frente B) — anel de hover, mesmo custo marginal
          // ~0 do resolveHoverHit (ver docstring do módulo).
          redrawHover()
          // Pedido 3, fatia 5: com o Alt segurado, a medida segue a peça sob o mouse.
          refreshAltMeasure(event.timeStamp)
          // Texturas: o anel do pincel acompanha o ponteiro ocioso (só nesta ferramenta).
          desenharAnelDoPincel(worldPoint)
          // Corredor em construção não tem `mode` (cliques soltos), então a
          // prévia até o cursor mora aqui, no pointermove ocioso.
          if (corridorDraftPoints.length > 0 && useMapStore.getState().activeTool === 'floor') {
            if (caminhoArrastando) acrescentarAoCaminho(worldPoint)
            else if (useMapStore.getState().floorShapeKind === 'caminho') drawCorridorDraft(worldPoint)
            else drawCorridorDraft(applySnap(worldPoint, useMapStore.getState().map.grid, 'wall', event.altKey))
          }
          // Região e Sala livre também são feitas de cliques soltos (`mode`
          // nunca sai de 'idle'), e por isso a prévia delas precisa morar aqui:
          // enquanto estava lá embaixo, depois do `return` deste bloco, NUNCA
          // era desenhada — nem o retângulo do arrasto, nem a linha até o
          // cursor no traçado ponto a ponto. Era a queixa "não aparece nada".
          const toolDaPrevia = useMapStore.getState().activeTool
          if (usaTracadoPontoAPonto(toolDaPrevia)) {
            // Prévia de retângulo é do atalho de arrasto, que só a Região tem.
            if (toolDaPrevia === 'region' && regionDraftStart && regionDraftPoints.length === 0) {
              const rect = rectFromCorners(regionDraftStart, applySnap(worldPoint, useMapStore.getState().map.grid, 'wall', event.altKey))
              // `cursor` = primeiro vértice: fecha o retângulo na prévia (a
              // prévia de polígono liga ponto a ponto, sem fechar sozinha).
              drawRegionDraft(draftGraphics, rect, rect[0])
            } else if (regionDraftPoints.length > 0) {
              mostrarPreviaDoTracado(worldPoint, event)
            }
          }
          // O Caminho é feito de cliques soltos como a Região: a prévia até o
          // cursor também mora aqui. Lá embaixo, depois do `return` deste bloco,
          // ela nunca rodava. O segmento em curso ganha o rótulo de comprimento
          // e ângulo da Linha (pedido 3, fatia 4) e a guia dela (conferência
          // guias-4e5); grade, de propósito, não (ver o pointerdown dele).
          if (useMapStore.getState().activeTool === 'path') showPathPreview(worldPoint, event)
          // A régua também não muda `mode` (pointerdown da ferramenta Medir),
          // então a prévia dela precisa morar aqui: depois deste `return` o
          // arrasto de medição nunca chegava a desenhar. Lê o mapa da store a
          // cada move para o modo de medição trocado na janela valer na hora.
          if (useMapStore.getState().activeTool === 'measure' && measureDraftStart) {
            const { map } = useMapStore.getState()
            const end = applySnap(worldPoint, map.grid, 'wall', event.altKey)
            const result = measureDistance(measureDraftStart, end, map.grid, map.gridShape, map.measurementMode, map.scale)
            measurementIndicatorRenderer.show(angleIndicatorContainer, measureDraftStart, end, result.label)
          }
          return
        }

        // Alt+arrastar com a cópia ainda armada: dentro da folga de clique é
        // Alt+CLIQUE, e nada nasce nem anda (`startPieceDrag`).
        if (!startAltCloneOnceDragging(event.global)) return

        if (mode === 'dragging-token' && draggingTokenId) {
          passoDoArrastoDaFicha(draggingTokenId, toWorldPoint(event.global.x, event.global.y), event)
          return
        }

        if (mode === 'dragging-pin' && draggingPinId && pinDragOffset) {
          // Pino de viagem: dentro da folga o gesto ainda é o clique que
          // atravessa, e o pino fica onde está.
          if (travelPress !== null && !travelPress.moved) {
            if (Math.hypot(event.global.x - travelPress.x, event.global.y - travelPress.y) < TRAVEL_CLICK_SLOP_PX) return
            travelPress.moved = true
          }
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          // Sem snap e sem guias de alinhamento, de propósito: o pino nasce
          // ONDE o mestre clica (ver o pointerdown da ferramenta Pino), e mover
          // não pode obedecer a uma regra diferente de criar.
          useMapStore.getState().movePinLive(draggingPinId, worldPoint.x + pinDragOffset.x, worldPoint.y + pinDragOffset.y)
          return
        }

        // PAPEL NO CHÃO: dentro da folga ainda é o toque que abre a ficha; depois
        // dela o papel segue o ponteiro, sem encaixe na grade (como o pino e o
        // "Marcar no mapa": o papel fica onde o mestre solta).
        if (mode === 'dragging-papel') {
          papelGesture.mover(toWorldPoint(event.global.x, event.global.y), { x: event.global.x, y: event.global.y }, useMapStore.getState().pisoAtivo)
          return
        }
        // SELO DO DESAFIO: o mesmo do papel — sem encaixe na grade, o selo fica onde o mestre solta, no piso em edição.
        if (mode === 'dragging-selo') {
          seloGesture.mover(toWorldPoint(event.global.x, event.global.y), { x: event.global.x, y: event.global.y }, useMapStore.getState().pisoAtivo)
          return
        }

        // Pedido 3: TODO arrasto de corpo — objeto, parede, sala, escada,
        // chão, desenho, curva e a seleção de vários — anda pelo deslocamento
        // TOTAL do gesto e encaixa pela caixa do que anda (`moveBodyWithGuides`;
        // o "como anda" de cada um é o `mover` montado no pointerdown). Antes
        // cada modo alinhava um ponto só (a ponta, o centro, `points[0]`), pelo
        // passo somado, com candidatas diferentes e em px de mundo.
        if (
          mode === 'dragging-prop' ||
          mode === 'dragging-wall-body' ||
          mode === 'dragging-region-body' ||
          mode === 'dragging-stair-body' ||
          mode === 'dragging-floor-body' ||
          mode === 'dragging-line-body' ||
          mode === 'dragging-curve-body' ||
          mode === 'dragging-area-selection'
        ) {
          if (bodyGuideDrag !== null) moveBodyWithGuides(bodyGuideDrag, toWorldPoint(event.global.x, event.global.y), event)
          return
        }

        if (mode === 'erasing') {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          passadaDaBorracha.cortar(worldPoint)
          return
        }

        if (mode === 'dragging-curve-point' && draggingCurveId !== null) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map } = useMapStore.getState()
          const p = applySnap(worldPoint, map.grid, 'wall', event.altKey)
          useMapStore.getState().updateCurvePointLive(draggingCurveId, draggingCurvePointIndex, p.x, p.y)
          return
        }

        if (mode === 'dragging-drawing-key-point' && draggingKeyPointDrawingId !== null && keyPointDragBase !== null) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const alvo = { x: worldPoint.x + keyPointGrabOffset.x, y: worldPoint.y + keyPointGrabOffset.y }
          const { map } = useMapStore.getState()
          const ponto = keyPointDragSnaps ? pointWithGuides(applySnap(alvo, map.grid, 'wall', event.altKey), 'wall', event) : alvo
          useMapStore.getState().updateDrawingKeyPointLive(keyPointDragBase, draggingKeyPointDrawingId, draggingKeyPointIndex, ponto.x, ponto.y)
          return
        }

        if (mode === 'dragging-wall-point' && draggingWallPointId !== null) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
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
          const magnet = livre ? null : findNearestExistingVertex(doPisoEmEdicao(map), worldPoint, vertexMagnetTolerance(), draggingWallPointId)
          // Os passos do meio são `...Live` (sem histórico): o gesto inteiro
          // fecha UM Ctrl+Z no pointerup (`pointDragSnapshot`). Até 17/11/2026
          // cada pointermove gravava um passo, e desfazer um arrasto pedia
          // dezenas de Ctrl+Z.
          if (magnet) {
            showGuides({ guides: [], gaps: [] })
            useMapStore.getState().updateWallPointLive(draggingWallPointId, draggingWallPointIndex, magnet.x, magnet.y)
            mostrarPontaPuxada(pointDragAnchors, magnet)
            return
          }
          // Sem ímã, a grade e a guia (borda e centro das caixas vizinhas e as
          // pontas das outras paredes, pedido 3, fatia 2) e, por último, o
          // grude de ângulo na outra ponta (`pontoComGrude`).
          const ponta = pontaComGuiaEGrude(applySnap(worldPoint, map.grid, 'wall', event.altKey), event)
          useMapStore.getState().updateWallPointLive(draggingWallPointId, draggingWallPointIndex, ponta.x, ponta.y)
          mostrarPontaPuxada(pointDragAnchors, ponta)
          return
        }

        if (mode === 'dragging-region-point' && draggingRegionId !== null) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map } = useMapStore.getState()
          // Grade, guia e o grude de ângulo nos DOIS vizinhos: o vértice vai
          // para o canto reto quando os dois lados dele estão quase retos. As
          // paredes vinculadas seguem no mesmo passo (`updateRegionPoint`).
          const vertice = pontaComGuiaEGrude(applySnap(worldPoint, map.grid, 'wall', event.altKey), event)
          useMapStore.getState().updateRegionPointLive(draggingRegionId, draggingRegionPointIndex, vertice.x, vertice.y)
          mostrarPontaPuxada(pointDragAnchors, vertice)
          return
        }

        if (mode === 'resizing-room-corner' && resizingRoomId !== null && resizingCorner !== null) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map, resizeRoomCornerLive } = useMapStore.getState()
          const region = map.regions.find((r) => r.id === resizingRoomId)
          if (region !== undefined && !isAxisAlignedRect(region.points)) {
            // Girada: o encaixe (a mesma chave e o mesmo Alt da reta) vale no eixo DELA — largura e
            // altura em casas inteiras. O canto na grade do mapa a deixaria em 6,83 x 4,55 casas.
            const passo = snapLigado('wall', event.altKey) && map.gridShape === 'square' ? map.grid : undefined
            resizeRoomCornerLive(resizingRoomId, resizingCorner, worldPoint.x, worldPoint.y, passo)
            return
          }
          const snapped = applySnap(worldPoint, map.grid, 'wall', event.altKey)
          resizeRoomCornerLive(resizingRoomId, resizingCorner, snapped.x, snapped.y)
          return
        }

        // Giro da sala ao vivo, com o ângulo numa etiqueta junto ao ponteiro
        // (o mesmo rótulo de número do arrasto de forma; some no pointerup).
        if (mode === 'rotating-room') {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          // A Sala gruda no quarto de volta (0°, 90°, 180°, −90°); o Ctrl solta.
          const giro = roomRotateGesture.move(worldPoint, event.shiftKey, isFreeMoveModifier(event))
          if (giro) dimensionLabelRenderer.show(angleIndicatorContainer, worldPoint, giro.label, computeViewport())
          return
        }

        // Alça da escada ao vivo: a grade de parede (Alt inverte, como nas
        // outras alças) e o número junto ao ponteiro — comprimento, largura
        // ou volta. O rótulo some no pointerup, no mesmo ponto dos outros.
        if (mode === 'resizing-stair') {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map, snapTargets } = useMapStore.getState()
          const feedback = stairHandleGesture.move(worldPoint, event.altKey ? !snapTargets.wall : snapTargets.wall)
          if (feedback) {
            const label = stairHandleLabel(feedback.stair, feedback.handle, map.grid, map.gridShape, map.scale)
            dimensionLabelRenderer.show(angleIndicatorContainer, worldPoint, label, computeViewport())
          }
          return
        }

        // Alça de ponta da porta ao vivo: a ponta anda ao longo da parede, com o
        // encaixe de parede (Alt inverte), como as outras alças.
        if (mode === 'resizing-door') {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map } = useMapStore.getState()
          doorEndGesture.move(worldPoint, snapLigado('wall', event.altKey) && map.gridShape === 'square' ? map.grid : null)
          return
        }

        // Alça de curvar da cerca ao vivo: a grade de parede (Alt inverte) encaixa
        // de 15 em 15°, e a volta aparece junto ao ponteiro, como na escada.
        if (mode === 'curving-fence') {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { snapTargets } = useMapStore.getState()
          const cerca = cercaCurvaGesture.move(worldPoint, event.altKey ? !snapTargets.wall : snapTargets.wall)
          if (cerca) dimensionLabelRenderer.show(angleIndicatorContainer, worldPoint, rotuloDaCurvaDaCerca(cerca), computeViewport())
          return
        }

        if (mode === 'dragging-room-label' && arrastoDoRotulo.emCurso()) {
          arrastoDoRotulo.mover(toWorldPoint(event.global.x, event.global.y))
          return
        }

        if (mode === 'painting-floor-blocks' && gestoDosBlocos.emCurso()) {
          gestoDosBlocos.mover(toWorldPoint(event.global.x, event.global.y))
          return
        }

        if (mode === 'drawing-floor' && floorDraftStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const draft = floorDraftFromDrag(floorDraftStart, worldPoint, event.shiftKey, event.altKey)
          const { map } = useMapStore.getState()
          if (!draft?.piece) {
            draftGraphics.clear()
            dimensionLabelRenderer.hide()
            return
          }
          drawFloorDraft(draftGraphics, draft.piece, map.floorStyle.fillColor)
          dimensionLabelRenderer.show(
            angleIndicatorContainer,
            draft.end,
            dimensionLabel(draft.dimension, map.grid, map.gridShape, map.scale),
            computeViewport(),
          )
          return
        }

        if (mode === 'dragging-line-point' && draggingLineId !== null) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map } = useMapStore.getState()
          // A ponta da linha encaixa como a da parede: as duas desenham corredor (pedido 3, fatia 2).
          const ponta = pointWithGuides(applySnap(worldPoint, map.grid, 'wall', event.altKey), 'wall', event)
          useMapStore.getState().updateLinePoint(draggingLineId, draggingLinePointIndex, ponta.x, ponta.y)
          return
        }

        if (mode === 'dragging-light-radius' && draggingLightId !== null) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map, updateLightRadiusLive } = useMapStore.getState()
          const light = map.lights.find((l) => l.id === draggingLightId)
          if (light) {
            const radius = Math.hypot(worldPoint.x - light.x, worldPoint.y - light.y)
            updateLightRadiusLive(draggingLightId, radius)
          }
          return
        }

        // B3 (bug3 "mover e redimensionar") — resize por canto de Drawing
        // rect/ellipse/polygon, Token e Prop. Mesmo padrão *Live (sem
        // histórico) de resizing-room-corner acima. Onda 3, item 17 (Frente
        // B) — `modifiers`: Shift preserva a proporção original, Alt
        // redimensiona a partir do centro (ver `lib/objectTransform.ts`).
        if (mode === 'resizing-drawing-corner' && resizingDrawingId !== null && resizingDrawingCorner !== null) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          useMapStore.getState().resizeDrawingCornerLive(resizingDrawingId, resizingDrawingCorner, worldPoint.x, worldPoint.y, { shift: event.shiftKey, alt: event.altKey })
          return
        }

        // Onda 3, item 18 (Frente B) — alça de raio do Drawing 'circle'.
        // Mesmo padrão *Live (sem histórico) do resize de canto acima.
        if (mode === 'resizing-drawing-radius' && resizingDrawingId !== null) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          useMapStore.getState().resizeCircleDrawingRadiusLive(resizingDrawingId, worldPoint.x, worldPoint.y)
          return
        }

        if (mode === 'resizing-token' && resizingTokenId !== null) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map } = useMapStore.getState()
          const token = map.tokens.find((t) => t.id === resizingTokenId)
          if (token) {
            const size = resizeTokenSize(token, map.grid, worldPoint.x, worldPoint.y)
            useMapStore.getState().updateTokenLive(resizingTokenId, { size })
          }
          return
        }

        // Onda 3, item 17 — `modifiers`, mesma regra do Drawing acima.
        if (mode === 'resizing-prop-corner' && resizingPropId !== null && resizingPropCorner !== null) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          useMapStore.getState().resizePropCornerLive(resizingPropId, resizingPropCorner, worldPoint.x, worldPoint.y, { shift: event.shiftKey, alt: event.altKey })
          return
        }

        // Chip de canto do carimbo ao vivo, com o "%" da ficha junto ao ponteiro (some no pointerup, com os outros rótulos).
        if (mode === 'resizing-carimbo') {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const feedback = carimboAlcaGesture.move(worldPoint)
          if (feedback) dimensionLabelRenderer.show(angleIndicatorContainer, worldPoint, feedback.label, computeViewport())
          return
        }

        // Chip de canto do papel no chão ao vivo, com o "%" do "Tamanho" da ficha junto ao ponteiro.
        if (mode === 'resizing-papel') {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const etiqueta = papelGesture.moverAlca(worldPoint, useMapStore.getState().map.grid)
          if (etiqueta !== null) dimensionLabelRenderer.show(angleIndicatorContainer, worldPoint, etiqueta, computeViewport())
          return
        }
        // Chip de canto do selo do desafio ao vivo, com o "%" do "Tamanho" da ficha junto ao ponteiro.
        // A alça de girar do selo ao vivo, com o ângulo junto ao ponteiro (Shift encaixa de 15 em 15°).
        if (mode === 'rotating-selo') {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const etiqueta = seloGesture.moverGiro(worldPoint, event.shiftKey)
          if (etiqueta !== null) dimensionLabelRenderer.show(angleIndicatorContainer, worldPoint, etiqueta, computeViewport())
          return
        }
        if (mode === 'resizing-selo') {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const etiqueta = seloGesture.moverAlca(worldPoint)
          if (etiqueta !== null) dimensionLabelRenderer.show(angleIndicatorContainer, worldPoint, etiqueta, computeViewport())
          return
        }

        // N3 "ferramenta de seleção de área". Só geometria por pointermove:
        // quem está dentro do retângulo é calculado UMA vez, ao soltar — o
        // gesto precisa ficar liso com mapa grande, e `selectEntitiesInArea`
        // varre todas as entidades do mapa.
        if (mode === 'area-marquee-drag' && areaMarqueeStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          // Ctrl apertou em cima de uma ficha: dentro da folga ainda é clique
          // (nada desenha), além dela o gesto vira o arrasto da ficha.
          if (ctrlTokenPress !== null) {
            if (Math.hypot(event.global.x - ctrlTokenPress.pressScreen.x, event.global.y - ctrlTokenPress.pressScreen.y) < MARQUEE_DRAG_THRESHOLD_SCREEN_PX) return
            if (pegarFichaDoApertoComCtrl(ctrlTokenPress)) {
              passoDoArrastoDaFicha(ctrlTokenPress.tokenId, worldPoint, event)
              ctrlTokenPress = null
              return
            }
            ctrlTokenPress = null
          }
          const rect: AreaRect = { x1: areaMarqueeStart.x, y1: areaMarqueeStart.y, x2: worldPoint.x, y2: worldPoint.y }
          drawSelectionMarquee(areaMarqueeGraphics, rect)
          // A dica de "e a vista, como move?" só enquanto a pessoa ainda não
          // achou o caminho nesta sessão — ver `panPathLearned`.
          if (panPathLearned) marqueeHint.hide()
          else marqueeHint.show(rect, camera.scale)
          return
        }

        if (mode === 'drawing-wall' && wallDraftStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          // Ímã primeiro: perto de um vértice já existente, o preview gruda nele
          // direto — ignora grade, guia e o grude de ângulo, pois o vértice já É
          // a posição final desejada. Preview e commit (pointerup acima) usam a
          // MESMA conta (`strokeDraftEnd`), então o que se vê arrastando é
          // exatamente o que fica ao soltar.
          //
          // GRUDA SOZINHO (17/11/2026): a menos de 5° da reta a ponta vai para
          // ela, o traço fica verde e o rótulo mostra o ângulo inteiro; o Ctrl
          // solta. O grude vem DEPOIS da grade, então numa grade hexagonal (que
          // quase nunca tem vértice a 45° de outro) a ponta sai do hexágono para
          // ficar na reta: a parede reta vale mais que o ponto no vértice.
          const { end, guides } = strokeDraftEnd(wallDraftStart, worldPoint, event)
          drawWallDraft(draftGraphics, wallDraftStart, end)
          showDraftGuides(guides, event)
          // O ângulo e o comprimento num rótulo só, do traço que fica (já com
          // grade, guia e grude), e o verde quando ele está reto.
          mostrarPontaPuxada([wallDraftStart], end)
          return
        }

        if (mode === 'drawing-room' && roomDraftStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map, roomFillColor } = useMapStore.getState()
          // Grade, guia (fatia 4) e, por último, o Shift que trava em quadrado
          // (Onda 2, item 14) — a mesma conta do commit no pointerup.
          const { end, guides } = shapeDraftEnd(roomDraftStart, applySnap(worldPoint, map.grid, 'wall', event.altKey), 'room', event)
          drawRoomDraft(draftGraphics, roomDraftStart, end, roomFillColor)
          showDraftGuides(guides, event)
          // Onda 2, item 16 (Frente C) — número ao vivo.
          dimensionLabelRenderer.show(
            angleIndicatorContainer,
            end,
            dimensionLabel({ tool: 'room', start: roomDraftStart, end }, map.grid, map.gridShape, map.scale),
            computeViewport(),
          )
          return
        }

        if (mode === 'drawing-conceal-zone' && concealDraftStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map } = useMapStore.getState()
          drawRoomDraft(draftGraphics, concealDraftStart, applySnap(worldPoint, map.grid, 'wall', event.altKey), '#000000')
          return
        }

        if (mode === 'painting-reveal-brush') {
          gestoDoPincelDeRevelar.mover(toWorldPoint(event.global.x, event.global.y))
          return
        }

        if (mode === 'painting-agua') {
          const pontoDaAgua = toWorldPoint(event.global.x, event.global.y)
          desenharAnelDoPincel(pontoDaAgua)
          // Shift: o círculo do lago sai redondo. Ctrl: o traço à mão sai reto (pedido de 08/12/2026).
          gestoDaAgua.mover(pontoDaAgua, { shift: event.shiftKey, ctrl: event.ctrlKey })
          return
        }

        if (mode === 'painting-muro-de-fogo') {
          const pontoDoMuro = toWorldPoint(event.global.x, event.global.y)
          gestoDoMuroDeFogo.mover(pontoDoMuro, applySnap(pontoDoMuro, useMapStore.getState().map.grid, 'prop', event.altKey))
          return
        }

        if (mode === 'painting-barranco') {
          gestoDoBarranco.mover(toWorldPoint(event.global.x, event.global.y))
          return
        }

        if (mode === 'painting-abismo') {
          const pontoDoAbismo = toWorldPoint(event.global.x, event.global.y)
          // O anel do pincel segue a mão durante o traço (no Contornar não há anel).
          desenharAnelDoPincel(pontoDoAbismo)
          gestoDoAbismo.mover(pontoDoAbismo)
          return
        }

        if (mode === 'painting-penhasco') {
          gestoDoPenhasco.mover(toWorldPoint(event.global.x, event.global.y))
          return
        }

        if (mode === 'painting-textura') {
          gestoDaTextura.mover(toWorldPoint(event.global.x, event.global.y))
          return
        }

        if (mode === 'painting-neblina') {
          gestoDaNeblina.mover(toWorldPoint(event.global.x, event.global.y))
          return
        }

        if (mode === 'painting-carimbo') {
          gestoDoCarimbo.mover(toWorldPoint(event.global.x, event.global.y), { x: event.global.x, y: event.global.y })
          return
        }

        if (mode === 'drawing-stair' && stairDraftStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map, stairSizePreset } = useMapStore.getState()
          // Ímã, trava de ângulo, grade e guia — mesma conta do preview de
          // Parede acima e do commit (pointerup), ver `strokeDraftEnd`.
          const { end, guides } = strokeDraftEnd(stairDraftStart, worldPoint, event)
          showDraftGuides(guides, event)
          // Mesmo stepWidth que o pointerup vai gravar (stairSizePreset) — o
          // preview do arrasto já mostra o tamanho real do preset escolhido.
          // Câmera e resolução iguais às de paintStairs: traço fino igual ao da gravada.
          drawStairDraft(
            draftGraphics,
            stairDraftStart,
            end,
            stairStepWidthForPreset(stairSizePreset, map.grid),
            camera.scale,
            app.renderer.resolution,
          )
          // Onda 2, item 16 (Frente C) — número ao vivo.
          dimensionLabelRenderer.show(
            angleIndicatorContainer,
            end,
            dimensionLabel({ tool: 'stair', start: stairDraftStart, end }, map.grid, map.gridShape, map.scale),
            computeViewport(),
          )
          return
        }

        if (mode === 'drawing-polygon-room' && polygonDraftCenter) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map, roomFillColor } = useMapStore.getState()
          // O ponto do raio é o primeiro vértice: na reta do centro, a sala fica em pé.
          const { end, guides } = shapeDraftEnd(polygonDraftCenter, applySnap(worldPoint, map.grid, 'wall', event.altKey), null, event)
          drawRegularPolygonDraft(draftGraphics, polygonDraftCenter, end, polygonDraftSides, roomFillColor)
          showDraftGuides(guides, event)
          // Onda 2, item 16 (Frente C) — número ao vivo.
          dimensionLabelRenderer.show(
            angleIndicatorContainer,
            end,
            dimensionLabel(
              { tool: 'polygon-room', center: polygonDraftCenter, end, sides: polygonDraftSides },
              map.grid,
              map.gridShape,
              map.scale,
            ),
            computeViewport(),
          )
          return
        }

        if (mode === 'drawing-rect' && rectDraftStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
          // Grade, guia e o Shift que trava em quadrado (Onda 2, item 14).
          const { end, guides } = shapeDraftEnd(rectDraftStart, applySnap(worldPoint, map.grid, 'wall', event.altKey), 'rect', event)
          drawRectDraft(draftGraphics, rectDraftStart, end, drawColor, drawWidth, drawFilled, drawFillAlpha)
          showDraftGuides(guides, event)
          // Onda 2, item 16 (Frente C) — número ao vivo.
          dimensionLabelRenderer.show(
            angleIndicatorContainer,
            end,
            dimensionLabel({ tool: 'rect', start: rectDraftStart, end }, map.grid, map.gridShape, map.scale),
            computeViewport(),
          )
          return
        }

        if (mode === 'drawing-ellipse' && ellipseDraftCenter) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
          // Grade, guia no canto da caixa e o Shift que trava em círculo (Onda 2, item 14).
          const { end, guides } = shapeDraftEnd(ellipseDraftCenter, applySnap(worldPoint, map.grid, 'wall', event.altKey), 'ellipse', event)
          drawEllipseDraft(draftGraphics, ellipseDraftCenter, end, drawColor, drawWidth, drawFilled, drawFillAlpha)
          showDraftGuides(guides, event)
          // Onda 2, item 16 (Frente C) — número ao vivo.
          dimensionLabelRenderer.show(
            angleIndicatorContainer,
            end,
            dimensionLabel({ tool: 'ellipse', center: ellipseDraftCenter, end }, map.grid, map.gridShape, map.scale),
            computeViewport(),
          )
          return
        }

        if (mode === 'drawing-freehand') {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          freehandDraftPoints = [...freehandDraftPoints, worldPoint]
          const { drawColor, drawWidth, drawCap, drawTexture } = useMapStore.getState()
          drawFreehandDraft(draftGraphics, freehandDraftPoints, drawColor, drawWidth, drawCap, drawTexture)
          return
        }

        if (mode === 'drawing-line' && lineDraftStart) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { drawColor, drawWidth, drawDash } = useMapStore.getState()
          // Ímã, grade, guia e grude de ângulo — mesma conta do preview de
          // Parede acima e do commit (pointerup), ver `strokeDraftEnd`.
          const { end, guides } = strokeDraftEnd(lineDraftStart, worldPoint, event)
          // `cap` fica no default 'round' do draft, como sempre foi — quem
          // muda aqui é só o estilo do traço, para o preview já mostrar o
          // pontilhado em vez de prometer uma linha cheia.
          drawLineDraft(draftGraphics, lineDraftStart, end, drawColor, drawWidth, 'round', drawDash)
          showDraftGuides(guides, event)
          mostrarPontaPuxada([lineDraftStart], end)
          return
        }

        if (mode === 'drawing-circle' && circleDraftCenter) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map, drawColor, drawWidth, drawFilled } = useMapStore.getState()
          // O ponto do raio passa pela guia. Ele nunca teve grade (`null`): a
          // regra da grade não vale para ele, e a guia encaixa com a grade ligada.
          const { end, guides } = draftPointWithGuides(worldPoint, null, event)
          const radius = Math.hypot(end.x - circleDraftCenter.x, end.y - circleDraftCenter.y)
          drawCircleDraft(draftGraphics, circleDraftCenter, radius, drawColor, drawWidth, drawFilled)
          showDraftGuides(guides, event)
          // Onda 2, item 16 (Frente C) — número ao vivo.
          dimensionLabelRenderer.show(
            angleIndicatorContainer,
            end,
            dimensionLabel({ tool: 'circle', center: circleDraftCenter, end }, map.grid, map.gridShape, map.scale),
            computeViewport(),
          )
          return
        }

        if (mode === 'drawing-light' && lightDraftCenter) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const radius = Math.hypot(worldPoint.x - lightDraftCenter.x, worldPoint.y - lightDraftCenter.y)
          drawLightDraft(draftGraphics, lightDraftCenter, radius)
          return
        }

        if (mode === 'drawing-curve') {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          curveDraftPoints = [...curveDraftPoints, worldPoint]
          const { drawColor, drawWidth, drawDash } = useMapStore.getState()
          drawCurveDraft(draftGraphics, curveDraftPoints, drawColor, drawWidth, 'round', drawDash)
          return
        }

        if (usaTracadoPontoAPonto(useMapStore.getState().activeTool) && regionDraftPoints.length > 0) {
          mostrarPreviaDoTracado(toWorldPoint(event.global.x, event.global.y), event)
        }

        if (useMapStore.getState().activeTool === 'polygon' && polygonDraftPoints.length > 0) {
          const worldPoint = toWorldPoint(event.global.x, event.global.y)
          const { map, drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
          const cursor = applySnap(worldPoint, map.grid, 'wall', event.altKey)
          drawPolygonDraft(draftGraphics, polygonDraftPoints, cursor, drawColor, drawWidth, drawFilled, drawFillAlpha)
        }
      })

      const onDblClick = (event: MouseEvent) => {
        const { activeTool, selection, map } = useMapStore.getState()
        // Onda 4, item 24 — editar vértice de região/curva é sempre sobre UM
        // item; com 2+ selecionados (grupo) não há "o" item pra editar.
        const single = selectionSingle(selection)

        if (activeTool === 'select') {
          let editRegionId: string | null = null
          if (single?.kind === 'region') {
            editRegionId = single.id
          } else if (single?.kind === 'wall') {
            const wall = map.walls.find((w) => w.id === single.id)
            if (wall && wall.regionId !== undefined) editRegionId = wall.regionId
          }

          if (editRegionId !== null) {
            const region = map.regions.find((r) => r.id === editRegionId)
            // `canInteract`: remover vértice é editar a geometria — região
            // travada também não perde ponto por duplo clique.
            if (region && canInteract(region)) {
              const rect = el.getBoundingClientRect()
              const worldPoint = toWorldPoint(event.clientX - rect.left, event.clientY - rect.top)
              const index = findVertexHandleAt(region.points, worldPoint, camera.scale)
              if (index !== null) {
                useMapStore.getState().removeRegionPoint(editRegionId, index)
                return
              }
            }
          } else if (single?.kind === 'drawing') {
            const drawing = map.drawings.find((d) => d.id === single.id)
            // Traço do Pincel e polígono: duplo clique na alça cheia tira o
            // ponto-chave (lib/pontosChave.ts). Recusado (mínimo de pontos,
            // âncora) não faz nada, como a curva com 2 pontos.
            if (drawing && editavelPorPontos(drawing)) {
              const rect = el.getBoundingClientRect()
              const worldPoint = toWorldPoint(event.clientX - rect.left, event.clientY - rect.top)
              const alcas = alcasDoDesenho(drawing, camera.scale)
              const vertice = findNearestVertexHandleAt(alcas.vertices, worldPoint, camera.scale)
              if (vertice !== null) {
                useMapStore.getState().removeDrawingKeyPoint(single.id, alcas.vertices[vertice].chave)
                return
              }
            }
            if (drawing && drawing.kind === 'curve') {
              const rect = el.getBoundingClientRect()
              const worldPoint = toWorldPoint(event.clientX - rect.left, event.clientY - rect.top)
              const index = findVertexHandleAt(drawing.points, worldPoint, camera.scale)
              if (index !== null) {
                useMapStore.getState().removeCurvePoint(single.id, index)
                return
              }
            }
          }

          // A3 — duplo clique no nome ou dentro da Sala (inclusive numa parede
          // dela) abre o campo de nome sobre o canvas. Vem depois da remoção de
          // ponto acima: duplo clique em vértice continua removendo o vértice.
          const rect = el.getBoundingClientRect()
          const worldPoint = toWorldPoint(event.clientX - rect.left, event.clientY - rect.top)
          // FECHADURA (decisão do dono, 01/12/2026): dois cliques na porta TRANCADA com fechadura tentam abrir pela
          // ficha encostada (`components/fechaduras/FechaduraDoMestre.tsx`), antes do nome da Sala da parede dela.
          const portaNoDuplo = findDoorAt(doPisoEmEdicao(map), worldPoint)
          if (portaNoDuplo !== null && fechaduraParaOMestre(doPisoEmEdicao(map), portaNoDuplo.id) !== null) {
            useFechaduraDoMestreStore.getState().pedir(portaNoDuplo.id)
            return
          }
          let roomRegion = findRoomLabelAt(
            regioesSemPilula(visibleRegions(doPisoEmEdicao(map).regions, map.hiddenLayers), nomesDosLugaresLigados(map)),
            worldPoint,
            map.grid,
            camera.scale,
          )
          // Duplo clique na pílula do lugar abre o mesmo campo de nome da sala.
          if (!roomRegion) {
            const naPilula = nomesDosLugares.lugarEm(event.clientX - rect.left, event.clientY - rect.top)
            roomRegion = naPilula === null ? null : (map.regions.find((r) => r.id === naPilula && r.room !== undefined) ?? null)
          }
          if (!roomRegion) {
            const hit = findSelectableAt(hitTestMap(map), worldPoint, pinosNoToque(map))
            const regionId =
              hit?.kind === 'region' ? hit.id : hit?.kind === 'wall' ? map.walls.find((w) => w.id === hit.id)?.regionId : undefined
            roomRegion = map.regions.find((r) => r.id === regionId && r.room !== undefined) ?? null
          }
          if (roomRegion?.room) {
            useMapStore.getState().setSelection(selectionOfItem({ kind: 'region', id: roomRegion.id }))
            openNameEditor({ kind: 'room', regionId: roomRegion.id, value: roomRegion.room.name })
          }
          return
        }

        // Daqui para baixo é o fechamento do traçado ponto a ponto — e ele já
        // foi resolvido pelo gesto de dois toques do `pointerdown`, que roda
        // na janela do WINDOWS. A janela deste evento (~500 ms, fixa no
        // Chromium) cabe inteira dentro dela, então todo `dblclick` que chega
        // aqui logo depois de um fechamento é o eco do mesmo gesto: repetir
        // descartaria o rascunho que a pessoa já começou a seguir.
        if (performance.now() - fechadoPorDoisToquesEmMs <= FECHAMENTO_DOIS_TOQUES_JANELA_MS) return

        // Rede de segurança, de propósito NÃO removida: se por qualquer razão
        // o gesto de dois toques não tiver reconhecido o duplo clique (outro
        // dispositivo de entrada, um toque solto fora do canvas no meio), o
        // evento nativo continua fechando a forma como sempre fechou.
        fecharTracadoPontoAPonto(activeTool)
      }
      el.addEventListener('dblclick', onDblClick)

      /**
       * O botão DIREITO apaga com o pincel de blocos (decisão do usuário,
       * 15/09/2026). O menu de contexto do navegador nasce do mesmo botão e
       * abriria por cima do gesto — some só onde o gesto existe, para o clique
       * direito continuar normal em toda outra ferramenta.
       *
       * Porta também é parede: o mesmo clique acordaria os dois menus (o da
       * porta, aqui, e o "Abrir vão / Desabar" de `ligarMenuDaParede`, logo
       * abaixo). Este ouvinte é registrado ANTES e anota a porta que abriu;
       * o da parede consulta a anotação e cede — na porta, manda o menu dela.
       */
      let portaDoCliqueDireito: Wall | null = null
      let tokenDoCliqueDireito = false
      let selecaoDoCliqueDireito = false
      /** O clique direito caiu num item da seleção (o mesmo alvo do clique de selecionar) ou no pino aberto. */
      const cliqueNaSelecao = (ponto: Point): boolean => {
        const state = useMapStore.getState()
        if (state.selectedPinId !== null && pinAt(state.map, ponto)?.id === state.selectedPinId) return true
        if (state.selection.length === 0) return false
        const alvo = findSelectableAt(clickSelectMap(state.map), ponto, pinosNoToque(state.map)) ?? floorHitAt(state.map, ponto)
        return alvo !== null && selectionHas(state.selection, { kind: alvo.kind, id: alvo.id })
      }
      const onContextMenu = (event: MouseEvent) => {
        portaDoCliqueDireito = null
        tokenDoCliqueDireito = false
        selecaoDoCliqueDireito = false
        // Caça 12/11 (E1): no palco o menu do navegador nunca abre (no app
        // instalado seria o do WebView, com "Atualizar" recarregando a mesa).
        // O menu da parede, ouvinte ao lado, não olha `defaultPrevented`.
        event.preventDefault()
        if (direitoApagaBlocos()) return
        const rect = el.getBoundingClientRect()
        const local = { x: event.clientX - rect.left, y: event.clientY - rect.top }
        const ponto = toWorldPoint(local.x, local.y)
        // Token com menu sob o ponteiro (o de jogador: Congelar, Enviar
        // mensagem…), que o App monta. Ele fica por cima da porta e da parede
        // que cobre, então ganha delas.
        const token = tokenComMenuEm(ponto)
        if (token !== null) {
          event.preventDefault()
          tokenDoCliqueDireito = true
          menuDoTokenRef.current?.abrir(token.id, local.x, local.y)
          return
        }
        // Porta sob o ponteiro, com QUALQUER ferramenta na mão: abre o menu
        // da porta (DoorContextMenu) no lugar do menu do navegador. O
        // `pointerdown` do mesmo botão já saiu sem deixar a ferramenta agir.
        const porta = findDoorAt(doPisoEmEdicao(useMapStore.getState().map), ponto)
        if (porta === null) {
          // Em cima do que está selecionado (fatia 8 das camadas): "Mover para camada" da seleção inteira.
          if (!cliqueNaSelecao(ponto)) {
            // LIGAR FICHA (09/11/2026): botão direito num token fora da seleção o seleciona (o mesmo
            // alvo do clique de selecionar) e abre o menu dele, com "Ligar ficha ›". No OBJETO
            // (12/11/2026), o mesmo, com "Pôr por cima / por baixo": vale com a ferramenta Objeto,
            // cujo botão direito não seleciona no `pointerdown`; o grupo vem junto, como no clique.
            const estado = useMapStore.getState()
            // Caça 12/11 (E1): o `pointerdown` do direito não seleciona mais nada. Com o
            // Selecionar (e o Pino, no pino) quem escolhe o alvo é este ouvinte, o mesmo do
            // clique esquerdo: escada, luz, desenho e o pino abrem o menu como antes, sem arrasto.
            const comSelecionar = estado.activeTool === 'select'
            if (comSelecionar || estado.activeTool === 'pin') {
              const pino = pinAt(estado.map, ponto)
              if (pino) {
                const gesto = gestoNoPino(estado.map, pino)
                if (gesto.tipo === 'barrado') {
                  avisarCamadaTravada(gesto.camada)
                  return
                }
                estado.setSelectedPin(pino.id)
                selecaoDoCliqueDireito = true
                setMenuDaSelecao({ x: local.x, y: local.y })
                return
              }
            }
            const alvo = findSelectableAt(clickSelectMap(estado.map), ponto, pinosNoToque(estado.map))
            if (alvo === null || alvo.kind === 'wall') return
            if (alvo.kind !== 'token' && alvo.kind !== 'prop' && !comSelecionar) return
            // A PAREDE ganha do objeto que a cobre (armadura encostada, parede em cima de píer ou
            // tapete): na folga do menu dela, este ouvinte sai sem selecionar e quem abre é o
            // "Abrir vão / Desabar" de `ligarMenuDaParede`, logo abaixo. Fora da parede, o objeto.
            if (alvo.kind !== 'token' && paredeDoGesto(estado.map, ponto, WALL_GESTURE_HIT_TOLERANCE / camera.scale) !== null) return
            // Camada travada: o direito, como o esquerdo, não pega o que está embaixo dela.
            if (comSelecionar && camadaTravadaNoPiso(estado.map, estado.pisoAtivo, ponto, pinosNoToque(estado.map)) !== null) return
            estado.setSelection(alvo.kind === 'token' ? [{ kind: 'token', id: alvo.id }] : selectionOnClick(estado.map, { kind: alvo.kind, id: alvo.id }))
          }
          event.preventDefault()
          selecaoDoCliqueDireito = true
          setMenuDaSelecao({ x: local.x, y: local.y })
          return
        }
        event.preventDefault()
        portaDoCliqueDireito = porta
        setDoorMenu({ wallId: porta.id, x: local.x, y: local.y })
      }
      el.addEventListener('contextmenu', onContextMenu)
      // Clique direito: no pincel de blocos ele APAGA e o menu do navegador
      // some; em cima de parede, em qualquer outra ferramenta, abre o menu
      // Abrir vão / Desabar; fora disso é o do navegador (wallGesture.ts).
      // Se o mesmo clique já abriu o menu da porta ou do token (ouvinte acima), cede.
      const desligarMenuDaParede = ligarMenuDaParede(el, {
        estado: useMapStore.getState,
        paraMundo: toWorldPoint,
        escala: () => camera.scale,
        abrir: (menu) => {
          if (portaDoCliqueDireito !== null || tokenDoCliqueDireito || selecaoDoCliqueDireito) return
          setMenuDaParede(menu)
        },
      })

      /**
       * Onda 1, item 7 (nudge por seta) — move TODO o conjunto selecionado
       * (Onda 4, item 24: "operações passam a valer para o conjunto
       * inteiro") por `dx`/`dy` já na unidade certa (célula de grade sem
       * modificador, 10 células com Shift, px cru com Alt — `lib/keymap.ts`
       * já resolveu essa conta; aqui só falta multiplicar célula→px quando
       * `fine` é falso). Cada tecla é UM Ctrl+Z (não é gesto contínuo de
       * arrasto) — `moveSelectionBy` (mapStore.ts) reusa `moveAreaSelection`
       * (lib/areaSelection.ts), que já resolve os 7 kinds e respeita
       * `canInteract` item a item; luz agora move por nudge também (antes
       * declarado "sem capacidade" só porque o switch aqui não a cobria —
       * `moveAreaSelection` sempre soube mover luz, ver CONTRATO N3).
       */
      const nudgeSelected = (dx: number, dy: number, fine: boolean) => {
        const { selection, map } = useMapStore.getState()
        if (isSelectionEmpty(selection)) return
        const scale = fine ? 1 : map.grid
        useMapStore.getState().moveSelectionBy(dx * scale, dy * scale)
      }

      /**
       * O pino que o `?` alterna AGORA: o selecionado, se ainda existe no mapa
       * (o `undo` deixa o id velho para trás, ver `deleteSelected` abaixo) e se
       * o tipo dele tem troca (o de viagem não tem, `pinKindAfterShortcut`).
       * Sem ele o `?` abre a tela de atalhos em vez de sumir sem efeito.
       */
      const pinoDoAtalho = () => {
        const { map: mapaAtual, selectedPinId: pinoId } = useMapStore.getState()
        const pino = pinoId === null ? undefined : mapaAtual.pins.find((p) => p.id === pinoId)
        if (pino === undefined) return null
        const proximo = pinKindAfterShortcut(pino.kind)
        return proximo === null ? null : { id: pino.id, proximo }
      }

      /** Ctrl ou Shift no meio do traço da água (09/12/2026): a reta do rio e o círculo redondo mudam sem esperar o mouse andar. */
      const refazerAguaPeloTeclado = (event: KeyboardEvent) => {
        if (mode !== 'painting-agua' || (event.key !== 'Control' && event.key !== 'Shift')) return
        gestoDaAgua.teclas({ shift: event.shiftKey, ctrl: event.ctrlKey })
      }
      const onKeyDown = (event: KeyboardEvent) => {
        // Ctrl apertado no meio do arrasto da ficha: o atravessar liga já, sem esperar o mouse andar.
        refazerPassoDaFichaPeloTeclado(event)
        refazerAguaPeloTeclado(event)
        // BATALHA F3: Esc no meio do arrasto do Judge o devolve para onde estava, e só isso.
        if (event.key === 'Escape' && judgeGesture.arrastando()) {
          event.preventDefault()
          judgeGesture.cancel()
          return
        }
        // No meio do giro da sala, Esc devolve a sala ao ângulo do começo — e
        // só isso: o botão ainda está apertado, então largar a seleção aqui
        // (o que o Esc faz fora do gesto) tiraria a sala da mão da pessoa.
        // Shift apertado agora já trava de 15 em 15°, sem esperar o mouse andar.
        // No meio do arrasto da alça da escada, Esc devolve a escada como
        // estava — e só isso, pelo mesmo motivo do giro da sala abaixo.
        if (mode === 'resizing-door' && event.key === 'Escape') {
          event.preventDefault()
          doorEndGesture.cancel()
          mode = 'idle'
          updateCursor()
          return
        }
        if (mode === 'curving-fence' && event.key === 'Escape') {
          event.preventDefault()
          cercaCurvaGesture.cancel()
          dimensionLabelRenderer.hide()
          mode = 'idle'
          updateCursor()
          return
        }
        if (mode === 'resizing-stair' && event.key === 'Escape') {
          event.preventDefault()
          stairHandleGesture.cancel()
          dimensionLabelRenderer.hide()
          mode = 'idle'
          updateCursor()
          return
        }
        // Papel no chão seguro ou no chip: Esc o devolve como estava — e só isso, como no carimbo.
        if ((mode === 'dragging-papel' || mode === 'resizing-papel') && event.key === 'Escape') {
          event.preventDefault()
          papelGesture.cancelar()
          dimensionLabelRenderer.hide()
          mode = 'idle'
          updateCursor()
          return
        }
        // Selo do desafio seguro ou no chip: Esc o devolve como estava, igual ao papel.
        if ((mode === 'dragging-selo' || mode === 'resizing-selo' || mode === 'rotating-selo') && event.key === 'Escape') {
          event.preventDefault()
          seloGesture.cancelar()
          dimensionLabelRenderer.hide()
          mode = 'idle'
          updateCursor()
          return
        }
        // Chip de canto do carimbo: Esc devolve o tamanho do começo — e só isso, como na escada.
        if (mode === 'resizing-carimbo' && event.key === 'Escape') {
          event.preventDefault()
          carimboAlcaGesture.cancel()
          dimensionLabelRenderer.hide()
          mode = 'idle'
          updateCursor()
          return
        }
        // No meio de MOVER um objeto, Esc o devolve ao lugar de antes (a cópia do Alt some) e
        // nada vai para o histórico — e só isso, como no giro. Sem isto o Esc só largava a
        // seleção, o arrasto seguia e o soltar gravava o objeto fora do lugar (prova de 11/11/2026).
        if (mode === 'dragging-prop' && event.key === 'Escape' && propDragSnapshot !== null) {
          event.preventDefault()
          useMapStore.getState().cancelPropDragLive(propDragSnapshot)
          propDragSnapshot = null
          bodyGuideDrag = null
          pendingAltClone = null
          endGuides()
          mode = 'idle'
          updateCursor()
          return
        }
        if (mode === 'rotating-room') {
          if (event.key === 'Escape') {
            event.preventDefault()
            roomRotateGesture.cancel()
            dimensionLabelRenderer.hide()
            mode = 'idle'
            redrawEditHandles()
            updateCursor()
            return
          }
          if (event.key === 'Shift') {
            const giro = roomRotateGesture.setShift(true)
            if (giro && laserPointer) dimensionLabelRenderer.show(angleIndicatorContainer, laserPointer, giro.label, computeViewport())
            return
          }
          // Ctrl (ou Cmd) apertado com o ponteiro parado: o grude do quarto de volta solta na hora.
          if (event.key === 'Control' || event.key === 'Meta') {
            const giro = roomRotateGesture.setLivre(true)
            if (giro && laserPointer) dimensionLabelRenderer.show(angleIndicatorContainer, laserPointer, giro.label, computeViewport())
            return
          }
        }

        // Rótulo recém-criado em edição: enquanto ele recebe o teclado, letra
        // é letra e não atalho de ferramenta. Vem ANTES de tudo — inclusive do
        // laser (L) e do Espaço=pan — porque esses também são teclas que
        // alguém pode querer escrever dentro do rótulo.
        //
        // Com o foco DENTRO de um campo do DOM quem manda é o campo: digitar
        // no painel lateral fecha a edição no mapa em vez de escrever duas
        // vezes no mesmo rótulo.
        if (textEditingId !== null) {
          const alvo = event.target as HTMLElement | null
          const tag = alvo?.tagName ?? ''
          if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') endTextEditing()
          else if (handleTextEditingKey(event)) return
        }

        // B2 — L com o ponteiro sobre o canvas: segurar liga o laser; o toque
        // curto vira o atalho da Linha só no keyup (releaseLaserKey). Fora do
        // canvas, L segue direto para `resolveShortcut` como antes.
        const laserKey = {
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
          targetTagName: event.target instanceof HTMLElement ? event.target.tagName : '',
        }
        if (isLaserKey(laserKey) && (laserPointer !== null || laserKeyTimer !== null || useLaserStore.getState().held)) {
          event.preventDefault()
          if (event.repeat || laserKeyTimer !== null || useLaserStore.getState().held) return
          laserKeyTap = laserKey
          laserKeyTimer = setTimeout(activateLaserKey, LASER_KEY_TAP_MS)
          return
        }

        // Item #8 (pan universal) — Espaço arma o pan; tratado à parte de
        // `resolveShortcut` porque não é uma "ação" de conteúdo do mapa, é um
        // MODIFICADOR contínuo (segurar/soltar), na mesma classe de Ctrl/Alt/
        // Shift que os outros gestos já leem direto de `event.*Key`. Mesmo
        // guard de campo editável que `resolveShortcut` aplica às letras —
        // sem isso, digitar espaço num campo de texto (nome de token, rótulo)
        // armaria pan por engano.
        if (event.key === ' ') {
          const target = event.target as HTMLElement | null
          const editable = target !== null && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
          if (editable) return
          if (!spaceHeld) {
            spaceHeld = true
            if (mode === 'idle') updateCursor()
          }
          event.preventDefault()
          return
        }

        // Enter fecha o traçado ponto a ponto em construção — corredor de Chão,
        // Região/Sala livre ou Polígono do Desenho (mesma saída do duplo
        // clique). preventDefault: o foco pode estar no botão da barra, e o
        // Enter "clicaria" nele de novo.
        //
        // O Polígono entrou aqui em 18/09/2026: `hasPointDraft()` já contava os
        // TRÊS rascunhos, mas esta condição só olhava dois, então o Polígono era
        // a única ferramenta de clique-a-clique sem fim — e o rascunho que não
        // vira mapa morre no `clearDrafts()` da próxima troca de ferramenta.
        if (event.key === 'Enter' && hasPointDraft()) {
          const target = event.target as HTMLElement | null
          const editable = target !== null && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
          if (!editable) {
            event.preventDefault()
            if (corridorDraftPoints.length > 0) finishCorridor()
            // Água: com menos de 3 cantos o Enter avisa e deixa o traçado aberto, como o do Polígono.
            else if (gestoDaAgua.cantosDoTracado() > 0) gestoDaAgua.fecharPontoAPonto()
            // Muro de fogo: pela saída única do traçado (com 1 canto só, avisa o que faltou e descarta).
            else if (gestoDoMuroDeFogo.pontosDoTracado() > 0) fecharTracadoPontoAPonto('mobilia')
            else if (polygonDraftPoints.length > 0) finishPolygon()
            else if (pathDraftPoints.length > 0) finishPath()
            else finishRegion()
            return
          }
        }

        // BATALHA F2 (S4): mirando, o teclado é da mira (setas trocam o alvo, Espaço marca):
        // nenhum atalho do editor roda por baixo — a seta não empurra a ficha selecionada.
        if (aoEscolherFichaRef.current !== undefined) return

        const action = resolveShortcut({
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
          ...alvoDoAtalho(event.target),
          canTogglePinType: pinoDoAtalho() !== null,
        })
        if (action === null) return
        // Segunda auditoria da batalha (09/11/2026, achado 3): a seleção posta só para ACENDER uma ficha (o mouse
        // parado numa carta da faixa da ordem ou numa linha de lista) não é escolha do mestre: apagar e recortar não agem nela.
        if ((action.kind === 'deleteSelected' || action.kind === 'cut') && ehSoRealceNoMapa(useMapStore.getState().selection)) return
        // Sem isto o navegador também seleciona o texto da interface (laranja).
        if (action.kind === 'selectAll') event.preventDefault()
        // Ctrl+C/X/V: cola perto do ponteiro (ou no meio da vista, com ele
        // fora do mapa). No meio de um arrasto a tecla não faz nada — recortar
        // o item que está na mão deixaria o gesto segurando um id que sumiu.
        // Tratado pelo app, o copiar/colar do navegador não roda junto.
        if (action.kind === 'copy' || action.kind === 'cut' || action.kind === 'paste') {
          if (mode !== 'idle') return
          const vista = computeViewport()
          const alvo = { cursor: laserPointer, fallback: { x: (vista.left + vista.right) / 2, y: (vista.top + vista.bottom) / 2 } }
          if (runClipboardShortcut(action.kind, alvo)) event.preventDefault()
          return
        }
        // Ctrl+G / Ctrl+Shift+G são "achar próximo/anterior" do navegador.
        if (action.kind === 'group' || action.kind === 'ungroup') event.preventDefault()
        runShortcut(action)
      }

      const runShortcut = (action: NonNullable<ReturnType<typeof resolveShortcut>>) => {
        switch (action.kind) {
          case 'cancel': {
            // Convenção dos editores (Figma, Excalidraw): o primeiro Esc
            // cancela o gesto, a escolha ou o rascunho; o Esc sem nada disso
            // larga a ferramenta. Sem isto, com o Objeto na mão o próximo
            // clique continuava pondo móvel. Medido ANTES de limpar.
            const estadoNoEsc = useMapStore.getState()
            const nadaParaCancelar =
              estadoNoEsc.activeTool !== 'select' &&
              mode === 'idle' &&
              !hasPointDraft() &&
              estadoNoEsc.selection.length === 0 &&
              estadoNoEsc.selectedPinId === null &&
              estadoNoEsc.barrancoEscolhido === null
            clearDrafts()
            // O risco do Barranco e a água escolhidos soltam.
            escolhaNoCanvas.soltarTerrenoNoEsc()
            // Onda 4, item 24 — Esc cancela um marquee aberto e limpa a
            // seleção, de QUALQUER tamanho (o porquê mora em `escolhaDoEditor.ts`).
            if (mode === 'area-marquee-drag') {
              areaMarqueeStart = null
              ctrlTokenPress = null
              areaMarqueeGraphics.clear()
              marqueeHint.hide()
              mode = 'idle'
            }
            // O conjunto e o pino aberto soltam; a zona aberta fica.
            escolhaNoCanvas.soltarPainelNoEsc()
            if (nadaParaCancelar) estadoNoEsc.setActiveTool('select')
            break
          }
          // Apagar é o gesto mais barato de fazer e o mais caro de errar:
          // Ctrl+A seguido de Delete varria o mapa inteiro em silêncio, sem
          // dizer o que sumiu nem que dá para voltar (passeio cego de
          // 16/09/2026). O aviso NOMEIA o que foi apagado e mostra a saída —
          // mesma função do toast de desfazer da referência do nicho.
          case 'deleteSelected': {
            // A ordem (risco, abismo, água, pino, zona, conjunto) e os avisos moram em `escolhaDoEditor.ts`.
            escolhaNoCanvas.apagar()
            break
          }
          case 'selectTool':
            useMapStore.getState().setActiveTool(action.tool)
            break
          // `?` (achado 11 do passeio de 20/09/2026): alterna "!"/"?" do pino
          // SELECIONADO — o mapa de teclas só manda isto quando `pinoDoAtalho`
          // achou um, e é ele de novo que diz qual pino e para que tipo. O
          // `destino: null` é o mesmo do painel (`App.tsx`, `onKindChange`):
          // tipo que não é viagem não leva destino.
          case 'togglePinType': {
            const pino = pinoDoAtalho()
            if (pino !== null) useMapStore.getState().updatePin(pino.id, { kind: pino.proximo, destino: null })
            break
          }
          // `?` sem pino para alternar: a tela de atalhos, que mora no App.
          case 'showShortcuts':
            onShowShortcutsRef.current?.()
            break
          // Shift+P — o mesmo "Pausar NPCs" da barra de cima: congela (ou
          // retoma) toda rotina e patrulha andando. Sem ninguém andando, nada.
          case 'pauseNpcs':
            alternarPausaDosNpcs()
            break
          case 'nudge':
            nudgeSelected(action.dx, action.dy, action.fine)
            break
          case 'fitAll':
            // Barranco: com um risco escolhido na ferramenta, F vira o lado alto na hora; sem risco, F enquadra como sempre.
            if (useMapStore.getState().activeTool === 'barranco' && gestoDoBarranco.virarEscolhido()) break
            fitToContent('gesto')
            break
          case 'zoomReset':
            resetZoom()
            break
          // Onda 3, item 13 — Ctrl+D duplica a entidade selecionada
          // (duplicateSelected já clona+insere+seleciona a cópia, com
          // histórico — ver mapStore.ts).
          case 'duplicate':
            // Token de NPC duplicado ganha ficha própria no mesmo passo do Ctrl+Z (`comFichaPropriaNasCopias`).
            comFichaPropriaNasCopias(() => useMapStore.getState().duplicateSelected())
            break
          // Ctrl+A: tudo das camadas visíveis e destravadas, pelas mesmas
          // regras da seleção por área (item travado e token oculto ficam de fora).
          case 'selectAll': {
            const { map, setSelection, pisoAtivo } = useMapStore.getState()
            // `pisoAtivo`: os riscos do Barranco do piso em edição (o mapa do piso não os recorta).
            setSelection(selectionFromAreaSelection(selectEntitiesInArea(hitTestMap(map), SELECT_ALL_RECT, undefined, pisoAtivo)))
            break
          }
          // Agrupar objetos: o store guarda o grupo e avisa o que fez; o clique
          // que pega o grupo inteiro fica no pointerdown (`selectionOnClick`).
          case 'group':
            useMapStore.getState().groupSelected()
            break
          case 'ungroup':
            useMapStore.getState().ungroupSelected()
            break
          // save/open/undo/redo têm handler próprio em App.tsx, com o MESMO
          // mapeamento de tecla — tratar aqui de novo disparava a ação DUAS
          // vezes por tecla.
          case 'save':
          case 'open':
          case 'undo':
          case 'redo':
            break
          // Ctrl+C/X/V precisam do evento (preventDefault) e do ponteiro:
          // tratados em `onKeyDown`, antes de chegar aqui.
          case 'copy':
          case 'cut':
          case 'paste':
            break
        }
      }
      window.addEventListener('keydown', onKeyDown)

      // Fase de CAPTURA: roda antes do Ctrl+Z global de App.tsx e do
      // Backspace=apagar seleção de `onKeyDown` (os dois na bolha do window).
      // Sem isto o Ctrl+Z com rascunho aberto desfazia a última Sala e o
      // rascunho continuava na tela.
      const onDraftKeyDown = (event: KeyboardEvent) => {
        if (!hasPointDraft()) return
        // Janela modal aberta por cima (a tela de atalhos abre com `?` no meio
        // de um traço, justo quando a pessoa quer saber como fechá-lo): a tecla
        // é da janela. Sem isto, Backspace lá dentro tirava um ponto do traço
        // atrás dela, sem ninguém ver.
        if (event.target instanceof Element && event.target.closest('[aria-modal="true"]') !== null) return
        const action = resolveShortcut({
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
          ...alvoDoAtalho(event.target),
          hasPointDraft: true,
        })
        if (action?.kind !== 'undoDraftPoint') return
        event.preventDefault()
        event.stopImmediatePropagation()
        undoDraftPoint()
      }
      window.addEventListener('keydown', onDraftKeyDown, true)

      const onKeyUp =(event: KeyboardEvent) => {
        // Soltou o Ctrl no meio do arrasto da ficha: a parede volta a barrar dali em diante, sem puxar a ficha de volta.
        refazerPassoDaFichaPeloTeclado(event)
        refazerAguaPeloTeclado(event)
        if (event.key === 'l' || event.key === 'L') {
          releaseLaserKey(true)
          return
        }
        // Soltou o Shift no meio do giro: volta ao grau solto na hora.
        if (event.key === 'Shift' && mode === 'rotating-room') {
          const giro = roomRotateGesture.setShift(false)
          if (giro && laserPointer) dimensionLabelRenderer.show(angleIndicatorContainer, laserPointer, giro.label, computeViewport())
          return
        }
        // Soltou o Ctrl (ou Cmd) no meio do giro: a sala volta a grudar no quarto de volta.
        if ((event.key === 'Control' || event.key === 'Meta') && mode === 'rotating-room') {
          const giro = roomRotateGesture.setLivre(false)
          if (giro && laserPointer) dimensionLabelRenderer.show(angleIndicatorContainer, laserPointer, giro.label, computeViewport())
          return
        }
        if (event.key !== ' ') return
        spaceHeld = false
        if (mode === 'idle') updateCursor()
      }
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
          applyCamera(zoomAt(camera, pointer, gesture.deltaY), 'gesto')
          return
        }
        applyCamera(panBy(camera, -gesture.dx, -gesture.dy), 'gesto')
      }
      el.addEventListener('wheel', onWheel, { passive: false })

      return () => {
        app.ticker.remove(tickSignals)
        app.ticker.remove(tickDestinations)
        app.ticker.remove(tickLaser)
        app.ticker.remove(tickPlayerLasers)
        app.ticker.remove(tickMedidasDosJogadores)
        app.ticker.remove(tickMapaDeLuz)
        mapaDeLuz.destruir()
        tokensRenderer.cancelarAnimacoes()
        soltarImpactoDasFichas()
        soltarCameraDaBatalha()
        animadorDePortas.cancelar()
        fantasmaRenderer.desmontar()
        redrawFantasmaRef.current = null
        unsubscribeLaserCursor()
        unsubscribeNoiseCursor()
        unsubscribeContaGotasCursor()
        noiseGesture.cancel()
        contaGotasGesture.cancel()
        laserGesture.cancel()
        releaseLaserKey(false)
        el.removeEventListener('pointerleave', onCanvasPointerLeave)
        window.removeEventListener('blur', onWindowBlur)
        pararDeOuvirOAlt()
        containerResizeObserver.disconnect()
        stopWatchingResolution()
        textResolutionTask.cancel()
        montagemDaCena.cancelar()
        el.removeAttribute('aria-busy')
        unsubscribeGrid()
        unsubscribeGridOffset()
        unsubscribeCameraScaleForWalls()
        glideDaCamera.parar()
        zoomDaRoda.cancelar()
        unsubscribeShapes()
        unsubscribeBarranco()
        unsubscribeAbismo()
        unsubscribeEscolhaDoAbismo()
        unsubscribeTravelLinks()
        unsubscribeSeloAberto()
        unsubscribePaginaDoSelo()
        unsubscribeBibliotecaDosDocumentos()
        unsubscribeMiniaturasComoJogador()
        if (repinteDasMiniaturas !== null) cancelAnimationFrame(repinteDasMiniaturas)
        unsubscribeDocumentoAberto()
        unsubscribePapelEscolhido()
        unsubscribeTerritorio()
        unsubscribeTelhados()
        unsubscribeParedesTortas()
        unsubscribeParedesTortasDoMapa()
        telhadosRenderer.destruir()
        unsubscribePontoAberto()
        unsubscribeTokens()
        unsubscribeAwayTokens()
        unsubscribeCampo()
        unsubscribeContinente()
        unsubscribeDonos()
        unsubscribeOlharDoGuarda()
        unsubscribeVidaDasFichas()
        unsubscribeSistemas()
        unsubscribeCondicoesCriadas()
        unsubscribeProps()
        unsubscribeBackground()
        unsubscribeHiddenLayersForTokensAndProps()
        unsubscribeVistaDosMoveis()
        unsubscribeEstiloDoMapa()
        unsubscribeCamadas()
        unsubscribePisoAtivo()
        unsubscribeAlturaDoPiso()
        unsubscribeFichasDaPlanta()
        if (plantaDasFichasTimer !== null) clearTimeout(plantaDasFichasTimer)
        unsubscribeStraightenGhost()
        straightenGhost.parar()
        unsubscribeActiveTool()
        unsubscribeFloorShape()
        unsubscribeCenaDoRascunho()
        unsubscribePisoDoRascunho()
        desligarSinalDeGesto()
        // Os nós criados pela pilha soltam os renderers deles (portas, móveis, luzes).
        pilha.destruir()
        // Antes do app.destroy: os gradientes de luz não são filhos da cena.
        lightsRenderer.destroy()
        // A textura do relevo também não: o Sprite sai com a cena, ela não.
        relevo.destruir()
        gestoDoBarranco.cancelar()
        desenhoDoBarranco.destroy()
        gestoDoAbismo.cancelar()
        desenhoDoAbismo.destroy()
        gestoDaAgua.destruir()
        gestoDoMuroDeFogo.destruir()
        // O pintor das paredes do nó de hoje (o dos nós criados sai com a pilha).
        paredesPorNo.de(wallsGraphics).destroy()
        // As máscaras e os ladrilhos das texturas também: são deste palco só.
        pisoDoChao.destruir()
        caminhos.destruir()
        terreno.destruir()
        aguaDoMapa.destruir()
        cachoeiraDoMapa.destruir()
        texturas.destruir()
        // Os desenhos e as sombras dos carimbos também.
        carimbos.destruir()
        // Sai do relógio antes de o app (e o ticker) morrer.
        nomesDosLugares.destruir()
        // As nuvens também (e soltam as texturas delas, que são deste palco só).
        nuvens.destruir()
        // E a neblina (o ruído e a máscara dela).
        gestoDaNeblina.cancelar()
        neblinaDoEditor.destruir()
        particulasDoMapa.destruir()
        // E as chamas das fogueiras (com as formas compartilhadas delas).
        propsRenderer.destruir()
        // E as estrelas dos itens (saem do relógio e soltam as texturas).
        estrelasDosItens.destruir()
        // E os fogos (saem do relógio antes do app).
        fogos.destruir()
        // E o alcance do golpe (sai do relógio e da store da mira).
        pararDeOuvirAMira()
        alcanceDoGolpe.destruir()
        aurasDaBatalha.destruir()
        // E o Judge (a folha fica no cache do `Assets` para o próximo palco).
        judgeGesture.cancel()
        judgeDoMapa.destruir()
        el.removeEventListener('wheel', onWheel)
        el.removeEventListener('dblclick', onDblClick)
        el.removeEventListener('contextmenu', onContextMenu)
        desligarMenuDaParede()
        window.removeEventListener('keydown', onKeyDown)
        window.removeEventListener('keydown', onDraftKeyDown, true)
        window.removeEventListener('keyup', onKeyUp)
        gridAlignOverlayRedrawRef.current = null
        gradeDaBatalhaRedrawRef.current = null
        redrawTokensRef.current = null
        redrawJudgeRef.current = null
        lerFilaDoJudgeRef.current = null
        resetZoomRequestRef.current = null
        cameraRequestRef.current = null
        editingRoomRef.current = null
        onImageExporterChangeRef.current?.(null)
        aoMudarFabricanteDeMiniaturaRef.current?.(null)
        consultaDaFichaRef.current = null
        onFichaNaTelaRef.current?.(() => null)
        // O10: por último, com todos fora do relógio; o app volta ao desenho de todo quadro até morrer.
        desenhoRef.current = null
        desenho.destruir()
      }
    }

    // Pixi que não subiu (sem WebGL, ou erro ao montar a cena): o aviso no lugar
    // do mapa preto, e nada a limpar.
    const cleanupPromise = setup().catch((error: unknown) => {
      console.error('Falha ao iniciar o canvas do editor', error)
      if (!destroyed) onNaoIniciou(error instanceof Error ? error.message : 'O mapa do editor não iniciou')
      return undefined
    })

    return () => {
      destroyed = true
      // A limpeza (tickers, assinaturas da store, listeners) roda ANTES do
      // destroy. Na ordem inversa, `app.ticker` já era null, a limpeza quebrava
      // na 1ª linha e as assinaturas da store ficavam vivas desenhando em
      // Graphics destruídos: o próximo loadMap (Criar/Abrir depois de Início)
      // lançava dentro do setState e o editor não abria mais.
      void cleanupPromise.then((cleanup) => {
        try {
          cleanup?.()
        } finally {
          if (initialized) app.destroy({ removeView: true }, { children: true }) // `true` limparia o TexturePool GLOBAL e quebraria Text de outro app vivo
        }
      })
    }
  }, [])

  // O10 (desenho sob pedido): todo render do React do editor desenha um quadro,
  // mesmo o que só troca número de shader. Por último e sem dependências: roda
  // depois dos efeitos acima, a cada render (que não é por quadro).
  useEffect(() => {
    desenhoRef.current?.pedir()
  })

  // Campo de SALA: a própria etiqueta do mapa (lugar, fonte, cor, plaquinha e
  // orientação dela), não uma caixa escura por cima. A lista de salas é a que
  // o desenho recebe — o piso em edição, sem camada oculta —, para o desvio
  // das salas filhas dar o mesmo lugar.
  const roomLook =
    editorRegion && editorScene
      ? roomLabelEditorLook(editorRegion, visibleRegions(mapaDoPiso(editorScene, editorPiso).regions, editorScene.hiddenLayers), editorGrid)
      : null
  const editorPosition = nameEditor?.kind === 'token' ? nameEditor.at : roomLook

  return (
    // O canvas do Pixi é anexado por fora do React no div do ref; o campo de
    // nome fica num irmão para o React nunca reconciliar filhos do Pixi.
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
      {/* Fechado, o menu ainda sai em 120 ms (`ComSaida`). */}
      <ComSaida>
        {doorMenu && (
          // `key`: outra porta (ou a mesma de novo) remonta o menu, e o foco volta ao primeiro item.
          <DoorContextMenu key={`${doorMenu.wallId}-${doorMenu.x}-${doorMenu.y}`} {...doorMenu} onClose={closeDoorMenu} />
        )}
      </ComSaida>
      <ComSaida>{menuDaSelecao && <MenuDaSelecao key={`${menuDaSelecao.x}-${menuDaSelecao.y}`} {...menuDaSelecao} onClose={fecharMenuDaSelecao} />}</ComSaida>
      {nameEditor && editorPosition && editorCamera && (
        <input
          // Trocar de alvo remonta o campo, para o autoFocus valer de novo.
          key={nameEditor.kind === 'room' ? `room-${nameEditor.regionId}` : 'token'}
          className="lb-input"
          aria-label={nameEditor.kind === 'room' ? 'Nome da sala no mapa' : 'Nome do token no mapa'}
          autoFocus
          value={nameEditor.value}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setNameEditor({ ...nameEditor, value: event.target.value })}
          onKeyDown={(event) => {
            const key = event.key.toLowerCase()
            const history = event.ctrlKey || event.metaKey ? (key === 'y' || (key === 'z' && event.shiftKey) ? 'redo' : key === 'z' ? 'undo' : null) : null
            // Ctrl+Z/Ctrl+Y com o nome sugerido ainda intacto: o mestre quer
            // desfazer o desenho, não um texto que ele não digitou.
            // `stopPropagation` nos três ramos: a tecla que ESTE campo já
            // tratou não pode ser tratada DE NOVO pelos atalhos globais no
            // window. Sem isso o Esc daqui fechava o campo e seguia viagem até
            // o `case 'cancel'` do mapa, que larga a seleção — a sala recém-
            // desenhada saía do painel no mesmo Esc que só devia manter o nome
            // padrão. Mesma armadilha nos outros dois: o Ctrl+Z já desfaz aqui
            // dentro (desfaria duas vezes) e o Enter fecha traçado aberto.
            if (history && nameEditor.kind === 'room' && editorRegion?.room?.name === nameEditor.value) {
              event.preventDefault()
              event.stopPropagation()
              closeNameEditor(false)
              if (history === 'undo') useMapStore.getState().undo()
              else useMapStore.getState().redo()
            } else if (event.key === 'Delete' && nameEditor.kind === 'room' && editorRegion?.room?.name === nameEditor.value) {
              // Caça 12/11 (E5, decisão 14): Delete com o nome sugerido intacto apaga a SALA
              // recém-desenhada, não o nome dela. Digitado algo, a tecla volta a ser texto.
              // Backspace é SEMPRE texto (caça 12/11, prova P19): com o nome todo
              // selecionado (Ctrl+A, Shift+Home) ele apagava a sala de quem só
              // queria limpar o campo para digitar outro nome.
              event.preventDefault()
              event.stopPropagation()
              const salaId = nameEditor.regionId
              closeNameEditor(false)
              const store = useMapStore.getState()
              store.setSelection(selectionOfItem({ kind: 'region', id: salaId }))
              store.removeSelected()
              useToastStore.getState().push('info', 'Sala apagada — Ctrl+Z desfaz')
            } else if (event.key === 'Enter') {
              event.preventDefault()
              event.stopPropagation()
              closeNameEditor(true)
            } else if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              closeNameEditor(false)
            }
          }}
          onBlur={() => closeNameEditor(true)}
          style={{
            position: 'absolute',
            left: editorPosition.x * editorCamera.scale + editorCamera.x,
            top: editorPosition.y * editorCamera.scale + editorCamera.y,
            transform: 'translate(-50%, -50%)',
            // Caixa do tamanho do texto, não os 14em x 38px do .lb-input: com
            // zoom afastado aquela caixa passava das bordas da Sala e engolia o
            // arrasto da Sala seguinte começado logo abaixo dela.
            fieldSizing: 'content',
            width: 'auto',
            minWidth: '4ch',
            minHeight: 0,
            padding: '0 0.3em',
            lineHeight: 1.3,
            textAlign: 'center',
            fontSize: Math.max(MIN_ROOM_NAME_EDITOR_FONT, roomLabelFontSize(editorGrid) * editorCamera.scale),
            zIndex: 2,
            ...(roomLook === null ? null : roomPlateInputStyle(roomLook, editorCamera.scale)),
          }}
        />
      )}
      {/* Sempre montado: fechado (`null`), o menu ainda sai em 120 ms. */}
      <WallGestureMenuHost menu={menuDaParede} onClose={fecharMenuDaParede} />
    </div>
  )
}
