/** OS PISOS da capital, ponto a ponto: a praça, o jardim, a água e a areia. `trama` diz onde o desenho de um pedaço continua no outro. */
import { mistura, suave } from '../../../regras/cidade/contas'
import type { Bolha, Cor, TipoDePiso } from '../../../regras/cidade/imperio/tiposDasObras'
import { ruido } from '../../../regras/cidade/mar/curvas'
import { areia, grao, mancha, por, risco, riscos, tinta, vezes, type Folha, type Lugar } from './tintasDoPonto'

export interface PisoPronto {
  readonly f: number
  readonly x: number
  readonly y: number
  readonly a: number
  readonly b: number
  readonly co: number
  readonly si: number
  readonly piso: TipoDePiso
  readonly lados: number
  readonly camada: number
  readonly trama: readonly [number, number]
  readonly bolhas: readonly Bolha[]
  readonly tom: Cor
  readonly detalhe: Cor
  readonly verde: Cor
  readonly chao: Cor
  readonly flor: Cor
  readonly flor2: Cor
  readonly agua: Cor
  readonly pedra: Cor
  readonly areia: Cor
}
export type PintaPiso = (P: Folha, c: PisoPronto, l: Lugar) => void

/** Quanto falta até a beira de verdade do piso inteiro: o pedaço só sabe dos lados dele que são beira. */
const daBeira = (c: PisoPronto, u: number, v: number): number => Math.min(c.lados & 1 ? v + c.b : 99, c.lados & 2 ? c.a - u : 99, c.lados & 4 ? c.b - v : 99, c.lados & 8 ? u + c.a : 99)

export const PISOS: Readonly<Record<TipoDePiso, PintaPiso>> = {
  lajota(P, c, { u, v, x, y, passo }) {
    const [pu, pv] = [u + c.trama[0], v + c.trama[1]]
    tinta(P, c.tom, mancha(x, y))
    if (passo < 0.5) vezes(P, 1 + (grao(Math.floor(pu / 1.5 + 700), Math.floor(pv / 1.5 + 700)) - 0.5) * 0.1)
    vezes(P, 1 - 0.13 * Math.max(riscos(pu, 1.5, 0.05, passo), riscos(pv, 1.5, 0.05, passo)))
  },
  /** Praça nobre: lajes grandes com faixa de outra cor. */
  marmore(P, c, { u, v, x, y, passo }) {
    const [pu, pv] = [u + c.trama[0], v + c.trama[1]]
    tinta(P, c.tom, 1.05 * mancha(x, y))
    if (passo < 0.6) vezes(P, 1 + (grao(Math.floor(pu / 2.5 + 700), Math.floor(pv / 2.5 + 700)) - 0.5) * 0.09)
    vezes(P, 1 - 0.1 * Math.max(riscos(pu, 2.5, 0.05, passo), riscos(pv, 2.5, 0.05, passo)))
    por(P, c.detalhe, 0.3 * Math.max(riscos(pu, 10, 0.24, passo), riscos(pv, 10, 0.24, passo)))
    por(P, c.detalhe, 0.34 * risco(daBeira(c, u, v) - 0.7, 0.24, passo))
  },
  mosaico(P, c, { u, v, x, y, passo }) {
    const [pu, pv] = [u + c.trama[0], v + c.trama[1]]
    tinta(P, c.tom, 1.03 * mancha(x, y))
    const losango = Math.abs(((pu / 2.4) % 1 + 1) % 1 - 0.5) + Math.abs(((pv / 2.4) % 1 + 1) % 1 - 0.5)
    por(P, c.detalhe, passo > 0.9 ? 0.2 : 0.42 * (1 - suave(0.28 - passo * 0.2, 0.28 + passo * 0.2, losango)))
    por(P, c.detalhe, 0.5 * risco(daBeira(c, u, v) - 0.5, 0.2, passo))
  },
  grama(P, c, { u, v, x, y }) {
    tinta(P, c.verde, 1 + ruido(x * 0.9, y * 0.9) * 0.08 + ruido(x * 3.4, y * 3.4) * 0.07)
    vezes(P, 1 - 0.16 * (1 - suave(0.05, 0.4, daBeira(c, u, v))))
  },
  terra(P, _c, { x, y }) {
    tinta(P, [186, 160, 122], 1 + ruido(x * 0.5, y * 0.5) * 0.1 + ruido(x * 2.6, y * 2.6) * 0.06)
  },
  areia(P, c, { x, y }) {
    areia(P, c.areia, x, y)
  },
  /** Água parada com guia de pedra em volta e o fundo mais escuro no meio. */
  agua(P, c, { u, v, borda, x, y }) {
    const d = c.f ? borda : daBeira(c, u, v)
    if (d < 0.55) {
      tinta(P, c.pedra, (1.05 - 0.2 * (1 - suave(0, 0.12, d)) - 0.16 * suave(0.42, 0.55, d)) * mancha(x, y))
      return
    }
    tinta(P, c.agua, 1.06 - 0.16 * suave(0.5, 3, d) + ruido(x * 0.8, y * 1.7) * 0.05)
    por(P, [226, 238, 232], 0.2 * suave(0.25, 0.42, ruido(x * 0.7 + 9, y * 2.2)))
    vezes(P, 1 - 0.24 * (1 - suave(0.55, 1.1, d)))
  },
  /** Lago sem reta nenhuma: a união de `bolhas`, com pedras na margem. */
  lago(P, c, { u, v, x, y }) {
    let d = -99
    for (const [bu, bv, ru, rv] of c.bolhas) d = Math.max(d, (1 - Math.hypot((u - bu) / ru, (v - bv) / rv)) * Math.min(ru, rv))
    d += ruido(x * 0.5, y * 0.5) * 0.5
    if (d < -0.7) {
      P[3] = 0
      return
    }
    if (d < 0.15) {
      const pedra = suave(-0.05, 0.3, ruido(x * 1.5, y * 1.5) + 0.12)
      tinta(P, [mistura(150, 176, pedra), mistura(150, 170, pedra), mistura(112, 156, pedra)], 1 + ruido(x * 2.4, y * 2.4) * 0.16)
      P[3] = suave(-0.7, -0.35, d)
      return
    }
    tinta(P, c.agua, 1.08 - 0.22 * suave(0.2, 4, d) + ruido(x * 0.6, y * 1.3) * 0.05)
    vezes(P, 1 - 0.3 * (1 - suave(0.15, 0.7, d)))
    // Folhas de lótus nas margens rasas.
    if (d < 2.4 && ruido(x * 1.9 + 30, y * 1.9) > 0.3) por(P, [124, 158, 104], 0.75)
  },
  /** Canteiro desenhado: sebe em volta e em cruz, flor nos quatro cantos, um redondo no meio. */
  parterre(P, c, { u, v, borda, x, y, passo }) {
    tinta(P, c.verde, 1.04 + ruido(x * 2.6, y * 2.6) * 0.07)
    const [m, n] = [Math.abs(u), Math.abs(v)]
    const r = Math.hypot(u, v)
    const lado = Math.min(c.a, c.b)
    const caminho = Math.min(m, n, Math.abs(r - lado * 0.36), Math.abs(m - n) * 0.7071 + (r < lado * 0.36 ? 9 : 0))
    por(P, c.chao, 0.9 * risco(caminho, 0.26, passo))
    por(P, c.flor, 0.85 * (1 - suave(lado * 0.16, lado * 0.16 + 0.2 + passo, r)))
    const canto = Math.hypot(m - c.a * 0.62, n - c.b * 0.62)
    por(P, c.flor2, 0.75 * (1 - suave(lado * 0.13, lado * 0.13 + 0.2 + passo, canto)) * (0.7 + 0.3 * grao(Math.floor(x * 5), Math.floor(y * 5))))
    // A sebe tem altura: clara do lado do sol, escura do outro.
    const sebe = risco(borda - 0.4, 0.32, passo)
    por(P, [96, 122, 74], sebe)
    vezes(P, 1 - 0.3 * risco(borda - 0.86, 0.12, passo))
  },
  /** Fileiras de flor e de folha. */
  canteiro(P, c, { u, v, x, y, passo }) {
    tinta(P, c.verde, 1 + ruido(x * 2.6, y * 2.6) * 0.08)
    por(P, c.flor, 0.62 * riscos(v + c.trama[1], 1.5, 0.3, passo) * (0.6 + 0.4 * grao(Math.floor(x * 4), Math.floor(y * 4))))
    vezes(P, 1 - 0.2 * (1 - suave(0.05, 0.4, daBeira(c, u, v))))
  },
  madeira(P, c, { u, v, borda, x, y, passo }) {
    tinta(P, [158, 124, 88], 1 + ruido(x * 1.2, y * 1.2) * 0.1)
    vezes(P, 1 - 0.22 * riscos(c.a > c.b ? u : v, 0.55, 0.06, passo))
    vezes(P, 1 - 0.3 * (1 - suave(0, 0.18, borda)))
  },
}
