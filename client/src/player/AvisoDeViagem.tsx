import type { TravelNotice } from './playerConnection'
import { travelNoticeText } from './travelNoticeText'
import type { EstadoNaMesa } from './pagina/tipos'
import './AvisoDeViagem.css'

/** Quem não pediu para viajar e pode estar no meio de um jogo quando a cena troca. */
const LEVARAM: ReadonlySet<TravelNotice['phase']> = new Set<TravelNotice['phase']>(['moved', 'rode', 'gathered'])

/** Um jogo que cobre o mapa inteiro. A partida de mesa não entra: é uma janela, ou a pílula dela, com o mapa solto em volta. */
export function jogoDeTelaCheia(state: EstadoNaMesa): boolean {
  return [state.danca, state.pesca, state.tiro, state.fogo, state.bolha, state.alavanca, state.alquimia, state.cassino, state.objeto, state.puzzle].some((jogo) => jogo !== undefined)
}

/** Uma tela de jogo por cima do mapa: cobre o pé da tela, onde os avisos moram. */
export function jogoPorCima(state: EstadoNaMesa): boolean {
  return jogoDeTelaCheia(state) || state.jogoDeMesa?.partida !== undefined
}

/**
 * O aviso da passagem, no pé do mapa. Com um jogo aberto, o "O mestre levou
 * você para outro lugar" (e o do veículo e o da reunião) sobe para o alto,
 * por cima do jogo: antes ficava escondido embaixo dele e vencia sem ninguém
 * ler (24/12/2026). Não recebe clique nem foco, então a jogada segue.
 */
export function AvisoDeViagem({ state, travel, onDesistir }: { state: EstadoNaMesa; travel: TravelNotice; onDesistir: () => void }) {
  const porCima = LEVARAM.has(travel.phase) && jogoPorCima(state)
  // Só a Bolha tem placar no meio do alto (o "Tempo").
  const abaixoDoPlacar = state.bolha !== undefined ? ' pp-notice--abaixo-do-placar' : ''
  return (
    <p className={porCima ? `pp-notice pp-notice--travel pp-notice--por-cima${abaixoDoPlacar}` : 'pp-notice pp-notice--travel'} role="status" aria-live="polite">
      {travelNoticeText(travel)}
      {/* DESISTIR: só quem espera o MESTRE (o pino livre não espera ninguém). */}
      {travel.phase === 'waiting' && !travel.direct && (
        <button type="button" className="pp-notice__action" disabled={travel.cancelling === true} onClick={onDesistir}>
          {travel.cancelling === true ? 'Desistindo…' : 'Desistir'}
        </button>
      )}
    </p>
  )
}
