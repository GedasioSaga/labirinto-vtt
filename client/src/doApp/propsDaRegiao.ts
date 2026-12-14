import type { ComponentProps } from 'react'
import type { PropertiesPanel } from '../components/PropertiesPanel'
import { areaTriggerOfRegion } from '../lib/areaTriggers'
import { roomConveyorState } from '../lib/conveyors'
import { type coresDasFaccoes, faccaoHerdada } from '../lib/faccoes'
import { roomHazardState } from '../lib/hazards'
import type { OwnerVisionRadii } from '../lib/imposedOccupancy'
import { roomDimensions } from '../lib/roomOps'
import type { MapStoreState } from '../stores/mapa/estado'
import { useMapStore } from '../stores/mapStore'
import { mudarRaioDeVisaoDaSala } from '../stores/visaoDeLonge'
import type { MapData, Region } from '../types/map'
import { isRoomTool } from './ajudantesDoEditor'

type PropsDoPainel = ComponentProps<typeof PropertiesPanel>

/** As props da região e da sala no painel de propriedades (a selecionada ou a preferência da próxima). */
export type PropsDaRegiaoNoPainel = Pick<PropsDoPainel, 'selectedRegion' | 'regionStyle' | 'regionTransform' | 'room' | 'areaTrigger'>

/** O que as props da região leem do App. */
export interface ContextoDaRegiaoNoPainel
  extends Pick<MapStoreState, 'activeTool' | 'roomFillColor' | 'regionFillColor' | 'regionFillPattern' | 'regionStrokeWidth' | 'regionStrokeJoin'> {
  map: MapData
  selectedRegion: Region | null
  /** O raio que o host aplica a cada dono neste mapa (a esteira só segura quem ele enxerga). */
  conveyorRadii: OwnerVisionRadii
  legendaFaccoes: ReturnType<typeof coresDasFaccoes>
  liveSliderChange: (key: string, applyLive: () => void) => void
  avancarEsteiras: () => void
}

/** Os controles da região e da sala: cada mudança na selecionada passa pelo histórico (Ctrl+Z), como antes de sair do App. */
export function propsDaRegiaoNoPainel(ctx: ContextoDaRegiaoNoPainel): PropsDaRegiaoNoPainel {
  const { map, selectedRegion, activeTool, roomFillColor, regionFillColor, regionFillPattern, regionStrokeWidth, regionStrokeJoin } = ctx
  const { conveyorRadii, legendaFaccoes, liveSliderChange, avancarEsteiras } = ctx
  const acoes = useMapStore.getState()
  // Sub-sala: a sala de fora (parentId órfão = sala de topo, sem linha "Dentro de").
  const selectedRegionParent = selectedRegion?.parentId !== undefined ? map.regions.find((r) => r.id === selectedRegion.parentId) ?? null : null
  // ZONA DE PERIGO da Sala selecionada: o perigo dela e se "Avançar um passo" muda algo.
  const selectedRoomHazard = selectedRegion?.room ? roomHazardState(map, selectedRegion.id) : null
  // GATILHO DE ÁREA da Região/Sala selecionada (`null` = sem gatilho).
  const selectedRegionTrigger = selectedRegion ? areaTriggerOfRegion(map, selectedRegion.id) : null
  // ESTEIRA da Sala selecionada: direção, passo e se "Avançar esteiras" move alguém.
  const selectedRoomConveyor = selectedRegion?.room ? roomConveyorState(map, selectedRegion.id, conveyorRadii) : null

  const handleRegionColorChange = (color: string) => {
    if (selectedRegion) {
      acoes.setRegionColor(selectedRegion.id, color)
      return
    }
    if (isRoomTool(activeTool)) {
      acoes.setRoomFillColor(color)
      return
    }
    acoes.setRegionFillColor(color)
  }

  const handleRegionPatternChange = (pattern: Region['fillPattern']) => {
    if (selectedRegion) {
      acoes.setRegionPattern(selectedRegion.id, pattern)
      return
    }
    acoes.setRegionFillPattern(pattern)
  }

  const handleRegionStrokeWidthChange = (strokeWidth: number) => {
    if (selectedRegion) {
      // Onda 1, item 4 — ver liveSliderChange no App.
      liveSliderChange(`region-stroke-${selectedRegion.id}`, () =>
        useMapStore.getState().setRegionStrokeWidthForRegionLive(selectedRegion.id, strokeWidth),
      )
      return
    }
    acoes.setRegionStrokeWidth(strokeWidth)
  }

  const handleRegionStrokeJoinChange = (strokeJoin: 'round' | 'miter') => {
    if (selectedRegion) {
      acoes.setRegionStrokeJoinForRegion(selectedRegion.id, strokeJoin)
      return
    }
    acoes.setRegionStrokeJoin(strokeJoin)
  }

  return {
    selectedRegion: selectedRegion,
    regionStyle: {
      color: selectedRegion ? selectedRegion.fillColor : isRoomTool(activeTool) ? roomFillColor : regionFillColor,
      onColorChange: handleRegionColorChange,
      pattern: selectedRegion ? selectedRegion.fillPattern : regionFillPattern,
      onPatternChange: handleRegionPatternChange,
      strokeWidth: selectedRegion ? selectedRegion.strokeWidth ?? 2 : regionStrokeWidth,
      onStrokeWidthChange: handleRegionStrokeWidthChange,
      strokeJoin: selectedRegion ? selectedRegion.strokeJoin ?? 'miter' : regionStrokeJoin,
      onStrokeJoinChange: handleRegionStrokeJoinChange,
      onLinkWalls: selectedRegion
        ? () => useMapStore.getState().linkRegionWalls(selectedRegion.id)
        : undefined,
      onSmoothRegion: selectedRegion
        ? () => useMapStore.getState().smoothRegion(selectedRegion.id)
        : undefined,
    },
    regionTransform: {
      onLockedChange: (locked) => selectedRegion && acoes.setRegionLocked(selectedRegion.id, locked),
    },
    room: {
      onNameChange: (name) => selectedRegion && acoes.setRoomName(selectedRegion.id, name),
      onNameHiddenFromPlayersChange: (hidden) =>
        selectedRegion && useMapStore.getState().setRoomNameHiddenFromPlayers(selectedRegion.id, hidden),
      onLabelStyleChange: (patch) => selectedRegion && useMapStore.getState().setRoomLabelStyle(selectedRegion.id, patch),
      onRoofChange: (roof) => selectedRegion && useMapStore.getState().setRoomRoof(selectedRegion.id, roof),
      onRoofStyleChange: (patch) => selectedRegion && useMapStore.getState().setRoomRoofStyle(selectedRegion.id, patch),
      onComodoChange: (comodo) => selectedRegion && useMapStore.getState().setRoomComodo(selectedRegion.id, comodo),
      onTextoAoEntrarChange: (textoAoEntrar) => selectedRegion && useMapStore.getState().setRoomTexts(selectedRegion.id, { textoAoEntrar }),
      onNotaDoMestreChange: (notaDoMestre) => selectedRegion && useMapStore.getState().setRoomTexts(selectedRegion.id, { notaDoMestre }),
      onDarkChange: (dark) => selectedRegion && useMapStore.getState().setRoomDark(selectedRegion.id, dark),
      onDentroVeForaChange: (ligado) => selectedRegion && useMapStore.getState().setRoomSeeThrough(selectedRegion.id, 'dentroVeFora', ligado),
      onForaVeDentroChange: (ligado) => selectedRegion && useMapStore.getState().setRoomSeeThrough(selectedRegion.id, 'foraVeDentro', ligado),
      onFaccaoChange: (faccao) => selectedRegion && useMapStore.getState().setRoomFaccao(selectedRegion.id, faccao),
      // Só a herdada vira dica: com facção própria o campo já diz quem manda.
      faccaoHerdada: selectedRegion ? faccaoHerdada(map.regions, selectedRegion.id) : undefined,
      faccoesConhecidas: legendaFaccoes.map((item) => item.faccao),
      onRaioDeVisaoChange: (raio) => selectedRegion && mudarRaioDeVisaoDaSala(selectedRegion.id, raio),
      onWidthChange: (width) =>
        selectedRegion && acoes.resizeRoomDimensions(selectedRegion.id, width, roomDimensions(selectedRegion.points).height),
      onHeightChange: (height) =>
        selectedRegion && acoes.resizeRoomDimensions(selectedRegion.id, roomDimensions(selectedRegion.points).width, height),
      onRotationChange: (degrees) => selectedRegion && useMapStore.getState().setRoomRotation(selectedRegion.id, degrees),
      onRotateBy: (degrees) => selectedRegion && useMapStore.getState().rotateRoom(selectedRegion.id, degrees),
      parentName: selectedRegionParent ? selectedRegionParent.room?.name.trim() || 'Sala sem nome' : undefined,
      onCreateRoomInside: selectedRegion?.room
        ? () => {
            const store = useMapStore.getState()
            store.setActiveTool('room')
            store.setPendingParentRoom(selectedRegion.id)
          }
        : undefined,
      hazard:
        selectedRegion && selectedRoomHazard
          ? {
              kind: selectedRoomHazard.kind,
              cor: selectedRoomHazard.cor,
              roomCount: selectedRoomHazard.roomCount,
              canAdvance: selectedRoomHazard.canAdvance,
              onKindChange: (kind) => useMapStore.getState().setRoomHazard(selectedRegion.id, kind),
              onCorChange: (cor) => useMapStore.getState().setRoomHazardColor(selectedRegion.id, cor),
              onAdvance: () => {
                const hazardId = selectedRoomHazard.hazardId
                if (hazardId !== null) useMapStore.getState().advanceHazard(hazardId)
              },
            }
          : undefined,
      conveyor:
        selectedRegion && selectedRoomConveyor
          ? {
              direction: selectedRoomConveyor.direction,
              stepCells: selectedRoomConveyor.stepCells,
              canAdvance: selectedRoomConveyor.canAdvance,
              onChange: (setting) => useMapStore.getState().setRoomConveyor(selectedRegion.id, setting),
              onAdvance: avancarEsteiras,
            }
          : undefined,
    },
    areaTrigger:
      selectedRegion && {
        kind: selectedRegionTrigger?.kind ?? null,
        revealed: selectedRegionTrigger?.revealed ?? false,
        // Cada escolha é um Ctrl+Z (`mapStore.setRegionTrigger`).
        onKindChange: (kind) => useMapStore.getState().setRegionTrigger(selectedRegion.id, kind),
        onRevealedChange: (revealed) => useMapStore.getState().setRegionTriggerRevealed(selectedRegion.id, revealed),
      },
  }
}
