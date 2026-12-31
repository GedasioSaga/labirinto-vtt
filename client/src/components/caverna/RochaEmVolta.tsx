import { ROCHA_EM_VOLTA } from '../../regras/caverna/gestos'
import { andarVazio, larguraDaRocha } from '../../regras/caverna/noMapa'
import { useFerramentaDaCaverna } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import type { CavernaDoMapa } from '../../types/mapa/caverna'
import { Chave, emQuadrados } from '../cidade/Escolha'
import { Regua } from '../cidade/Regua'

/** ONDE HÁ ROCHA, à vista em todos os modos: antes do primeiro traço é uma escolha guardada; com a caverna no andar, a mesma chave troca a rocha dela. */

const NAO_HA_LUGAR = 'Não sobrou lugar livre para a rocha.'

/** A largura da rocha, para a caverna do andar e para a próxima. */
function Largura({ valor }: { readonly valor: number }) {
  const { setCasca, irregular } = useFerramentaDaCaverna()
  const mudarARocha = useMapStore((s) => s.mudarARochaDaCaverna)
  return (
    <Regua id="lb-caverna-casca" rotulo="Largura da rocha em volta" limites={[ROCHA_EM_VOLTA.min, ROCHA_EM_VOLTA.max]} passo={ROCHA_EM_VOLTA.passo} dizer={emQuadrados} valor={valor} aoMudar={(largura, juntar) => {
      setCasca(largura)
      mudarARocha(largura, irregular, juntar)
    }} />
  )
}

function AntesDoPrimeiroTraco() {
  const vazio = useMapStore((s) => andarVazio(s.map, s.pisoAtivo))
  const { encheOVazio, setEncheOVazio, casca } = useFerramentaDaCaverna()
  const enche = encheOVazio && vazio
  return (
    <>
      <Chave nome="Encher o mapa de rocha ao começar" valor={encheOVazio} aoMudar={setEncheOVazio} ajuda={enche ? 'O primeiro traço vira o mapa inteiro em rocha. Desligada, ela nasce só em volta do traço.' : encheOVazio ? 'Este andar já tem coisas suas: aqui a rocha nasce só em volta do traço.' : 'A rocha nasce só em volta do traço, e o resto do mapa fica como está.'} />
      {!enche && <Largura valor={casca} />}
    </>
  )
}

export function RochaEmVolta({ caverna }: { readonly caverna: CavernaDoMapa | undefined }) {
  const map = useMapStore((s) => s.map)
  const piso = useMapStore((s) => s.pisoAtivo)
  const mudarARocha = useMapStore((s) => s.mudarARochaDaCaverna)
  const { casca, irregular, dizer } = useFerramentaDaCaverna()
  if (caverna === undefined) return <AntesDoPrimeiroTraco />
  const largura = larguraDaRocha(map, piso)
  return (
    <>
      <Chave nome="Rocha no mapa todo" valor={largura === null} aoMudar={(toda) => dizer(mudarARocha(toda ? null : casca, irregular) || !toda ? '' : NAO_HA_LUGAR)} ajuda={largura === null ? 'Desligue para ficar só a rocha em volta do que você cavou. O que está cavado não muda.' : 'Ligue para encher de rocha o que sobra do mapa, menos onde já há alguma coisa.'} />
      {largura !== null && <Largura valor={largura === 'antiga' ? casca : largura} />}
    </>
  )
}
