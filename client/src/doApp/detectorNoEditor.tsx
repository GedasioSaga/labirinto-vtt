import { DetectorNoMapa } from '../components/detector/DetectorNoMapa'
import { mapaDoPiso } from '../lib/pisos'
import { useMapStore } from '../stores/mapStore'

const MAPA_DO_MESTRE = '.lb-editor__canvas canvas[data-camera]'

/** O PÓRTICO DETECTOR no mapa do mestre: os pórticos e as fichas do andar aberto, as escondidas também. */
export function DetectorNoEditor() {
  const mapId = useMapStore((s) => s.map.id)
  const props = useMapStore((s) => mapaDoPiso(s.map, s.pisoAtivo).props)
  const fichas = useMapStore((s) => mapaDoPiso(s.map, s.pisoAtivo).tokens)
  const grid = useMapStore((s) => s.map.grid)
  const vistaDosMoveis = useMapStore((s) => s.map.vistaDosMoveis)
  return <DetectorNoMapa seletorDoMapa={MAPA_DO_MESTRE} mapId={mapId} props={props} fichas={fichas} grid={grid} vistaDosMoveis={vistaDosMoveis} />
}
