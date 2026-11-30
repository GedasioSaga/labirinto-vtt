import { TelaProvisoria } from '../TelaProvisoria'
import type { PropsDaTela } from '../tipos'
import './arrombar.css'

/** A tela de Arrombar. Hoje a provisória do núcleo; quem constrói o tipo a troca pela de verdade. */
export default function TelaDeArrombar(props: PropsDaTela) {
  return <TelaProvisoria {...props} />
}
