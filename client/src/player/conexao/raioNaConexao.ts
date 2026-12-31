/**
 * O RAIO DA ATMOSFERA na jogadora (31/12/2026, `net/protocoloDoRaio.ts`): o que chegou vai direto para o clima da cena (`lib/raiosNaTela.ts`). Não
 * fica no estado: um raio é um instante, e recarregar a página não o faz cair de novo.
 */
import { avisarRaio } from '../../lib/raiosNaTela'
import { parseRaio } from '../../net/protocoloDoRaio'
import type { PlayerState } from './estado'

export function criarRaioNaConexao(ctx: { readonly state: Pick<PlayerState, 'status'> }): { despacharRaio: (data: Record<string, unknown>) => void } {
  return {
    despacharRaio(data) {
      if (ctx.state.status !== 'playing') return
      const raio = parseRaio(data)
      if (raio === null) return
      const { numero, forca, atraso, x, y, mudo } = raio
      avisarRaio({ forca, atraso, ...(mudo === undefined ? {} : { mudo }), ...(numero === undefined ? {} : { numero }), ...(x === undefined || y === undefined ? {} : { ponto: { x, y } }) })
    },
  }
}
