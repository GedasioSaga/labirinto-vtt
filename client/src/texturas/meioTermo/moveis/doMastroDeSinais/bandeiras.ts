/**
 * AS BANDEIROLAS (14/12/2026): em dois braços, uma corda do cume da antena até a ponta, com cinco panos lisos de cor
 * apagada. O vento sopra todas para o mesmo lado e levanta cada pano um pouco: é isso que faz aparecer cor de cima, onde
 * um pano a prumo seria um risco. Na 3/4 elas pendem da corda.
 *
 * Cada pano é dito por dois lados no espaço: o da corda e o da queda. A textura desfaz a vista para achar em que altura
 * do pano o ponto está, e pinta as dobras por ela. Um dos panos está rasgado na barra.
 */
import { hash, type Rgb } from '../../../ruido'
import { poligono, type Ponto } from '../formas'
import { ruido, type Sombra } from '../motor'
import type { Olhar, PecaNaVista } from '../tubosEmDuasVistas'
import { assentar, clarear, degrau, puxar } from '../doTubulao/chapa'
import { noOlhar, type Ponto3 } from '../doCorpoEmPe/corpo'
import { barraNoAr, caboNoAr } from '../doCorpoEmPe/barras'
import { anguloDoBraco } from './bracos'
import { R, sobre, sombraDe, Z, type Obra } from './obra'

const VINHO: Rgb = [0x60, 0x38, 0x42]
const AZUL: Rgb = [0x40, 0x47, 0x5a]
const CREME: Rgb = [0x78, 0x6b, 0x67]
/** Em que braços vão as cordas, e a ordem das cores em cada uma. */
const CORDAS: readonly { readonly braco: number; readonly cores: readonly Rgb[] }[] = [
  { braco: 0, cores: [CREME, VINHO, AZUL, CREME, VINHO] },
  { braco: 2, cores: [AZUL, CREME, VINHO, AZUL, CREME] },
]
/** De onde a onde da corda vão os panos, quanto eles caem e para onde o vento os leva (na planta da peça). */
const PANOS = { de: 0.2, ate: 0.965, vao: 0.028, queda: 22 } as const
const VENTO: Ponto = [-0.42, 0.9]
/** Quanto da queda é para baixo e quanto é para o lado do vento. */
const CAI = 0.74
const VOA = 0.67
const RASGADA = { corda: 1, pano: 3 } as const

interface Corda {
  readonly de: Ponto3
  readonly ate: Ponto3
}

function acharCorda(o: Obra, braco: number): Corda {
  return { de: o.em(0, 0, Z.topo - 5), ate: o.noRaio(anguloDoBraco(braco), R.braco - 1, Z.braco + 6) }
}

function naCorda(c: Corda, t: number, k: number): Ponto3 {
  const cede = 4 * t * (1 - t) * 3.4 * k
  return [c.de[0] + (c.ate[0] - c.de[0]) * t, c.de[1] + (c.ate[1] - c.de[1]) * t, c.de[2] + (c.ate[2] - c.de[2]) * t - cede]
}

/** Um pano, pelos cantos: os dois na corda e o quanto ele cai. */
interface Pano {
  readonly a: Ponto3
  readonly b: Ponto3
  readonly cai: Ponto3
  readonly cor: Rgb
  readonly semente: number
  readonly rasgado: boolean
}

function panosDaCorda(o: Obra, qual: number): Pano[] {
  const corda = acharCorda(o, CORDAS[qual].braco)
  const { cores } = CORDAS[qual]
  const passo = (PANOS.ate - PANOS.de) / cores.length
  return cores.map((cor, i): Pano => {
    const semente = 72000 + qual * 20 + i
    const sopra = 1 + 0.36 * (hash(i, 3, semente) - 0.5)
    const queda = PANOS.queda * (0.92 + 0.16 * hash(i, 5, semente))
    return {
      a: naCorda(corda, PANOS.de + passo * i, o.k),
      b: naCorda(corda, PANOS.de + passo * (i + 1) - PANOS.vao, o.k),
      cai: o.em(VENTO[0] * VOA * sopra * queda, VENTO[1] * VOA * sopra * queda, -CAI * (2 - sopra) * queda),
      cor,
      semente,
      rasgado: qual === RASGADA.corda && i === RASGADA.pano,
    }
  })
}

const PONTOS_DA_BARRA = 6

/** Um ponto do pano: `u` ao longo da corda, `v` da corda até a barra. As dobras andam para o lado conforme ele cai. */
function noPano(p: Pano, u: number, v: number): Ponto3 {
  const onda = Math.sin(u * 5.2 + p.semente * 1.7 + v * 1.6) * 0.07 * v
  const [x, y, z] = [0, 1, 2].map((q) => p.a[q] + (p.b[q] - p.a[q]) * (u + onda * 0.8) + p.cai[q] * v * (1 + onda))
  return [x, y, z]
}

function contornoDoPano(p: Pano, ver: (q: Ponto3) => Ponto): Ponto[] {
  const lado = (u: number): Ponto[] => [0, 0.35, 0.7].map((v) => ver(noPano(p, u + (u > 0.5 ? -1 : 1) * 0.06 * v, v)))
  const barra = Array.from({ length: PONTOS_DA_BARRA + 1 }, (_, i) => {
    const u = i / PONTOS_DA_BARRA
    const falta = p.rasgado ? [0.02, 0.3, 0.08, 0.46, 0.34, 0.12, 0.2][i] : 0.03 * hash(i, 7, p.semente)
    return ver(noPano(p, 0.06 + 0.88 * u, 1 - falta))
  })
  return [...lado(0), ...barra, ...lado(1).reverse()]
}

function umPano(o: Obra, p: Pano, olhar: Olhar): PecaNaVista {
  const ver = (q: Ponto3): Ponto => noOlhar(q, olhar)
  const [x0, y0] = ver(p.a)
  const [x1, y1] = ver(p.b)
  const [cx, cy] = ver(p.cai)
  const [ux, uy] = [x1 - x0, y1 - y0]
  const det = ux * cy - uy * cx
  return {
    forma: poligono(contornoDoPano(p, ver)),
    mat: o.mirante,
    o: {
      bisel: 0,
      contorno: 0.36,
      metal: 0,
      semente: p.semente,
      projeta: sobre(o, 24, 0.3, 2),
      textura: (_u, _v, X, Y, peca, s) => {
        const [dx, dy] = [X - x0, Y - y0]
        const u = (dx * cy - dy * cx) / det
        const v = (ux * dy - uy * dx) / det
        const dobra = Math.sin(u * 5.2 + p.semente * 1.7 + v * 1.6)
        const dobrinha = Math.sin(u * 11 + p.semente + v * 2.4)
        const solta = 0.35 + 0.65 * v
        for (let q = 0; q < 3; q += 1) s[q] = p.cor[q]
        // As dobras: o lombo pega a luz e desbota para o rosa, o fundo cai para o violeta.
        const luz = dobra * 0.17 * solta + dobrinha * 0.07 * solta
        clarear(s, 0.94 + luz)
        if (luz > 0) puxar(s, [0xc4, 0xa8, 0xa4], luz * 0.5)
        else puxar(s, [0x3c, 0x32, 0x4a], -luz * 1.5)
        // A bainha na corda e a barra encardida.
        clarear(s, 1 - 0.3 * degrau(0.13, 0.03, v) - 0.2 * degrau(0.72, 1, v + ruido(X * 0.2, Y * 0.2 + peca.sv) * 0.4))
        clarear(s, 1 + ruido(X * 0.7, Y * 0.7) * 0.1)
        assentar(s)
      },
    },
  }
}

export function partesDasBandeiras(o: Obra, olhar: Olhar): PecaNaVista[] {
  const { k, kd, tons, mastro } = o
  return CORDAS.flatMap(({ braco }, qual) => {
    const corda = acharCorda(o, braco)
    const cabo = Array.from({ length: 6 }, (_, i) => naCorda(corda, i / 5, k))
    const ferro: Ponto3 = [corda.ate[0], corda.ate[1], Z.braco * k]
    return [
      // O ferrinho na ponta do braço onde a corda amarra.
      barraNoAr(ferro, [corda.ate[0], corda.ate[1], corda.ate[2] + 1.5 * k], 1.2 * kd, olhar, tons.ferroFino, mastro, { semente: 72100 + qual, claro: 0.6 }),
      ...panosDaCorda(o, qual).map((p) => umPano(o, p, olhar)),
      caboNoAr(cabo, 0.85 * kd, olhar, tons.ferroFino, mastro, { semente: 72110 + qual, claro: 0.9, ferrugem: 0 }),
    ]
  })
}

/** A sombra dos panos que passam da sombra do mirante. */
export function sombrasDasBandeiras(o: Obra): Sombra[] {
  return CORDAS.flatMap((_, qual) =>
    panosDaCorda(o, qual)
      .slice(2)
      .map((p) => ({ forma: poligono(contornoDoPano(p, sombraDe)), z: 0, suave: 3 * o.k, forca: 0.24 })),
  )
}
