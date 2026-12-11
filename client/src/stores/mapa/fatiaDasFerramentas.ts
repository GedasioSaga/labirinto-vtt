/** Fatia da store do mapa: a ferramenta ativa, a grade, e as escolhas de cada ferramenta (cor, espessura, parede, porta, pincel, textura, carimbo, escada, chão). */
import { clampFloorPolygonSides } from '../../lib/floorTool'
import { clampTamanhoDePincel } from '../../lib/floorBlocks'
import * as mapFactory from '../../lib/mapFactory'
import { clampPathWidthCells } from '../../lib/drawingFactory'
import { TOOL_CLUSTERS } from '../../components/labels'
import { FORCA_MAX, FORCA_MIN, limitar, TAMANHO_DO_PINCEL_MAX, TAMANHO_DO_PINCEL_MIN } from '../../lib/texturas'
import { DENSIDADE_MAX, DENSIDADE_MIN, LARGURA_DO_SPRAY_MAX, LARGURA_DO_SPRAY_MIN, limitar as limitarCarimbo, TAMANHO_DO_CARIMBO_MAX, TAMANHO_DO_CARIMBO_MIN } from '../../lib/carimbos'
import { EMPTY_SELECTION, isSelectionEmpty } from '../../lib/selectionModel'
import { type MapStoreState } from './estado'
import { type ContextoDaStore } from './contexto'
import { espacoDoTraco, escolhaDoCarimbo } from './escolhasDasFerramentas'

/** Ferramentas que criam Sala: mantêm o "Criar sala dentro" armado. */
const ROOM_TOOLS: ReadonlySet<string> = new Set(['room', 'roomCircle', 'roomPolygon', 'roomFree'])

export function criarFatiaDasFerramentas(ctx: ContextoDaStore) {
  const { set, get, withHistory } = ctx
  return {
    setActiveTool: (tool) => set((state) => {
      // Forma de desenho vira a "última forma" do botão Desenho, também quando
      // é reescolhida (a setinha escolhe a mesma forma que já está ativa).
      const lastDrawing = TOOL_CLUSTERS.drawing.tools.includes(tool) ? { lastDrawingTool: tool } : {}
      // Reescolher a mesma ferramenta (setinha de variantes) não é troca: a
      // sala recém-criada continua selecionada com o Nome no painel.
      if (tool === state.activeTool) return lastDrawing
      // "Criar sala dentro" só vale enquanto a ferramenta cria Sala.
      const pending = ROOM_TOOLS.has(tool) ? {} : { pendingParentRoomId: null }
      // Auditoria 14/09: com a Luz ativa o painel ainda mostrava a Escada
      // selecionada antes, e o Preenchimento aparecia com a Linha por causa de
      // um retângulo que ficou selecionado. Ferramenta que cria limpa a
      // seleção; Selecionar mantém.
      if (tool === 'select' || isSelectionEmpty(state.selection)) return { activeTool: tool, ...lastDrawing, ...pending }
      return { activeTool: tool, selection: EMPTY_SELECTION, ...lastDrawing, ...pending }
    }),
    // GRADE LEMBRA A ESCOLHA (17/11/2026): o interruptor do painel grava a
    // escolha também no mapa (`MapData.encaixeNaGrade`), que vai ao arquivo e
    // volta ao abrir. Sem histórico: é preferência de edição, e um Ctrl+Z que
    // "só desliga a grade" pareceria não fazer nada. O `setSnapEnabled` abaixo
    // é o atalho dos testes e continua só na sessão.
    setSnapTarget: (kind, on) => set((state) => {
      const snapTargets = { ...state.snapTargets, [kind]: on }
      return { snapTargets, map: { ...state.map, encaixeNaGrade: snapTargets } }
    }),
    setSnapEnabled: (enabled) => set({ snapTargets: { token: enabled, wall: enabled, prop: enabled } }),
    setDrawColor: (color) => set({ drawColor: color }),
    setDrawWidth: (width) => set({ drawWidth: width }),
    setDrawFilled: (filled) => set({ drawFilled: filled }),
    setDrawFillAlpha: (fillAlpha) => set({ drawFillAlpha: fillAlpha }),
    setDrawFontSize: (size) => set({ drawFontSize: size }),
    setDrawFontFamily: (fontFamily) => set({ drawFontFamily: fontFamily }),
    setPathColor: (color) => set({ pathColor: color }),
    setPathWidthCells: (widthCells) => set({ pathWidthCells: clampPathWidthCells(widthCells) }),
    setPolygonSides: (sides) => set({ polygonSides: sides }),
    setWallKind: (kind) => set({ wallKind: kind }),
    setWallThickness: (thickness) => set({ wallThickness: thickness }),
    setWallLineStyle: (lineStyle) => set({ wallLineStyle: lineStyle }),
    setWallFeitio: (feitio) => set({ wallFeitio: feitio }),
    setWallAcabamento: (acabamento) => set({ wallAcabamento: acabamento }),
    setWallMaterial: (material) => set({ wallMaterial: material }),
    setDoorKind: (kind) => set({ doorKind: kind }),
    setDoorMode: (mode) => set({ doorMode: mode }),
    setRoomFreeKind: (kind) => set({ roomFreeKind: kind }),
    setRoomFreeRounded: (rounded) => set({ roomFreeRounded: rounded }),
    setRevealBrushMode: (mode) => set({ revealBrushMode: mode }),
    setRevealBrushWidth: (width) => set({ revealBrushWidth: width }),
    setPenhascoModo: (modo) => set({ penhascoModo: modo }),
    setPenhascoLargura: (largura) => set({ penhascoLargura: largura }),
    setPenhascoAltura: (altura) => set({ penhascoAltura: altura }),
    setBarrancoModo: (modo) => set({ barrancoModo: modo }),
    setBarrancoAltura: (altura) => set({ barrancoAltura: altura }),
    setBarrancoArea: (area) => set({ barrancoArea: area }),
    setBarrancoPincel: (pincel) => set({ barrancoPincel: pincel }),
    setBarrancoEscolhido: (id) => set({ barrancoEscolhido: id }),
    setTexturaEscolhida: (id) => set({ texturaEscolhida: id }),
    setTexturaModo: (modo) => set({ texturaModo: modo }),
    setTexturaTamanho: (tamanho) => {
      if (Number.isFinite(tamanho)) set({ texturaTamanho: limitar(Math.round(tamanho), TAMANHO_DO_PINCEL_MIN, TAMANHO_DO_PINCEL_MAX) })
    },
    setTexturaForca: (forca) => {
      if (Number.isFinite(forca)) set({ texturaForca: limitar(Math.round(forca * 100) / 100, FORCA_MIN, FORCA_MAX) })
    },
    setCarimboEscolhido: (id) => set(escolhaDoCarimbo(get(), id)),
    setCarimboModo: (modo) => set({ carimboModo: modo }),
    setCarimboEspaco: (espaco) => {
      if (Number.isFinite(espaco)) set({ carimboEspaco: espacoDoTraco(espaco) })
    },
    setCarimboTamanho: (tamanho) => {
      if (Number.isFinite(tamanho)) set({ carimboTamanho: limitarCarimbo(Math.round(tamanho), TAMANHO_DO_CARIMBO_MIN, TAMANHO_DO_CARIMBO_MAX) })
    },
    setCarimboLargura: (largura) => {
      if (Number.isFinite(largura)) set({ carimboLargura: limitarCarimbo(Math.round(largura), LARGURA_DO_SPRAY_MIN, LARGURA_DO_SPRAY_MAX) })
    },
    setCarimboDensidade: (densidade) => {
      if (Number.isFinite(densidade)) set({ carimboDensidade: limitarCarimbo(Math.round(densidade * 100) / 100, DENSIDADE_MIN, DENSIDADE_MAX) })
    },
    setCarimboBarra: (barra) => set({ carimboBarra: barra }),
    setDrawCap: (cap) => set({ drawCap: cap }),
    setDrawDash: (dash) => set({ drawDash: dash }),
    setDrawTexture: (texture) => set({ drawTexture: texture }),
    setBrushMode: (mode) => set({ brushMode: mode }),
    setDrawingTexture: (id, texture) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) => (d.id === id && d.kind === 'freehand' ? { ...d, texture } : d)),
    })),
    setStairSizePreset: (preset) => set({ stairSizePreset: preset }),
    setStairStepWidthForStair: (id, stepWidth) => withHistory((map) => mapFactory.setStairStepWidth(map, id, stepWidth)),
    setStairLength: (id, length) => {
      // Igual ao de agora (ou limitado ao mesmo valor): nenhum passo de desfazer vazio.
      if (mapFactory.setStairLength(get().map, id, length) === get().map) return
      withHistory((map) => mapFactory.setStairLength(map, id, length))
    },
    rotateStair: (id, degrees) => {
      // Giro de 0° (ou escada sem lance): nenhum passo de desfazer vazio.
      if (mapFactory.rotateStair(get().map, id, degrees) === get().map) return
      withHistory((map) => mapFactory.rotateStair(map, id, degrees))
    },
    setStairCurveLive: (id, curva) => set((state) => ({ map: mapFactory.setStairCurve(state.map, id, curva) })),
    setStairGeometryLive: (id, geometry) => set((state) => ({ map: mapFactory.setStairGeometry(state.map, id, geometry) })),
    setCurvaDaCercaLive: (id, volta) => set((state) => ({ map: mapFactory.setCurvaDaCerca(state.map, id, volta) })),
    setEraseMode: (mode) => set({ eraseMode: mode }),
    setFloorShapeKind: (kind) => set({ floorShapeKind: kind }),
    setFloorOp: (op) => set({ floorOp: op }),
    setFloorPolygonSides: (sides) => set({ floorPolygonSides: clampFloorPolygonSides(sides) }),
    setFloorBrushSize: (tamanho) => set({ floorBrushSize: clampTamanhoDePincel(tamanho) }),
    setFloorCamada: (camada) => set({ floorCamada: camada }),
    setCamadaDoPincel: (id) => set({ camadaDoPincelId: id }),
    setMobiliaTipo: (tipo) => set({ mobiliaTipo: tipo }),
    setConstrucaoTipo: (tipo) => set({ construcaoTipo: tipo }),
  } satisfies Partial<MapStoreState>
}
