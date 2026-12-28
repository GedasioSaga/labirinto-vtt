import { useMemo } from 'react'
import { EcoNoMapa } from '../components/eco/EcoNoMapa'
import { useEcoStore } from '../stores/ecoStore'
import { useMapStore } from '../stores/mapStore'

const MAPA_DO_MESTRE = '.lb-editor__canvas canvas[data-camera]'

/** O ECO DO MECANISMO no mapa do mestre: só o do mapa e do andar abertos. */
export function EcoNoEditor() {
  const ecos = useEcoStore((s) => s.ecos)
  const mapId = useMapStore((s) => s.map.id)
  const grid = useMapStore((s) => s.map.grid)
  const piso = useMapStore((s) => s.pisoAtivo)
  const daqui = useMemo(() => ecos.filter((eco) => eco.mapId === mapId && eco.piso === piso), [ecos, mapId, piso])
  return <EcoNoMapa seletorDoMapa={MAPA_DO_MESTRE} ecos={daqui} grid={grid} />
}
