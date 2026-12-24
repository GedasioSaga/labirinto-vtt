import { useEffect, useMemo, useState } from 'react'
import type { ChatLog } from './conexao/chatECorreio'
import type { SussurroNoFio } from '../net/protocoloDoSussurro'

/**
 * O SELO DO CHAT NUMA TELA QUE O COBRE (24/12/2026): a janela larga da partida tapa a aba Chat, e a fala do mestre
 * chegava sem sinal. Conta as falas dos outros, por id, que chegaram depois de a tela abrir ou da última leitura: a
 * volta da queda recebe a mesma história, com os mesmos ids, e não acende tudo de novo.
 */
export interface ConversaNaPartida {
  log: ChatLog
  sussurros: readonly SussurroNoFio[]
  /** A aba Chat está escolhida, com o painel aberto. */
  naTela: boolean
  /** Abre o painel na aba Chat. */
  aoAbrir: () => void
}

function falasDosOutros(conversa: ConversaNaPartida | undefined, eu: string): string[] {
  if (conversa === undefined) return []
  const doChat = [...conversa.log.cena, ...conversa.log.global].filter((fala) => fala.fromMaster === true || fala.from !== eu)
  return [...doChat, ...conversa.sussurros.filter((linha) => linha.meu !== true)].map((linha) => linha.id)
}

/** Quantas falas novas. `lendo`: a conversa está à vista agora, e tudo o que há nela fica lido. */
export function useFalasNovas(conversa: ConversaNaPartida | undefined, eu: string, lendo: boolean): number {
  const falas = useMemo(() => falasDosOutros(conversa, eu), [conversa, eu])
  const [lidas, setLidas] = useState<ReadonlySet<string>>(() => new Set(falas))
  const novas = falas.filter((id) => !lidas.has(id))
  useEffect(() => {
    if (lendo) setLidas((antes) => (falas.every((id) => antes.has(id)) ? antes : new Set([...antes, ...falas])))
  }, [lendo, falas])
  return lendo ? 0 : novas.length
}
