import { TelaProvisoria } from '../TelaProvisoria'
import type { PropsDaTela } from '../tipos'
import './lockpick.css'

/** A tela de Lock pick. Hoje a provisória do núcleo; quem constrói o tipo a troca pela de verdade. */
export default function TelaDeLockPick(props: PropsDaTela) {
  return <TelaProvisoria {...props} />
}
