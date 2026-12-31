/** O MAPA DO MUNDO na sessão: quem joga agora numa cena de mundo, e a tela da mesa que a mostra. O corte e o envio são da ponte (`net/ponte/mundoNaPonte.ts`). */
import type { MapData } from '../../types/map'
import type { MundoDaCena } from '../../types/mapa/mundo'
import type { PlayerMemory } from '../memoriaNoHost'
import { allScenes, type HostMapSource, type HostScene, type HostWorld, toWorld } from './mundoDaSessao'
import type { VistaNaMesa } from './raiosNaSessao'
import type { PlayerStatus } from './tiposDosPedidos'

/** O `place` da tela da mesa num mapa do mundo. Nas outras cenas ela não leva nenhum, e o mapa do mundo sai da tela dela. */
export const LUGAR_DA_MESA_NO_MUNDO = 'mundo-na-mesa'

export interface QuemVeOMundo { clientId: string; lugar: string; mundo: MundoDaCena }
export interface SessaoDoMundo {
  quemVeOMundo: (source: HostMapSource) => QuemVeOMundo[]
}
export interface ContextoDoMundoNaSessao {
  byClient: Map<string, string>
  tableClients: ReadonlySet<string>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  existingMemory: (playerId: string, map: MapData) => PlayerMemory | undefined
  /** O que a tela da mesa mostra; `null` = nenhuma cena. */
  lerVistaDaMesa: () => VistaNaMesa | null
}
export function criarMundoNaSessao({ byClient, tableClients, statusOf, sceneFor, existingMemory, lerVistaDaMesa }: ContextoDoMundoNaSessao): { metodosDoMundo: SessaoDoMundo } {
  return {
    metodosDoMundo: {
      quemVeOMundo(source) {
        const world = toWorld(source), saida: QuemVeOMundo[] = []
        for (const [clientId, playerId] of byClient) {
          const cena = statusOf(playerId) === 'playing' ? sceneFor(playerId, world) : null, mundo = cena?.map.mundo
          if (!cena || !mundo) continue
          // Sem tela mandada, ela ainda não sabe que está neste lugar.
          const memoria = existingMemory(playerId, cena.map)
          if (memoria !== undefined && memoria.sentExplored !== null) saida.push({ clientId, lugar: memoria.place, mundo })
        }
        const naMesa = lerVistaDaMesa(), doGrupo = naMesa ? allScenes(world).find(({ map }) => map.id === naMesa.mapId)?.map.mundo : undefined
        if (doGrupo) for (const clientId of tableClients) saida.push({ clientId, lugar: LUGAR_DA_MESA_NO_MUNDO, mundo: doGrupo })
        return saida
      },
    },
  }
}
