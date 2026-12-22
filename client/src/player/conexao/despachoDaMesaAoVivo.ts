/**
 * A MESA AO VIVO no jogador (22/12/2026, itens 36 e 41): o `tela.puxar` e os `sussurro.*` do mestre viram estado
 * (`telaPuxada`, `sussurros`, `sussurroEnvio`). Quem leva a câmera e quem mostra a conversa são as telas.
 * O `sussurro.*` ainda é NEUTRO (item 41).
 */
import { parseTelaPuxar } from '../../net/protocoloDaPuxada'
import type { RecusaDoSussurro } from '../../net/protocoloDoSussurro'
import type { PlayerState } from './estado'

/** O último ponto a que o mestre puxou a tela. `id` novo = puxou de novo, mesmo no mesmo lugar. */
export interface TelaPuxada {
  id: string
  x: number
  y: number
  casas?: number
}

/** O último sussurro mandado e a resposta do host. */
export interface SussurroEnvio {
  reqId: string
  phase: 'sending' | 'sent' | 'failed' | RecusaDoSussurro
}

export interface ContextoDoDespachoDaMesaAoVivo {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
}

export function criarDespachoDaMesaAoVivo(ctx: ContextoDoDespachoDaMesaAoVivo): { despacharMesaAoVivo: (data: Record<string, unknown>) => void } {
  function despacharMesaAoVivo(data: Record<string, unknown>): void {
    const puxada = parseTelaPuxar(data)
    if (puxada === null) return
    const { id, x, y, casas } = puxada
    ctx.setState({ telaPuxada: { id, x, y, ...(casas === undefined ? {} : { casas }) } })
  }
  return { despacharMesaAoVivo }
}
