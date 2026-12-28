import type { ReconnectInfo } from './playerConnection'
import './ReconnectingOverlay.css'

export interface ReconnectingOverlayProps {
  info: ReconnectInfo
  /** "Reconectar": tenta agora, sem esperar a próxima tentativa sozinha. Ausente = o jogo aberto já tem o botão dele. */
  onRetry?(): void
  /** Um jogo por cima do mapa: uma linha no alto, por cima dele. */
  comJogo?: boolean
  /** O mapa está à vista e precisa do véu. Ausente = só sem jogo; na partida de mesa, que é uma janela, os dois. */
  comVeu?: boolean
  /** O jogo tem o placar no meio do alto (Bolha, Fogo): a linha fica embaixo dele. */
  abaixoDoPlacar?: boolean
}

/**
 * A conexão caiu e o cliente está voltando sozinho. O mapa continua embaixo,
 * esmaecido — é a mesa de antes, não uma tela de erro — e o véu segura o
 * toque: mexer a ficha agora não chegaria ao mestre. O "Reconectar" só
 * aparece depois de 30 s fora (`info.manual`); antes disso não há o que
 * decidir, a volta é automática.
 *
 * Com um jogo de tela cheia aberto não há véu: o jogo corre neste aparelho, e
 * o aviso só conta que a ligação caiu. Fora do botão ele não pega clique, e
 * nem o botão tira o foco do jogo. Na partida de mesa o véu fica, embaixo da
 * janela dela: sem ele, a ficha arrastada parecia andar e o mestre não sabia.
 */
export function ReconnectingOverlay({ info, onRetry, comJogo = false, comVeu = !comJogo, abaixoDoPlacar = false }: ReconnectingOverlayProps) {
  const lugar = `${comJogo ? ' pp-reconnecting--no-jogo' : ''}${comJogo && abaixoDoPlacar ? ' pp-reconnecting--abaixo-do-placar' : ''}`
  return (
    <div className={`pp-reconnecting${lugar}`}>
      {comVeu && <div className="pp-reconnecting__veu" />}
      <div className="pp-reconnecting__card">
        <p className="pp-reconnecting__title" role="status" aria-live="polite">
          <span className="pe-dot" aria-hidden="true" />
          Reconectando…
        </p>
        {info.manual && !comJogo && <p className="pp-reconnecting__hint">A rede ainda não voltou. Continuo tentando sozinho.</p>}
        {info.manual && onRetry !== undefined && (
          <button type="button" className="pe-btn pe-btn--primary" onMouseDown={(event) => event.preventDefault()} onClick={onRetry}>
            Reconectar
          </button>
        )}
      </div>
    </div>
  )
}
