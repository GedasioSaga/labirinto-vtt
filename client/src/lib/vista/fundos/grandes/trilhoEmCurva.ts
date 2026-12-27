/**
 * O TRILHO QUE FAZ CURVA: o leito de brita, os dormentes e as duas barras, ao lado de uma linha qualquer (`caminho.ts`). Os trilhos e
 * os dois túneis usam o mesmo. Tudo se conta pela altura na linha: dois pedaços vizinhos põem o dormente no mesmo lugar.
 */
import { alfa, COR, linha, mistura, tons, type Ctx } from '../pincel'
import type { Caminho } from './caminho'
import { PERTO } from './mato'
import { naCaixa, sorte, type Caixa } from './plano'

const { PI, abs, atan, ceil, floor, max, min } = Math

/** Meia bitola: a distância de cada barra ao meio do trilho. */
const MEIA_BITOLA = 1.05
const DORMENTE_DE_PERTO = 0.625
/** De longe, um dormente sim, outro não: todos juntos viram um chiado cinza. */
const DORMENTE_DE_LONGE = 1.25
const PEDRAS_POR_CASA = 3.2

export interface Trilho {
  /** A que distância da linha ele corre: um número, ou conforme a altura (o desvio que sai e volta). */
  readonly d: number | ((s: number) => number)
  readonly de?: number
  readonly ate?: number
  readonly leito: string
  readonly pedras: readonly string[]
  /** Semente dos dormentes: dois trilhos lado a lado não saem iguais. */
  readonly semente: number
}

export const BRITA = ['#8f8a80', '#a8a296', '#bdb6a8', '#787268', '#99917f'] as const

export function pintarTrilho(x: Ctx, res: number, z: Caixa, c: Caminho, t: Trilho): void {
  const perto = res > PERTO
  const em = (s: number): number => (typeof t.d === 'number' ? t.d : t.d(s))
  const longe = typeof t.d === 'number' ? abs(t.d) : 14
  for (const [a, b] of c.trechos(z, longe + 4)) {
    // Presos de duas em duas casas: a curva sai dos mesmos pontos em qualquer pedaço.
    const de = max(t.de ?? -Infinity, floor(a / 2) * 2)
    const ate = min(t.ate ?? Infinity, ceil(b / 2) * 2)
    if (ate - de < 0.5) continue
    const ao = (d: number) => c.paralela(de, ate, (s) => em(s) + d, 1)
    linha(x, ao(0), mistura(t.leito, '#4f4840', 0.3), 4.3, 'butt')
    linha(x, ao(-0.04), t.leito, 3.9, 'butt')
    if (perto) aBrita(x, z, c, t, em, de, ate)
    else for (const d of [-1.62, 1.62]) linha(x, ao(d), alfa(mistura(t.leito, '#4f4840', 0.35), 0.5), 0.5, 'butt')
    osDormentes(x, z, c, t, em, de, ate, perto)
    for (const d of [-MEIA_BITOLA, MEIA_BITOLA]) {
      linha(x, ao(d + 0.07), 'rgba(40,32,30,.32)', 0.24, 'butt')
      linha(x, ao(d), '#5b5552', perto ? 0.2 : 0.26, 'butt')
      linha(x, ao(d - 0.03), '#cfd0c9', perto ? 0.08 : 0.13, 'butt')
    }
  }
}

function aBrita(x: Ctx, z: Caixa, c: Caminho, t: Trilho, em: (s: number) => number, de: number, ate: number): void {
  for (let i = floor(de * PEDRAS_POR_CASA); i < ate * PEDRAS_POR_CASA; i += 1) for (let j = -7; j < 7; j += 1) {
    if (sorte(i, j, t.semente + 1) < 0.2) continue
    const s = (i + sorte(i, j, t.semente + 2)) / PEDRAS_POR_CASA
    const [a, b] = c.aoLado(s, em(s) + ((j + sorte(i, j, t.semente + 3)) / 7) * 2.1)
    if (!naCaixa(a, b, 0.2, z)) continue
    const r = 0.045 + sorte(i, j, t.semente + 4) * 0.055
    x.fillStyle = t.pedras[floor(sorte(i, j, t.semente + 5) * t.pedras.length)] ?? t.leito
    x.beginPath()
    x.ellipse(a, b, r, r * 0.75, sorte(j, i, t.semente) * 3, 0, PI * 2)
    x.fill()
  }
}

function osDormentes(x: Ctx, z: Caixa, c: Caminho, t: Trilho, em: (s: number) => number, de: number, ate: number, perto: boolean): void {
  const passo = perto ? DORMENTE_DE_PERTO : DORMENTE_DE_LONGE
  const larg = perto ? 0.27 : 0.42
  for (let i = ceil(de / passo); i * passo < ate; i += 1) {
    const s = i * passo
    const [a, b] = c.aoLado(s, em(s))
    if (!naCaixa(a, b, 2.4, z)) continue
    const k = sorte(i, 3, t.semente)
    const cor = mistura(COR.lenha, k > 0.5 ? COR.carvalho : '#574437', abs(k - 0.5) * 0.9)
    x.save()
    x.translate(a, b)
    x.rotate(c.em(s).rumo + (typeof t.d === 'number' ? 0 : atan((em(s + 0.5) - em(s - 0.5)))) + (sorte(i, 4, t.semente) - 0.5) * 0.05)
    x.fillStyle = 'rgba(40,32,30,.35)'
    x.fillRect(-larg / 2 + 0.04, -1.56, larg, 3.2)
    x.fillStyle = cor
    x.fillRect(-larg / 2, -1.6, larg, 3.2)
    x.fillStyle = alfa(tons(cor).luz, 0.4)
    x.fillRect(-larg / 2, -1.6, larg * 0.26, 3.2)
    x.restore()
  }
}
