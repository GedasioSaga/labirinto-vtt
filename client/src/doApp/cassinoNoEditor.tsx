import { FestaDoCassinoNoMapa } from '../components/cassino/FestaDoCassinoNoMapa'
import { useCassinoDoMestreStore } from '../stores/cassinoDoMestreStore'
import { useMapStore } from '../stores/mapStore'

const MAPA_DO_MESTRE = '.lb-editor__canvas canvas[data-camera]'

/** O CASSINO no mapa do mestre: a festa de quem ganhou nesta cena. A de uma cena de fundo não aparece aqui. */
export function CassinoNoEditor() {
  const festas = useCassinoDoMestreStore((s) => s.festas)
  const props = useMapStore((s) => s.map.props)
  return <FestaDoCassinoNoMapa festas={festas} props={props} mapa={MAPA_DO_MESTRE} />
}
