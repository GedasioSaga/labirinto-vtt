import type { HostSession } from '../contratoDaSessao'
import type { HostMessage } from '../protocol'
import type { TelaPuxarMessage } from '../protocoloDaPuxada'
import type { SussurroEnviarMessage, SussurroNoFio } from '../protocoloDoSussurro'
import { toWorld, type HostScene, type HostWorld } from './mundoDaSessao'
import type { PlayerRecord } from './registrosDaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound, PlayerStatus, SussurroNoMestre } from './tiposDosPedidos'

/**
 * A MESA AO VIVO (22/12/2026, itens 36 e 41): o mestre puxa a tela de quem joga na cena aberta, e o sussurro de duas
 * pontas. O sussurro vai só às duas pontas e nunca ao disco; a cena e quem mais foi puxado não vão a ninguém.
 * A puxada segue a regra do laser do mestre: só quem joga na cena aberta. O sussurro ainda é NEUTRO (item 41).
 */
export interface ContextoDaMesaAoVivo {
  byClient: Map<string, string>
  players: Map<string, PlayerRecord>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  now: () => number
  randomId: () => string
  reply: (clientId: string, msg: HostMessage) => HostResult
  sussurrosDe: Map<string, SussurroNoFio[]>
  sussurrosNoMestre: SussurroNoMestre[]
  sussurroPace: Map<string, number>
  sussurroSent: Set<string>
}

export interface MesaAoVivoNaSessao {
  metodosDaMesaAoVivo: Pick<HostSession, 'puxarTela' | 'masterSussurro'>
  handleSussurro: (clientId: string, msg: SussurroEnviarMessage) => HostResult
  /** As conversas dela, uma vez por conexão: sai na entrada, na volta e no broadcast (`chatGlobalUpdate`). */
  historiaDoSussurro: (clientId: string, playerId: string) => Outbound[]
  /** Tudo o que se sussurrou na sala, para a tela do mestre (cópias). */
  sussurrosDoMestre: () => SussurroNoMestre[]
}

export function criarMesaAoVivoNaSessao(ctx: ContextoDaMesaAoVivo): MesaAoVivoNaSessao {
  const { byClient, players, statusOf, sceneFor, randomId } = ctx
  return {
    metodosDaMesaAoVivo: {
      puxarTela(ponto, source) {
        const world = toWorld(source)
        const { x, y, casas } = ponto
        // Um id por puxada, igual para todos: a página distingue a puxada nova da que já atendeu.
        const msg: TelaPuxarMessage = { type: 'tela.puxar', id: randomId(), x, y, ...(casas === undefined ? {} : { casas }) }
        const outbound: Outbound[] = []
        const puxados: string[] = []
        const emOutraCena: string[] = []
        // `byClient` é só de jogador: a TV mora em `tableClients` e fica na cena que o mestre escolheu para ela.
        for (const [clientId, playerId] of byClient) {
          if (statusOf(playerId) !== 'playing') continue
          const cena = sceneFor(playerId, world)
          // Sem ficha em cena nenhuma não há mapa na tela dele: não é puxado nem está "em outra cena".
          if (cena === null) continue
          if (cena === world.open) {
            outbound.push({ clientId, msg })
            puxados.push(playerId)
          } else {
            const nome = players.get(playerId)?.name
            if (nome !== undefined) emOutraCena.push(nome)
          }
        }
        return { outbound, puxados, emOutraCena }
      },
      masterSussurro: () => ({ outbound: [], sent: false }),
    },
    handleSussurro: () => ({ outbound: [] }),
    historiaDoSussurro: () => [],
    sussurrosDoMestre: () => [],
  }
}
