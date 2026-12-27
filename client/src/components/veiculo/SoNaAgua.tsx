import { useId } from 'react'
import { useMapStore } from '../../stores/mapStore'
import type { Token } from '../../types/map'
import { Toggle } from '../Toggle'
import '../TokenControls.css'

/** "SÓ ANDA NA ÁGUA" (26/12/2026), no cartão Veículo: ligado no bote que veio do mapa, desligado nos outros. */
export function SoNaAgua({ token }: { token: Token }) {
  const id = useId()
  const preso = token.veiculo?.soNaAgua === true
  return (
    <section className="lb-section">
      <Toggle label="Só anda na água" checked={preso} describedBy={id} onChange={(liga) => useMapStore.getState().prenderNaAgua(token.id, liga)} />
      <span className="lb-label" id={id}>
        {preso ? 'Quem dirige encosta na margem e não passa dela. Você arrasta para onde quiser.' : 'Quem dirige anda em terra também.'}
      </span>
    </section>
  )
}
