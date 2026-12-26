import { useId } from 'react'
import { VOLANTE_LIGADO } from '../../lib/veiculo/volanteLigado'
import { useAdventureStore } from '../../stores/adventureStore'
import { veiculoDaCenaDeDentro } from '../../stores/aventura/fatiaDoMapaDeDentro'
import { useMapStore } from '../../stores/mapStore'
import type { Prop } from '../../types/map'
import { Toggle } from '../Toggle'

/** O veículo cujo mapa de dentro é a cena aberta; `null` = nenhum. */
export function useVeiculoDaCena(): string | null {
  const map = useMapStore((estado) => estado.map)
  const adventure = useAdventureStore((estado) => estado.adventure)
  const activeSceneId = useAdventureStore((estado) => estado.activeSceneId)
  const cache = useAdventureStore((estado) => estado.cache)
  const pasta = useAdventureStore((estado) => estado.pasta)
  return activeSceneId === null ? null : veiculoDaCenaDeDentro({ adventure, activeSceneId, cache, pasta }, map, activeSceneId)
}

/** A seção aparece em todo objeto do mapa de dentro de um veículo, no timão do catálogo e em quem já está ligado. */
export const temDaquiSePilota = (prop: Prop, veiculo: string | null): boolean => VOLANTE_LIGADO && (veiculo !== null || prop.comando === true || prop.mobilia === 'timao')

export function resumoDeOndeSePilota(prop: Prop, veiculo: string | null): string {
  return prop.comando !== true ? 'Desligado' : veiculo === null ? 'Fora de um veículo' : veiculo
}

/** "DAQUI SE PILOTA" (V2 dos veículos, 26/12/2026): quem encosta neste objeto pega a direção do veículo. */
export function DaquiSePilota({ prop, veiculo }: { prop: Prop; veiculo: string | null }) {
  const ajuda = useId()
  return (
    <>
      <Toggle label="Daqui se pilota" checked={prop.comando === true} describedBy={ajuda} onChange={(liga) => useMapStore.getState().darComando(prop.id, liga)} />
      <span className="lb-label" id={ajuda}>
        {veiculo === null
          ? 'Só vale no mapa de dentro de um veículo, e esta cena não é de nenhum. Selecione a ficha do veículo e use Mapa de dentro.'
          : `Quem encosta aqui pode pilotar ${veiculo}: a ficha vai para fora e, ao largar, volta para o lado deste objeto.`}
      </span>
    </>
  )
}
