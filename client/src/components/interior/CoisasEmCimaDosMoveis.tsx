import { useId } from 'react'
import { COISAS_EM_CIMA } from '../../regras/interior/limites'
import type { AjustesDoAcabamento } from '../../regras/interior/meusArranjos'
import { Toggle } from '../Toggle'
import * as R from './rotulosDoInterior'

interface Props {
  acabamento: AjustesDoAcabamento
  onMudar: (acabamento: AjustesDoAcabamento) => void
  /** Por que mexer aqui não muda a sala de agora (a cela, de móveis que já vêm com coisas no desenho). */
  aviso?: string | null
}

/**
 * A chave "Coisas em cima dos móveis" e a régua "até quantas em cada móvel" (item 15). Uma peça só para as duas telas que
 * mobiliam, o Mobiliar e a planta da casa: a chave que só existe numa delas engana o mestre na outra.
 */
export function CoisasEmCimaDosMoveis({ acabamento, onMudar, aviso = null }: Props) {
  const idDaDica = useId()
  const idDaRegua = useId()
  return (
    <div className="lb-field">
      <Toggle label={R.COISAS_EM_CIMA} checked={acabamento.emCima} describedBy={idDaDica} onChange={(emCima) => onMudar({ ...acabamento, emCima })} />
      <p id={idDaDica} className="lb-field__hint">
        {R.DICA_DAS_COISAS_EM_CIMA}
      </p>
      <div className="lb-regua-da-chave" data-apagada={acabamento.emCima ? undefined : ''}>
        <div className="lb-section__row">
          <label className="lb-label" htmlFor={idDaRegua}>
            {R.QUANTAS_EM_CIMA}
          </label>
          <span className="lb-num">{acabamento.emCimaQuantos}</span>
        </div>
        <input
          id={idDaRegua}
          className="lb-range"
          type="range"
          min={COISAS_EM_CIMA.minimo}
          max={COISAS_EM_CIMA.maximo}
          step={1}
          value={acabamento.emCimaQuantos}
          disabled={!acabamento.emCima}
          onChange={(e) => onMudar({ ...acabamento, emCimaQuantos: Number(e.target.value) })}
        />
      </div>
      {acabamento.emCima && aviso !== null && <p className="lb-field__hint lb-field__hint--fixa">{aviso}</p>}
    </div>
  )
}
