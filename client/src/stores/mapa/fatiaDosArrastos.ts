/** Fatia da store do mapa: girar e redimensionar, os pontos das curvas e dos desenhos, os arrastos ao vivo e mover, alinhar e distribuir a seleção. */
import type { MapData, Prop } from '../../types/map'
import * as mapFactory from '../../lib/mapFactory'
import { roomRotationOf, rotationDelta } from '../../lib/roomRotation'
import { canInteract } from '../../lib/itemTransform'
import { alignSelectionItems, distributeSelectionItems } from '../../lib/alignDistribute'
import { arrastarPontoChave, editavelPorPontos, inserirPontoChave, removerPontoChave, trocarDesenhoPorPontos } from '../../lib/pontosChave'
import { selectionToAreaSelection, isSelectionEmpty } from '../../lib/selectionModel'
import { comRamaisDosMovidos } from '../../lib/trilhosNaSelecao'
import { emCimaDosEscolhidos, giradoComOsDeCima, levarOsDeCima, noTamanhoComOsDeCima } from '../../regras/interior/oQueEstaEmCima'
import { comAPlantaNoTamanhoNovo } from '../../regras/interior/planta/aoMudarOTamanho'
import { temCorpo } from '../../regras/veiculo/corpo'
import { mapaDoPassoDoVeiculo } from '../../regras/veiculo/noAr'
import { viradaNoLugar } from '../../regras/veiculo/passoDoCorpo'
import { type MapStoreState } from './estado'
import { type ContextoDaStore } from './contexto'
import { barradoPeloGesto } from './gesto'
import { SEM_MURALHA, moveTokenExplaining } from './moverFicha'
import { segurarOCaminho, soltarAsFichasDaMao } from './naMaoDoMestre'
import { movedRoomIds, selecaoDepoisDoHistorico } from './selecao'
import { moverSelecaoNoArrasto, reparentRooms, settleRoomRotation } from './ajudantes'

const novoId = (): string => crypto.randomUUID()

export function criarFatiaDosArrastos(ctx: ContextoDaStore) {
  const { set, get, withHistory, encerrarDigitacao } = ctx
  /** A última conta do campo de largura e altura; vale enquanto o mapa for o que ela deixou. */
  let digitado: { readonly id: string; readonly antes: MapData; readonly depois: MapData } | null = null
  return {
    // O campo muda a sala a cada número digitado: "1200" passa por 1 e por 12. A conta sai sempre da casa de antes da
    // digitação; em cima da casa encolhida pelo meio do número, as paredes da planta já estariam cortadas.
    resizeRoomDimensions: (id, wPx, hPx) => {
      const agora = get().map
      const antes = digitado !== null && digitado.id === id && digitado.depois === agora ? digitado.antes : agora
      withHistory(() => comAPlantaNoTamanhoNovo(antes, reparentRooms(mapFactory.resizeRoomDimensions(antes, id, wPx, hPx), [id], antes), id, novoId))
      digitado = { id, antes, depois: get().map }
    },
    plantaNoTamanhoNovoLive: (before, id) => set((state) => {
      const map = comAPlantaNoTamanhoNovo(before, state.map, id, novoId)
      return map === state.map ? {} : { map }
    }),
    resizeRoomCornerLive: (id, corner, x, y, passo) => set((state) => ({
      map: mapFactory.resizeRoomCornerLive(state.map, id, corner, x, y, passo),
    })),
    resizeDoorEndLive: (wallId, ponta, x, y, passo) => set((state) => {
      const map = mapFactory.resizeDoorEnd(state.map, wallId, ponta, x, y, passo)
      return map === state.map ? {} : { map }
    }),
    restoreWallsLive: (before) => set((state) => (state.map.walls === before.walls ? {} : { map: { ...state.map, walls: before.walls } })),
    rotateRoom: (id, degrees) => {
      const before = get().map
      // Travada não gira, nem por um caminho que esqueça de conferir: o painel
      // desabilita o campo e o canvas não desenha a alça, isto é a última rede.
      const region = before.regions.find((r) => r.id === id)
      if (!region?.room || !canInteract(region)) return
      const rotated = mapFactory.rotateRegion(before, id, degrees)
      if (rotated === before) return
      withHistory(() => settleRoomRotation(rotated, id, before))
    },
    setRoomRotation: (id, degrees) => {
      const region = get().map.regions.find((r) => r.id === id)
      if (!region?.room || !Number.isFinite(degrees)) return
      get().rotateRoom(id, rotationDelta(roomRotationOf(region.room), degrees))
    },
    // Cada quadro em volta do centro: o Esc gira de volta e o soltar põe na grade contando com isso.
    rotateRoomLive: (id, degrees) => set((state) => ({ map: mapFactory.rotateRegion(state.map, id, degrees, 'centro') })),
    finishRoomRotationLive: (before, id) => set((state) => {
      // Na grade antes da sala de fora: `reparentRooms` precisa ver a sala onde ela fica.
      const map = settleRoomRotation(mapFactory.alignQuarterTurnToGrid(state.map, id, before), id, before)
      return map === state.map ? {} : { map }
    }),
    setPropRotationLive: (id, rotation, antes) => set((state) => {
      if (antes !== undefined) {
        const props = giradoComOsDeCima(state.map.props, id, rotation, antes.props)
        return props === state.map.props ? {} : { map: { ...state.map, props } }
      }
      const prop = state.map.props.find((p) => p.id === id)
      // Mesmo giro (ou objeto que sumiu): nada muda, e nenhum render acorda.
      if (!prop || prop.rotation === rotation) return {}
      const { rotation: _antes, ...semGiro } = prop
      const novo: Prop = rotation === undefined ? semGiro : { ...prop, rotation }
      return { map: { ...state.map, props: state.map.props.map((p) => (p.id === id ? novo : p)) } }
    }),
    resizeDrawingCornerLive: (drawingId, corner, x, y, modifiers) => set((state) => ({
      map: mapFactory.resizeDrawingCornerLive(state.map, drawingId, corner, x, y, modifiers),
    })),
    resizePropCornerLive: (propId, corner, x, y, modifiers, antes) => set((state) => {
      const map = mapFactory.resizePropCornerLive(state.map, propId, corner, x, y, modifiers)
      return { map: antes === undefined ? map : { ...map, props: noTamanhoComOsDeCima(map.props, propId, antes.props) } }
    }),
    resizeCircleDrawingRadiusLive: (drawingId, x, y) => set((state) => ({
      map: mapFactory.resizeCircleDrawingRadiusLive(state.map, drawingId, x, y),
    })),
    updateTokenLive: (id, patch) => set((state) => ({
      map: { ...state.map, tokens: state.map.tokens.map((t) => (t.id === id ? { ...t, ...patch } : t)) },
    })),

    updateCurvePoint: (drawingId, index, x, y) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) =>
        d.id === drawingId && d.kind === 'curve' ? { ...d, points: d.points.map((p, i) => i === index ? { x, y } : p) } : d,
      ),
    })),
    insertCurvePoint: (drawingId, afterIndex, x, y) => withHistory((map) => mapFactory.insertCurvePoint(map, drawingId, afterIndex, x, y)),
    removeCurvePoint: (drawingId, index) => {
      const before = get().map
      const after = mapFactory.removeCurvePoint(before, drawingId, index)
      if (after === before) return
      withHistory(() => after)
    },
    moveCurve: (drawingId, dx, dy) => withHistory((map) => mapFactory.moveCurve(map, drawingId, dx, dy)),
    updateCurvePointLive: (drawingId, index, x, y) => set((state) => ({
      map: {
        ...state.map,
        drawings: state.map.drawings.map((d) =>
          d.id === drawingId && d.kind === 'curve' ? { ...d, points: d.points.map((p, i) => i === index ? { x, y } : p) } : d,
        ),
      },
    })),
    moveCurveLive: (drawingId, dx, dy) => set((state) => ({ map: mapFactory.moveCurve(state.map, drawingId, dx, dy) })),
    updateDrawingKeyPointLive: (base, drawingId, keyIndex, x, y) => {
      const doInicio = base.drawings.find((d) => d.id === drawingId)
      if (doInicio === undefined || !editavelPorPontos(doInicio)) return
      const arrastado = arrastarPontoChave(doInicio, keyIndex, x, y)
      set((state) => {
        const map = trocarDesenhoPorPontos(state.map, drawingId, () => arrastado)
        return map === state.map ? {} : { map }
      })
    },
    insertDrawingKeyPoint: (drawingId, afterKeyIndex) => {
      const atual = get().map.drawings.find((d) => d.id === drawingId)
      if (atual === undefined || !editavelPorPontos(atual)) return null
      const inserido = inserirPontoChave(atual, afterKeyIndex)
      if (inserido === null) return null
      withHistory((map) => trocarDesenhoPorPontos(map, drawingId, () => inserido.desenho))
      return inserido.chave
    },
    removeDrawingKeyPoint: (drawingId, keyIndex) => {
      const atual = get().map.drawings.find((d) => d.id === drawingId)
      if (atual === undefined || !editavelPorPontos(atual)) return false
      const removido = removerPontoChave(atual, keyIndex)
      if (removido === null) return false
      withHistory((map) => trocarDesenhoPorPontos(map, drawingId, () => removido))
      return true
    },

    // Chamada a cada movimento do mouse: os passos seguidos da mesma ponta juntam num só (22/12/2026). Um por movimento
    // enchia o teto do histórico num arrasto, e o que veio antes não se desfazia mais.
    updateLinePoint: (drawingId, endpoint, x, y) => {
      const before = get().map
      const after = mapFactory.updateLinePoint(before, drawingId, endpoint, x, y)
      if (after === before) return
      withHistory(() => after, `ponta-da-linha:${drawingId}:${endpoint}`)
    },
    encerrarEdicaoContinua: () => encerrarDigitacao(),
    moveDrawing: (drawingId, dx, dy) => withHistory((map) => mapFactory.moveDrawing(map, drawingId, dx, dy)),
    moveTokenLive: (id, targetX, targetY, atravessar = false, muralha = SEM_MURALHA) => {
      const { map } = get()
      const token = map.tokens.find((t) => t.id === id)
      if (!token) return
      // Mesma colisão de antes — sem isto o token atravessaria parede durante
      // o arrasto e só "corrigiria" ao soltar. A diferença é que a recusa
      // agora FALA (ver moveTokenExplaining). Barrado, `next` volta pela
      // MESMA referência: o `set` nem acontece e nenhum render acorda.
      // Com o Ctrl do mestre a ficha vai direto: nada barra, nada avisa e a
      // porta não abre (ela atravessa, não empurra). Quem vai levado ou a
      // bordo segue a regra dele (`setTokenPosition`).
      // L7 (MUR): na batalha, a Muralha de pé (`muralha`, as casas que o canvas lê da cena) segura como a parede.
      const next = atravessar ? mapFactory.setTokenPosition(map, token.id, targetX, targetY) : moveTokenExplaining(map, token, targetX, targetY, muralha)
      if (next === map) return
      segurarOCaminho(map, next, atravessar)
      set({ map: next })
    },
    virarNoFimDoArrasto: (id, corda) => {
      const { map } = get()
      const veiculo = map.tokens.find((t) => t.id === id)
      if (veiculo === undefined || !temCorpo(veiculo)) return
      const rumo = viradaNoLugar(mapaDoPassoDoVeiculo(map, veiculo), veiculo, corda)
      if (rumo !== null) set({ map: mapFactory.setTokenPosition(map, id, veiculo.x, veiculo.y, rumo) })
    },
    movePropLive: (id, x, y) => set((state) => ({ map: mapFactory.setPropPosition(state.map, id, x, y) })),
    cancelPropDragLive: (before) => set((state) => {
      const ids = new Set(before.props.map((p) => p.id))
      const selection = state.selection.filter((item) => item.kind !== 'prop' || ids.has(item.id))
      return { map: { ...state.map, props: before.props }, ...(selection.length === state.selection.length ? {} : { selection }) }
    }),
    cancelDragLive: (before) => {
      const { past, future } = get()
      // O passo que o soltar gravaria é o mapa de antes com o que os jogadores mexeram no meio: é a ele que o Esc volta.
      get().commitDragHistory(before)
      const volta = get().past.at(-1)
      if (get().past === past || volta === undefined) return
      set((state) => ({ map: volta, past, future, ...selecaoDepoisDoHistorico(volta, state) }))
      soltarAsFichasDaMao()
    },
    moveWallLive: (wallId, dx, dy) => set((state) => ({ map: mapFactory.moveWall(state.map, wallId, dx, dy) })),
    moveRegionLive: (regionId, dx, dy) => set((state) => ({ map: mapFactory.moveRegion(state.map, regionId, dx, dy) })),
    moveStairLive: (id, dx, dy) => set((state) => ({ map: mapFactory.moveStair(state.map, id, dx, dy) })),
    moveDrawingLive: (drawingId, dx, dy) => set((state) => ({ map: mapFactory.moveDrawing(state.map, drawingId, dx, dy) })),
    updateLightIntensityLive: (id, intensity) => set((state) => ({
      map: { ...state.map, lights: state.map.lights.map((l) => (l.id === id ? { ...l, intensity } : l)) },
    })),
    setDrawingFillAlphaLive: (id, fillAlpha) => set((state) => ({
      map: { ...state.map, drawings: state.map.drawings.map((d) => (d.id === id && 'fillAlpha' in d ? { ...d, fillAlpha } : d)) },
    })),
    setRegionStrokeWidthForRegionLive: (id, strokeWidth) => set((state) => ({
      map: { ...state.map, regions: state.map.regions.map((r) => (r.id === id ? { ...r, strokeWidth } : r)) },
    })),
    moveSelectionLive: (dx, dy, andado, juntos) => {
      const { map, selection } = get()
      if (isSelectionEmpty(selection)) return
      const next = moverSelecaoNoArrasto(map, selection, dx, dy, andado, juntos)
      segurarOCaminho(map, next, 'conferir')
      set({ map: next })
    },
    moveSelectionBy: (dx, dy) => {
      const { map, selection } = get()
      if (isSelectionEmpty(selection) || barradoPeloGesto()) return
      const moved = moverSelecaoNoArrasto(map, selection, dx, dy, undefined, emCimaDosEscolhidos(map, selectionToAreaSelection(selection).props))
      if (moved === map) return
      const after = reparentRooms(moved, movedRoomIds(moved, selection), map)
      withHistory(() => after)
    },
    alignSelection: (edge) => {
      const { map, selection } = get()
      const aligned = comRamaisDosMovidos(map, alignSelectionItems(map, selection, edge), selectionToAreaSelection(selection).trilhos)
      if (aligned === map) return
      const after = reparentRooms(levarOsDeCima(map, aligned, selectionToAreaSelection(selection).props), movedRoomIds(aligned, selection), map)
      withHistory(() => after)
    },
    distributeSelection: (axis) => {
      const { map, selection } = get()
      const distributed = comRamaisDosMovidos(map, distributeSelectionItems(map, selection, axis), selectionToAreaSelection(selection).trilhos)
      if (distributed === map) return
      const after = reparentRooms(levarOsDeCima(map, distributed, selectionToAreaSelection(selection).props), movedRoomIds(distributed, selection), map)
      withHistory(() => after)
    },
  } satisfies Partial<MapStoreState>
}
