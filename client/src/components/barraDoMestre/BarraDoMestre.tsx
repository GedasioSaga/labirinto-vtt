import type { DiceRequest } from '../../lib/dice'

export interface BarraDoMestreProps {
  irACena: (sceneId: string) => void
  /** `null` = sala fechada: sem mesa, ninguém vê a rolagem. */
  rolar: ((pedido: DiceRequest, escondida: boolean) => void) | null
}

/** A barra de atalhos do mestre, em cima da barra de ferramentas (22/12/2026, item 45). VAZIO até a frente H2 encher. */
export function BarraDoMestre(_props: BarraDoMestreProps) {
  return null
}
