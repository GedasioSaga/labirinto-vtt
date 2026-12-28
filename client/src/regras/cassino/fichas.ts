/**
 * AS FICHAS DO CASSINO: quanto cada um tem, comprar e trocar no balcão, a pilha nova e o que muda no mapa do mestre.
 *
 * NADA SE CRIA NEM SOME: toda mudança sai daqui com o valor NOVO inteiro da conta e da bolsa, e o mestre grava os dois numa
 * mudança só (`ItemChange`, `lib/items.ts`), em cada passo do desfazer. Por isso o Ctrl+Z do mestre não devolve ficha gasta
 * nem apaga ficha ganha, e gravar a mesma mudança duas vezes dá no mesmo.
 */
import type { MapData, Token } from '../../types/map'
import type { CassinoDaCena, ContaDoCassino, FestaGuardada, ModoDasFichas } from '../../types/mapa/cassino'
import { MOEDAS_MAX } from '../../lib/troca'
import { limitarNaFaixa, type Faixa } from '../faixa'

/** Com quantas fichas de mentira cada um começa. */
export const COMECA: Faixa = { minimo: 10, maximo: 10_000, padrao: 100 }
/** Fichas por moeda. */
export const COTACAO: Faixa = { minimo: 1, maximo: 1_000, padrao: 10 }
/** Quem tem menos que esta parte do começo pode pegar outra pilha. */
const QUASE_NADA = 0.1

export function modoDasFichas(cassino: CassinoDaCena | undefined): ModoDasFichas {
  return cassino?.modo ?? 'mentira'
}

export function comecaCom(cassino: CassinoDaCena | undefined): number {
  return cassino?.comeca ?? COMECA.padrao
}

export function cotacaoDe(cassino: CassinoDaCena | undefined): number {
  return cassino?.cotacao ?? COTACAO.padrao
}

/** A conta desta ficha do mapa; quem nunca jogou ganha uma em branco. O personagem ligado depois acha a que era só da ficha. */
export function contaDaFicha(cassino: CassinoDaCena | undefined, ficha: Pick<Token, 'id' | 'characterId' | 'name'>): ContaDoCassino {
  const contas = cassino?.contas ?? []
  const achada = contas.find(({ de }) => de === ficha.characterId) ?? contas.find(({ de }) => de === ficha.id)
  return achada === undefined ? { de: ficha.characterId ?? ficha.id, nome: ficha.name } : { ...achada, nome: ficha.name }
}

export function saldoDaConta(cassino: CassinoDaCena | undefined, conta: ContaDoCassino): number {
  return modoDasFichas(cassino) === 'moedas' ? (conta.compradas ?? 0) : (conta.mentira ?? comecaCom(cassino))
}

export function contaComSaldo(cassino: CassinoDaCena | undefined, conta: ContaDoCassino, saldo: number): ContaDoCassino {
  return modoDasFichas(cassino) === 'moedas' ? { ...conta, compradas: saldo } : { ...conta, mentira: saldo }
}

/** Uma ficha são cinco quintos: o preço de uma bola do pachinko é a aposta, em quintos. */
export const QUINTOS_DA_FICHA = 5

/** As fichas dela em quintos, com a sobra do pachinko. */
export function quintosDaConta(cassino: CassinoDaCena | undefined, conta: ContaDoCassino): number {
  return saldoDaConta(cassino, conta) * QUINTOS_DA_FICHA + (conta.pachinko?.[modoDasFichas(cassino)]?.quintos ?? 0)
}

/** A conta com o que o pachinko deixou: fichas inteiras no saldo, a sobra e a festa que não acabou à parte. */
export function contaComPachinko(cassino: CassinoDaCena | undefined, conta: ContaDoCassino, quintos: number, festa: FestaGuardada | null): ContaDoCassino {
  const modo = modoDasFichas(cassino)
  const sobra = quintos % QUINTOS_DA_FICHA
  const { pachinko: antes, ...resto } = contaComSaldo(cassino, conta, (quintos - sobra) / QUINTOS_DA_FICHA)
  const { [modo]: _deste, ...doOutro } = antes ?? {}
  const pachinko = { ...doOutro, ...(sobra === 0 && festa === null ? {} : { [modo]: { ...(sobra === 0 ? {} : { quintos: sobra }), ...(festa === null ? {} : { festa }) } }) }
  return Object.keys(pachinko).length === 0 ? resto : { ...resto, pachinko }
}

/** De mentira e quase sem nada: o balcão dá outra pilha, e o mestre vê quantas já foram. */
export function podePegarPilha(cassino: CassinoDaCena | undefined, conta: ContaDoCassino): boolean {
  return modoDasFichas(cassino) === 'mentira' && saldoDaConta(cassino, conta) < comecaCom(cassino) * QUASE_NADA
}

export function contaComPilhaNova(cassino: CassinoDaCena | undefined, conta: ContaDoCassino): ContaDoCassino {
  return { ...conta, mentira: saldoDaConta(cassino, conta) + comecaCom(cassino), pilhas: (conta.pilhas ?? 0) + 1 }
}

/** O que muda no balcão: a conta e a bolsa novas, juntas. `null` = não dá, e nada muda. */
export interface TrocaNoBalcao {
  conta: ContaDoCassino
  moedas: number
}

export function comprarFichas(cassino: CassinoDaCena | undefined, conta: ContaDoCassino, bolsa: number, moedas: number): TrocaNoBalcao | null {
  if (modoDasFichas(cassino) !== 'moedas' || !Number.isSafeInteger(moedas) || moedas < 1 || moedas > bolsa) return null
  return { conta: contaComSaldo(cassino, conta, saldoDaConta(cassino, conta) + moedas * cotacaoDe(cassino)), moedas: bolsa - moedas }
}

/** Quantas moedas inteiras as fichas dela dão. O que não fecha uma moeda continua em fichas. */
export function moedasPelasFichas(cassino: CassinoDaCena | undefined, conta: ContaDoCassino): number {
  return modoDasFichas(cassino) === 'moedas' ? Math.floor(saldoDaConta(cassino, conta) / cotacaoDe(cassino)) : 0
}

export function venderFichas(cassino: CassinoDaCena | undefined, conta: ContaDoCassino, bolsa: number, moedas: number): TrocaNoBalcao | null {
  if (!Number.isSafeInteger(moedas) || moedas < 1 || moedas > moedasPelasFichas(cassino, conta) || bolsa + moedas > MOEDAS_MAX) return null
  return { conta: contaComSaldo(cassino, conta, saldoDaConta(cassino, conta) - moedas * cotacaoDe(cassino)), moedas: bolsa + moedas }
}

/** O que muda no cassino da cena, com valores inteiros e não diferenças. */
export interface MudancaDoCassino {
  /** Uma por pessoa: a rodada do keno muda várias de uma vez. */
  contas?: readonly ContaDoCassino[]
  pote?: number
  /** Só na puxada e no sorteio do keno: o que a tela de cada uma ainda vai mostrar. Não vai ao mapa. */
  noAr?: readonly PuxadaNoAr[]
}

/**
 * A PUXADA QUE AINDA RODA NA TELA DELA. O mapa já tem o prêmio (nada se perde se a mesa fechar no meio), mas o que o mestre LÊ
 * espera os rolos pararem (`stores/cassinoDoMestreStore.ts`): sem isto ele sabia do prêmio grande antes de quem puxou.
 */
export interface PuxadaNoAr {
  /** De quem é a conta (`ContaDoCassino.de`), e em que modo a puxada foi paga. */
  de: string
  modo: ModoDasFichas
  premio: number
  poteAntes: number
  /** Em quanto tempo a tela dela mostra tudo. */
  ms: number
  /** O item do Acervo que entrou na mochila com esta puxada: em que ficha, em que vaga, e quantos. */
  item?: { tokenId: string; vagaId: string; quantos: number }
}

/** A mochila como o mestre já a pode ler: sem o prêmio que os rolos dela ainda não mostraram. */
export function mochilaSemOPremioNoAr<Vaga extends { id: string; tokenId: string; quantidade?: number }>(mochila: Vaga[], noAr: readonly PuxadaNoAr[]): Vaga[] {
  const premios = noAr.flatMap(({ item }) => (item === undefined ? [] : [item]))
  if (premios.length === 0) return mochila
  return mochila.flatMap((vaga) => {
    const chegando = premios.reduce((soma, { tokenId, vagaId, quantos }) => (tokenId === vaga.tokenId && vagaId === vaga.id ? soma + quantos : soma), 0)
    if (chegando === 0) return [vaga]
    const antes = (vaga.quantidade ?? 1) - chegando
    return antes < 1 ? [] : [{ ...vaga, quantidade: antes }]
  })
}

/** O que ainda não se pode ler no saldo desta conta. */
export const premioNoAr = (de: string, modo: ModoDasFichas, noAr: readonly PuxadaNoAr[]): number =>
  noAr.reduce((soma, puxada) => (puxada.de === de && puxada.modo === modo ? soma + puxada.premio : soma), 0)

/** O cassino com esta conta no lugar da que ela tinha. */
export function cassinoComConta(cassino: CassinoDaCena | undefined, conta: ContaDoCassino): CassinoDaCena {
  const contas = cassino?.contas ?? []
  return { ...cassino, contas: contas.some(({ de }) => de === conta.de) ? contas.map((uma) => (uma.de === conta.de ? conta : uma)) : [...contas, conta] }
}

export function mapaComCassino(map: MapData, { contas = [], pote }: MudancaDoCassino): MapData {
  const antes: CassinoDaCena = { ...map.cassino, ...(pote === undefined ? {} : { pote }) }
  return { ...map, cassino: contas.reduce<CassinoDaCena>((cassino, conta) => cassinoComConta(cassino, conta), antes) }
}

/** O que o mestre escolhe no painel: o modo, com quanto se começa e a cotação. O padrão não se grava. */
export function mapaComAjustesDoCassino(map: MapData, ajustes: { modo?: ModoDasFichas; comeca?: number; cotacao?: number }): MapData {
  const { modo, comeca, cotacao, ...resto } = map.cassino ?? {}
  const novoModo = ajustes.modo ?? modo ?? 'mentira'
  const novoComeco = limitarNaFaixa(ajustes.comeca ?? comeca ?? COMECA.padrao, COMECA)
  const novaCotacao = limitarNaFaixa(ajustes.cotacao ?? cotacao ?? COTACAO.padrao, COTACAO)
  const cassino: CassinoDaCena = {
    ...(novoModo === 'moedas' ? { modo: novoModo } : {}),
    ...(novoComeco === COMECA.padrao ? {} : { comeca: novoComeco }),
    ...(novaCotacao === COTACAO.padrao ? {} : { cotacao: novaCotacao }),
    ...resto,
  }
  if (JSON.stringify(cassino) === JSON.stringify(map.cassino ?? {})) return map
  const { cassino: _antes, ...semCassino } = map
  return Object.keys(cassino).length === 0 ? semCassino : { ...map, cassino }
}
