/**
 * O RALO DO FEIXE DE CANOS (14/12/2026): o buraco retangular no chão por onde os canos descem. Uma moldura de ferro com a
 * borda chanfrada para dentro, o escuro embaixo e o que sobrou da grade: duas barras, do lado em que nenhum cano passa.
 */
import { caixa, menos, type Forma } from '../formas'
import { ruido, type MaterialDaPeca } from '../motor'
import { LUZ, type Olhar, type PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, mistura, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import type { Rgb } from '../../../ruido'

/** O ralo na tela: o meio do buraco, a meia largura e a meia altura da abertura, e o rumo em que os canos chegam (px). */
export interface LugarDoRalo {
  readonly x: number
  readonly y: number
  readonly meiaX: number
  readonly meiaY: number
  readonly ux: number
  readonly uy: number
  readonly k: number
}

/** Largura da moldura e do chanfro dela, e quanto ela passa do chão (px do protótipo). */
export const LARGURA_DA_MOLDURA = 6.2
const CHANFRO = 3.4
export const ALTURA_DA_MOLDURA = 1.6
/** Até onde a parede do buraco ainda pega alguma luz. */
const FUNDO_DA_LUZ = 13
const ESCURO_DO_RALO: Rgb = [0x41, 0x3a, 0x46]
/** As duas barras que sobraram da grade: a que distância da moldura do fim, e a meia largura delas. */
const BARRAS = [4.4, 10.4] as const
const MEIA_BARRA = 1.3

/** O que se vê de dentro do buraco: na 3/4, a moldura da frente, que passa do chão, esconde a beira de cá. */
export function aberturaDoRalo(l: LugarDoRalo, olhar: Olhar): Forma {
  return caixa(l.x - l.meiaX, l.y - l.meiaY, l.x + l.meiaX, l.y + l.meiaY - olhar * ALTURA_DA_MOLDURA * l.k, 1.2 * l.k)
}

/** O escuro do buraco; na 3/4 vê-se a parede de trás dele descer. */
function buraco(l: LugarDoRalo, olhar: Olhar, tons: TonsDoMetal, mat: MaterialDaPeca, semente: number): PecaNaVista {
  const topo = l.y - l.meiaY
  return {
    forma: aberturaDoRalo(l, olhar),
    mat,
    o: {
      bisel: 0,
      contorno: 0,
      metal: 0,
      semente,
      textura: (_u, _v, X, Y, peca, s) => {
        const funda = olhar === 1 ? (Y - topo) / l.k : FUNDO_DA_LUZ
        const molhada = ruido(X * 0.2 + peca.su, Y * 0.06) * 0.3
        const claro = olhar * (1 - degrau(0, FUNDO_DA_LUZ, funda)) * (0.75 + molhada)
        const cor = mistura(ESCURO_DO_RALO, tons.sombra, claro)
        s[0] = cor[0]
        s[1] = cor[1]
        s[2] = cor[2]
      },
    },
  }
}

/** As barras que sobraram da grade, de um lado ao outro do buraco, no fim dele. */
function barras(l: LugarDoRalo, tons: TonsDoMetal, mat: MaterialDaPeca, semente: number): PecaNaVista[] {
  const meia = MEIA_BARRA * l.k
  return BARRAS.map((longe, i): PecaNaVista => {
    const [x, y] = [l.x + l.ux * (l.meiaX - longe * l.k), l.y + l.uy * (l.meiaY - longe * l.k)]
    const [dx, dy] = l.ux === 0 ? [l.meiaX, meia] : [meia, l.meiaY]
    return {
      forma: caixa(x - dx, y - dy, x + dx, y + dy, 0),
      mat,
      o: {
        bisel: 0,
        contorno: 0.3,
        metal: 0,
        semente: semente + i,
        textura: (_u, _v, X, Y, peca, s) => {
          const atraves = l.ux === 0 ? (Y - y) / meia : (X - x) / meia
          const ao = l.ux === 0 ? X : Y
          const gasto = ruido(ao * 0.18 + peca.su, i * 3)
          pintarTom(tons, 0.2 - 0.42 * atraves + gasto * 0.2, s)
          enferrujar(s, degrau(0, 0.4, gasto) * 0.6, 0.6, 0.3)
          assentar(s)
        },
      },
    }
  })
}

/** A moldura: chata por cima, chanfrada para dentro, com a quina de fora gasta. */
function moldura(l: LugarDoRalo, olhar: Olhar, tons: TonsDoMetal, mat: MaterialDaPeca, semente: number): PecaNaVista {
  const { k } = l
  const sobe = olhar * ALTURA_DA_MOLDURA * k
  const fora = LARGURA_DA_MOLDURA * k
  const deFora = caixa(l.x - l.meiaX - fora, l.y - l.meiaY - fora - sobe, l.x + l.meiaX + fora, l.y + l.meiaY + fora, 1.6 * k)
  return {
    forma: menos(deFora, aberturaDoRalo(l, olhar)),
    mat,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente,
      textura: (_u, _v, X, Y, peca, s) => {
        const [x, y] = [X - l.x, Y - l.y + sobe / 2]
        const [fx, fy] = [Math.abs(x) - l.meiaX, Math.abs(y) - l.meiaY + sobe / 2]
        const dentro = Math.max(fx, fy) / k
        // A testa da frente da moldura, que só aparece na 3/4.
        if (olhar === 1 && Y > l.y + l.meiaY + fora - sobe) {
          pintarTom(tons, -0.08, s)
          assentar(s)
          return
        }
        const [nx, ny] = fx > fy ? [x < 0 ? 1 : -1, 0] : [0, y < 0 ? 1 : -1]
        const paraDentro = nx * LUZ[0] + ny * LUZ[1]
        const noChanfro = 1 - degrau(CHANFRO - 0.5, CHANFRO + 0.3, dentro)
        const naQuina = Math.max(0, 1 - Math.abs(LARGURA_DA_MOLDURA - dentro - 0.5) / 0.9)
        const ao = fx > fy ? y : x
        const mancha = ruido(ao * 0.07 + peca.su, dentro * 0.2 + (fx > fy ? 4 : 9))
        const direta = LUZ[2] * (1 - 0.3 * noChanfro) + paraDentro * 0.95 * noChanfro - paraDentro * 0.5 * naQuina
        pintarTom(tons, direta * 0.9 - 0.1 + mancha * 0.3, s)
        // A dobra do chanfro é onde a tinta foi embora, e a água junta ferrugem no resto.
        const dobra = Math.max(0, 1 - Math.abs(dentro - CHANFRO) / 0.8)
        if (paraDentro > 0) puxar(s, tons.faixa, dobra * 0.5 * degrau(-0.1, 0.3, ruido(ao * 0.22 + 5, 2)))
        else clarear(s, 1 - dobra * 0.2)
        enferrujar(s, 0.58 * degrau(0.02, 0.4, ruido(ao * 0.1 + peca.sv, dentro * 0.3)), Math.min(1, 0.5 + mancha), Math.max(0.1, direta))
        // Do lado por onde os canos chegam, a moldura está debaixo deles.
        const daChegada = (x * l.ux + y * l.uy + (l.ux === 0 ? l.meiaY : l.meiaX) + fora) / k
        clarear(s, 1 - 0.55 * degrau(17, 7, daChegada) * degrau(0.2, -1, (l.ux === 0 ? Math.abs(x) - l.meiaX : Math.abs(y) - l.meiaY) / k - 1))
        assentar(s)
      },
    },
  }
}

/** Os quatro parafusos dos cantos da moldura, rentes a ela. */
function cantos(l: LugarDoRalo, olhar: Olhar, tons: TonsDoMetal, mat: MaterialDaPeca, semente: number): PecaNaVista[] {
  const { k } = l
  const longe = (LARGURA_DA_MOLDURA - 2.2) * k
  const r = 1.4 * k
  return [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([lx, ly], i): PecaNaVista => {
    const [x, y] = [l.x + lx * (l.meiaX + longe), l.y + ly * (l.meiaY + longe) - olhar * ALTURA_DA_MOLDURA * k]
    return {
      forma: { b: [x - r, y - r, x + r, y + r], d: (X, Y) => Math.hypot(X - x, Y - y) - r },
      mat,
      o: {
        bisel: 0,
        contorno: 0.4,
        metal: 0,
        semente: semente + i,
        textura: (_u, _v, X, Y, _p, s) => {
          pintarTom(tons, 0.42 + (((X - x) * LUZ[0] + (Y - y) * LUZ[1]) / r) * 0.6, s)
          assentar(s)
        },
      },
    }
  })
}

/** O ralo inteiro, de baixo para cima: os canos passam por cima dele. */
export function raloNaVista(l: LugarDoRalo, olhar: Olhar, tons: TonsDoMetal, mat: MaterialDaPeca, semente: number): PecaNaVista[] {
  return [buraco(l, olhar, tons, mat, semente), ...barras(l, tons, mat, semente + 1), moldura(l, olhar, tons, mat, semente + 4), ...cantos(l, olhar, tons, mat, semente + 5)]
}
