import { dispensarDuasVersoes, useDuasVersoes } from './estado/duasVersoes'
import './avisoDasDuasVersoes.css'

/** O mesmo parágrafo mudou em dois lugares e o texto ficou com as duas versões: fica à vista até o mestre dizer que viu. */
export function AvisoDasDuasVersoes() {
  const onde = useDuasVersoes((estado) => estado.onde)
  if (onde === null) return null
  return (
    <div className="pr-duas-versoes" role="alert">
      <p>
        <b>{onde}</b> mudou em dois lugares ao mesmo tempo. Ficaram as duas versões do trecho, uma embaixo da outra: apague a que não serve.
      </p>
      <button type="button" className="gr-bt gr-bt--p" onClick={dispensarDuasVersoes}>
        Entendi
      </button>
    </div>
  )
}
