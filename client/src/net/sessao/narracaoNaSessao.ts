import { CHAT_HISTORY_MAX } from '../../lib/chat'
import type { NarracaoSubiuMessage } from '../protocoloDaNarracao'
import type { PlayerRecord } from './registrosDaSessao'
import type { HostResult } from './resultadoDaSessao'
import type { NarracaoNoMestre } from './tiposDosPedidos'

/**
 * A NARRAÇÃO NA TELA (26/12/2026): em quantas telas cada fala do Narrador subiu. Vive só na sessão e só o mestre lê: nada
 * daqui vai a jogador nem ao disco. A conta é de quem recebeu a frase ao vivo; a página confirma quando ela aparece.
 */
export interface ContextoDaNarracao {
  byClient: ReadonlyMap<string, string>
  players: ReadonlyMap<string, PlayerRecord>
}

interface FraseNoAr {
  /** Quem recebeu para subir, pelo id, com o nome de quando ela saiu. */
  para: Map<string, string>
  subiu: Set<string>
}

export function criarNarracaoNaSessao({ byClient, players }: ContextoDaNarracao) {
  const frases = new Map<string, FraseNoAr>()

  /** A linha `id` foi mandada para subir na tela destes jogadores (o mesmo com duas abas conta uma vez). */
  function anotarNaTela(id: string, playerIds: readonly string[]): void {
    frases.set(id, { para: new Map(playerIds.map((playerId) => [playerId, players.get(playerId)?.name ?? ''])), subiu: new Set() })
    const [maisVelha] = frases.keys()
    if (frases.size > CHAT_HISTORY_MAX) frases.delete(maisVelha)
  }

  function handleNarracaoSubiu(clientId: string, { id }: NarracaoSubiuMessage): HostResult {
    const playerId = byClient.get(clientId)
    const frase = frases.get(id)
    if (playerId === undefined || frase === undefined || !frase.para.has(playerId) || frase.subiu.has(playerId)) return { outbound: [] }
    frase.subiu.add(playerId)
    return { outbound: [], chatChanged: true }
  }

  function narracoesNoMestre(): ReadonlyMap<string, NarracaoNoMestre> {
    return new Map([...frases].map(([id, { para, subiu }]) => [id, { para: [...para.values()], subiu: [...para].filter(([playerId]) => subiu.has(playerId)).map(([, nome]) => nome) }]))
  }

  return { anotarNaTela, handleNarracaoSubiu, narracoesNoMestre, esquecerNarracao: (id: string): void => void frases.delete(id) }
}

export type NarracaoNaSessao = ReturnType<typeof criarNarracaoNaSessao>
