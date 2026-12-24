import { useId, useMemo, useState } from 'react'
import { estadoDasParedes, type EstadoDasParedes } from '../../regras/interior/planta/fecharAsParedes'
import { useMapStore } from '../../stores/mapStore'
import * as P from './rotulosDaPlanta'

/** O que há de errado com as paredes, em palavras; vazio = nada. */
function avisoDasParedes({ curtas, compridas }: EstadoDasParedes): string {
  if (curtas > 0 && compridas > 0) return P.PAREDES_CURTAS_E_COMPRIDAS
  if (compridas > 0) return P.PAREDES_COMPRIDAS
  return curtas > 0 ? P.PAREDES_ABERTAS : ''
}

/**
 * "FECHAR AS PAREDES" (24/12/2026): o aviso e o botão da casa já dividida em que alguma parede de dentro para antes da de
 * fora (a planta posta até a 0.6.59 numa casa de tamanho quebrado, ou a casa que cresceu depois) ou passa dela (a que
 * encolheu). O mapa só muda no clique: um passo do Ctrl+Z, sem refazer planta nem móvel. A parede que ficou inteira na
 * rua o botão não toca: o aviso conta quantas são. Nem a que termina numa porta de fora (a porta andou com a casa que
 * mudou de tamanho): o aviso diz como sair.
 */
export function ParedesQueNaoFecham({ salaId }: { salaId: string }) {
  const regions = useMapStore((s) => s.map.regions)
  const walls = useMapStore((s) => s.map.walls)
  const grid = useMapStore((s) => s.map.grid)
  const [fechou, setFechou] = useState(false)
  const idDoAviso = useId()
  const estado = useMemo(() => estadoDasParedes({ regions, walls, grid, props: [] }, salaId), [regions, walls, grid, salaId])
  const aviso = avisoDasParedes(estado)
  if (aviso === '' && !fechou && estado.naRua === 0 && estado.naPorta === 0) return null
  return (
    <div className="lb-planta__fresta">
      <p id={idDoAviso} role="status" className="lb-field__hint lb-field__hint--fixa">
        {[aviso === '' && fechou ? P.PAREDES_FECHADAS : aviso, estado.naRua > 0 ? P.paredesNaRua(estado.naRua) : '', estado.naPorta > 0 ? P.PAREDE_NA_PORTA : ''].filter((t) => t !== '').join(' ')}
      </p>
      {aviso !== '' && (
        <button type="button" className="lb-btn" aria-describedby={idDoAviso} onClick={() => setFechou(useMapStore.getState().fecharAsParedesDaCasa(salaId))}>
          {P.FECHAR_AS_PAREDES}
        </button>
      )}
    </div>
  )
}
