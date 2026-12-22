import type { HostSession } from '../contratoDaSessao'
import type { HostMessage } from '../protocol'
import type { SussurroEnviarMessage, SussurroNoFio } from '../protocoloDoSussurro'
import type { HostScene, HostWorld } from './mundoDaSessao'
import type { PlayerRecord } from './registrosDaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { Outbound, PlayerStatus, SussurroNoMestre } from './tiposDosPedidos'

/**
 * A MESA AO VIVO (22/12/2026, itens 36 e 41): o mestre puxa a tela de quem joga na cena aberta, e o sussurro de duas
 * pontas. O sussurro vai só às duas pontas e nunca ao disco; a cena e quem mais foi puxado não vão a ninguém.
 * NEUTRO até a frente H1 encher: nada sai.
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

export function criarMesaAoVivoNaSessao(_ctx: ContextoDaMesaAoVivo): MesaAoVivoNaSessao {
  return {
    metodosDaMesaAoVivo: {
      puxarTela: () => ({ outbound: [], puxados: [], emOutraCena: [] }),
      masterSussurro: () => ({ outbound: [], sent: false }),
    },
    handleSussurro: () => ({ outbound: [] }),
    historiaDoSussurro: () => [],
    sussurrosDoMestre: () => [],
  }
}
