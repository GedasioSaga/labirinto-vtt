/**
 * CANHÃO QUE ATIRA (ideia 18): o leitor do `canhao.tiro` do mestre. Guarda os tiros recentes para o palco do canhão
 * (`components/canhao/PalcoDoCanhao.tsx`) desenhar a bala, a queda e o tremor; o que já caiu há mais de
 * `TIRO_NA_TELA_MS` sai na próxima chegada. O mestre já cortou pela luz dela: aqui não se decide nada.
 */
import { parseCanhaoHostMessage } from '../../net/protocoloDoCanhao'
import type { PlayerState } from './estado'

/** Um tiro fica na lista até o voo, a queda e a fumaça acabarem (o mais longo é o gigante, ~2 s, mais a fumaça). */
export const TIRO_NA_TELA_MS = 8000
/** Teto de tiros guardados (o antiaéreo atira a cada 1,1 s). */
const TIROS_MAX = 12

export interface ContextoDoDespachoDoCanhao {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
}

export function criarDespachoDoCanhao(ctx: ContextoDoDespachoDoCanhao) {
  function despacharCanhao(data: Record<string, unknown>): void {
    if (ctx.state.status !== 'playing') return
    const msg = parseCanhaoHostMessage(data)
    if (msg === null) return
    const agora = performance.now()
    const antes = (ctx.state.canhao?.tiros ?? []).filter((t) => agora - t.recebidoEm < TIRO_NA_TELA_MS && t.id !== msg.tiro.id)
    ctx.setState({ canhao: { tiros: [...antes, { ...msg.tiro, recebidoEm: agora }].slice(-TIROS_MAX) } })
  }
  return { despacharCanhao }
}
