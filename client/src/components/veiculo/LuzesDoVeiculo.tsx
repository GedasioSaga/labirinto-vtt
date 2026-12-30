import { letreiroDoTipo } from '../../lib/mobilia/letreiros'
import { lampadasDoTipo } from '../../lib/mobilia/luminosos'
import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'
import { useMapStore } from '../../stores/mapStore'
import type { Prop } from '../../types/map'
import { LuzesDoObjeto } from '../LuzesDoObjeto'
import '../TokenControls.css'

/** O GIROFLEX (28/12/2026) e o NOME NO CASCO (30/12/2026) no cartão Veículo: o mesmo campo da ficha do objeto. Quem dirige vê e não mexe. */
export function LuzesDoVeiculo({ tokenId, objeto }: { tokenId: string; objeto: Prop }) {
  const temLuz = lampadasDoTipo(objeto.mobilia, normalizarVersaoDoMovel(objeto.mobilia, objeto.mobiliaVersao)) !== null
  if (!temLuz && letreiroDoTipo(objeto.mobilia) === undefined) return null
  return (
    <section className="lb-section">
      <LuzesDoObjeto prop={objeto} onMudar={(mudanca) => useMapStore.getState().mudarLuzesDoVeiculo(tokenId, mudanca)} />
    </section>
  )
}
