import { TelaProvisoria } from '../TelaProvisoria'
import type { PropsDaTela } from '../tipos'
import './senha.css'

/** A tela de Senha. Hoje a provisória do núcleo; quem constrói o tipo a troca pela de verdade. */
export default function TelaDeSenha(props: PropsDaTela) {
  return <TelaProvisoria {...props} />
}
