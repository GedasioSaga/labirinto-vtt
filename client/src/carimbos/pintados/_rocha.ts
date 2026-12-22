/**
 * A ROCHA vista de cima, a peça de toda pedra solta pintada (não é carimbo): um sólido de PLANOS, o tampo e uma encosta
 * por lado. Em cada ponto manda o plano mais baixo, então as facetas, as quinas e a silhueta saem da mesma conta e
 * nunca desencontram. O tom de cada faceta é o do lado para onde ela olha: clara virada para a luz, escura contra.
 *
 * As quinas são gastas (dois planos se misturam perto do encontro) e tremem com o ruído, e a beira de fora tem lascas:
 * pedra, não peça de máquina.
 */
import { misturar, type Rgb } from '../../texturas/ruido'
import type { Forma } from '../../texturas/meioTermo/moveis/formas'
import { ruido, texturaDaClasse, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y } from './_folha'

/** Um lado da rocha: para onde ele olha (radianos), a que distância do meio fica a beira (px) e quanto ele cai. */
export interface LadoDaRocha {
  readonly rumo: number
  readonly beira: number
  /** Px de altura por px de chão: 0,8 = encosta larga, 2,5 = quase a prumo. */
  readonly queda: number
}

export interface Rocha {
  readonly x: number
  readonly y: number
  readonly lados: readonly LadoDaRocha[]
  /** A altura do tampo em px do desenho: com a queda, diz quanto da encosta aparece. */
  readonly alto: number
  /** Para onde o tampo pende, por px (0 = de nível). */
  readonly pende: readonly [number, number]
  /** Lascas: planos que cortam a quina entre o tampo e um lado. */
  readonly lascas: readonly LadoDaRocha[]
  /** Quanto o canto de fora é arredondado (px); ausente = o da pedra média. */
  readonly canto?: number
  /** Quanto a beira de fora treme (px); ausente = lisa, para o grão miúdo. */
  readonly beiraGasta?: number
}

/** Os três tons da pedra: o da sombra, o do meio e o do tampo na luz. */
export type TonsDaRocha = readonly [Rgb, Rgb, Rgb]

const CANTO = 2.2

/** A silhueta: a intersecção dos lados, com o canto gasto e a beira tremida. */
export function formaDaRocha(r: Rocha): Forma {
  const n = r.lados.length
  const cx = Float64Array.from(r.lados, (l) => Math.cos(l.rumo))
  const cy = Float64Array.from(r.lados, (l) => Math.sin(l.rumo))
  const beira = Float64Array.from(r.lados, (l) => l.beira)
  const canto = r.canto ?? CANTO
  const treme = r.beiraGasta ?? 0
  let longe = 0
  for (const l of r.lados) longe = Math.max(longe, l.beira)
  // O vértice passa da beira dos lados: a caixa sai do encontro dos lados vizinhos.
  let x0 = 0
  let y0 = 0
  let x1 = 0
  let y1 = 0
  const ordem = [...r.lados].sort((a, b) => a.rumo - b.rumo)
  for (let i = 0; i < n; i += 1) {
    const a = ordem[i]
    const b = ordem[(i + 1) % n]
    const det = Math.sin(b.rumo - a.rumo)
    if (Math.abs(det) < 1e-6) continue
    const vx = (a.beira * Math.sin(b.rumo) - b.beira * Math.sin(a.rumo)) / det
    const vy = (b.beira * Math.cos(a.rumo) - a.beira * Math.cos(b.rumo)) / det
    const preso = Math.min(1, (longe * 1.5) / (Math.hypot(vx, vy) || 1))
    x0 = Math.min(x0, vx * preso)
    y0 = Math.min(y0, vy * preso)
    x1 = Math.max(x1, vx * preso)
    y1 = Math.max(y1, vy * preso)
  }
  return {
    b: [r.x + x0, r.y + y0, r.x + x1, r.y + y1],
    d(x, y) {
      const px = x - r.x
      const py = y - r.y
      let maior = -Infinity
      let segundo = -Infinity
      for (let i = 0; i < n; i += 1) {
        const d = px * cx[i] + py * cy[i] - beira[i]
        if (d > maior) {
          segundo = maior
          maior = d
        } else if (d > segundo) segundo = d
      }
      // O canto: perto do encontro de dois lados a distância cresce e a quina some.
      const h = canto - (maior - segundo)
      const gasto = h > 0 ? maior + (h * h) / (4 * canto) : maior
      // A beira só perde pedra, nunca ganha: a caixa da forma continua valendo.
      return treme === 0 ? gasto : gasto + treme * (0.5 + ruido(x * 0.13 + beira[0], y * 0.13) * 0.7 + ruido(x * 0.4, y * 0.4 + beira[0]) * 0.3)
    },
  }
}

/** A luz dos móveis (`motor.ts`), para o tom de um plano inclinado. */
const LUZ_ALTA = 0.62
const LUZ_NO_CHAO = 0.784
/** Quanto a inclinação muda o tom, e o tom do tampo de nível (de -1, sombra, a 1, luz). */
const FORCA_DO_TOM = 1.65
const TOM_DO_TAMPO = 0.55
/** Meia largura da quina gasta, em px de altura. */
const QUINA = 1.7
const FIO_DE_LUZ = 0.13
/** Quanto do grão e do pontilhado da pedra dos móveis fica: a pedra pequena com o grão inteiro vira farelo. */
const GRAO = 0.6
const PONTILHADO = 0.4

interface Plano {
  readonly c: number
  readonly gx: number
  readonly gy: number
  readonly tom: number
}

function plano(c: number, gx: number, gy: number): Plano {
  const paraALuz = -(gx * LUZ_X + gy * LUZ_Y) * LUZ_NO_CHAO
  const luz = (paraALuz + LUZ_ALTA) / Math.sqrt(gx * gx + gy * gy + 1)
  return { c, gx, gy, tom: Math.max(-1, Math.min(1, (luz - LUZ_ALTA) * FORCA_DO_TOM + TOM_DO_TAMPO)) }
}

function planoDoLado(l: LadoDaRocha): Plano {
  return plano(l.beira * l.queda, -Math.cos(l.rumo) * l.queda, -Math.sin(l.rumo) * l.queda)
}

/** As facetas, a quina gasta com o fio de luz e, por cima, o grão da pedra dos móveis. */
export function texturaDaRocha(r: Rocha, tons: TonsDaRocha): Textura {
  const tampo = plano(r.alto, r.pende[0], r.pende[1])
  const planos = [tampo, ...r.lados.map(planoDoLado), ...r.lascas.map(planoDoLado)]
  const grao = texturaDaClasse('pedra')
  return (u, v, x, y, p, s, escala) => {
    const px = x - r.x + ruido(x * 0.1 + p.su, y * 0.1 + p.sv) * 3 + ruido(x * 0.31, y * 0.31 + p.su) * 1.1
    const py = y - r.y + ruido(x * 0.1 + 50 + p.sv, y * 0.1 + p.su) * 3 + ruido(x * 0.31 + 20, y * 0.31 + p.sv) * 1.1
    let menor = Infinity
    let segundo = Infinity
    let a = tampo
    let b = tampo
    for (const q of planos) {
      const z = q.c + q.gx * px + q.gy * py
      if (z < menor) {
        segundo = menor
        b = a
        menor = z
        a = q
      } else if (z < segundo) {
        segundo = z
        b = q
      }
    }
    const perto = Math.max(0, 1 - (segundo - menor) / QUINA)
    // Cada faceta tem um nada de mancha: chapada demais ela lê como papel.
    const mancha = ruido(x * 0.07 + p.sv, y * 0.07 + p.su) * 0.28
    const tom = Math.max(-1, Math.min(1, a.tom + (b.tom - a.tom) * 0.5 * perto + mancha))
    if (grao !== null) grao(u, v, x, y, p, s, escala)
    s[3] *= GRAO
    s[6] *= PONTILHADO
    const cor = tom >= 0 ? misturar(tons[1], tons[2], tom) : misturar(tons[1], tons[0], -tom)
    s[0] = cor[0]
    s[1] = cor[1]
    s[2] = cor[2]
    // O fio de luz corre na quina que olha para cima à esquerda; na de sombra a quina afunda um nada.
    const daLuz = Math.max(a.tom, b.tom)
    if (perto > 0 && a !== b) s[3] += perto * perto * (daLuz > TOM_DO_TAMPO + 0.12 ? FIO_DE_LUZ : -0.035)
  }
}
