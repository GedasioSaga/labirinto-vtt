import { useId } from 'react'
import { daParaDesfazer, esperaDecisao, type CartaDoTiro as Carta } from '../../stores/canhaoStore'
import * as R from './rotulosDoCanhao'

/**
 * A CARTA DO TIRO (ideia 18; `tela.js:324-369` do protótipo): quem a bala pegou e o dano PROPOSTO. Nada sai sozinho:
 * "Aplicar" tira a vida da ficha, "Não vale" descarta, e o tiro aplicado mostra "Desfazer o tiro". O tiro marcado
 * "Não vale" não oferece desfazer (achado da conferência do protótipo). A bala que uma parede segurou diz a que distância
 * parou e traz o botão que deixa os próximos tiros passarem por cima.
 */
export interface CartaDoTiroProps {
  readonly carta: Carta
  readonly onAplicar: () => void
  readonly onNaoVale: () => void
  readonly onDesfazer: () => void
  readonly onFechar: () => void
  /** O canhão desta carta passa por cima das paredes agora? Só conta com `carta.naParede`. */
  readonly passaPorCima: boolean
  readonly onParede: (passa: boolean) => void
}

export function CartaDoTiro({ carta, onAplicar, onNaoVale, onDesfazer, onFechar, passaPorCima, onParede }: CartaDoTiroProps) {
  const dica = useId()
  const aDecidir = esperaDecisao(carta)
  const portas = carta.portas?.length ?? 0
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
      {carta.passouPorEscondida === true && <p className="lb-canhao-carta__nota">{R.PASSOU_POR_ESCONDIDA}</p>}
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
      {carta.naParede !== undefined && (
        <div className="lb-canhao-carta__parede">
          <p className="lb-canhao-carta__nada">{R.parouNaParede(carta.naParede.casas)}</p>
          <button type="button" className="lb-btn lb-btn--compact" aria-describedby={dica} onClick={() => onParede(!passaPorCima)}>
            {passaPorCima ? R.VOLTAR_A_PARAR : R.PASSAR_POR_CIMA}
          </button>
          <p className="lb-canhao-carta__nota" id={dica} role="status">
            {passaPorCima ? R.JA_PASSA_POR_CIMA : R.DICA_DE_PASSAR}
          </p>
        </div>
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
      {daParaDesfazer(carta) && (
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
