import type { MinigameCassino } from '../../minigames/cassino/tipos'
import { cassinoComConta, contaComSaldo, contaDaFicha, saldoDaConta } from '../../regras/cassino/fichas'
import type { TamanhoDaFesta } from '../../regras/cassino/maquinas'
import type { Token } from '../../types/map'
import type { CassinoDaCena } from '../../types/mapa/cassino'
import type { FestaDoCassino, SaidaDoCassino } from '../cassinoNoHost'
import type { LugarNaRodada } from '../esperaDaRodada'
import type { CassinoMotivoDaRecusa, CassinoVoltarMessage } from '../protocoloDoCassino'
import type { SessaoDoBingo } from './bingoNaSessao'
import type { FichaNoPino } from './fichaNoPino'
import type { SessaoDoKeno } from './kenoNaSessao'
import type { HostScene, HostWorld } from './mundoDaSessao'
import type { SessaoDoPachinko } from './pachinkoNaSessao'
import type { HostResult } from './resultadoDaSessao'

// AS RODADAS DO CASSINO NA SESSÃO: o que o keno e o bingo têm em comum. Todos jogam a mesma rodada, a venda fecha numa hora
// só, e aí cada cartela é conferida outra vez, com o mundo e as fichas de agora.

/** O que a ponte chama: o relógio das rodadas mora nela, e só corre com uma rodada aberta, ou com conta do pachinko por gravar. */
export interface SessaoDasRodadas extends SessaoDoKeno, SessaoDoBingo, SessaoDoPachinko {}

/** O que o cassino faz pelas rodadas: a mesa reaberta, quem vê a festa e quem está aceso no mapa. */
export interface PeloCassino {
  daMesaDeAntes(clientId: string, playerId: string, msg: Pick<CassinoVoltarMessage, 'sessao' | 'vez' | 'pinId' | 'tokenId'>, world: HostWorld): HostResult
  festaParaQuemVe(festa: FestaDoCassino, quemJoga: ReadonlySet<string>, scene: HostScene, world: HostWorld): SaidaDoCassino[]
  verQuemEstaAceso(): Pick<HostResult, 'acesasMudaram'>
}

/** Da menor à maior: a festa do mapa é uma só, do maior prêmio da rodada. */
const TAMANHOS: readonly TamanhoDaFesta[] = ['nada', 'devolveu', 'pequeno', 'bom', 'otimo', 'grande']
export const aMaiorFesta = <T extends { tamanho: TamanhoDaFesta }>(pagas: readonly T[]): T => pagas.reduce((a, b) => (TAMANHOS.indexOf(b.tamanho) > TAMANHOS.indexOf(a.tamanho) ? b : a))

/** A cartela que passou na conferência, com a ficha dela de agora. */
export interface NaRodada<Cartela> {
  cartela: Cartela
  token: Token
  scene: HostScene
  minigame: MinigameCassino
}

interface Conferencia<Cartela> {
  mapId: string
  cartelas: readonly Cartela[]
  noPainel(playerId: string, aberta: LugarNaRodada, world: HostWorld): FichaNoPino<'cassino'> | CassinoMotivoDaRecusa
  /** Por que esta cartela não se paga com estas fichas; `null` = vale. */
  porQueNaoVale(cartela: Cartela, minigame: MinigameCassino, cassino: CassinoDaCena | undefined, token: Token): CassinoMotivoDaRecusa | null
  custo(cartela: Cartela, minigame: MinigameCassino): number
  recusar(playerId: string, motivo: CassinoMotivoDaRecusa): SaidaDoCassino[]
}

/**
 * Cada cartela conferida de novo: a pausa, a batalha, a distância, a aposta e as fichas podem ter mudado desde a compra. Quem
 * chama diz o tipo da `Cartela`: `custo` e `porQueNaoVale` só leem um pedaço dela, e o tipo adivinhado seria esse pedaço.
 */
export function conferirCartelas<Cartela extends LugarNaRodada>({ mapId, cartelas, noPainel, porQueNaoVale, custo, recusar }: Conferencia<Cartela>, world: HostWorld): { jogam: NaRodada<Cartela>[]; recusas: SaidaDoCassino[] } {
  const jogam: NaRodada<Cartela>[] = []
  const recusas: SaidaDoCassino[] = []
  /** Já sem o que cada cartela de cima apostou: duas telas com o mesmo personagem não gastam a mesma ficha. */
  let gasto: CassinoDaCena | undefined
  for (const cartela of cartelas) {
    const achada = noPainel(cartela.playerId, cartela, world)
    const naCena = typeof achada !== 'string' && achada.scene.map.id !== mapId ? 'sumiu' : achada
    const motivo = typeof naCena === 'string' ? naCena : porQueNaoVale(cartela, naCena.minigame, gasto ?? naCena.scene.map.cassino, naCena.token)
    if (motivo !== null || typeof naCena === 'string') {
      recusas.push(...recusar(cartela.playerId, motivo ?? 'indisponivel'))
      continue
    }
    const cassino = gasto ?? naCena.scene.map.cassino
    const conta = contaDaFicha(cassino, naCena.token)
    const custou = custo(cartela, naCena.minigame)
    if (custou > 0) gasto = cassinoComConta(cassino, contaComSaldo(cassino, conta, saldoDaConta(cassino, conta) - custou))
    jogam.push({ cartela, ...naCena })
  }
  return { jogam, recusas }
}
