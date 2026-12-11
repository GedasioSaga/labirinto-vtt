import type { PinTravel } from '../../lib/pinTravel'
import type { ExitPassage, PinPassage } from '../../types/map'

/** Uma saída do pino, como o painel a mostra. */
export interface PinTravelExitView {
  id: string
  /** O nome que o mestre deu ("Porta da cripta"); vazio = sem nome. */
  rotulo: string
  /** Para onde ela leva agora. */
  travel: PinTravel
  /** MODO POR SAÍDA: o modo próprio da saída extra. Ausente = como a principal. */
  passagem?: ExitPassage
  /**
   * Ligada: como o jogador passa pelo PAR de volta a este pino — a volta pode
   * ser uma extra do par com modo próprio. Ausente = o modo do pino par.
   */
  modoDaVolta?: PinPassage
}
