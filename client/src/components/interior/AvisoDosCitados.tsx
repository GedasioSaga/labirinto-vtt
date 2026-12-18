import type { CitadoQueFicou } from '../../regras/interior/citados'
import * as R from './rotulosDoInterior'

interface Props {
  ficaram: readonly CitadoQueFicou[]
  /** O "Desfazer": volta a sala inteira, o mesmo passo do Ctrl+Z. */
  onDesfazer: () => void
  /** Falso quando o passo da escolha já não é o último do Ctrl+Z (o mestre editou outra coisa depois). */
  podeDesfazer?: boolean
}

/**
 * O AVISO DOS CITADOS (Trocar seguro, PARTE-4, decisão 3): o "Trocar os móveis" não tira o que outra coisa usa. O
 * aviso diz o que ficou e quem usa cada um, com o "Desfazer" que volta a sala inteira em 1 clique.
 */
export function AvisoDosCitados({ ficaram, onDesfazer, podeDesfazer = true }: Props) {
  if (ficaram.length === 0) return null
  return (
    <div className="lb-interior__aviso" role="status">
      <p className="lb-interior__aviso-cabeca">{R.cabecaDoAviso(ficaram.length)}</p>
      <ul className="lb-interior__citados">
        {ficaram.map((citado) => (
          <li key={citado.propId}>{R.linhaDoCitado(citado)}</li>
        ))}
      </ul>
      <button type="button" className="lb-btn lb-btn--compact" disabled={!podeDesfazer} onClick={onDesfazer}>
        {R.DESFAZER}
      </button>
    </div>
  )
}
