import type { BingoHostMessage, FotoDoBingo } from '../net/protocoloDoBingo'
import { vooDaVez } from '../regras/cassino/bingo/ritmo'

/**
 * O BINGO no cliente do jogador: a foto da rodada como o mestre a mandou e o pedido de cartelas que ainda espera resposta, como
 * estado puro dentro de `CassinoDoJogador.bingo`. Os horários são do relógio desta página (`performance.now`). As marcas que ela
 * faz com o dedo são só da tela: o mestre confere o grito pelo que saiu do globo. O que saiu com ela fora a casa marca
 * (`jaMarcadas`), porque a tela prometeu isso quando a conexão caiu.
 */

export interface MesaDoBingo extends FotoDoBingo {
  /** Quando a venda fecha, a próxima bola sai, a conferência acaba ou a rodada nova abre. Ausente = parada, ou o mestre canta. */
  proximaEm?: number
  /** Quando a última bola saiu. */
  bolaEm?: number
}

export interface PedidoDeCartelas {
  rodada: string
  quantas: number
  sorte: number
}

export interface BingoDoJogador {
  /** Ausente = o globo acabou de abrir, ou de voltar. */
  mesa?: MesaDoBingo
  /** Saiu, e o mestre ainda não respondeu. */
  pedido?: PedidoDeCartelas
  /** A venda fechou antes de as cartelas dela chegarem ao mestre. Vale até a rodada seguinte. */
  tarde?: string
  /** Saíram com ela fora: a tela soma estas às marcas dela, uma vez só. Lista nova = ela voltou de novo. */
  jaMarcadas?: BolasDaCasa
}

export interface BolasDaCasa {
  rodada: string
  numeros: readonly number[]
}

/** Tinha cartela na mesa ou a caminho: se a mesa é outra, é preciso dizer. */
export const temCartelaDeBingo = (bingo: BingoDoJogador | undefined): boolean => (bingo?.mesa?.minhas !== undefined && bingo.mesa.fase !== 'fim') || (bingo?.pedido?.quantas ?? 0) > 0

/** O globo abriu, ou voltou de uma queda. Mesa que o mestre reabriu é outra: o que se sabia dela não vale. */
export const bingoNaVolta = (antes: BingoDoJogador | undefined, mesmaSessao: boolean): BingoDoJogador => (antes === undefined || !mesmaSessao ? {} : antes)

export function semPedidoDeCartelas(bingo: BingoDoJogador): BingoDoJogador {
  const { pedido: _pedido, ...resto } = bingo
  return resto
}

/**
 * As bolas que chegaram à frente sem ela ver: a queda da rede, a página recarregada, a volta pelo convite do mestre. Com ela na
 * mesa a foto traz uma bola por vez, ainda voando, e essa é com ela.
 */
function bolasQueElaPerdeu(antes: FotoDoBingo | undefined, mesa: FotoDoBingo, desdeMs = 0): readonly number[] {
  if (mesa.minhas === undefined) return []
  const vistas = antes?.minhas !== undefined && antes.rodada === mesa.rodada ? antes.sairam.length : 0
  const chegaram = desdeMs < vooDaVez(mesa) ? mesa.sairam.length - 1 : mesa.sairam.length
  return mesa.sairam.slice(vistas, Math.max(vistas, chegaram))
}

export function receberBingo(antes: BingoDoJogador = {}, { mesa, faltaMs, desdeMs }: BingoHostMessage, agora: number): BingoDoJogador {
  const { pedido, tarde } = antes
  const tenho = mesa.minhas?.length ?? 0
  const respondido = pedido !== undefined && pedido.quantas === tenho && (tenho === 0 || pedido.sorte === mesa.sorte)
  // O pedido ainda pode ser atendido só enquanto a venda daquela rodada está aberta.
  const fechou = pedido !== undefined && !respondido && (pedido.rodada !== mesa.rodada || mesa.fase !== 'aberta')
  const perdeu = fechou && pedido.quantas > 0 && tenho === 0 ? pedido.rodada : tarde
  const perdidas = bolasQueElaPerdeu(antes.mesa, mesa, desdeMs)
  const jaMarcadas = perdidas.length > 0 ? { rodada: mesa.rodada, numeros: perdidas } : antes.jaMarcadas
  return {
    mesa: { ...mesa, ...(faltaMs === undefined ? {} : { proximaEm: agora + faltaMs }), ...(desdeMs === undefined ? {} : { bolaEm: agora - desdeMs }) },
    ...(pedido === undefined || respondido || fechou ? {} : { pedido }),
    ...(perdeu === undefined || (perdeu !== mesa.rodada && !fechou) ? {} : { tarde: perdeu }),
    ...(jaMarcadas === undefined ? {} : { jaMarcadas }),
  }
}

/** O que a conta dela mostra durante a rodada: nada foi cobrado ainda, mas o que está em jogo já não é dela para gastar. */
export function saldoNaRodada(saldo: number, mesa: Pick<FotoDoBingo, 'fase' | 'meu'> | undefined): number {
  if (mesa?.meu === undefined || mesa.fase === 'fim') return saldo
  const { custo, linha = 0, bingo = 0, relampago = 0 } = mesa.meu
  return saldo - custo + linha + bingo + relampago
}
