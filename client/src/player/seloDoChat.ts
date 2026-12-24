import { useEffect, useMemo, useState } from 'react'
import type { ChatChannel } from '../lib/chat'
import type { ChatLog } from './conexao/chatECorreio'
import type { SussurroNoFio } from '../net/protocoloDoSussurro'

/**
 * O SELO DO CHAT NUMA TELA QUE O COBRE (24/12/2026): a janela larga da partida tapa a aba Chat, e a fala do mestre
 * chegava sem sinal. Conta as falas dos outros, por id, que chegaram depois de a tela abrir ou da última leitura: a
 * volta da queda recebe a mesma história, com os mesmos ids, e não acende tudo de novo.
 *
 * Cada canal tem a leitura dele: o selo abre o canal da fala mais nova, e só o que está à vista conta como lido. Antes
 * o selo abria na Cena e apagava o Global sem ninguém ter lido.
 */

/** Os canais da conversa e o Sussurro, que é uma lista à parte. */
export type CanalDaConversa = ChatChannel | 'sussurro'

export interface ConversaNaPartida {
  log: ChatLog
  sussurros: readonly SussurroNoFio[]
  /** O canal à vista agora, com o painel aberto na aba Chat; `null` = a conversa não está na tela. */
  naTela: CanalDaConversa | null
  /** Abre o painel na aba Chat, neste canal; `null` = onde ela estava. */
  aoAbrir: (canal: CanalDaConversa | null) => void
}

/** O pedido de abrir a conversa, feito de fora do painel: cada `vez` nova vale uma vez. */
export interface PedidoDeChat {
  vez: number
  /** `null` = no canal em que ela estava. */
  canal: CanalDaConversa | null
}

interface FalaDoOutro {
  id: string
  at: number
  canal: CanalDaConversa
}

function falasDosOutros(conversa: ConversaNaPartida | undefined, eu: string): FalaDoOutro[] {
  if (conversa === undefined) return []
  const doCanal = (canal: ChatChannel): FalaDoOutro[] =>
    conversa.log[canal].filter((fala) => fala.fromMaster === true || fala.from !== eu).map(({ id, at }) => ({ id, at, canal }))
  return [...doCanal('cena'), ...doCanal('global'), ...conversa.sussurros.filter((linha) => linha.meu !== true).map(({ id, at }) => ({ id, at, canal: 'sussurro' as const }))]
}

/** Quantas falas novas e o canal da mais nova. `aVista` = o canal que ela está lendo agora: o que há nele fica lido. */
export function useFalasNovas(conversa: ConversaNaPartida | undefined, eu: string, aVista: CanalDaConversa | null): { novas: number; canal: CanalDaConversa | null } {
  const falas = useMemo(() => falasDosOutros(conversa, eu), [conversa, eu])
  const [lidas, setLidas] = useState<ReadonlySet<string>>(() => new Set(falas.map((fala) => fala.id)))
  const novas = falas.filter((fala) => fala.canal !== aVista && !lidas.has(fala.id))
  useEffect(() => {
    if (aVista === null) return
    const agora = falas.filter((fala) => fala.canal === aVista)
    setLidas((antes) => (agora.every((fala) => antes.has(fala.id)) ? antes : new Set([...antes, ...agora.map((fala) => fala.id)])))
  }, [aVista, falas])
  const ultima = novas.reduce<FalaDoOutro | null>((maior, fala) => (maior === null || fala.at >= maior.at ? fala : maior), null)
  return { novas: novas.length, canal: ultima?.canal ?? null }
}
