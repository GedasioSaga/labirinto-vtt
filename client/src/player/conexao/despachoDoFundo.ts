/**
 * A IMAGEM DE FUNDO no jogador (22/12/2026, item 27b): as folhas do `fundo.pedacos` que chegaram do lugar onde ele está.
 * Quem desenha é `player/vista/`. NEUTRO até a frente E2 encher: nada muda.
 */
import type { FundoHostMessage } from '../../net/protocoloDoFundo'
import type { PlayerState } from './estado'

export interface FundoRecebido {
  /** O `place` a que as folhas pertencem: as de outro lugar não se misturam. */
  readonly lugar: string
  readonly folhas: readonly FundoHostMessage[]
}

export interface ContextoDoDespachoDoFundo {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
}

export function criarDespachoDoFundo(_ctx: ContextoDoDespachoDoFundo): { despacharFundo: (data: Record<string, unknown>) => void } {
  return { despacharFundo: () => undefined }
}
