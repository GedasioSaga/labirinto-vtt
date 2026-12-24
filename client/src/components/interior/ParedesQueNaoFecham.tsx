import { useId, useMemo, useState } from 'react'
import { temFresta } from '../../regras/interior/planta/fecharAsParedes'
import { useMapStore } from '../../stores/mapStore'
import * as P from './rotulosDaPlanta'

/**
 * "FECHAR AS PAREDES" (24/12/2026): o aviso e o botão da casa já dividida em que alguma parede de dentro para antes da de
 * fora (a planta posta até a 0.6.60 numa casa de tamanho quebrado, ou a casa que mudou de tamanho depois). Só aparece
 * quando há o que fechar, e o mapa só muda no clique: um passo do Ctrl+Z, sem refazer planta nem móvel.
 */
export function ParedesQueNaoFecham({ salaId }: { salaId: string }) {
  const regions = useMapStore((s) => s.map.regions)
  const walls = useMapStore((s) => s.map.walls)
  const grid = useMapStore((s) => s.map.grid)
  const [fechou, setFechou] = useState(false)
  const idDoAviso = useId()
  const aberta = useMemo(() => temFresta({ regions, walls, grid, props: [] }, salaId), [regions, walls, grid, salaId])
  if (!aberta && !fechou) return null
  return (
    <div className="lb-planta__fresta">
      <p id={idDoAviso} role="status" className="lb-field__hint lb-field__hint--fixa">
        {aberta ? P.PAREDES_ABERTAS : P.PAREDES_FECHADAS}
      </p>
      {aberta && (
        <button type="button" className="lb-btn" aria-describedby={idDoAviso} onClick={() => setFechou(useMapStore.getState().fecharAsParedesDaCasa(salaId))}>
          {P.FECHAR_AS_PAREDES}
        </button>
      )}
    </div>
  )
}
