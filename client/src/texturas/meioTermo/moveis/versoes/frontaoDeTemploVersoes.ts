/**
 * A VERSÃO REMENDADA do FRONTÃO DE TEMPLO (14/12/2026). O templo é o mesmo (`erguerTemplo` de
 * `../frontaoDeTemplo.ts`), escorado por gente com pressa: a quinta coluna caiu e no lugar dela há uma viga de ferro
 * em I, parafusada na base velha e calçada debaixo da arquitrave; e o canto direito do frontão está coberto por chapas
 * rebitadas, com a ferrugem escorrendo pela pedra.
 */
import { hash, type Rgb } from '../../../ruido'
import { caixa, capsula, elipse, poligono, type Forma, type Ponto } from '../formas'
import { ruido, type MaterialDaPeca, type OpcoesDaPeca } from '../motor'
import type { MontarMovel } from '../contexto'
import { aguaDoFrontao, ALTO_DAS_COLUNAS, eixoDaColuna, erguerTemplo, PE_DAS_COLUNAS, type Pintar, type Templo } from '../frontaoDeTemplo'
import { mancha, pintarPedra, suave, tingir, type TomDaPedra } from '../pedraDeMuralha'
import type { VersoesDesenhadas } from '.'

/** A coluna que caiu (a quinta, da esquerda para a direita). */
const CAIU = 4
/** O ferro arroxeado escuro, a ferrugem viva da beira e a escorrida, cor de vinho. */
const FERRO: TomDaPedra = { meio: [0x55, 0x4f, 0x5d], claro: [0x75, 0x70, 0x7e], escuro: [0x47, 0x3f, 0x4d] }
const FERRUGEM: Rgb = [0x74, 0x4e, 0x46]
const ESCORRIDA: MaterialDaPeca = { classe: 'liso', rgb: [0x62, 0x40, 0x41] }
const MATERIAL: MaterialDaPeca = { classe: 'metal', rgb: FERRO.meio }

function porFerro(t: Templo, forma: Forma, pintar: Pintar, opcoes: OpcoesDaPeca = {}): void {
  t.cena.partes.push(t.c.peca(forma, MATERIAL, { tabua: 0, bisel: 0.9, contorno: 0.34, semente: 900 + t.cena.partes.length, ...opcoes, textura: (_u, _v, x, y, _p, s) => pintar(x, y, s) }))
}

/** O ferro velho: manchado, com a ferrugem que junta embaixo (`desce`, de 0 a 1 na peça). */
function pintarFerro(s: Float32Array, x: number, y: number, sal: number, desce: number): void {
  pintarPedra(s, FERRO, mancha(x * 1.1, y * 0.7, sal) * 0.9)
  tingir(s, FERRUGEM, 0.62 * suave(0.1, 0.4, ruido(x * 0.1 + sal, y * 0.05) + desce * 0.34 - 0.12))
}

/** Um rebite: a cabeça redonda com o seu ponto de luz, e o fio de ferrugem que desce dela. */
function rebite(t: Templo, x: number, y: number, r: number): void {
  porFerro(t, elipse(x, y, r, r), (px, py, s) => {
    pintarFerro(s, px, py, 7, 0.1)
    s[3] += 0.1 - ((px - x + (py - y)) / r) * 0.16
  }, { bisel: 0.5, contorno: 0.36, projeta: { dist: 0.9, forca: 0.36, suave: 0.8 } })
}

/** A ferrugem escorrida na pedra, do ponto para baixo: larga em cima, some na ponta. */
function escorrer(t: Templo, x: number, y0: number, y1: number, r: number, forca: number): void {
  t.cena.partes.push(t.c.peca(capsula(x, y0, x + (hash(Math.round(x), 1, 961) - 0.5) * 2, y1, r), ESCORRIDA, {
    tabua: 0,
    bisel: 0,
    contorno: 0,
    alfa: forca,
    suave: r * 1.4,
    semente: 960,
    textura: (_u, _v, px, py, _p, s) => {
      s[5] *= suave(y1, y1 - (y1 - y0) * 0.5, py) * (0.75 + ruido(px * 0.5, py * 0.1) * 0.5)
    },
  }))
}

/** A viga de ferro em I, de pé na base da coluna que caiu. */
function porViga(t: Templo): void {
  const { X, Y, k, ky } = t
  const cx = X(eixoDaColuna(CAIU))
  const alto = Y(ALTO_DAS_COLUNAS)
  const pe = Y(PE_DAS_COLUNAS) - 0.125 * ky
  const meia = 0.17 * k
  const aba = 0.058 * k
  // A alma, recuada entre as duas abas.
  porFerro(t, caixa(cx - meia, alto, cx + meia, pe, 0.4), (x, y, s) => {
    const desce = (y - alto) / (pe - alto)
    pintarFerro(s, x, y, 3, desce)
    const daAba = x - (cx - meia + aba)
    s[3] += -0.16 - 0.14 * suave(0.07 * k, 0, daAba) - 0.16 * suave(0.22, 0, desce)
  }, { bisel: 0, projeta: { dist: 2.6, forca: 0.36, suave: 2 } })
  for (const lado of [-1, 1]) {
    const [x0, x1] = lado < 0 ? [cx - meia, cx - meia + aba] : [cx + meia - aba, cx + meia]
    porFerro(t, caixa(x0, alto, x1, pe, 0.6), (x, y, s) => {
      const desce = (y - alto) / (pe - alto)
      pintarFerro(s, x, y, 5 + lado, desce)
      s[3] += (lado < 0 ? 0.1 : -0.03) - 0.16 * suave(0.16, 0, desce) + (x - x0 < 1 ? 0.1 : 0)
    }, { bisel: 0.7 })
  }
  // As sapatas: a de cima calça a arquitrave com uma cunha, a de baixo está parafusada no toro.
  const sapata = (y0: number, y1: number, meiaDela: number, sal: number): void => {
    porFerro(t, caixa(cx - meiaDela, y0, cx + meiaDela, y1, 0.7), (x, y, s) => {
      pintarFerro(s, x, y, sal, 0.2)
      s[3] += (y < y0 + 1.2 ? 0.16 : -0.02) - 0.12 * suave(0, meiaDela, x - cx)
    }, { projeta: { dist: 1.8, forca: 0.34, suave: 1.4 } })
  }
  sapata(alto - 0.2, alto + 0.055 * ky, 0.27 * k, 11)
  sapata(pe - 0.035 * ky, pe + 0.03 * ky, 0.31 * k, 13)
  for (const a of [-0.25, 0.245]) rebite(t, cx + a * k, pe - 0.045 * ky, 0.024 * k)
  // As emendas da viga: dois pares de rebites, longe um do outro.
  const alturas = [0.3, 0.34, 0.72, 0.755]
  alturas.forEach((h, i) => rebite(t, cx + (i % 2 === 0 ? -0.045 : 0.05) * k, alto + (pe - alto) * h, 0.02 * k))
  escorrer(t, cx - 0.12 * k, pe + 0.02 * ky, Y(1.33), 1.5, 0.5)
  escorrer(t, cx + 0.2 * k, pe + 0.02 * ky, Y(1.27), 1.2, 0.42)
}

/** As chapas rebitadas no canto direito do frontão, e o que escorreu delas. */
function porChapa(t: Templo): void {
  const { X, Y, k } = t
  const agua = (u: number, desce: number): Ponto => [X(u), aguaDoFrontao(t, X(u), desce)]
  const em = (u: number, v: number): Ponto => [X(u), Y(v)]
  // Primeiro o que escorreu: passa por baixo das chapas.
  const fios: readonly (readonly [number, number, number, number, number])[] = [
    [2.5, -0.52, -0.24, 1.5, 0.55],
    [2.83, -0.5, -0.12, 2.2, 0.62],
    [3.28, -0.48, -0.27, 1.4, 0.52],
    [3.66, -0.42, -0.14, 2, 0.6],
  ]
  for (const [u, de, ate, r, forca] of fios) escorrer(t, X(u), Y(de), Y(ate), r, forca)
  const chapa = (pontos: readonly Ponto[], sal: number, luz: number): void => {
    const forma = poligono(pontos)
    const [, y0, , y1] = forma.b
    porFerro(t, forma, (x, y, s) => {
      pintarFerro(s, x, y, sal, (y - y0) / (y1 - y0))
      // A chapa amassada: ondas largas de claro e escuro.
      s[3] += luz + ruido(x * 0.035 + sal, y * 0.05) * 0.2
    }, { bisel: 1.1, contorno: 0.36, projeta: { dist: 2.6, forca: 0.42, suave: 2 } })
  }
  // A do canto dobra por cima da cornija e desce pelo friso; a do meio, quase quadrada, morde a ponta dela, torta.
  chapa([agua(3.2, -0.01), agua(4.05, -0.035), em(4.05, -0.4), em(3.86, -0.34), em(3.18, -0.37)], 21, -0.03)
  chapa([agua(2.36, -0.04), agua(3.3, -0.055), em(3.36, -0.45), em(3.24, -0.41), em(2.43, -0.47), em(2.33, -0.53)], 27, 0.05)
  const r = 0.023 * k
  const rebites: readonly Ponto[] = [
    agua(2.46, 0.035), agua(2.84, 0.02), agua(3.2, 0.02), em(2.5, -0.55), em(2.87, -0.5), em(3.24, -0.475), em(2.44, -0.71), em(3.27, -0.6),
    agua(3.62, 0.035), agua(3.95, 0.03), em(3.95, -0.43), em(3.58, -0.41),
  ]
  for (const [x, y] of rebites) rebite(t, x, y, r)
}

const montarRemendado: MontarMovel = (c, cena) => {
  const t = erguerTemplo(c, cena, CAIU)
  porViga(t)
  porChapa(t)
}

export const versoesDoFrontaoDeTemplo: VersoesDesenhadas = {
  remendado: montarRemendado,
}
