import type { SavedSeatExploration } from '../../lib/savedTable'
import type { MapData, TokenContract } from '../../types/map'
import type { HostSession, HostSessionOptions } from '../contratoDaSessao'
import type { PlayerMemory, SceneMemory } from '../memoriaNoHost'
import type { ViewInputs } from '../telaEnviadaNoHost'
import type { HostScene, HostWorld } from './mundoDaSessao'
import type { PlayerRecord } from './registrosDaSessao'

/**
 * A NÉVOA DO GRUPO (22/12/2026, item 25; `regras/nevoaDoGrupo.ts`): o que o grupo abriu enquanto alguém faltou, entregue a
 * quem volta, e o reinício da névoa. NEUTRO até a frente E1 encher: ninguém recebe nada, nada reinicia, e o que veio do
 * arquivo volta a ele igual (`savedGroupFog`), para o dado não se perder na próxima gravação.
 */
export interface ContextoDaNevoaDoGrupo {
  readonly options: Pick<HostSessionOptions, 'getNevoaDoGrupo' | 'restoreNevoaDoGrupo'>
  readonly now: () => number
  readonly players: Map<string, PlayerRecord>
  readonly ownership: Record<string, string[]>
  readonly memories: Map<string, Map<string, PlayerMemory>>
  readonly tokenMemories: Map<string, Map<string, SceneMemory>>
  readonly pendingExploration: Map<string, SavedSeatExploration>
  readonly claimedSeats: Map<string, { exploration: SavedSeatExploration | undefined }>
  readonly lastViews: Map<string, ViewInputs>
  readonly telaDaMesaEnviada: Map<string, string>
  readonly loansFor: (playerId: string) => Map<string, TokenContract>
  readonly pisoOf: (playerId: string, map: MapData) => number
  readonly floorMapOf: (playerId: string, map: MapData) => MapData
  readonly sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  readonly forgetSentView: (playerId: string) => void
  readonly dropPlanGrants: (playerId: string, sceneId: string | null) => void
}

export interface NevoaDoGrupoNaSessao {
  /** Entrou (não é troca de aparelho): separa as cenas que o grupo abriu na ausência. `saiuEm` null = primeira vez nesta sala. */
  entrou: (playerId: string, nome: string, saiuEm: number | null) => void
  /** Antes do recorte: soma, uma vez por cena e piso, o que estava separado, se o mestre deixa. */
  entregarNoRecorte: (playerId: string, map: MapData, memory: PlayerMemory) => void
  readonly metodosDaNevoaDoGrupo: Pick<HostSession, 'reiniciarNevoa' | 'savedGroupFog' | 'entregarNevoaDoGrupo'>
}

export function criarNevoaDoGrupoNaSessao(ctx: ContextoDaNevoaDoGrupo): NevoaDoGrupoNaSessao {
  return {
    entrou: () => undefined,
    entregarNoRecorte: () => undefined,
    metodosDaNevoaDoGrupo: {
      reiniciarNevoa: () => ({ jogadores: 0, plantaConhecida: false }),
      savedGroupFog: () => ctx.options.restoreNevoaDoGrupo,
      entregarNevoaDoGrupo: () => undefined,
    },
  }
}
