import { useMemo } from 'react'
import { NO_GROUPS } from '../lib/itemGroups'
import { temPisos } from '../lib/pisos'
import { selectAlignableUnitCount, useMapStore } from '../stores/mapStore'
import { useArrivalTextSettings } from '../stores/useArrivalTextSettings'
import { useMapaDaTela } from './useMapaDaTela'

/**
 * O QUE O EDITOR LÊ DA STORE DO MAPA: o mapa aberto, o piso, a ferramenta, a
 * grade, a seleção, o histórico, as preferências da PRÓXIMA peça de cada
 * ferramenta e as ações que o painel e a barra chamam. Saiu do App na mesma
 * ordem de leitura (os seletores são hooks: a ordem conta).
 */
export function useLeiturasDoMapa() {
  const showGrid = useMapStore((state) => state.map.showGrid)
  const setShowGrid = useMapStore((state) => state.setShowGrid)
  // O mapa pela tela: a mudança de fundo (o tique da vida) entra como transição do React (`useMapaDaTela.ts`).
  const map = useMapaDaTela()
  const pisoAtivo = useMapStore((state) => state.pisoAtivo)
  const mapaTemPisos = useMemo(() => temPisos(map), [map])
  const setBackground = useMapStore((state) => state.setBackground)
  const activeTool = useMapStore((state) => state.activeTool)
  const setActiveTool = useMapStore((state) => state.setActiveTool)
  const snapTargets = useMapStore((state) => state.snapTargets)
  const setSnapTarget = useMapStore((state) => state.setSnapTarget)
  const setGridSettings = useMapStore((state) => state.setGridSettings)
  const gridShape = useMapStore((state) => state.map.gridShape)
  const setGridShapeAction = useMapStore((state) => state.setGridShape)
  const selection = useMapStore((state) => state.selection)
  // Blocos que andam no alinhar (Sala + paredes = 1), não entradas da seleção.
  const alignableCount = useMapStore(selectAlignableUnitCount)
  const setSelection = useMapStore((state) => state.setSelection)
  // Agrupar objetos (Ctrl+G): só os grupos do mapa aberto.
  const mapGroups = useMapStore((state) => state.itemGroups[state.map.id] ?? NO_GROUPS)
  const removeSelected = useMapStore((state) => state.removeSelected)
  // Onda 3, item 20 (Frente D) — histórico deixa de ser invisível: botões
  // de desfazer/refazer no topo do livro do mestre, desabilitados com past/future vazio.
  const canUndo = useMapStore((state) => state.past.length > 0)
  const canRedo = useMapStore((state) => state.future.length > 0)
  const undo = useMapStore((state) => state.undo)
  const redo = useMapStore((state) => state.redo)
  const drawColor = useMapStore((state) => state.drawColor)
  const drawWidth = useMapStore((state) => state.drawWidth)
  const drawFilled = useMapStore((state) => state.drawFilled)
  const drawFillAlpha = useMapStore((state) => state.drawFillAlpha)
  const drawFontSize = useMapStore((state) => state.drawFontSize)
  const drawFontFamily = useMapStore((state) => state.drawFontFamily)
  const pathColor = useMapStore((state) => state.pathColor)
  const pathWidthCells = useMapStore((state) => state.pathWidthCells)
  const polygonSides = useMapStore((state) => state.polygonSides)
  const setPolygonSides = useMapStore((state) => state.setPolygonSides)
  const regionFillColor = useMapStore((state) => state.regionFillColor)
  const roomFillColor = useMapStore((state) => state.roomFillColor)
  const regionFillPattern = useMapStore((state) => state.regionFillPattern)
  const setRegionFillPattern = useMapStore((state) => state.setRegionFillPattern)
  const doorKind = useMapStore((state) => state.doorKind)
  const setDoorKind = useMapStore((state) => state.setDoorKind)
  const doorMode = useMapStore((state) => state.doorMode)
  const roomFreeKind = useMapStore((state) => state.roomFreeKind)
  const setRoomFreeKind = useMapStore((state) => state.setRoomFreeKind)
  const roomFreeRounded = useMapStore((state) => state.roomFreeRounded)
  const setRoomFreeRounded = useMapStore((state) => state.setRoomFreeRounded)
  const revealBrushMode = useMapStore((state) => state.revealBrushMode)
  const revealBrushWidth = useMapStore((state) => state.revealBrushWidth)
  const wallKind = useMapStore((state) => state.wallKind)
  const setWallKind = useMapStore((state) => state.setWallKind)
  const wallThickness = useMapStore((state) => state.wallThickness)
  const wallLineStyle = useMapStore((state) => state.wallLineStyle)
  const wallFeitio = useMapStore((state) => state.wallFeitio)
  const setWallFeitio = useMapStore((state) => state.setWallFeitio)
  const wallAcabamento = useMapStore((state) => state.wallAcabamento)
  const setWallAcabamento = useMapStore((state) => state.setWallAcabamento)
  const wallMaterial = useMapStore((state) => state.wallMaterial)
  const setWallMaterial = useMapStore((state) => state.setWallMaterial)
  const regionStrokeWidth = useMapStore((state) => state.regionStrokeWidth)
  const regionStrokeJoin = useMapStore((state) => state.regionStrokeJoin)
  const toggleLayerVisibility = useMapStore((state) => state.toggleLayerVisibility)
  // Onda 4, Frente D (camadas) — trava de camada. A camada do item selecionado
  // é o `SeletorDeCamada` da ficha, que fala direto com a store (fatia 8).
  const toggleLayerLock = useMapStore((state) => state.toggleLayerLock)
  // Fase 3, fatia 6: o olho "Jogadores veem" e a opacidade de cada camada.
  const alternarOlhoDosJogadores = useMapStore((state) => state.alternarOlhoDosJogadores)
  const definirOpacidadeDaCamada = useMapStore((state) => state.definirOpacidadeDaCamada)
  const setLightAttachment = useMapStore((state) => state.setLightAttachment)
  const setTokenImage = useMapStore((state) => state.setTokenImage)
  const updateToken = useMapStore((state) => state.updateToken)
  const setGridOffset = useMapStore((state) => state.setGridOffset)
  const setGridCellSize = useMapStore((state) => state.setGridCellSize)
  const setMapSize = useMapStore((state) => state.setMapSize)
  const setMapScale = useMapStore((state) => state.setMapScale)
  const setMeasurementMode = useMapStore((state) => state.setMeasurementMode)
  const setMovementRules = useMapStore((state) => state.setMovementRules)
  const setWorldMap = useMapStore((state) => state.setWorldMap)
  const arrivalTextSettings = useArrivalTextSettings()
  const setSceneFloor = useMapStore((state) => state.setSceneFloor)
  const setSceneVisionCells = useMapStore((state) => state.setSceneVisionCells)
  const setSceneDark = useMapStore((state) => state.setSceneDark)
  const definirTemaDoAndar = useMapStore((state) => state.definirTemaDoAndar)
  const usarTemaDoAndarEmTodos = useMapStore((state) => state.usarTemaDoAndarEmTodos)
  const setSceneOffFloor = useMapStore((state) => state.setSceneOffFloor)
  const setTipoDeMapa = useMapStore((state) => state.setTipoDeMapa)
  const setRelevo = useMapStore((state) => state.setRelevo)
  const setNomesDosLugares = useMapStore((state) => state.setNomesDosLugares)
  const setNuvens = useMapStore((state) => state.setNuvens)
  const setFaceRangeCells = useMapStore((state) => state.setFaceRangeCells)
  const setScenarioLink = useMapStore((state) => state.setScenarioLink)
  // Onda 4, item 24 (Frente C + integrador) — `areaSelection` como campo
  // separado do store sumiu: o grupo (N3, "ferramenta de seleção de área")
  // e o item único agora são o MESMO `selection` (SelectionSet). O resumo
  // "N itens selecionados" (AreaSelectionControls) é derivado abaixo, na
  // hora de montar as props do painel, via `selectionToAreaSelection`.
  // Fase 4 — N2/B2 "ponta da linha" (preferência da PRÓXIMA forma com traço)
  // e "dobrar a linha" (converter uma line selecionada em curve).
  const drawCap = useMapStore((state) => state.drawCap)
  // "Estilo do traço" (contínuo/tracejado/pontilhado) — passagem secreta e
  // limite sugerido deixam de sair iguais a uma parede. Mesma dupla de
  // drawCap: preferência da PRÓXIMA linha/curva + edição da já selecionada.
  const drawDash = useMapStore((state) => state.drawDash)
  // Fase 5 — N1 "setinha de variantes": os 3 eixos que faltavam
  // (pincel/borracha/escada), mesma classe de drawCap/wallKind/doorKind acima.
  const drawTexture = useMapStore((state) => state.drawTexture)
  const lastDrawingTool = useMapStore((state) => state.lastDrawingTool)
  const setDrawTexture = useMapStore((state) => state.setDrawTexture)
  const brushMode = useMapStore((state) => state.brushMode)
  const setBrushMode = useMapStore((state) => state.setBrushMode)
  const eraseMode = useMapStore((state) => state.eraseMode)
  const setEraseMode = useMapStore((state) => state.setEraseMode)
  const stairSizePreset = useMapStore((state) => state.stairSizePreset)
  const setStairSizePreset = useMapStore((state) => state.setStairSizePreset)
  // Chão por peças — preferências da ferramenta (setinha) e edição da peça
  // selecionada / do estilo do chão (painel).
  const floorShapeKind = useMapStore((state) => state.floorShapeKind)
  const setFloorShapeKind = useMapStore((state) => state.setFloorShapeKind)
  const floorOp = useMapStore((state) => state.floorOp)
  const setFloorOp = useMapStore((state) => state.setFloorOp)
  const floorPolygonSides = useMapStore((state) => state.floorPolygonSides)
  const setFloorPolygonSides = useMapStore((state) => state.setFloorPolygonSides)
  const floorBrushSize = useMapStore((state) => state.floorBrushSize)
  const setFloorBrushSize = useMapStore((state) => state.setFloorBrushSize)
  const floorCamada = useMapStore((state) => state.floorCamada)
  const setFloorCamada = useMapStore((state) => state.setFloorCamada)
  const camadaDoPincelId = useMapStore((state) => state.camadaDoPincelId)
  const setCamadaDoPincel = useMapStore((state) => state.setCamadaDoPincel)
  const mobiliaTipo = useMapStore((state) => state.mobiliaTipo)
  const setMobiliaTipo = useMapStore((state) => state.setMobiliaTipo)
  const construcaoTipo = useMapStore((state) => state.construcaoTipo)
  const setConstrucaoTipo = useMapStore((state) => state.setConstrucaoTipo)
  // Fase 4 — N2 "tirar o fundo" (Região/Sala) e edição de fillAlpha/filled de
  // uma forma preenchível JÁ SELECIONADA (as actions já existiam órfãs, sem
  // nenhuma UI usando — ver dossiê F4).
  const regionFillEnabled = useMapStore((state) => state.regionFillEnabled)
  return {
    showGrid, setShowGrid, map, pisoAtivo, mapaTemPisos, setBackground, activeTool, setActiveTool, snapTargets, setSnapTarget, setGridSettings, gridShape,
    setGridShapeAction, selection, alignableCount, setSelection, mapGroups, removeSelected, canUndo, canRedo, undo, redo, drawColor, drawWidth, drawFilled,
    drawFillAlpha, drawFontSize, drawFontFamily, pathColor, pathWidthCells, polygonSides, setPolygonSides, regionFillColor, roomFillColor, regionFillPattern,
    setRegionFillPattern, doorKind, setDoorKind, doorMode, roomFreeKind, setRoomFreeKind, roomFreeRounded, setRoomFreeRounded, revealBrushMode, revealBrushWidth,
    wallKind, setWallKind, wallThickness, wallLineStyle, wallFeitio, setWallFeitio, wallAcabamento, setWallAcabamento, wallMaterial, setWallMaterial, regionStrokeWidth,
    regionStrokeJoin, toggleLayerVisibility, toggleLayerLock, alternarOlhoDosJogadores, definirOpacidadeDaCamada, setLightAttachment, setTokenImage, updateToken,
    setGridOffset, setGridCellSize, setMapSize, setMapScale, setMeasurementMode, setMovementRules, setWorldMap, arrivalTextSettings, setSceneFloor, setSceneVisionCells,
    setSceneDark, definirTemaDoAndar, usarTemaDoAndarEmTodos, setSceneOffFloor, setTipoDeMapa, setRelevo, setNomesDosLugares, setNuvens, setFaceRangeCells,
    setScenarioLink, drawCap, drawDash, drawTexture, lastDrawingTool, setDrawTexture, brushMode, setBrushMode, eraseMode, setEraseMode, stairSizePreset,
    setStairSizePreset, floorShapeKind, setFloorShapeKind, floorOp, setFloorOp, floorPolygonSides, setFloorPolygonSides, floorBrushSize, setFloorBrushSize, floorCamada,
    setFloorCamada, camadaDoPincelId, setCamadaDoPincel, mobiliaTipo, setMobiliaTipo, construcaoTipo, setConstrucaoTipo, regionFillEnabled,
  }
}
