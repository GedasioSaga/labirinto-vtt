import type { KenoHostMessage, MinhaCartela, MinhaNoSorteio } from '../net/protocoloDoKeno'
import { DURACAO_DO_SORTEIO_MS } from '../regras/cassino/keno/ritmo'

/**
 * O KENO no cliente do jogador: a rodada aberta, a cartela dela que o mestre tem e o último sorteio, como estado puro dentro de
 * `CassinoDoJogador.keno`. Os horários são do relógio desta página (`performance.now`), e não do mestre.
 */

export interface MesaDoKeno {
  rodada: string
  naMesa: number
  prontos: number
  /** Quando a rodada fecha. Ausente = ninguém confirmou ainda. */
  fechaEm?: number
  /** A cartela dela que já está na mesa. */
  minha?: MinhaCartela
}

export interface SorteioDoKeno {
  rodada: string
  /** Quantos sorteios esta tela já recebeu: um número novo por rodada, para a festa. */
  vez: number
  bolas: readonly number[]
  dourada: number
  comecouEm: number
  /** Já tinha acabado quando chegou: as bolas aparecem na bandeja, sem cair. */
  parado: boolean
  minha?: MinhaNoSorteio
}

export type PedidoDoKeno = ({ tipo: 'apostar' } & MinhaCartela) | { tipo: 'tirar' }

export interface KenoDoJogador {
  /** `false` = a peça acabou de voltar, e as fichas dela podem já trazer um sorteio que a tela ainda não tem. */
  emDia: boolean
  mesa?: MesaDoKeno
  sorteio?: SorteioDoKeno
  /** Saiu, e o mestre ainda não respondeu. */
  pedido?: PedidoDoKeno & { rodada: string }
  /** A rodada que fechou antes de a cartela dela chegar ao mestre. Vale até o sorteio seguinte. */
  tarde?: string
}

/** Tinha cartela na mesa ou a caminho: se a mesa é outra, é preciso dizer. */
export const temCartela = (keno: KenoDoJogador | undefined): boolean => keno !== undefined && (keno.mesa?.minha !== undefined || keno.pedido?.tipo === 'apostar')

/** O painel abriu, ou voltou de uma queda. Mesa que o mestre reabriu é outra: o que se sabia dela não vale. */
export const kenoNaVolta = (antes: KenoDoJogador | undefined, mesmaSessao: boolean): KenoDoJogador => (antes === undefined || !mesmaSessao ? { emDia: false } : { ...antes, emDia: false })

export function semPedido(keno: KenoDoJogador): KenoDoJogador {
  const { pedido: _pedido, ...resto } = keno
  return resto
}

const mesmaCartela = (a: MinhaCartela, b: MinhaCartela): boolean => a.valor === b.valor && a.numeros.length === b.numeros.length && a.numeros.every((numero) => b.numeros.includes(numero))

export function receberKeno(atual: KenoDoJogador | undefined, msg: KenoHostMessage, agora: number): KenoDoJogador {
  const antes = atual ?? { emDia: true }
  const { pedido } = antes
  if (msg.type === 'keno.sorteio') {
    const { rodada, bolas, dourada, passaramMs, minha } = msg
    const mesmo = antes.sorteio?.rodada === rodada ? antes.sorteio : undefined
    const { mesa, tarde, ...semMesa } = pedido?.rodada === rodada ? semPedido(antes) : antes
    const chegouTarde = tarde === rodada || (pedido?.rodada === rodada && pedido.tipo === 'apostar' && minha === undefined)
    return {
      ...semMesa,
      // Esta rodada fechou: até o mestre abrir a outra não há mesa.
      ...(mesa === undefined || mesa.rodada === rodada ? {} : { mesa }),
      emDia: true,
      // A mesma rodada outra vez (a volta de uma queda): as bolas seguem de onde estavam.
      sorteio: mesmo ?? { rodada, vez: (antes.sorteio?.vez ?? 0) + 1, bolas, dourada, comecouEm: agora - passaramMs, parado: passaramMs >= DURACAO_DO_SORTEIO_MS, ...(minha === undefined ? {} : { minha }) },
      ...(chegouTarde ? { tarde: rodada } : {}),
    }
  }
  const { rodada, naMesa, prontos, faltaMs, minha } = msg
  const deOutra = pedido !== undefined && pedido.rodada !== rodada
  const respondido = pedido !== undefined && !deOutra && (pedido.tipo === 'tirar' ? minha === undefined : minha !== undefined && mesmaCartela(pedido, minha))
  return {
    ...(deOutra || respondido ? semPedido(antes) : antes),
    emDia: true,
    mesa: { rodada, naMesa, prontos, ...(faltaMs === undefined ? {} : { fechaEm: agora + faltaMs }), ...(minha === undefined ? {} : { minha }) },
    ...(deOutra && pedido.tipo === 'apostar' ? { tarde: pedido.rodada } : {}),
  }
}
