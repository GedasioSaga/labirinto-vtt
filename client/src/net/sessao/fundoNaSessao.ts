import type { MapData } from '../../types/map'
import type { HostSession } from '../contratoDaSessao'
import type { PlayerMemory } from '../memoriaNoHost'
import type { HostScene, HostWorld } from './mundoDaSessao'
import type { PlayerStatus } from './tiposDosPedidos'

/**
 * A IMAGEM DE FUNDO NA MESA (22/12/2026, item 27b): decide QUAIS quartos de casa da imagem do mestre cada jogadora pode
 * receber, pela memória da última tela dela. Pura: não abre nem corta imagem (`lib/fundo/cortadorDoFundo.ts`).
 * NEUTRO até a frente E2 encher: nada a mandar.
 */

/** Um quarto da casa que ela não pode ver, tapado com o quarto de outra casa. */
export interface RemendoDaCasa {
  readonly s: number
  readonly deC: number
  readonly deL: number
  readonly deS: number
}

export interface CasaPedida {
  readonly c: number
  readonly l: number
  readonly m: number
  readonly remendos: readonly RemendoDaCasa[]
}

export interface PedidoDeFundo {
  readonly clientId: string
  readonly lugar: string
  /** Só do mestre, nunca vai ao fio. */
  readonly src: string
  readonly grid: number
  /** Vazio = apagar. Até `CASAS_POR_FOLHA`, as mais perto das fichas dela primeiro. */
  readonly casas: readonly CasaPedida[]
}

export interface ContextoDoFundoNaSessao {
  byClient: Map<string, string>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  existingMemory: (playerId: string, map: MapData) => PlayerMemory | undefined
  pisoOf: (playerId: string, map: MapData) => number
  secretReveals: Map<string, Set<string>>
  ownership: Record<string, string[]>
}

export function criarFundoNaSessao(_ctx: ContextoDoFundoNaSessao): { metodosDoFundo: Pick<HostSession, 'fundoAMandar' | 'esquecerFundoDe'> } {
  return { metodosDoFundo: { fundoAMandar: () => [], esquecerFundoDe: () => undefined } }
}
