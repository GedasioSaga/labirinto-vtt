/**
 * A DATA do calendário no lado do mestre (22/12/2026, item 44; par com `protocoloDaCampanha.ts`). Pura: recebe a agenda e quem
 * está em jogo, e devolve as mensagens.
 *
 * O que sai é LISTA BRANCA e já em texto: a data, a estação, a fase das luas e, só com a chave dela ligada, a hora. Nunca os
 * eventos, o apito, o dia corrido, o nascer e o pôr nem o resto do calendário.
 */
import { minutoDoMomento, type AgendaDaCampanha } from '../../lib/agendaDaCampanha'
import { estacaoDoDia, textoDaData, textoDaHora } from '../../regras/calendario/data'
import { faseDaLua } from '../../regras/calendario/luas'
import type { Outbound } from '../sessao/tiposDosPedidos'
import type { DataNoFio } from './protocoloDaCampanha'

/** A data como a mesa a lê. `null` = sem calendário, ou o mestre não a mostra. */
export function dataParaAMesa(agenda: AgendaDaCampanha | undefined): DataNoFio | null {
  const calendario = agenda?.calendario
  if (agenda === undefined || calendario?.dataParaTodos !== true) return null
  const { dia } = agenda.agora
  return {
    texto: textoDaData(calendario, dia),
    estacao: estacaoDoDia(calendario, dia)?.nome ?? null,
    hora: calendario.horaParaTodos === true ? textoDaHora(minutoDoMomento(agenda.agora)) : null,
    luas: calendario.luas.map((lua) => ({ nome: lua.nome, fase: faseDaLua(lua, dia).nome, cor: lua.cor })),
  }
}

export interface DataNoHost {
  /** As mensagens deste instante: a quem entrou agora, ou a todos quando a data mudou. Vazio = ninguém precisa de nada. */
  mensagens(data: DataNoFio | null, emJogo: readonly string[]): Outbound[]
  /** Sala fechada: a próxima manda tudo de novo. */
  esquecer(): void
}

export function criarDataNoHost(): DataNoHost {
  /** Por conexão: a última data mandada. Quem nunca recebeu não está aqui, e não recebe o "não mostra mais". */
  const enviadas = new Map<string, string>()

  return {
    mensagens(data, emJogo) {
      const chave = JSON.stringify(data)
      const saida: Outbound[] = []
      for (const clientId of emJogo) {
        if (data === null ? !enviadas.has(clientId) : enviadas.get(clientId) === chave) continue
        saida.push({ clientId, msg: { type: 'campanha.data', data } })
        if (data === null) enviadas.delete(clientId)
        else enviadas.set(clientId, chave)
      }
      // Quem caiu recomeça do zero quando voltar.
      for (const clientId of [...enviadas.keys()]) if (!emJogo.includes(clientId)) enviadas.delete(clientId)
      return saida
    },
    esquecer: () => enviadas.clear(),
  }
}
