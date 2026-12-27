import { useAvisoDoRascunho } from './estado/rascunhos'
import './avisoDasDuasVersoes.css'

/** O mestre pediu outra página com um formulário por salvar nesta: ela ficou, e o motivo fica à vista até ele salvar ou desistir. */
export function AvisoDoRascunho() {
  const aviso = useAvisoDoRascunho((estado) => estado.aviso)
  if (aviso === null) return null
  return (
    <div className="pr-duas-versoes" role="alert">
      <p>{aviso}</p>
    </div>
  )
}
