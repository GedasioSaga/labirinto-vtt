/**
 * AS FAÍSCAS E OS RAIOS DA TEMPESTADE DE FERRO (P57): de cada instante do relógio do Ambiente saem as mesmas, no mestre e na jogadora.
 * No máximo dois raios por segundo, curtos, de uma ponta de ferro a outra. Nunca um clarão de tela inteira. Pura.
 */
import { sorte, type Ponto } from '../contas'

export interface FrenteDaTempestade {
  readonly rumo: Ponto
  /** Onde a frente está e o comprimento da nuvem atrás dela, medidos no rumo do vento, em casas. */
  readonly frente: number
  readonly faixa: number
}

export interface Faisca {
  readonly x: number
  readonly y: number
  /** De 0 a 1. */
  readonly forca: number
}

export interface Raio {
  readonly pontos: readonly Ponto[]
  readonly forca: number
}

/** Casas por segundo, da mais lenta à mais rápida. */
const ANDA = [3, 20] as const // literal: os dois extremos da régua
/** Onde a frente está quando ela começa, do começo ao fim do mapa. */
const NASCE_EM = 0.6
/** Quanto a nuvem cobre do mapa, e a folga de céu limpo entre uma passada e a outra. */
const [COBRE, FOLGA] = [0.62, 40]
const [CADA_RAIO_S, DURA_O_RAIO_S] = [0.55, 0.2]
const [MAIS_CURTO, MAIS_LONGO] = [2.5, 20]
const MAIS_FAISCAS = 160
const DENTRO_DELA = 0.35

const entre = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v))

/** Onde a tempestade está no instante `t` (segundos). Ela começa no meio do mapa: quem a liga já a vê. */
export function frenteDaTempestade(t: number, velocidade: number, rumo: Ponto, largura: number, altura: number): FrenteDaTempestade {
  const cantos = [0, largura * rumo[0], altura * rumo[1], largura * rumo[0] + altura * rumo[1]]
  const [w0, w1] = [Math.min(...cantos), Math.max(...cantos)]
  const faixa = (w1 - w0) * COBRE
  const volta = w1 - w0 + faixa + FOLGA * 2
  const andou = t * (ANDA[0] + (ANDA[1] - ANDA[0]) * velocidade)
  return { rumo, faixa, frente: w0 - FOLGA + ((andou + FOLGA + (w1 - w0) * NASCE_EM) % volta) }
}

/** Quanto de poeira há num ponto, de 0 a 1. */
export function poeiraNoPonto({ rumo, frente, faixa }: FrenteDaTempestade, x: number, y: number): number {
  const d = frente - (x * rumo[0] + y * rumo[1])
  return entre(d / 26, 0, 1) * entre((faixa - d) / 50, 0, 1)
}

/** As pontas à vista e dentro da nuvem. `vista` = [x0, y0, x1, y1], em casas. */
export function pontasNaNuvem(pontas: Float32Array, onde: FrenteDaTempestade, [x0, y0, x1, y1]: readonly [number, number, number, number]): readonly Ponto[] {
  const dentro: Ponto[] = []
  for (let i = 0; i < pontas.length; i += 2) {
    const [x, y] = [pontas[i], pontas[i + 1]]
    if (x > x0 && y > y0 && x < x1 && y < y1 && poeiraNoPonto(onde, x, y) > DENTRO_DELA) dentro.push([x, y])
  }
  return dentro
}

/** Cada ponta tem a sua hora de estalar. */
export function faiscasNoInstante(t: number, faiscas: number, dentro: readonly Ponto[]): readonly Faisca[] {
  const salta = Math.max(1, Math.ceil(dentro.length / MAIS_FAISCAS))
  const acesas: Faisca[] = []
  for (let i = 0; i < dentro.length; i += salta) {
    const [x, y] = dentro[i]
    const [a, b] = [Math.round(x * 8), Math.round(y * 8)]
    const vez = t * 2.2 + sorte(741, a, b) * 9
    const k = Math.floor(vez)
    if (sorte(742, a, b, k) <= faiscas * 0.3) acesas.push({ x, y, forca: Math.sin((vez - k) * Math.PI) })
  }
  return acesas
}

/** O raio deste instante, ou nenhum. Um por vez: a cada 0,55 s sorteia-se se cai, e de onde. */
export function raioNoInstante(t: number, faiscas: number, dentro: readonly Ponto[]): Raio | null {
  const k = Math.floor(t / CADA_RAIO_S)
  const idade = (t - k * CADA_RAIO_S) / DURA_O_RAIO_S
  if (idade >= 1 || dentro.length < 2 || sorte(751, k) >= faiscas * 1.3) return null
  const de = dentro[Math.floor(sorte(752, k) * dentro.length)]
  // Até a vizinha mais perto o raio era um risquinho: ele procura a ponta que está à distância sorteada.
  const quero = 6 + (MAIS_LONGO - 6) * sorte(753, k)
  let ate: Ponto | null = null
  let longe = 0
  for (const p of dentro) {
    const d = Math.hypot(p[0] - de[0], p[1] - de[1])
    if (d <= MAIS_CURTO || d >= MAIS_LONGO || (ate !== null && Math.abs(d - quero) >= Math.abs(longe - quero))) continue
    ate = p
    longe = d
  }
  if (ate === null) return null
  const [bx, by] = ate
  // Dois desenhos por raio: ele treme uma vez antes de sumir.
  const vez = idade < 0.45 ? 0 : 1
  const pontos = Array.from({ length: 8 }, (_, i): Ponto => {
    const s = i / 7
    const torto = Math.sin(s * Math.PI) * longe * 0.4
    return [de[0] + (bx - de[0]) * s + (sorte(754, k, vez, i) - 0.5) * torto, de[1] + (by - de[1]) * s + (sorte(755, k, vez, i) - 0.5) * torto]
  })
  return { pontos, forca: 1 - idade * idade }
}
