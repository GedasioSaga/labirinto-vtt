import type { CartaDoTiro as Carta } from '../../stores/canhaoStore'
import * as R from './rotulosDoCanhao'

/**
 * A CARTA DO TIRO (ideia 18; `tela.js:324-369` do protótipo): quem a bala pegou e o dano PROPOSTO. Nada sai sozinho:
 * "Aplicar" tira a vida (um Ctrl+Z), "Não vale" descarta, e o tiro aplicado mostra "Desfazer o tiro". O tiro marcado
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
  const pendente = carta.estado === 'pendente'
  const comDano = carta.atingidos.some((a) => !a.semBarra && a.dano > 0)
  return (
    <section className="lb-canhao-carta" aria-label={carta.titulo} data-estado={carta.estado}>
      <header className="lb-canhao-carta__cab">
        <h3 className="lb-canhao-carta__titulo">
          {carta.titulo}
          {pendente && comDano ? R.VALE : ''}
        </h3>
        {!pendente && (
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={onFechar}>
            {R.FECHAR}
          </button>
        )}
      </header>
      {carta.atingidos.length === 0 ? (
        <p className="lb-canhao-carta__nada">{R.NAO_PEGOU_NINGUEM}</p>
      ) : (
        <ul className="lb-canhao-carta__lista">
          {carta.atingidos.map((a) => (
            <li key={a.id} className="lb-canhao-carta__linha">
              <span>{a.nome}</span>
              <span className="lb-canhao-carta__dano">{a.semBarra ? R.SEM_BARRA : `−${a.dano}`}</span>
            </li>
          ))}
        </ul>
      )}
      {pendente && comDano && (
        <div className="lb-canhao-carta__acoes">
          <button type="button" className="lb-btn lb-btn--primary" onClick={onAplicar}>
            {R.APLICAR}
          </button>
          <button type="button" className="lb-btn lb-btn--ghost" onClick={onNaoVale}>
            {R.NAO_VALE}
          </button>
        </div>
      )}
      {carta.estado === 'aplicado' && (
        <div className="lb-canhao-carta__acoes">
          <span className="lb-canhao-carta__nota">{R.APLICADO}</span>
          <button type="button" className="lb-btn lb-btn--ghost" onClick={onDesfazer}>
            {R.DESFAZER_O_TIRO}
          </button>
        </div>
      )}
      {carta.estado === 'nao-vale' && <p className="lb-canhao-carta__nota">{R.NAO_VALEU}</p>}
    </section>
  )
}
