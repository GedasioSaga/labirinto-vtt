import type { CitadoQueFicou } from '../../regras/interior/citados'
import * as R from './rotulosDoInterior'

interface Props {
  ficaram: readonly CitadoQueFicou[]
  /**
   * O "Desfazer" do aviso: volta a sala inteira, o mesmo passo do Ctrl+Z. Sem ele, o aviso não tem botão: a escolha do
   * interior já tem o Desfazer nas ações logo abaixo, e dois botões iguais empilhados confundiam (volta 2 do conselho).
   */
  onDesfazer?: () => void
  /** Falso quando o passo da escolha já não é o último do Ctrl+Z (o mestre editou outra coisa depois). */
  podeDesfazer?: boolean
}

/**
 * O AVISO DOS CITADOS (Trocar seguro, PARTE-4, decisão 3): o "Trocar os móveis" não tira o que outra coisa usa. O
 * aviso diz quantos móveis antigos ficaram e a que cada um está ligado, pelo nome que o mestre deu ("a rotina de
 * Bruna", "o desafio Cofre").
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
      {onDesfazer !== undefined && (
        <button type="button" className="lb-btn lb-btn--compact" disabled={!podeDesfazer} onClick={onDesfazer}>
          {R.DESFAZER}
        </button>
      )}
    </div>
  )
}
