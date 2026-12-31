/** O MAPA DO MUNDO no jogador: a última folha do lugar onde ela está. Quem abre e desenha é `player/mundo/MundoNaPagina.tsx`. */
import { type MundoHostMessage, parseMundoFolha } from '../../net/protocoloDoMundo'
import type { PlayerState } from './estado'

export type MundoRecebido = Omit<MundoHostMessage, 'type'>

/** A folha do mundo do lugar onde ela está agora; `undefined` = a cena dela não é um mapa do mundo. */
export const folhaNaTela = (state: Pick<PlayerState, 'folhaDoMundo' | 'place'>): MundoRecebido | undefined => (state.folhaDoMundo?.lugar === state.place ? state.folhaDoMundo : undefined)

export function criarDespachoDoMundo(ctx: { readonly state: PlayerState; readonly setState: (patch: Partial<PlayerState>) => void }): { despacharMundo: (data: Record<string, unknown>) => void } {
  return {
    despacharMundo: (data) => {
      if (ctx.state.status !== 'playing') return
      const msg = parseMundoFolha(data)
      if (msg === null) return
      const { type: _type, ...folhaDoMundo } = msg
      ctx.setState({ folhaDoMundo })
    },
  }
}
