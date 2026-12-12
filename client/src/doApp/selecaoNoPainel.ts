import { selectionSingle } from '../lib/selectionModel'
import { relevantPropertyGroups } from '../lib/toolProperties'
import type { MapStoreState } from '../stores/mapa/estado'
import type { ConcealZone, MapData, Pin } from '../types/map'

/**
 * A PEÇA SELECIONADA de cada tipo, para o painel de propriedade: a parede, o
 * objeto, a ficha, o desenho, o texto, a região, a luz, a escada e a peça do
 * chão. Saiu do App como estava (só lê o mapa e a seleção).
 */
export function pecasSelecionadas(map: MapData, selection: MapStoreState['selection']) {
  // Onda 4, item 24 — `selection` virou SelectionSet (conjunto). Os painéis
  // de propriedade abaixo são todos de UM item (editar propriedade de vários
  // objetos heterogêneos ao mesmo tempo não é o escopo deste item do plano),
  // então `selectionSingle` é a borda: `null` tanto pra "nada selecionado"
  // quanto pra "vários selecionados" — mesmo contrato de antes pro caso de
  // 1 item, novo estado (painel de propriedade De 1 item some) só quando há
  // 2+ selecionados.
  const singleSelection = selectionSingle(selection)
  const selectedWall = singleSelection?.kind === 'wall' ? map.walls.find((w) => w.id === singleSelection.id) ?? null : null
  const selectedProp = singleSelection?.kind === 'prop' ? map.props.find((p) => p.id === singleSelection.id) ?? null : null
  const selectedToken = singleSelection?.kind === 'token' ? map.tokens.find((t) => t.id === singleSelection.id) ?? null : null
  const selectedDrawing = singleSelection?.kind === 'drawing' ? map.drawings.find((d) => d.id === singleSelection.id) ?? null : null
  const selectedTextLabel = selectedDrawing && selectedDrawing.kind === 'text' ? selectedDrawing : null
  const selectedRegion = singleSelection?.kind === 'region' ? map.regions.find((r) => r.id === singleSelection.id) ?? null : null
  const selectedLight = singleSelection?.kind === 'light' ? map.lights.find((l) => l.id === singleSelection.id) ?? null : null
  const selectedStair = singleSelection?.kind === 'stair' ? map.stairs.find((s) => s.id === singleSelection.id) ?? null : null
  const selectedFloorIndex = singleSelection?.kind === 'floor' ? map.floor.findIndex((p) => p.id === singleSelection.id) : -1
  const selectedFloorPiece = selectedFloorIndex >= 0 ? map.floor[selectedFloorIndex] : null
  return { selectedWall, selectedProp, selectedToken, selectedDrawing, selectedTextLabel, selectedRegion, selectedLight, selectedStair, selectedFloorIndex, selectedFloorPiece }
}

/** O que os grupos do painel leem: as peças selecionadas, a zona e o pino abertos, a ferramenta e a forma da sala livre. */
export interface ContextoDosGruposDoPainel extends Omit<ReturnType<typeof pecasSelecionadas>, 'selectedFloorIndex'> {
  activeTool: MapStoreState['activeTool']
  selectedConcealZone: ConcealZone | null
  selectedPin: Pin | null
  roomFreeKind: MapStoreState['roomFreeKind']
}

/** As seções do painel que valem agora (`relevantPropertyGroups`), com as mesmas marcas de antes. */
export function gruposDoPainel(ctx: ContextoDosGruposDoPainel) {
  const { activeTool, selectedWall, selectedProp, selectedToken, selectedTextLabel, selectedRegion, selectedLight, selectedStair, selectedDrawing, selectedFloorPiece, selectedConcealZone, selectedPin, roomFreeKind } = ctx
  // Fase 4 (integrador I8) — N2 "painel contextual": quais seções do painel
  // esquerdo são relevantes agora, dado a ferramenta ativa e o que está
  // selecionado. Substitui os `show*` booleanos espalhados que existiam antes
  // desta fase (dossiê F4: Grade/Medição/Alinhar grade/Camadas/Cenário
  // renderizavam SEMPRE, empurrando Medição pra fora da viewport).
  return relevantPropertyGroups(
    activeTool,
    {
      wall: selectedWall !== null,
      wallHasDoor: selectedWall?.door != null,
      wallPresa: selectedWall?.desenhoId !== undefined,
      prop: selectedProp !== null,
      token: selectedToken !== null,
      textLabel: selectedTextLabel !== null,
      region: selectedRegion !== null,
      regionIsRoom: selectedRegion?.room !== undefined,
      light: selectedLight !== null,
      stair: selectedStair !== null,
      drawingKind: selectedDrawing && selectedDrawing.kind !== 'text' ? selectedDrawing.kind : null,
      floorPiece: selectedFloorPiece !== null,
      concealZone: selectedConcealZone !== null,
      pin: selectedPin !== null,
    },
    { roomFreeKind },
  )
}
