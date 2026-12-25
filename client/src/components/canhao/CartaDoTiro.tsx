import { esperaDecisao, type CartaDoTiro as Carta } from '../../stores/canhaoStore'
import * as R from './rotulosDoCanhao'

/**
 * A CARTA DO TIRO (ideia 18; `tela.js:324-369` do protótipo): quem a bala pegou e o dano PROPOSTO. Nada sai sozinho:
 * "Aplicar" tira a vida da ficha, "Não vale" descarta, e o tiro aplicado mostra "Desfazer o tiro". O tiro marcado
 * "Não vale" não oferece desfazer (achado da conferência do protótipo).
 */
export interface CartaDoTiroProps {
  readonly carta: Carta
  readonly onAplicar: () => void
  readonly onNaoVale: () => void
  readonly onDesfazer: () => void
  readonly onFechar: () => void
}

export function CartaDoTiro({ carta, onAplicar, onNaoVale, onDesfazer, onFechar }: CartaDoTiroProps) {
  const aDecidir = esperaDecisao(carta)
  const portas = carta.portas?.length ?? 0
  // A porta arrombada já abriu na queda: sem ninguém pego não há o que aplicar, e ainda há o que desfazer.
  const soAPorta = !aDecidir && carta.estado === 'pendente' && portas > 0
  return (
    <section className="lb-canhao-carta" aria-label={carta.titulo} data-estado={carta.estado}>
      <header className="lb-canhao-carta__cab">
        <h3 className="lb-canhao-carta__titulo">
          {carta.titulo}
          {aDecidir ? R.VALE : ''}
        </h3>
        {!aDecidir && (
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={onFechar}>
            {R.FECHAR}
          </button>
        )}
      </header>
      {carta.onde !== undefined && <p className="lb-canhao-carta__nota">{R.tiroNaCena(carta.onde)}</p>}
      {portas > 0 && carta.estado !== 'nao-vale' && <p className="lb-canhao-carta__nada">{R.arrombou(portas)}</p>}
      {carta.atingidos.length === 0 ? (
        <p className="lb-canhao-carta__nada">{R.NAO_PEGOU_NINGUEM}</p>
      ) : (
        <ul className="lb-canhao-carta__lista">
          {carta.atingidos.map((a) => (
            <li key={a.id} className="lb-canhao-carta__linha">
              <span>{a.nome}</span>
              <span className="lb-canhao-carta__dano">{a.personagemId === undefined ? R.SEM_VIDA : `−${a.dano}`}</span>
            </li>
          ))}
        </ul>
      )}
      {aDecidir && (
        <div className="lb-canhao-carta__acoes">
          <button type="button" className="lb-btn lb-btn--primary" onClick={onAplicar}>
            {R.APLICAR}
          </button>
          <button type="button" className="lb-btn lb-btn--ghost" onClick={onNaoVale}>
            {R.NAO_VALE}
          </button>
        </div>
      )}
      {(carta.estado === 'aplicado' || soAPorta) && (
        <div className="lb-canhao-carta__acoes">
          {carta.estado === 'aplicado' && <span className="lb-canhao-carta__nota">{R.APLICADO}</span>}
          <button type="button" className="lb-btn lb-btn--ghost" onClick={onDesfazer}>
            {R.DESFAZER_O_TIRO}
          </button>
        </div>
      )}
      {carta.estado === 'nao-vale' && <p className="lb-canhao-carta__nota">{R.NAO_VALEU}</p>}
    </section>
  )
}
