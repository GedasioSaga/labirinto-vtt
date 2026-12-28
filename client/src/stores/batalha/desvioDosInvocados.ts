import { reacaoDosInvocados } from '../../lib/arena/reacaoDoBoneco'
import type { PedidoDeReacao } from '../../lib/batalha/combate'
import type { AutorDaAcao } from '../../lib/batalha/turnos'
import { porCausaDoJogador } from './causaDaLinha'
import type { BatalhaState } from './tipos'

/**
 * O DESVIO SOZINHO DO INVOCADO NO MAPA (laboratório de mecânicas §3.2, "Reação"; L2 parte 2): a peça com "desvia
 * sozinho, d20 + N" = o host rola na hora, como o boneco da Arena. A decisão é uma só (`reacaoDosInvocados`, em
 * `lib/arena/reacaoDoBoneco.ts`: rolar o d20 + N, depois escolher a melhor defesa com os selos dele); a Arena a roda no
 * relógio do boneco (`stores/arenaStore.ts`) e o mapa, aqui, na loja da mesa de verdade (`stores/batalhaStore.ts`).
 *
 * Um passo por cena de cada vez, depois do mesmo atraso do boneco (o mestre vê a caixa do golpe antes do d20). O pedido
 * relido na hora: o mestre pode ter respondido a caixa REAÇÃO à mão na espera. Recusado = a caixa fica com o mestre,
 * sem nova tentativa sozinha para aquele passo.
 */

/** O tempo entre o golpe e o d20 do invocado: o mesmo do boneco da Arena (`ATRASO_DO_BONECO_MS`). */
export const ATRASO_DO_DESVIO_MS = 600

/** O que a loja precisa ter: o estado com as cenas, o `reagir` e o `subscribe` do zustand. */
interface LojaQueDesvia {
  getState: () => Pick<BatalhaState, 'cenas' | 'reagir'>
  subscribe: (ouvinte: (estado: Pick<BatalhaState, 'cenas'>) => void) => () => void
}

function chaveDoPasso(pedido: PedidoDeReacao): string {
  return `${pedido.golpeId}|${pedido.tokenId}|${pedido.tipo}`
}

/** Liga o desvio sozinho na loja; devolve o desligar (para o teste e para quem troca de loja). */
export function ligarDesvioDosInvocados(loja: LojaQueDesvia, autor: AutorDaAcao, atrasoMs: number = ATRASO_DO_DESVIO_MS): () => void {
  const agendados = new Map<string, ReturnType<typeof setTimeout>>()
  const recusados = new Set<string>()

  const pedidoDa = (estado: Pick<BatalhaState, 'cenas'>, sceneKey: string): PedidoDeReacao | null => {
    const cena = estado.cenas[sceneKey]
    if (cena === undefined || (cena.turnos.invocados ?? []).length === 0) return null
    const pedido = reacaoDosInvocados(cena.turnos)
    return pedido === null || recusados.has(chaveDoPasso(pedido)) ? null : pedido
  }

  const darOPasso = (sceneKey: string): void => {
    agendados.delete(sceneKey)
    const pedido = pedidoDa(loja.getState(), sceneKey)
    if (pedido === null) return
    const reagir = () => loja.getState().reagir(sceneKey, autor, pedido)
    // Quem bateu foi um jogador: o que a defesa escreve é da jogada dele, e não um gesto do mestre.
    const golpe = loja.getState().cenas[sceneKey]?.turnos.golpes?.find((candidato) => candidato.id === pedido.golpeId)
    if (!(golpe?.autor.tipo === 'jogador' ? porCausaDoJogador(reagir) : reagir())) recusados.add(chaveDoPasso(pedido))
  }

  const olhar = (estado: Pick<BatalhaState, 'cenas'>): void => {
    for (const sceneKey of Object.keys(estado.cenas)) {
      if (agendados.has(sceneKey) || pedidoDa(estado, sceneKey) === null) continue
      agendados.set(sceneKey, setTimeout(() => darOPasso(sceneKey), atrasoMs))
    }
  }

  const parar = loja.subscribe(olhar)
  return () => {
    parar()
    for (const relogio of agendados.values()) clearTimeout(relogio)
    agendados.clear()
  }
}
