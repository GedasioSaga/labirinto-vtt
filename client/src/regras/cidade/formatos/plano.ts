/** AS PARTES DE UM PLANO: onde fica a água, onde ficam os pedaços da cidade e por onde passam os muros. Nenhuma conhece casa nem mapa. Puro. */
import type { BeiraDaForma } from '../mar/campo'
import type { MargemDaCidade } from '../../../types/mapa/formatoDaCidade'
import { caixaDosPontos, distanciaAoTrecho, type Ponto } from '../contas'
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

/** Risca numa grade `nx` por `ny`, de `passo` casas, os pontos que a linha tem a até `raio` casas. */
function riscarPerto(linha: readonly Ponto[], raio: number, passo: number, nx: number, ny: number): Uint8Array {
  const perto = new Uint8Array(nx * ny)
  for (let k = 1; k < linha.length; k += 1) {
    const [a, b] = [linha[k - 1], linha[k]]
    const [x0, y0, x1, y1] = caixaDosPontos([a, b], raio)
    const [ate, abaixo] = [Math.min(nx - 1, Math.ceil(x1 / passo)), Math.min(ny - 1, Math.ceil(y1 / passo))]
    for (let j = Math.max(0, Math.floor(y0 / passo) - 1); j <= abaixo; j += 1) for (let i = Math.max(0, Math.floor(x0 / passo) - 1); i <= ate; i += 1) {
      if (perto[j * nx + i] === 0 && distanciaAoTrecho((i + 0.5) * passo, (j + 0.5) * passo, a[0], a[1], b[0], b[1]) <= raio) perto[j * nx + i] = 1
    }
  }
  return perto
}

/** Os pontos da mesma grade que ficam dentro da volta: cada lado dela cruza as linhas da grade uma vez só. */
function riscarDentro(p: readonly Ponto[], passo: number, nx: number, ny: number): Uint8Array {
  const vira = new Uint8Array((nx + 1) * ny)
  for (let k = 0, m = p.length - 1; k < p.length; m = k, k += 1) {
    const [[xi, yi], [xj, yj]] = [p[k], p[m]]
    const abaixo = Math.min(ny - 1, Math.ceil(Math.max(yi, yj) / passo))
    for (let j = Math.max(0, Math.floor(Math.min(yi, yj) / passo) - 1); j <= abaixo; j += 1) {
      const y = (j + 0.5) * passo
      if (yi > y === yj > y) continue
      const cruza = ((xj - xi) * (y - yi)) / (yj - yi) + xi
      let i = Math.min(nx, Math.max(0, Math.ceil(cruza / passo) + 1))
      while (i > 0 && (i - 0.5) * passo >= cruza) i -= 1
      vira[j * (nx + 1) + i] ^= 1
    }
  }
  const dentro = new Uint8Array(nx * ny)
  for (let j = 0; j < ny; j += 1) for (let i = nx - 1, impar = 0; i >= 0; i -= 1) {
    impar ^= vira[j * (nx + 1) + i + 1]
    dentro[j * nx + i] = impar
  }
  return dentro
}

/**
 * Os pontos da grade em que a água está a mais de `folga` casas: a mesma resposta do `secoNoPlano`, com cada margem riscada uma vez em vez de
 * medida de cada ponto. É a conta que o cartão repete a cada mudança.
 */
export function secosNaGrade({ base, aguas }: Pick<DesenhoDoFormato, 'base' | 'aguas'>, folga: number, passo: number, nx: number, ny: number): Uint8Array {
  const secos = new Uint8Array(nx * ny).fill(base === 'agua' ? 0 : 1)
  for (const a of aguas) {
    if (a.eixo !== undefined && a.tipo !== 'lago') {
      const perto = riscarPerto(a.eixo, (a.meia ?? 0) + folga, passo, nx, ny)
      for (let q = 0; q < secos.length; q += 1) if (perto[q] === 1) secos[q] = 0
      continue
    }
    const [perto, dentro] = [riscarPerto([...a.p, a.p[0]], folga, passo, nx, ny), riscarDentro(a.p, passo, nx, ny)]
    for (let q = 0; q < secos.length; q += 1) {
      if (a.faz !== 'terra') {
        if (perto[q] === 1 || dentro[q] === 1) secos[q] = 0
      } else if (perto[q] === 0 && dentro[q] === 1) secos[q] = 1
    }
  }
  return secos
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
