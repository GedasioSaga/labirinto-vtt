import { useMemo } from 'react'
import { DetectorNoMapa } from '../components/detector/DetectorNoMapa'
import { pisoDe } from '../lib/pisoDaEntidade'
import { useMapStore } from '../stores/mapStore'

const MAPA_DO_MESTRE = '.lb-editor__canvas canvas[data-camera]'

/** O PÓRTICO DETECTOR no mapa do mestre: só os do andar aberto, com todas as fichas, as escondidas também. */
export function DetectorNoEditor() {
  const mapId = useMapStore((s) => s.map.id)
  const props = useMapStore((s) => s.map.props)
  const fichas = useMapStore((s) => s.map.tokens)
  const grid = useMapStore((s) => s.map.grid)
  const vistaDosMoveis = useMapStore((s) => s.map.vistaDosMoveis)
  const piso = useMapStore((s) => s.pisoAtivo)
  const daqui = useMemo(() => props.filter((prop) => pisoDe(prop) === piso), [props, piso])
  return <DetectorNoMapa seletorDoMapa={MAPA_DO_MESTRE} mapId={mapId} props={daqui} fichas={fichas} grid={grid} vistaDosMoveis={vistaDosMoveis} />
}
