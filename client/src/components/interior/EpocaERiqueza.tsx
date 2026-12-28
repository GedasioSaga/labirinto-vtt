import { useId } from 'react'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import * as R from './rotulosDoInterior'

interface Props {
  epoca: Epoca
  padrao: PadraoDaZona
  onEpoca: (epoca: Epoca) => void
  onPadrao: (padrao: PadraoDaZona) => void
}

/** A época e a riqueza, iguais nas três telas do interior: a escolha do modelo, a planta da casa e os cômodos dela. */
export function EpocaERiqueza({ epoca, padrao, onEpoca, onPadrao }: Props) {
  const idDaEpoca = useId()
  const idDoPadrao = useId()
  return (
    <>
      <div className="lb-field">
        <span id={idDaEpoca} className="lb-label">
          {R.ROTULO_DA_EPOCA}
        </span>
        <div className="lb-seg" role="radiogroup" aria-labelledby={idDaEpoca}>
          {R.EPOCAS.map((e) => (
            <button key={e} type="button" role="radio" aria-checked={epoca === e} className="lb-seg__option" onClick={() => onEpoca(e)}>
              {R.NOME_DA_EPOCA[e]}
            </button>
          ))}
        </div>
      </div>
      <div className="lb-field">
        <span id={idDoPadrao} className="lb-label">
          {R.ROTULO_DO_PADRAO}
        </span>
        <div className="lb-seg" role="radiogroup" aria-labelledby={idDoPadrao}>
          {R.PADROES.map((p) => (
            <button key={p} type="button" role="radio" aria-checked={padrao === p} className="lb-seg__option" onClick={() => onPadrao(p)}>
              {R.NOME_DO_PADRAO[p]}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
