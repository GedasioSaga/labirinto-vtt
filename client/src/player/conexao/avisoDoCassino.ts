import type { PlayerState } from './estado'

interface ContextoDoAviso {
  readonly state: PlayerState
  nextNoticeId: number
  readonly setState: (patch: Partial<PlayerState>) => void
}

/** O que o cassino diz por cima do mapa, com a máquina fechada. Some sozinho; um aviso novo no meio tem o seu tempo. */
export function avisarNoMapaDoCassino(ctx: ContextoDoAviso, texto: string, duraMs: number): void {
  const id = ctx.nextNoticeId++
  ctx.setState({ avisoDoCassino: { id, texto } })
  setTimeout(() => {
    if (ctx.state.avisoDoCassino?.id === id) ctx.setState({ avisoDoCassino: undefined })
  }, duraMs)
}
