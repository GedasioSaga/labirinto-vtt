/**
 * BARRAS NO AR (14/12/2026): o ferro fino que sai dos corpos em pé (`corpo.ts`), dito por dois pontos no espaço: a escada
 * de mão, o cabo esticado até o chão, o braço da válvula. A mesma barra serve às duas vistas.
 */
import { cadeia, capsula, elipse, type Forma, type Ponto } from '../formas'
import { ruido, SOMBRA_X, SOMBRA_Y, type MaterialDaPeca, type Sombra } from '../motor'
import type { Olhar, PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, enferrujar, pintarTom, puxar, type TonsDoMetal } from '../doTubulao/chapa'
import { noOlhar, type Ponto3 } from './corpo'

export interface OpcoesDaBarra {
  readonly semente: number
  /** Quanto a barra está na luz (0 = na sombra, 1 = de frente para ela). */
  readonly claro?: number
  /** A sombra que ela faz na peça de baixo: quantos px ela está afastada dela. */
  readonly afastada?: number
  readonly ferrugem?: number
}

/** Uma barra redonda de `a` até `b`. */
export function barraNoAr(a: Ponto3, b: Ponto3, raio: number, olhar: Olhar, tons: TonsDoMetal, mat: MaterialDaPeca, o: OpcoesDaBarra): PecaNaVista {
  const [x0, y0] = noOlhar(a, olhar)
  const [x1, y1] = noOlhar(b, olhar)
  const l = Math.hypot(x1 - x0, y1 - y0)
  // A perpendicular da barra na tela, virada para a luz.
  const [px, py] = l < 0.01 ? [-0.79, -0.61] : [(y1 - y0) / l, (x0 - x1) / l]
  const paraALuz = -0.79 * px - 0.61 * py
  const [nx, ny] = paraALuz < 0 ? [-px, -py] : [px, py]
  const claro = o.claro ?? 0.5
  const ferrugem = o.ferrugem ?? 0.5
  return {
    forma: capsula(x0, y0, x1, y1, raio),
    mat,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente: o.semente,
      projeta: o.afastada === undefined ? undefined : { dist: o.afastada, forca: 0.34, suave: 0.9 },
      textura: (_u, _v, X, Y, peca, s) => {
        const de = ((X - x0) * nx + (Y - y0) * ny) / raio
        const direta = claro * 0.55 + 0.5 * de * Math.abs(paraALuz)
        pintarTom(tons, direta, s)
        puxar(s, tons.faixa, 0.5 * claro * (1 - Math.min(1, Math.abs(de - 0.35) / 0.5)))
        const ao = (X - x0) * -ny + (Y - y0) * nx
        const velha = degrau(0.02, 0.36, ruido(ao * 0.12 + peca.su, peca.sv)) * ferrugem
        if (velha > 0.02) enferrujar(s, velha, 0.5, direta)
        clarear(s, 1 + ruido(ao * 0.3 + peca.sv, 2.2) * 0.16)
        assentar(s)
      },
    },
  }
}

/** Um cabo frouxo que passa pelos pontos dados. */
export function caboNoAr(pontos: readonly Ponto3[], raio: number, olhar: Olhar, tons: TonsDoMetal, mat: MaterialDaPeca, o: OpcoesDaBarra): PecaNaVista {
  const naTela = pontos.map((p): Ponto => noOlhar(p, olhar))
  const forma = cadeia(naTela, raio)
  const direta = 0.1 + 0.5 * (o.claro ?? 0.5)
  return {
    forma,
    mat,
    o: {
      bisel: raio,
      contorno: 0.3,
      metal: 0,
      semente: o.semente,
      projeta: o.afastada === undefined ? undefined : { dist: o.afastada, forca: 0.34, suave: 0.9 },
      textura: (_u, _v, X, Y, peca, s) => {
        pintarTom(tons, direta, s)
        const velha = degrau(0, 0.34, ruido(X * 0.11 + peca.su, Y * 0.11)) * (o.ferrugem ?? 0.5)
        if (velha > 0.02) enferrujar(s, velha, 0.5, direta)
        assentar(s)
      },
    },
  }
}

/** A sombra no chão de uma barra que vai de `a` até `b`. */
export function sombraDaBarra(a: Ponto3, b: Ponto3, raio: number, forca: number): Sombra {
  return { forma: capsula(a[0] + SOMBRA_X * a[2], a[1] + SOMBRA_Y * a[2], b[0] + SOMBRA_X * b[2], b[1] + SOMBRA_Y * b[2], raio), z: 0, suave: 1.5, forca }
}

/** Uma cabeça redonda de ferro (o botão, a porca, o peso) vista de cima ou de frente: a mesma bola nas duas vistas. */
export function bolaDeFerro(p: Ponto3, raio: number, olhar: Olhar, tons: TonsDoMetal, mat: MaterialDaPeca, semente: number, afastada?: number): PecaNaVista {
  const [x, y] = noOlhar(p, olhar)
  const forma: Forma = elipse(x, y, raio, raio)
  return {
    forma,
    mat,
    o: {
      bisel: 0,
      contorno: 0.34,
      metal: 0,
      semente,
      projeta: afastada === undefined ? undefined : { dist: afastada, forca: 0.36, suave: 1 },
      textura: (_u, _v, X, Y, _peca, s) => {
        const [dx, dy] = [(X - x) / raio, (Y - y) / raio]
        const alto = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy))
        const direta = -0.62 * dx - 0.48 * dy + 0.62 * alto
        pintarTom(tons, direta, s)
        puxar(s, tons.faixa, Math.exp(-((dx + 0.36) ** 2 + (dy + 0.32) ** 2) / 0.07) * 0.8)
        const velha = degrau(0.05, 0.4, ruido(X * 0.16 + semente, Y * 0.16)) * 0.5
        if (velha > 0.02) enferrujar(s, velha, 0.5, direta)
        assentar(s)
      },
    },
  }
}
