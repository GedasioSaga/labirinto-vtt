import { lampadasDoTipo } from '../../lib/mobilia/luminosos'
import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'
import { useMapStore } from '../../stores/mapStore'
import type { Prop } from '../../types/map'
import { LuzesDoObjeto } from '../LuzesDoObjeto'
import '../TokenControls.css'

/** O GIROFLEX no cartão Veículo (28/12/2026): a mesma chave e a mesma força da ficha do objeto. Quem dirige vê a luz e não mexe nela. */
export function LuzesDoVeiculo({ tokenId, objeto }: { tokenId: string; objeto: Prop }) {
  if (lampadasDoTipo(objeto.mobilia, normalizarVersaoDoMovel(objeto.mobilia, objeto.mobiliaVersao)) === null) return null
  return (
    <section className="lb-section">
      <LuzesDoObjeto prop={objeto} onMudar={(mudanca) => useMapStore.getState().mudarLuzesDoVeiculo(tokenId, mudanca)} />
    </section>
  )
}
