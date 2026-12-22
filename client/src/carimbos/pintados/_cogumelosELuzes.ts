/**
 * O CHAPÉU visto de cima, a peça dos cogumelos e das luzes da mata (22/12/2026; não é carimbo): um domo baixo, de beira
 * torta, que pende para um lado.
 *
 * Quem pende encurta para o lado em que cai e mostra o alto fora do meio. Tudo o que se pinta no chapéu (o domo, a fibra,
 * a lamela, a pinta) é medido a partir do alto, e não do meio do contorno: é o que separa dois cogumelos de dois botões.
 */
import { hash, type Rgb } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, VOLTA } from './_folha'

/** Uma falha na beira: a rachadura é estreita e a mordida é larga. */
export interface Corte {
  /** Onde, em radianos da volta do chapéu, e a meia largura. */
  readonly onde: number
  readonly meia: number
  /** Quanto entra, em fração do raio. */
  readonly fundo: number
}

export interface Chapeu {
  /** O meio do contorno, em px do motor. */
  readonly x: number
  readonly y: number
  readonly raio: number
  /** Para onde o alto pende, em radianos, e quanto: 0 = de pé, 1 = quase deitado. */
  readonly rumo: number
  readonly pende: number
  /** Quanto a beira foge do círculo, em fração do raio. */
  readonly torto: number
  readonly cortes: readonly Corte[]
  readonly semente: number
}

/** Quanto o chapéu que pende de todo encurta, e quanto o alto dele anda, em frações do raio. */
const ENCURTA = 0.34
const ANDA = 0.46

/**
 * O que `lugar` devolve: [0] a distância do alto (0) à beira (1); [1] e [2] o rumo da beira a que o ponto leva, em cosseno
 * e seno; [3] e [4] o lado de fora nesse ponto.
 */
export const LUGAR = new Float64Array(5)

export interface ChapeuPronto {
  readonly forma: Forma
  readonly raio: number
  readonly semente: number
  /** Onde o ponto cai no chapéu, em `LUGAR`. */
  readonly lugar: (x: number, y: number) => void
  /** O caminho de volta: o ponto a `longe` do alto (0 a 1) no rumo `rumo`. */
  readonly ponto: (longe: number, rumo: number) => Ponto
}

export function aprontarChapeu(c: Chapeu): ChapeuPronto {
  const co = Math.cos(c.rumo)
  const si = Math.sin(c.rumo)
  const a = c.raio * (1 - ENCURTA * c.pende)
  const b = c.raio
  const alto = (ANDA * c.pende * c.raio) / a
  const [f2, f3, f5] = [2, 3, 5].map((k) => hash(c.semente, k, 7001) * VOLTA)
  const beira = (t: number): number => {
    let w = 1 + c.torto * (0.6 * Math.cos(2 * t + f2) + 0.8 * Math.cos(3 * t + f3) + 0.6 * Math.cos(5 * t + f5))
    for (const { onde, meia, fundo } of c.cortes) {
      const q = (t - onde - VOLTA * Math.round((t - onde) / VOLTA)) / meia
      if (q > -2.5 && q < 2.5) w -= fundo * Math.exp(-q * q)
    }
    return w
  }
  const maior = c.raio * (1 + 2 * c.torto)
  const C = alto * alto - 1
  return {
    raio: c.raio,
    semente: c.semente,
    forma: {
      b: [c.x - maior, c.y - maior, c.x + maior, c.y + maior],
      d(x, y) {
        const dx = x - c.x
        const dy = y - c.y
        const u = (dx * co + dy * si) / a
        const v = (-dx * si + dy * co) / b
        const r = Math.sqrt(u * u + v * v)
        return r < 1e-6 ? -a : Math.sqrt(dx * dx + dy * dy) * (1 - beira(Math.atan2(v, u)) / r)
      },
    },
    lugar(x, y) {
      const dx = x - c.x
      const dy = y - c.y
      const u = (dx * co + dy * si) / a
      const v = (-dx * si + dy * co) / b
      const w = beira(Math.atan2(v, u))
      const mu = u / w - alto
      const mv = v / w
      const A = mu * mu + mv * mv
      const B = alto * mu
      // O raio que sai do alto e passa pelo ponto encontra a beira a 1/longe de distância.
      const longe = A < 1e-9 ? 1e-5 : A / (Math.sqrt(B * B - A * C) - B)
      LUGAR[0] = longe
      LUGAR[1] = alto + mu / longe
      LUGAR[2] = mv / longe
      const l = Math.sqrt(mu * mu * a * a + mv * mv * b * b) || 1
      LUGAR[3] = (mu * a * co - mv * b * si) / l
      LUGAR[4] = (mu * a * si + mv * b * co) / l
    },
    ponto(longe, rumo) {
      const lx = Math.cos(rumo - c.rumo) / a
      const ly = Math.sin(rumo - c.rumo) / b
      const l = Math.hypot(lx, ly)
      const mu = lx / l
      const mv = ly / l
      const B = alto * mu
      const t = (Math.sqrt(B * B - C) - B) * longe
      const u = alto + t * mu
      const v = t * mv
      const w = beira(Math.atan2(v, u))
      return [c.x + (u * a * co - v * b * si) * w, c.y + (u * a * si + v * b * co) * w]
    },
  }
}

/** Quantas fibras cabem na volta do chapéu, por px de raio: perto de 1,5 px cada uma na beira, o menor traço que se vê. */
const FIBRAS_POR_RAIO = 0.36

/** A fibra em que o último `lugar` caiu, de -0,5 a 0,5: risca do alto à beira, cada uma de uma largura. */
export function fibraDoChapeu(p: ChapeuPronto): number {
  const volta = FIBRAS_POR_RAIO * p.raio + 0.9 * LUGAR[0]
  return ruido(LUGAR[1] * volta + p.semente * 7.31, LUGAR[2] * volta + p.semente * 3.17)
}

/** Quanto o último `lugar` olha para o lado contrário ao da luz: de 0 (de frente para ela) a 1. */
export function naSombra(): number {
  return 0.5 - 0.5 * (LUGAR[3] * LUZ_X + LUGAR[4] * LUZ_Y)
}

/** Põe em `s` a cor da escada no degrau `k`, misturada entre os dois vizinhos; sem criar nada, porque roda por pixel. */
export function pintarDaEscada(escada: readonly Rgb[], k: number, s: Float32Array): void {
  const preso = k < 0 ? 0 : k > escada.length - 1 ? escada.length - 1 : k
  const i = Math.min(escada.length - 2, Math.floor(preso))
  const t = preso - i
  for (let c = 0; c < 3; c += 1) s[c] = escada[i][c] + (escada[i + 1][c] - escada[i][c]) * t
}

/** O degrau pintado: o tom fica no patamar e só passa ao seguinte num trecho curto, como duas pinceladas que se encostam. */
export function emDegraus(tom: number, macio: number): number {
  const andar = Math.floor(tom)
  const resto = (tom - andar - 0.5 + macio) / (2 * macio)
  const t = resto < 0 ? 0 : resto > 1 ? 1 : resto
  return andar + t * t * (3 - 2 * t)
}

/** De 0 a 1 entre `a` e `b`, sem quina. */
export function rampa(a: number, b: number, x: number): number {
  const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a)
  return t * t * (3 - 2 * t)
}
