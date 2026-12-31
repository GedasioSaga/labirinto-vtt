/** O MAPA DO MUNDO na sessão: quem joga agora numa cena de mundo. O corte e o envio são da ponte (`net/ponte/mundoNaPonte.ts`). */
import type { MapData } from '../../types/map'
import type { MundoDaCena } from '../../types/mapa/mundo'
import type { PlayerMemory } from '../memoriaNoHost'
import { type HostMapSource, type HostScene, type HostWorld, toWorld } from './mundoDaSessao'
import type { PlayerStatus } from './tiposDosPedidos'

export interface QuemVeOMundo { clientId: string; lugar: string; mundo: MundoDaCena }
export interface SessaoDoMundo {
  quemVeOMundo: (source: HostMapSource) => QuemVeOMundo[]
}
export interface ContextoDoMundoNaSessao {
  byClient: Map<string, string>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  existingMemory: (playerId: string, map: MapData) => PlayerMemory | undefined
}
export function criarMundoNaSessao({ byClient, statusOf, sceneFor, existingMemory }: ContextoDoMundoNaSessao): { metodosDoMundo: SessaoDoMundo } {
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
        return saida
      },
    },
  }
}
