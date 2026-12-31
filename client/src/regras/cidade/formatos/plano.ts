/** AS PARTES DE UM PLANO: onde fica a água, onde ficam os pedaços da cidade e por onde passam os muros. Nenhuma conhece casa nem mapa. Puro. */
import type { BeiraDaForma } from '../mar/campo'
import type { MargemDaCidade } from '../../../types/mapa/formatoDaCidade'
import type { Ponto } from '../contas'
import { dentroDaVolta, distanciaAte, type Conta } from './contorno'
import type { Sorteio } from './sorteio'
import type { Onda, Tracado } from './tracados'

export interface AguaDoPlano {
  readonly tipo: 'rio' | 'canal' | 'miolo' | 'lago' | 'abismo' | 'ilha' | 'terra' | 'ilhota'
  /** Ausente = água. */
  readonly faz?: 'terra'
  readonly p: readonly Ponto[]
  readonly beira: BeiraDaForma
  /** A linha do meio do rio, e a metade da largura dele. */
  readonly eixo?: readonly Ponto[]
  readonly meia?: number
  readonly reta?: true
}

/** Um pedaço da cidade. */
export interface NucleoDoPlano {
  /** Quanto um ponto está dentro dele. */
  readonly f: Conta
  readonly traca: Tracado
  readonly praca: Ponto | null
  readonly pracaMenor?: true
  /** As casas do centro velho são apertadas e miúdas. */
  readonly velho?: true
  readonly semMuro?: boolean
  /** Na margem da fortaleza quem atravessa são só as pontes dela. */
  readonly margem?: true
  /** De que ponta saem os píeres em raio. */
  readonly pieres?: { readonly c: Ponto; readonly r: number; readonly rumo: number }
  /** Quanto o ponto está dentro do muro, quando o muro é de mais de um pedaço. */
  readonly muro?: Conta
  /** A divisa com o vizinho de dentro do mesmo muro, e quanto a rua dela recua. */
  readonly divisa?: Conta
  readonly recuo?: number
  readonly onda?: Onda
}

export interface AvenidaDoPlano {
  readonly p: readonly Ponto[]
  readonly largura?: number
  readonly ponte?: 'torres'
}

/** O que cada formato diz de si. */
export interface DesenhoDoFormato {
  /** `agua` = o mar em volta. Ausente = terra. */
  readonly base?: 'agua'
  readonly aguas: AguaDoPlano[]
  readonly nucleos: readonly NucleoDoPlano[]
  /** `degrau` = o de fora é o 1. */
  readonly muros: readonly { readonly f: Conta; readonly degrau?: number }[]
  readonly avenidas?: readonly AvenidaDoPlano[]
  readonly vilas?: readonly { readonly x: number; readonly y: number; readonly r: number; readonly rumo: number }[]
  readonly rumoDoCastelo?: number
  readonly divisas?: readonly (readonly Ponto[])[]
}

export interface PlanoDoFormato extends DesenhoDoFormato {
  readonly L: number
  readonly A: number
  readonly escala: number
  readonly raio: number
  /** O raio do chão do castelo ou do palácio; 0 = não há. */
  readonly castelo: number
  readonly quadra: number
}

export const beiraDaMargem = (margem: MargemDaCidade): BeiraDaForma => (margem === 'pedra' ? 'falesia' : margem === 'cais' ? 'cais' : 'praia')

/** A metade da largura do rio, que respira ao longo dele. */
export const respira = (meia: number, q: Sorteio, k0: number) => (s: number): number => meia * (1 + 0.13 * Math.sin(s / 37 + q(k0) * Math.PI * 2) + 0.07 * Math.sin(s / 14 + q(k0 + 1) * Math.PI * 2))

const contas = new WeakMap<AguaDoPlano, Conta>()
/** Quanto o ponto está dentro desta água, ou desta terra. O rio se mede pela linha do meio. */
function dentroDaAgua(a: AguaDoPlano): Conta {
  let conta = contas.get(a)
  if (conta === undefined) {
    const { eixo, meia = 0 } = a
    if (eixo !== undefined && a.tipo !== 'lago') {
      const ate = distanciaAte(eixo)
      conta = (x, y) => meia - ate(x, y)
    } else conta = dentroDaVolta(a.p)
    contas.set(a, conta)
  }
  return conta
}

/** Quanto falta deste ponto até a água do plano, sem malha (negativo dentro dela). */
export function secoNoPlano({ base, aguas }: Pick<DesenhoDoFormato, 'base' | 'aguas'>, x: number, y: number): number {
  let d = base === 'agua' ? -999 : 999
  for (const a of aguas) {
    const s = dentroDaAgua(a)(x, y)
    d = a.faz === 'terra' ? Math.max(d, s) : Math.min(d, -s)
  }
  return d
}
