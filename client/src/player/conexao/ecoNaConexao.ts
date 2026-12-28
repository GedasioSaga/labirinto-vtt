/**
 * O ECO DO MECANISMO no jogador (27/12/2026, `net/protocoloDoEco.ts`): o que ela viu se mexer entra na lista da tela com a hora
 * em que chegou. Nada sai por relógio: o desenho acaba sozinho (`lib/eco/desenhoDoEco.ts`), e a lista guarda só os últimos.
 */
import { parseEcoLugar } from '../../net/protocoloDoEco'
import type { PlayerState } from './estado'

/** Duas alavancas puxadas em seguida se veem juntas; mais que isto, sai o mais antigo. */
export const ECOS_NA_TELA = 4

export interface ContextoDoEcoNaConexao {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
}

export function criarEcoNaConexao(ctx: ContextoDoEcoNaConexao): { despacharEco: (data: Record<string, unknown>) => void } {
  function despacharEco(data: Record<string, unknown>): void {
    // Sem mapa na tela não há onde cair poeira.
    if (ctx.state.status !== 'playing') return
    const eco = parseEcoLugar(data)
    if (eco === null) return
    const { type: _tipo, ...lugar } = eco
    ctx.setState({ ecos: [...(ctx.state.ecos ?? []), { ...lugar, inicio: performance.now() }].slice(-ECOS_NA_TELA) })
  }

  return { despacharEco }
}
