/**
 * O QUE O MESTRE ESCOLHE NO BINGO, e o que vale quando ele não escolheu. O padrão não se grava: mapa sem o campo é o bingo de
 * fábrica, valendo fichas, com 24 cartelas na sala e a máquina cantando.
 */
import { CASTIGO, CASTIGO_MAX, type RitmoDoBingo } from './ritmo'

/** Quantas cartelas os robôs completam. Sem robô nenhum só de graça: com fichas o prêmio sai do que a sala paga. */
export const SALAS_DO_BINGO = [0, 12, 24, 36] as const
export type SalaDoBingo = (typeof SALAS_DO_BINGO)[number]
const SALA_DE_FABRICA = 24

/** No arquivo do mapa (`MinigameCassino.bingo`). Tudo ausente = o bingo de fábrica. */
export interface OpcoesDoBingo {
  /** Sem ficha e sem item: a festa da vila. */
  deGraca?: true
  sala?: Exclude<SalaDoBingo, 24>
  /** Quem canta a bola é o mestre, no botão. */
  cantador?: 'mestre'
  ritmo?: Exclude<RitmoDoBingo, 'normal'>
  /** Cada um vê quantas faltam para os outros. */
  mostraFaltas?: true
  /** Quantas bolas quem gritou à toa fica sem poder gritar. */
  castigo?: number
}

/** As opções já resolvidas: o que o jogo lê. */
export interface EscolhasDoBingo {
  deGraca: boolean
  sala: SalaDoBingo
  mestreCanta: boolean
  ritmo: RitmoDoBingo
  mostraFaltas: boolean
  castigo: number
}

export function escolhasDoBingo({ deGraca, sala, cantador, ritmo, mostraFaltas, castigo }: OpcoesDoBingo = {}): EscolhasDoBingo {
  return {
    deGraca: deGraca === true,
    sala: sala === undefined || (sala === 0 && deGraca !== true) ? SALA_DE_FABRICA : sala,
    mestreCanta: cantador === 'mestre',
    ritmo: ritmo ?? 'normal',
    mostraFaltas: mostraFaltas === true,
    castigo: castigo ?? CASTIGO,
  }
}

/** O caminho de volta: só o que foge do padrão. `undefined` = nada foge, e o campo sai do mapa. */
export function opcoesDasEscolhas({ deGraca, sala, mestreCanta, ritmo, mostraFaltas, castigo }: EscolhasDoBingo): OpcoesDoBingo | undefined {
  const opcoes: OpcoesDoBingo = {
    ...(deGraca ? { deGraca: true as const } : {}),
    ...(sala === SALA_DE_FABRICA || (sala === 0 && !deGraca) ? {} : { sala }),
    ...(mestreCanta ? { cantador: 'mestre' as const } : {}),
    ...(ritmo === 'normal' ? {} : { ritmo }),
    ...(mostraFaltas ? { mostraFaltas: true as const } : {}),
    ...(castigo === CASTIGO ? {} : { castigo }),
  }
  return Object.keys(opcoes).length === 0 ? undefined : opcoes
}

/** Do arquivo do mapa: o que vier torto volta ao de fábrica. */
export function lerOpcoesDoBingo(valor: unknown): OpcoesDoBingo | undefined {
  if (typeof valor !== 'object' || valor === null) return undefined
  const campo = (nome: keyof OpcoesDoBingo): unknown => Reflect.get(valor, nome)
  const castigo = campo('castigo')
  const ritmo = campo('ritmo')
  return opcoesDasEscolhas({
    deGraca: campo('deGraca') === true,
    sala: SALAS_DO_BINGO.find((sala) => sala === campo('sala')) ?? SALA_DE_FABRICA,
    mestreCanta: campo('cantador') === 'mestre',
    ritmo: ritmo === 'calmo' || ritmo === 'rapido' ? ritmo : 'normal',
    mostraFaltas: campo('mostraFaltas') === true,
    castigo: typeof castigo === 'number' && Number.isInteger(castigo) && castigo >= 0 && castigo <= CASTIGO_MAX ? castigo : CASTIGO,
  })
}
