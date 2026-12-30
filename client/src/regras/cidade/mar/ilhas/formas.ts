/**
 * AS FORMAS DE ILHA (P46): a beira em cada rumo, a água de dentro (lagoa, baía) e por onde passa a rua principal. A natural é a
 * que o arquipélago sempre teve; as outras medem a beira pelo rumo verdadeiro, senão a ponte erraria a ilha comprida. Pura.
 */
import type { FormaDaIlha } from '../../../../types/mapa/cidadeDoMar'
import { comprimento, entre, sorte, type Ponto } from '../../contas'
import type { FormaDoMar } from '../campo'

export const VOLTA = Math.PI * 2
/** Largura de terra que a rua da ilha em anel precisa dos dois lados para ter casas, com a areia. */
const FAIXA_COM_CASAS = 21
/** Daqui para cima cabem casas dos dois lados da rua do anel. */
const FAIXA_LARGA = 23

/** Quanto um rumo está longe do outro, de 0 a meia volta. */
export const afasta = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))

/** A terra em anel (meia-lua, atol): a rua dá a volta nela. */
export interface AnelDaIlha {
  /** O rumo do lado cheio, de costas para a água de dentro. */
  readonly cheio: number
  /** Quanto se anda do lado cheio para cada lado até a terra ficar estreita. */
  readonly abre: number
  /** O ponto da beira de dentro neste rumo. */
  readonly dentro: (a: number, folga?: number) => Ponto
  /** A largura da terra neste rumo. */
  readonly terra: (a: number) => number
}

export interface Ilha {
  /** 0 = a principal. */
  readonly k: number
  readonly x: number
  readonly y: number
  readonly r: number
  readonly forma: FormaDaIlha
  /** O rumo da ponta, da baía ou do canal. */
  readonly giro: number
  /** O tamanho que o plano pediu para ela. */
  readonly tamanho: number
  readonly beira: (a: number, f?: number, folga?: number) => Ponto
  readonly contorno: (n: number, f?: number, folga?: number) => Ponto[]
  readonly largo: (a: number) => number
  /** O rumo de onde a ponte sai, para quem quer ir para o rumo `a`. */
  readonly porta: (a: number) => number
  readonly meio: (a: number) => Ponto
  readonly aguas: readonly FormaDoMar[]
  /** A rua que corre a ilha comprida ou em anel. */
  readonly espinha: readonly Ponto[] | null
  readonly miolo: Ponto
  readonly anel: AnelDaIlha | null
}

/** Uma ilha natural: centro, raios e a beira em cada direção, com ondas que não se repetem. */
export function fazerIlha(semente: number, k: number, x: number, y: number, rx: number, ry: number, tamanho = Math.min(rx, ry)): Ilha {
  const q = (v: number): number => sorte(semente, 31, k, v)
  const beira = (a: number, f = 1, folga = 0): Ponto => {
    const onda = 1 + (q(1) - 0.5) * 0.3 * Math.sin(2 * a + q(2) * VOLTA) + (q(3) - 0.5) * 0.24 * Math.sin(3 * a + q(4) * VOLTA) + (q(5) - 0.5) * 0.16 * Math.sin(5 * a + q(6) * VOLTA)
    return [x + Math.cos(a) * (rx * onda * f + folga), y + Math.sin(a) * (ry * onda * f + folga)]
  }
  const r = Math.min(rx, ry)
  return { k, x, y, r, forma: 'natural', giro: 0, tamanho, beira, contorno: (n, f, folga) => Array.from({ length: n }, (_, i) => beira((i / n) * VOLTA, f, folga)), largo: () => r, porta: (a) => a, meio: () => [x, y], aguas: [], espinha: null, miolo: [x, y], anel: null }
}

type Sorteio = (v: number) => number

/** A beira de cada forma, em casas do centro, no rumo `t` contado do giro da ilha. */
interface Desenho {
  readonly fora: (t: number) => number
  /** A beira da água do meio. */
  readonly dentro?: (t: number) => number
  /** Meio comprimento da ilha comprida. */
  readonly comprida?: number
  readonly baia?: { readonly c: number; readonly raio: number }
  readonly canal?: number
}

const DESENHOS: Readonly<Record<Exclude<FormaDaIlha, 'natural'>, (r: number, q: Sorteio) => Desenho>> = {
  redonda: (r, q) => ({ fora: (t) => r * (1 + 0.035 * Math.sin(3 * t + q(1) * VOLTA) + 0.02 * Math.sin(5 * t + q(2) * VOLTA)) }),
  comprida: (r, q) => {
    const [a, b] = [r * (1.5 + q(1) * 0.14), r * (0.66 + q(2) * 0.08)]
    return { comprida: a, fora: (t) => ((a * b) / Math.sqrt((b * Math.cos(t)) ** 2 + (a * Math.sin(t)) ** 2)) * (1 + 0.05 * Math.sin(3 * t + q(3) * VOLTA) + 0.03 * Math.sin(5 * t + q(4) * VOLTA)) }
  },
  recortada: (r, q) => {
    const n = 4 + Math.floor(q(1) * 3)
    const baias = Array.from({ length: n }, (_, k) => ({ rumo: ((k + 0.25 + q(10 + k) * 0.5) / n) * VOLTA, funda: 0.2 + q(20 + k) * 0.2, larga: 0.17 + q(30 + k) * 0.13 }))
    return { fora: (t) => r * 1.13 * (1 + 0.07 * Math.sin(2 * t + q(2) * VOLTA)) * (1 - Math.max(...baias.map(({ rumo, funda, larga }) => funda * Math.exp(-((afasta(t, rumo) / larga) ** 2))))) }
  },
  lua: (r, q) => {
    const R = r * 1.14
    const [c, raio] = [R * 0.52, R * 0.63]
    return { dentro: (t) => c * Math.cos(t) + Math.sqrt(raio * raio - (c * Math.sin(t)) ** 2), baia: { c, raio }, fora: (t) => R * (1 + 0.03 * Math.sin(3 * t + q(1) * VOLTA) + 0.02 * Math.sin(5 * t + q(2) * VOLTA)) }
  },
  atol: (r, q) => {
    const R = r * 1.16
    const lagoa = R * entre(1 - FAIXA_COM_CASAS / R, 0.3, 0.6)
    const volta = (t: number): number => 1 + 0.05 * Math.sin(2 * t + q(1) * VOLTA) + 0.03 * Math.sin(3 * t + q(2) * VOLTA)
    return { dentro: (t) => lagoa * volta(t), canal: Math.max(2.2, r * 0.07), fora: (t) => R * volta(t) }
  },
}

export interface PedidoDeIlha {
  readonly forma: FormaDaIlha
  readonly semente: number
  readonly k: number
  readonly x: number
  readonly y: number
  readonly rx: number
  readonly ry: number
  readonly giro?: number
  readonly tamanho: number
}

/** Uma ilha de qualquer forma, com a mesma boca da natural. */
export function ilhaDaForma({ forma, semente, k, x, y, rx, ry, giro = sorte(semente, 39, k, 0) * VOLTA, tamanho }: PedidoDeIlha): Ilha {
  if (forma === 'natural') return fazerIlha(semente, k, x, y, rx, ry, tamanho)
  const q: Sorteio = (v) => sorte(semente, 39, k, v)
  const r = (rx + ry) / 2
  const { fora, dentro, comprida, baia, canal } = DESENHOS[forma](r, q)
  const em = (a: number, d: number): Ponto => [x + Math.cos(a) * d, y + Math.sin(a) * d]
  const beira = (a: number, f = 1, folga = 0): Ponto => em(a, fora(a - giro) * f + folga)
  const contorno = (n: number, f?: number, folga?: number): Ponto[] => {
    const pontos = Math.max(n, dentro !== undefined || forma === 'recortada' ? 34 : 22)
    return Array.from({ length: pontos }, (_, i) => beira((i / pontos) * VOLTA, f, folga))
  }
  const comum = { k, x, y, r, forma, giro, tamanho, beira, contorno, largo: (a: number): number => fora(a - giro) }
  if (dentro === undefined) {
    const espinha = comprida === undefined ? null : [-0.74, -0.38, 0, 0.38, 0.74].map((f, i): Ponto => {
      const [u, v] = em(giro, comprida * f)
      const torce = (q(40 + i) - 0.5) * r * 0.16
      return [u - Math.sin(giro) * torce, v + Math.cos(giro) * torce]
    })
    return { ...comum, porta: (a) => a, meio: () => [x, y], aguas: [], espinha, miolo: [x, y], anel: null }
  }

  const terra = (a: number): number => fora(a - giro) - Math.max(0, dentro(a - giro))
  // Na ilha em anel, até onde a terra é larga o bastante a partir do lado cheio, que fica de costas para a água.
  const menor = canal !== undefined ? 0 : Math.min(9, terra(giro + Math.PI) * 0.45)
  const livre = canal !== undefined ? Math.PI - Math.asin(Math.min(0.9, (canal + 5) / (r * 0.85))) : Math.PI
  let abre = 0
  while (abre < livre && terra(giro + Math.PI + abre) > menor && terra(giro + Math.PI - abre) > menor) abre += 0.05
  const cheio = giro + Math.PI
  // Em terra estreita a rua corre junto da água de dentro: sobra uma fila de casas do lado de fora.
  const meio = (a: number): Ponto => em(a, dentro(a - giro) + terra(a) * (terra(a) < FAIXA_LARGA ? 0.27 : 0.5))
  const aguas: FormaDoMar[] = []
  if (baia !== undefined) {
    const [cx, cy] = em(giro, baia.c)
    aguas.push({ faz: 'agua', beira: 'praia', p: Array.from({ length: 22 }, (_, i): Ponto => [cx + Math.cos((i / 22) * VOLTA) * baia.raio, cy + Math.sin((i / 22) * VOLTA) * baia.raio]) })
  }
  if (canal !== undefined) {
    aguas.push({ faz: 'agua', beira: 'praia', p: Array.from({ length: 20 }, (_, i) => em((i / 20) * VOLTA, dentro((i / 20) * VOLTA - giro))) })
    aguas.push({ faz: 'agua', beira: 'praia', raio: canal, p: [em(giro, dentro(0) * 0.6), em(giro, (dentro(0) + fora(0)) / 2), em(giro, fora(0) + canal)] })
  }
  const n = Math.max(4, Math.round((2 * abre * r) / 9))
  const espinha = Array.from({ length: n + 1 }, (_, i) => meio(cheio - abre * 0.93 + (2 * abre * 0.93 * i) / n))
  return {
    ...comum,
    porta: (a) => (afasta(a, cheio) <= abre ? a : cheio + Math.sign(Math.sin(a - cheio) || 1) * abre),
    meio, aguas, espinha, miolo: meio(cheio),
    anel: { cheio, abre, dentro: (a, folga = 0) => em(a, dentro(a - giro) + folga), terra },
  }
}

/** O ponto mais longe do centro: por ele se sabe se outra ilha está perto o bastante para medir de verdade. */
export const alcanceDaIlha = (ilha: Ilha): number => Math.max(...ilha.contorno(24, 1).map(([x, y]) => comprimento(x - ilha.x, y - ilha.y)))
