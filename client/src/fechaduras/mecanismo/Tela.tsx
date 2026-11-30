import { TelaProvisoria } from '../TelaProvisoria'
import type { PropsDaTela } from '../tipos'
import './mecanismo.css'

/** A tela de Mecanismo. Hoje a provisória do núcleo; quem constrói o tipo a troca pela de verdade. */
export default function TelaDeMecanismo(props: PropsDaTela) {
  return <TelaProvisoria {...props} />
}
