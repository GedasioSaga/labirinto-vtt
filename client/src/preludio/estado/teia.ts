import { create } from 'zustand'
import { lerTeia } from '../../lib/preparo/disco'
import type { Ponto } from '../../lib/preparo/posicoesDaTeia'
import { lugaresGuardados } from '../../lib/preparo/teia'
import { umaPorVezNoApp } from './umaPorVezNoApp'

/**
 * ONDE CADA ROSTO FICA NA PAREDE DA TEIA (`preparo/teia.json`), na memória. Quem
 * lê é a própria Teia, ao abrir, e a loja do Prelúdio, no aviso da outra janela;
 * quem muda é `mudarLugares.ts`.
 */

interface TeiaNaTela {
  readonly lida: boolean
  readonly lugares: ReadonlyMap<string, Ponto>
  /** Por que os lugares não podem ser gravados; `null` = podem. */
  readonly bloqueio: string | null
}

export const useLugaresDaTeia = create<TeiaNaTela>()(() => ({ lida: false, lugares: new Map(), bloqueio: null }))

/** `null` = sai da parede. */
export type MudancaDeLugar = ReadonlyMap<string, Ponto | null>

/** O que já mudou nesta tela e ainda não foi gravado: vale por cima do que se lê. */
export const lugaresPorGravar = new Map<string, Ponto | null>()

export function comLugares(lugares: ReadonlyMap<string, Ponto>, mudanca: MudancaDeLugar): Map<string, Ponto> {
  const novos = new Map(lugares)
  for (const [id, ponto] of mudanca) {
    if (ponto === null) novos.delete(id)
    else novos.set(id, { x: Math.round(ponto.x), y: Math.round(ponto.y) })
  }
  return novos
}

/** Na vez dos lugares: ler no meio de uma gravação daqui traria o rosto de volta para onde ele estava. */
export function relerTeia(): Promise<void> {
  return umaPorVezNoApp('teia', async () => {
    const lido = await lerTeia()
    const valor = lido.estado === 'ok' || lido.estado === 'somenteLeitura' ? lido.valor : null
    useLugaresDaTeia.setState({ lida: true, lugares: comLugares(lugaresGuardados(valor), lugaresPorGravar), bloqueio: lido.estado === 'ok' || lido.estado === 'novo' ? null : lido.aviso })
  })
}
