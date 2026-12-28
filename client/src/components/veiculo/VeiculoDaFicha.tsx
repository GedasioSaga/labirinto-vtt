import { vehicleOf } from '../../lib/vehicle'
import { useAdventureStore } from '../../stores/adventureStore'
import { veiculoNoPainel } from '../../stores/aventura/fatiaDoMapaDeDentro'
import { useDonosDasFichasStore } from '../../stores/donosDasFichasStore'
import { useMapStore } from '../../stores/mapStore'
import type { Token } from '../../types/map'
import { TokenVehicleControls, type TokenVehicleControlsProps } from '../TokenVehicleControls'
import { LuzesDoVeiculo } from './LuzesDoVeiculo'
import { MapaDeDentroDoVeiculo } from './MapaDeDentroDoVeiculo'
import { QuemDirige } from './QuemDirige'
import { SoNaAgua } from './SoNaAgua'
import { VirarObjeto } from './VirarVeiculo'

export interface VeiculoDaFichaProps extends Omit<TokenVehicleControlsProps, 'vehicle' | 'dentro'> {
  /** O arquivo do mapa solto: com ele, "Criar mapa de dentro" faz do mapa uma aventura, como o "+ Nova cena". */
  caminhoDoMapa?: string | null
}

/**
 * O cartão VEÍCULO da ficha: os lugares e quem vai por fora (`TokenVehicleControls`) e, ligado, o mapa de dentro com quem está
 * lá. A lotação é uma conta só para as duas partes, refeita a cada mudança de qualquer cena.
 */
export function VeiculoDaFicha({ token, caminhoDoMapa = null, ...controles }: VeiculoDaFichaProps & { token: Token }) {
  const map = useMapStore((estado) => estado.map)
  const adventure = useAdventureStore((estado) => estado.adventure)
  const activeSceneId = useAdventureStore((estado) => estado.activeSceneId)
  const cache = useAdventureStore((estado) => estado.cache)
  const pasta = useAdventureStore((estado) => estado.pasta)
  // Dar uma ficha a um jogador muda quem ocupa lugar.
  useDonosDasFichasStore((estado) => estado.posse)
  const painel = veiculoNoPainel({ adventure, activeSceneId, cache, pasta }, map, token.id)
  const temMapa = painel !== null && painel.dentro !== null
  return (
    <>
      <TokenVehicleControls key={token.id} vehicle={vehicleOf(token)} dentro={temMapa ? painel.lotacao.dentro.filter((quem) => quem.conta).length : undefined} {...controles} />
      {painel !== null && <QuemDirige token={token} painel={painel} />}
      {painel !== null && <SoNaAgua token={token} />}
      {painel !== null && <MapaDeDentroDoVeiculo key={`dentro-${token.id}`} token={token} painel={painel} caminhoDoMapa={caminhoDoMapa} />}
      {token.corpo !== undefined && <LuzesDoVeiculo key={`luzes-${token.id}`} tokenId={token.id} objeto={token.corpo.objeto} />}
      {token.corpo !== undefined && <VirarObjeto key={`objeto-${token.id}`} token={token} />}
    </>
  )
}
