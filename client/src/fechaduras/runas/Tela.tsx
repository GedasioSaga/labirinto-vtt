import { TelaProvisoria } from '../TelaProvisoria'
import type { PropsDaTela } from '../tipos'
import './runas.css'

/** A tela de Selo rúnico. Hoje a provisória do núcleo; quem constrói o tipo a troca pela de verdade. */
export default function TelaDeRunas(props: PropsDaTela) {
  return <TelaProvisoria {...props} />
}
