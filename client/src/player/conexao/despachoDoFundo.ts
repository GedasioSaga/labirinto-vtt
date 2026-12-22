/**
 * A IMAGEM DE FUNDO no jogador (22/12/2026, item 27b): as folhas do `fundo.pedacos` que chegaram do lugar onde ele está.
 * Quem desenha é `player/vista/fundoNaCena.ts`.
 */
import { FORCA_DO_FUNDO } from '../../lib/fundoDoJogador'
import { type FundoHostMessage, parseFundoPedacos } from '../../net/protocoloDoFundo'
import type { PlayerState } from './estado'

export interface FundoRecebido {
  /** O `place` a que as folhas pertencem: as de outro lugar não se misturam. */
  readonly lugar: string
  /** Na ordem em que chegaram: a casa que volta vale pela última folha. */
  readonly folhas: readonly FundoHostMessage[]
  /** O quanto a imagem aparece por cima da cor do mapa, em %. */
  readonly forca: number
  /** Muda quando o mestre apaga a imagem e manda outra: o que estava pintado não vale mais. */
  readonly vez: number
}

export interface ContextoDoDespachoDoFundo {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
}

/** A folha com todas as casas já trocadas por folhas mais novas não serve para nada, e pesa na memória. */
function folhasQueValem(folhas: readonly FundoHostMessage[]): FundoHostMessage[] {
  const jaVistas = new Set<string>()
  const valem: FundoHostMessage[] = []
  for (const folha of [...folhas].reverse()) {
    const novas = folha.casas.map(([c, l]) => `${c},${l}`).filter((casa) => !jaVistas.has(casa))
    if (novas.length === 0) continue
    for (const casa of novas) jaVistas.add(casa)
    valem.push(folha)
  }
  return valem.reverse()
}

export function criarDespachoDoFundo(ctx: ContextoDoDespachoDoFundo): { despacharFundo: (data: Record<string, unknown>) => void } {
  let vezes = 0
  function despacharFundo(data: Record<string, unknown>): void {
    if (ctx.state.status !== 'playing') return
    const msg = parseFundoPedacos(data)
    if (msg === null) return
    if (msg.casas.length === 0 && msg.forca === undefined) {
      ctx.setState({ fundo: undefined })
      return
    }
    const antes = ctx.state.fundo?.lugar === msg.lugar ? ctx.state.fundo : undefined
    if (antes === undefined) vezes += 1
    const folhas = antes?.folhas ?? []
    ctx.setState({
      fundo: {
        lugar: msg.lugar,
        folhas: msg.casas.length === 0 ? folhas : folhasQueValem([...folhas, msg]),
        forca: msg.forca ?? FORCA_DO_FUNDO.maximo,
        vez: vezes,
      },
    })
  }
  return { despacharFundo }
}
