import type { ComponentProps } from 'react'
import type { PropertiesPanel } from '../components/PropertiesPanel'
import { curvaForTurnDegrees, stairCanCurve, stairLength, stairMaxTurnDegrees, stairTurnDegrees } from '../lib/stairCurve'
import { stairRotationOf } from '../lib/stairRotation'
import { ehEscadaDeBueiro } from '../lib/escadaDeBueiro'
import { stairTravelPanel } from '../stores/adventureStore'
import type { MapStoreState } from '../stores/mapa/estado'
import { useMapStore } from '../stores/mapStore'
import type { MapData, Stair } from '../types/map'

type PropsDoPainel = ComponentProps<typeof PropertiesPanel>

/** As props da escada e dos pisos da mesma cena no painel de propriedades. */
export type PropsDaEscadaNoPainel = Pick<PropsDoPainel, 'selectedStair' | 'stairControls' | 'pisos'>

/** O que as props da escada leem do App. */
export interface ContextoDaEscadaNoPainel extends Pick<MapStoreState, 'pisoAtivo'> {
  map: MapData
  selectedStair: Stair | null
  liveSliderChange: (key: string, applyLive: () => void) => void
  /** A aventura e a cena aberta, para o "Leva a…" da escada. */
  cena: Parameters<typeof stairTravelPanel>[0]
}

/** Os controles da escada selecionada: cada mudança passa pelo histórico (Ctrl+Z), como antes de sair do App. */
export function propsDaEscadaNoPainel(ctx: ContextoDaEscadaNoPainel): PropsDaEscadaNoPainel {
  const { map, selectedStair, liveSliderChange, cena, pisoAtivo } = ctx
  const acoes = useMapStore.getState()
  return {
    selectedStair: selectedStair,
    stairControls: {
      onDirectionChange: (direction) => selectedStair && acoes.setStairDirection(selectedStair.id, direction),
      onShapeChange: (shape) => selectedStair && acoes.setStairShape(selectedStair.id, shape),
      stepWidth: selectedStair?.stepWidth ?? map.grid,
      onStepWidthChange: (stepWidth) => selectedStair && acoes.setStairStepWidthForStair(selectedStair.id, stepWidth),
      grid: map.grid,
      // Comprimento e curva da escada já colocada: os mesmos números das alças do mapa.
      tamanho:
        selectedStair === null
          ? undefined
          : {
              length: stairLength(selectedStair),
              onLengthChange: (length) => useMapStore.getState().setStairLength(selectedStair.id, length),
              curve: stairCanCurve(selectedStair)
                ? { degrees: stairTurnDegrees(selectedStair), maxDegrees: stairMaxTurnDegrees(selectedStair) }
                : null,
              // Deslizante: ao vivo, um Ctrl+Z por gesto (ver liveSliderChange no App).
              onCurveChange: (degrees) =>
                liveSliderChange(`stair-curve-${selectedStair.id}`, () =>
                  useMapStore.getState().setStairCurveLive(selectedStair.id, curvaForTurnDegrees(degrees, stairLength(selectedStair))),
                ),
            },
      // Rotação e "Girar 90°" da escada já colocada: o mesmo giro da bolinha do mapa, um Ctrl+Z por clique.
      giro:
        selectedStair === null
          ? undefined
          : { degrees: stairRotationOf(selectedStair), onRotate: (delta) => useMapStore.getState().rotateStair(selectedStair.id, delta) },
      // Material da escada já colocada ("Só linhas" / "Com textura", o material, a cor e o feitio), um Ctrl+Z por clique.
      acabamento:
        selectedStair === null
          ? undefined
          : { escada: selectedStair, onChange: (mudanca) => useMapStore.getState().setStairMaterial(selectedStair.id, mudanca) },
      // ESCADA DE BUEIRO (14/12/2026): "Feitio: Escada / Bueiro", um Ctrl+Z por clique.
      feitio:
        selectedStair === null
          ? undefined
          : { bueiro: ehEscadaDeBueiro(selectedStair), onChange: (feitio) => useMapStore.getState().setStairFeitio(selectedStair.id, feitio) },
      // "Leva a…": `null` sem escada selecionada ou fora de uma aventura (a seção some).
      travel: selectedStair === null ? null : stairTravelPanel(cena, map, selectedStair),
    },
    pisos: {
      // PISOS NA MESMA CENA: as duas passam por `withHistory` — piso errado se desfaz com Ctrl+Z.
      onTokenPisoChange: (tokenId, piso) => useMapStore.getState().setTokenPiso(tokenId, piso),
      onStairPisosChange: (stairId, mudanca) => useMapStore.getState().setStairPisos(stairId, mudanca),
      onStairTransicaoChange: (stairId, transicao) => useMapStore.getState().setStairTransicao(stairId, transicao),
      pisoAtivo,
      onEditarPiso: (piso) => useMapStore.getState().setPisoAtivo(piso),
      onLevarSelecaoAoPiso: (piso) => useMapStore.getState().moverSelecaoAoPiso(piso),
    },
  }
}
