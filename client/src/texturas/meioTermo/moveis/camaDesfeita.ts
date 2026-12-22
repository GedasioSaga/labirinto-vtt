/**
 * CAMA DESFEITA (22/12/2026): a cama de quem acabou de levantar, para o quarto em uso, a estalagem e a fuga no meio da
 * noite. A cama feita do catálogo é uma faixa lisa de coberta; esta conta que havia alguém ali.
 *
 * DE CIMA: a cabeceira em cima com a sombra dela no travesseiro amassado, o lençol claro repuxado para onde o corpo
 * virou, a coberta puxada para o lado com a ponta virada do avesso, e o resto dela escorrendo pela barra da direita
 * até o chão, em leque. Por isso o corpo da cama ocupa só 0,8 casa da pegada: o que sobra é o chão da coberta.
 * A 25% de zoom ficam três coisas: o branco de cima, a diagonal clara da aba e a mancha da coberta que sai da cama.
 *
 * As outras versões (revirada, podre, de casal) moram em `versoes/camaDesfeitaVersoes.ts`; o pano, em
 * `apoioDaCamaDesfeita.ts`. Materiais: `madeira`, `cobertor`, `travesseiro`.
 */
import { caixa } from './formas'
import { contato } from './motor'
import type { MontarMovel } from './contexto'
import { ALTO_DO_COLCHAO, avesso, caidaEmLeque, contornoDoPano, corDaCoberta, fronha, lencolNoColchao, lisoDe, novaCama, PANO_DE_CAMA, porBarras, porPontas, porTravesseiro, soABainha, sombraNoPano, texDoPano, volumeDasDobras, type Dobra } from './apoioDaCamaDesfeita'

/** Quanto da largura da pegada é cama: 0,8 casa na de partida. O resto é chão. */
export const CORPO_DA_LARGURA = 0.72

export const montarCamaDesfeita: MontarMovel = (c, cena) => {
  const q = novaCama(c, cena, CORPO_DA_LARGURA * c.w, c.m.madeira)
  const { k, em, lv, av, corpo: [xE, yC, xD, yP] } = q
  const L = cena.partes
  const P = c.peca
  const cor = corDaCoberta(c.m.cobertor)

  // ---- a coberta no chão, em leque ----
  const caida = caidaEmLeque({ x: xD, y0: em(0, 0.4)[1], y1: em(0, 0.93)[1], fora: c.hw - xD - 0.7 * k, n: 5, alto: 3.6 * k, sem: 11 })
  cena.sombras.push(contato(caida.beira, 0.34), { forma: caida.beira, z: 2.6 * k })
  L.push(P(caida.beira, lisoDe(cor), {
    tabua: 0, bisel: 1 * k, contorno: 0.12, semente: 81,
    textura: texDoPano(c, { volume: volumeDasDobras(caida.dobras, 0.7 * k, 11), sem: 11, listras: [[2.5 * k, 0.75 * k]], corDaListra: avesso(cor) }),
  }))
  sombraNoPano(c, cena, caixa(xE, yC, xD, yP), ALTO_DO_COLCHAO * c.g * 0.27, 0.2)
  porBarras(c, cena, q)

  // ---- o colchão com o lençol, repuxado de onde o corpo virou ----
  const rugas: Dobra[] = [
    { a: em(0.96, 0.2), m: em(0.6, 0.22), b: em(0.34, 0.36), l0: 2.6 * k, l1: 4 * k, alto: 1.9 * k },
    { a: em(0.02, 0.2), m: em(0.2, 0.26), b: em(0.3, 0.44), l0: 2.4 * k, l1: 3.6 * k, alto: 1.7 * k },
    { a: em(1, 0.32), m: em(0.72, 0.31), b: em(0.5, 0.46), l0: 2.6 * k, l1: 3.8 * k, alto: 2 * k },
    { a: em(-0.02, 0.36), m: em(0.1, 0.42), b: em(0.12, 0.62), l0: 2.6 * k, l1: 3.4 * k, alto: 1.8 * k },
    { a: em(0.24, 0.24), m: em(0.44, 0.3), b: em(0.7, 0.24), l0: 2.2 * k, l1: 2.8 * k, alto: 1.2 * k },
    { a: em(0.2, 0.5), m: em(0.3, 0.58), b: em(0.26, 0.74), l0: 2.4 * k, l1: 3.2 * k, alto: 1.7 * k },
  ]
  const lencol = lencolNoColchao(q)
  L.push(P(lencol.forma, lisoDe(PANO_DE_CAMA), { tabua: 0, bisel: 0, contorno: 0.16, semente: 82, textura: texDoPano(c, { volume: volumeDasDobras(rugas, 0.55 * k, 12, lencol.beira), sem: 12, luz: { topo: 2.4 * k, teto: 0.06 } }) }))

  const [tx, ty] = em(0.47, 0.115)
  porTravesseiro(c, cena, { x: tx, y: ty, ang: -0.13, a: lv * 0.41, b: av * 0.082, mat: fronha(c.m.travesseiro), sem: 13, cova: [0.12, 0.12, 4 * k], degrau: 6 * k })

  // ---- a coberta na cama: puxada para a direita, com as dobras saindo de onde ela passa pela barra ----
  const naCama = contornoDoPano([
    em(-0.05, 0.66), em(0.1, 0.55), em(0.34, 0.52), em(0.58, 0.41), em(0.84, 0.31), em(1.06, 0.3),
    em(1.115, 0.42), em(1.125, 0.56), em(1.13, 0.7), em(1.115, 0.82), em(1.06, 0.93), em(0.98, 0.99), em(0.6, 1.005), em(0.25, 1), em(-0.04, 0.985), em(-0.06, 0.82),
  ])
  const dobras: Dobra[] = [
    { a: em(1.1, 0.57), m: em(0.7, 0.5), b: em(0.3, 0.62), l0: 4 * k, l1: 7 * k, alto: 5 * k },
    { a: em(1.12, 0.64), m: em(0.62, 0.64), b: em(0.08, 0.72), l0: 3.6 * k, l1: 7 * k, alto: 5.4 * k },
    { a: em(1.12, 0.71), m: em(0.6, 0.74), b: em(0.16, 0.88), l0: 3.6 * k, l1: 7.4 * k, alto: 5 * k },
    { a: em(1.12, 0.78), m: em(0.74, 0.84), b: em(0.46, 0.97), l0: 4 * k, l1: 6.6 * k, alto: 4.6 * k },
    { a: em(1.1, 0.84), m: em(0.95, 0.88), b: em(0.84, 0.98), l0: 3.6 * k, l1: 5 * k, alto: 4 * k },
    { a: em(1.02, 0.36), m: em(0.7, 0.42), b: em(0.5, 0.53), l0: 5 * k, l1: 6 * k, alto: 4 * k },
  ]
  L.push(P(naCama, lisoDe(cor), {
    tabua: 0, bisel: 2.2 * k, contorno: 0.12, semente: 83, projeta: { dist: 2.2 * k, forca: 0.28, suave: 1.4 * k },
    textura: texDoPano(c, { volume: volumeDasDobras(dobras, 0.9 * k, 14), sem: 14 }),
  }))
  // A aba virada: o avesso claro, com a listra da bainha.
  const vinco = [em(-0.05, 0.655), em(0.1, 0.545), em(0.34, 0.515), em(0.58, 0.405), em(0.84, 0.305), em(1.07, 0.3)]
  const aba = contornoDoPano([
    ...vinco,
    em(1.1, 0.38), em(0.92, 0.42), em(0.7, 0.5), em(0.46, 0.62), em(0.2, 0.65), em(0.02, 0.75), em(-0.06, 0.74),
  ])
  const naAba: Dobra[] = [
    { a: em(-0.04, 0.69), m: em(0.4, 0.55), b: em(1.08, 0.33), l0: 5 * k, l1: 5 * k, alto: 4 * k },
    { a: em(0.5, 0.6), m: em(0.54, 0.52), b: em(0.52, 0.44), l0: 3 * k, l1: 2.4 * k, alto: 3 * k },
    { a: em(0.86, 0.44), m: em(0.86, 0.38), b: em(0.8, 0.32), l0: 3 * k, l1: 2.4 * k, alto: 3 * k },
  ]
  L.push(P(aba, lisoDe(avesso(cor)), {
    tabua: 0, bisel: 1.6 * k, contorno: 0.12, semente: 84, projeta: { dist: 2.4 * k, forca: 0.32, suave: 1.3 * k },
    textura: texDoPano(c, { volume: volumeDasDobras(naAba, 0.7 * k, 15), sem: 15, luz: { teto: 0.08 }, listras: [[2.4 * k, 0.7 * k]], corDaListra: cor, bainha: soABainha(aba, vinco.map(([x, y]) => [x, y + 5.8 * k]), [0, -av]) }),
  }))

  porPontas(c, cena, q)
}
