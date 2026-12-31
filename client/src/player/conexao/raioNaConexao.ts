/**
 * O RAIO DA ATMOSFERA na jogadora (31/12/2026, `net/protocoloDoRaio.ts`): o último que chegou, com a hora desta tela. Quem o desenha e faz soar é o
 * clima da cena (`player/vista/climaNaCena.ts`), que lê cada objeto uma vez.
 */
import { parseRaio, type RaioHostMessage } from '../../net/protocoloDoRaio'
import type { PlayerState } from './estado'

/** `chegou` em ms do relógio de parede desta máquina. */
export type RaioNaPagina = Omit<RaioHostMessage, 'type'> & { readonly chegou: number }

export interface ContextoDoRaioNaConexao {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
}

export function criarRaioNaConexao(ctx: ContextoDoRaioNaConexao): { despacharRaio: (data: Record<string, unknown>) => void } {
  return {
    despacharRaio(data) {
      if (ctx.state.status !== 'playing') return
      const raio = parseRaio(data)
      if (raio === null) return
      const { type: _tipo, ...resto } = raio
      ctx.setState({ raio: { ...resto, chegou: Date.now() } })
    },
  }
}
