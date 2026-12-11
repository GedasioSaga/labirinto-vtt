import type { ComponentProps, Dispatch, SetStateAction } from 'react'
import type { PropertiesPanel } from '../components/PropertiesPanel'
import { mapaVivoLigado } from '../components/SceneMapTypeControls'
import { SECAO_MAPA_VIVO } from '../components/SceneSettingsDialog'
import { alertaDaCena, type coresDasFaccoes, corCss } from '../lib/faccoes'
import { useMapStore } from '../stores/mapStore'
import { useTerritorioStore } from '../stores/territorioStore'
import type { MapData } from '../types/map'

type PropsDoPainel = ComponentProps<typeof PropertiesPanel>

/** As props da cena aberta no painel: o mapa vivo, o ambiente de cada período e o território das facções. */
export type PropsDaCenaNoPainel = Pick<PropsDoPainel, 'mapaVivo' | 'ambiente' | 'territorio'>

/** O que essas props leem do App. */
export interface ContextoDaCenaNoPainel {
  map: MapData
  activeSceneId: string | null
  periodoAtual: NonNullable<PropsDoPainel['ambiente']>['periodoDaSessao']
  liveSliderChange: (key: string, applyLive: () => void) => void
  /** "Abrir" do mapa vivo: a janela Configurar da cena, já na seção dele. */
  setConfiguringSecao: Dispatch<SetStateAction<string | undefined>>
  setConfiguringSceneId: Dispatch<SetStateAction<string | null>>
  filtroFaccoes: boolean
  legendaFaccoes: ReturnType<typeof coresDasFaccoes>
}

export function propsDaCenaNoPainel(ctx: ContextoDaCenaNoPainel): PropsDaCenaNoPainel {
  const { map, activeSceneId, periodoAtual, liveSliderChange, setConfiguringSecao, setConfiguringSceneId, filtroFaccoes, legendaFaccoes } = ctx
  return {
    mapaVivo: {
      ligado: mapaVivoLigado(map),
      onAbrir: () => {
        setConfiguringSecao(SECAO_MAPA_VIVO)
        setConfiguringSceneId(activeSceneId ?? '')
      },
    },
    // AMBIENTE DA CENA (Luz L4c): cada mudança entra no Ctrl+Z; a força anda ao vivo e vira um passo no fim do arrasto.
    ambiente: {
      periodoDaSessao: periodoAtual,
      cena: map,
      onPeriodoFixoChange: (periodo) => useMapStore.getState().setPeriodoFixo(periodo),
      onCorChange: (periodo, cor) => useMapStore.getState().setAmbienteDaCena(periodo, { cor }, `ambiente:${periodo}:cor`),
      onForcaChange: (periodo, forca) => liveSliderChange(`ambiente-forca-${periodo}`, () => useMapStore.getState().setAmbienteDaCenaLive(periodo, { forca })),
      onVisaoChange: (periodo, casas) => useMapStore.getState().setVisaoDoPeriodo(periodo, casas),
      onAtalho: (id) => useMapStore.getState().aplicarAtalhoDaNoite(id),
      onPadrao: (periodo) => useMapStore.getState().voltarAoPadraoDoPeriodo(periodo),
    },
    territorio: {
      filtroLigado: filtroFaccoes,
      onFiltroChange: (ligado) => useTerritorioStore.getState().setFiltroLigado(ligado),
      legenda: legendaFaccoes.map((item) => ({ faccao: item.faccao, cor: corCss(item.cor), salas: item.salas })),
      alerta: alertaDaCena(map),
      onAlertaChange: (nivel) => useMapStore.getState().setSceneAlerta(nivel),
    },
  }
}
