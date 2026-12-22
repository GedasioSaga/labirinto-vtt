import type { ComponentProps } from 'react'
import type { PropertiesPanel } from '../components/PropertiesPanel'
import type { MapStoreState } from '../stores/mapa/estado'
import { lerFormaDaLuz } from '../lib/luzViva'
import { lerRitmoDaLuz } from '../lib/ritmoDaLuz'
import { useMapStore } from '../stores/mapStore'
import { mudarVistaDeLonge } from '../stores/visaoDeLonge'
import type { Light, MapData } from '../types/map'

type PropsDoPainel = ComponentProps<typeof PropertiesPanel>

/** As props da luz no painel de propriedades (a selecionada e a luz solta da ferramenta). */
export type PropsDaLuzNoPainel = Pick<PropsDoPainel, 'selectedLight' | 'lightControls' | 'luzSolta'>

/** O que as props da luz leem do App. */
export interface ContextoDaLuzNoPainel extends Pick<MapStoreState, 'activeTool'> {
  map: MapData
  selectedLight: Light | null
  liveSliderChange: (key: string, applyLive: () => void) => void
}

/** Os controles da luz selecionada: cada mudança passa pelo histórico (Ctrl+Z), como antes de sair do App. */
export function propsDaLuzNoPainel(ctx: ContextoDaLuzNoPainel): PropsDaLuzNoPainel {
  const { map, selectedLight, activeTool, liveSliderChange } = ctx
  const acoes = useMapStore.getState()
  return {
    selectedLight: selectedLight,
    lightControls: {
      onColorChange: (color) => selectedLight && acoes.updateLight(selectedLight.id, { color }),
      // Onda 1, item 4 — ver liveSliderChange no App.
      onIntensityChange: (intensity) =>
        selectedLight &&
        liveSliderChange(`light-intensity-${selectedLight.id}`, () =>
          useMapStore.getState().updateLightIntensityLive(selectedLight.id, intensity),
        ),
      tokens: map.tokens.map((t) => ({ id: t.id, name: t.name })),
      onAttach: (tokenId) => selectedLight && acoes.setLightAttachment(selectedLight.id, tokenId),
      onDetach: () => selectedLight && acoes.setLightAttachment(selectedLight.id, null),
      onVistaDeLongeChange: (vistaDeLonge) => selectedLight && mudarVistaDeLonge(selectedLight.id, vistaDeLonge),
      // Luz L3: "Acesa em: Dia / Tarde / Noite", com desfazer.
      onAcesaEmChange: (periodos) => selectedLight && useMapStore.getState().setLightAcesaEm(selectedLight.id, periodos),
      // RITMO (0.6.41): o que é igual ao de sempre sai do campo; o arrasto do brilho mínimo é um passo só do desfazer.
      onRitmoChange: (escolhido, arrastando) => {
        if (selectedLight === null) return
        const ritmo = lerRitmoDaLuz(escolhido)
        if (arrastando) liveSliderChange(`light-ritmo-${selectedLight.id}`, () => useMapStore.getState().updateLightRitmoLive(selectedLight.id, ritmo))
        else useMapStore.getState().updateLight(selectedLight.id, { ritmo })
      },
      // FORMA (22/12/2026, item 11): raio claro, cone e giro, no mesmo molde do ritmo.
      forma: selectedLight?.forma,
      onFormaChange: (escolhida, arrastando) => {
        if (selectedLight === null) return
        const forma = lerFormaDaLuz(escolhida)
        if (arrastando) liveSliderChange(`light-forma-${selectedLight.id}`, () => useMapStore.getState().updateLightFormaLive(selectedLight.id, forma))
        else useMapStore.getState().updateLight(selectedLight.id, { forma })
      },
    },
    luzSolta: activeTool === 'light',
  }
}
