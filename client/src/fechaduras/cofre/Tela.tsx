import { TelaProvisoria } from '../TelaProvisoria'
import type { PropsDaTela } from '../tipos'
import './cofre.css'

/** A tela de Cofre de disco. Hoje a provisória do núcleo; quem constrói o tipo a troca pela de verdade. */
export default function TelaDeCofre(props: PropsDaTela) {
  return <TelaProvisoria {...props} />
}
