/**
 * FUNGOS DE ESGOTO de cima com volume (pedido do mestre de 08/12/2026, o esgoto; só cenário): cachos de casulos
 * redondos bege-pálidos, como bufas-de-lobo, cada um com as bolinhas escuras da casca e um ou outro já aberto no alto
 * (o furo escuro com a boca um nada mais clara). Em volta do cacho, no chão, o ANEL ÚMIDO, escuro e mole, e uns
 * brotinhos soltos na beira dele.
 *
 * Três tamanhos, como as montanhas (três tipos, cada um com a sua pegada): o cacho pequeno de uma casa (três casulos),
 * o médio de duas (sete) e a colônia grande de três (doze). As posições são fixas por tamanho e as medidas saem do
 * menor meio lado: esticado, o cacho cresce junto.
 *
 * Cada casulo é um pino da altura dele (a sombra curta cai para baixo à direita e a 3/4 os levanta, DERIVADO, como a
 * pilha de minério). Cores fixas, sem material: o bege-pálido, a casca escura das bolinhas e o úmido. Contidas, como
 * pede o Meio-Termo: o bege não chega ao branco e o úmido é verde-cinza, nunca preto.
 */
import { hash } from '../../ruido'
import { elipse } from './formas'
import { contato, ruido, type MaterialDaPeca, type Textura } from './motor'
import type { MontarMovel } from './contexto'
import { bolha, passo } from './fossoDeArena'

/** Um casulo: o meio (x, y) e o raio, em fração do menor meio lado, e se ele já abriu no alto. */
type Casulo = readonly [number, number, number, boolean?]

/**
 * Os cachos, do fundo para a frente (o de baixo na tela é pintado por cima). Montados à mão: o maior um pouco atrás
 * do meio, os menores encostados em volta e um ou dois soltos, para não ler como bolinhas em fila.
 */
const CACHOS: Readonly<Record<'pequeno' | 'medio' | 'grande', readonly Casulo[]>> = {
  pequeno: [
    [-0.18, -0.16, 0.36, true],
    [0.34, 0.04, 0.24],
    [-0.3, 0.38, 0.19],
    [0.12, 0.42, 0.13],
  ],
  medio: [
    [-0.36, -0.42, 0.2],
    [0.08, -0.3, 0.3, true],
    [0.5, -0.2, 0.17],
    [-0.4, 0.02, 0.24],
    [0.36, 0.2, 0.22, true],
    [-0.06, 0.24, 0.18],
    [-0.36, 0.48, 0.13],
    [0.2, 0.56, 0.1],
  ],
  grande: [
    [-0.44, -0.5, 0.16],
    [0.3, -0.56, 0.13],
    [-0.08, -0.38, 0.27, true],
    [0.46, -0.24, 0.19],
    [-0.5, -0.12, 0.2, true],
    [0.18, -0.02, 0.24],
    [-0.2, 0.12, 0.2],
    [0.56, 0.22, 0.14],
    [-0.5, 0.34, 0.15],
    [0.22, 0.38, 0.21, true],
    [-0.16, 0.52, 0.13],
    [0.5, 0.56, 0.09],
    [-0.42, 0.66, 0.08],
  ],
}

/** A altura de cada casulo, em raios dele (a sombra e a 3/4): a bufa-de-lobo é mais redonda que alta. */
const ALTURA_EM_RAIOS = 1.1
/** O bege-pálido da casca, a casca escura das bolinhas, o furo e a boca do furo, e o úmido do chão. */
const BEGE: MaterialDaPeca = { classe: 'liso', rgb: [0xcb, 0xbf, 0xa1] }
const PINTA = [0x7a, 0x6a, 0x52] as const
const FURO: MaterialDaPeca = { classe: 'liso', rgb: [0x4a, 0x40, 0x34] }
const UMIDO = [0x30, 0x36, 0x2b] as const
/** O escuro em que o pixel escuro demais é levantado: o pardo do furo, não a nogueira. */
const ESCURO = [0x4c, 0x43, 0x38] as const
/** As bolinhas da casca: o passo da grade (px no casulo de raio 10), o tamanho e o quanto escurecem. */
const GRADE_DAS_PINTAS = 3.4
const PINTA_RAIO = 0.62
const PINTA_FORCA = 0.55

/**
 * A casca: o bege um nada mais quente embaixo, as bolinhas escuras soltas numa grade torta (mais miúdas e raras no
 * alto, onde a casca estica) e o ruído fosco. `r` e (cx, cy) são do casulo.
 */
function texDaCasca(cx: number, cy: number, r: number, semente: number): Textura {
  const passoDaGrade = GRADE_DAS_PINTAS * Math.max(0.6, r / 10)
  return (_u, _v, x, y, _p, s) => {
    const lx = x - cx
    const ly = y - cy
    const rr = Math.hypot(lx, ly) / r
    const gx = Math.floor(lx / passoDaGrade)
    const gy = Math.floor(ly / passoDaGrade)
    let pinta = 0
    for (let j = -1; j <= 1; j += 1) {
      for (let i = -1; i <= 1; i += 1) {
        const ix = gx + i
        const iy = gy + j
        if (hash(ix + semente, iy, 7713) > 0.62) continue
        const px = (ix + 0.2 + 0.6 * hash(ix, iy + semente, 7714)) * passoDaGrade
        const py = (iy + 0.2 + 0.6 * hash(ix + semente, iy, 7715)) * passoDaGrade
        const raio = PINTA_RAIO * passoDaGrade * (0.18 + 0.2 * hash(ix, iy, 7716 + semente)) * (0.6 + 0.4 * rr)
        pinta = Math.max(pinta, passo(raio, raio * 0.35, Math.hypot(lx - px, ly - py)))
      }
    }
    const quente = 0.05 * passo(-0.2, 0.9, ly / r)
    s[0] += 6 * quente
    s[3] += ruido(x * 0.4 + semente, y * 0.4) * 0.04 - pinta * PINTA_FORCA * 0.35
    for (let k = 0; k < 3; k += 1) s[k] += (PINTA[k] - s[k]) * pinta * PINTA_FORCA
  }
}

function montarCacho(cacho: readonly Casulo[]): MontarMovel {
  return (c, cena) => {
    const { hw, hh, peca: P } = c
    const L = cena.partes
    const R = Math.min(hw, hh)
    if (!(R > 0)) return
    cena.corDoPiso = ESCURO

    // O ANEL ÚMIDO: a mancha mole debaixo do cacho todo, mais escura no meio, que passa um pouco da beira dele.
    const umido = bolha(0.02 * R, 0.06 * R, R * 0.9, R * 0.86, 7700 + cacho.length, 0.14, 0.4)
    L.push(P(umido, { classe: 'liso', rgb: UMIDO }, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.55, suave: R * 0.16, semente: 7701 }))
    L.push(P(bolha(0.04 * R, 0.08 * R, R * 0.62, R * 0.58, 7702 + cacho.length, 0.16, 1.1), { classe: 'liso', rgb: UMIDO }, { tabua: 0, bisel: 0, contorno: 0, alfa: 0.4, suave: R * 0.12, semente: 7703 }))
    // Os brotinhos soltos na beira do úmido (rentes, sem sombra).
    for (let i = 0; i < 3 + Math.round(cacho.length / 3); i += 1) {
      const a = hash(i, cacho.length, 7704) * Math.PI * 2
      const longe = R * (0.66 + 0.16 * hash(i, 1, 7705))
      const rb = R * (0.035 + 0.025 * hash(i, 2, 7706))
      L.push(P(elipse(Math.cos(a) * longe, Math.sin(a) * longe * 0.94, rb, rb * 0.9), BEGE, { tabua: 0, bisel: rb * 0.7, tom: 0.9, contorno: 0.22, semente: 7710 + i }))
    }

    // Os CASULOS, do fundo para a frente: cada um torto, com a casca pintada, a sombra curta e, se abriu, o furo no alto.
    cacho.forEach(([fx, fy, fr, aberto], i) => {
      const [x, y, r] = [fx * R, fy * R, fr * R]
      const forma = bolha(x, y, r, r * 0.94, 7720 + i * 7 + cacho.length, 0.07, hash(i, 3, 7721) * 3)
      cena.sombras.push({ forma, z: r * ALTURA_EM_RAIOS, forca: 0.3 }, contato(forma, 0.34))
      const tom = 0.92 + 0.12 * hash(i, 4, 7722)
      L.push(P(forma, BEGE, { tabua: 0, bisel: r * 0.78, tom, contorno: 0.24, textura: texDaCasca(x, y, r, i * 13 + cacho.length), semente: 7730 + i, projeta: { dist: Math.max(1, r * 0.18), forca: 0.24 } }))
      if (aberto === true) {
        // O furo um pouco para cima à esquerda do meio (o alto do casulo visto de cima), a boca rasgada e mais clara.
        const [ox, oy] = [x - r * 0.12, y - r * 0.16]
        L.push(P(bolha(ox, oy, r * 0.34, r * 0.3, 7740 + i, 0.22, 0.6), BEGE, { tabua: 0, bisel: r * 0.1, tom: tom * 1.06, contorno: 0.18, semente: 7741 + i }))
        L.push(P(bolha(ox, oy, r * 0.22, r * 0.19, 7742 + i, 0.25, 1.3), FURO, { tabua: 0, bisel: 0, contorno: 0.1, recesso: { k: r * 0.16, forca: 0.45 }, semente: 7743 + i }))
      }
    })
  }
}

export const montarFungosPequenos: MontarMovel = montarCacho(CACHOS.pequeno)
export const montarFungosMedios: MontarMovel = montarCacho(CACHOS.medio)
export const montarFungosGrandes: MontarMovel = montarCacho(CACHOS.grande)
