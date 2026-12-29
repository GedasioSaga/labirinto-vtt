/**
 * CAVERNA COM VEIO DE CRISTAL (29/12/2026, `docs/planos/subsolo/LISTA.md`): a pedra calma da caverna lisa cortada por veios de cristal. Como
 * lê a 25% de zoom: chão de pedra com riscos tortos de cor, que engrossam, afinam e somem.
 *
 * O veio é onde um ruído largo cruza o zero: por isso ele serpenteia e se junta com outro sem emenda. Dentro dele o cristal é um monte de
 * lascas apertadas, cada uma num tom e com um lado aceso; na beira a pedra escurece, como se o cristal estivesse encravado. O brilho aqui é
 * só cor: quem ilumina de verdade é a peça "Cristais que brilham".
 */
import { fbm, empacotar, hash, luz, misturar, passoSuave, rgb, valor, vizinhos, type Rgb } from '../ruido'
import { AZULADA, lisa, VIDA_DA_PEDRA, type Pedra } from './cavernaLisa'
import { formaDaPeca, type CorDoChao } from './_pisosGastos'

/** Da lasca mais funda à mais clara. */
type Cristal = readonly [Rgb, Rgb, Rgb, Rgb]

/** O campo do veio é medido uma vez nesta grade e esticado entre os cantos: por texel, custava o triplo do ladrilho inteiro. */
const GRADE = 256
/** Quanto do ruído em volta do zero é veio, no lugar em que ele é mais grosso. */
const GROSSO = 0.034
/** A grossura do fio que liga os trechos, em parte de `GROSSO`. */
const FIO = 0.13
/** As lascas por lado do ladrilho. */
const LASCAS = 88
const RUMO_DA_LUZ = Math.SQRT1_2

interface Campo {
  readonly veio: Float32Array
  readonly grosso: Float32Array
}

function medirCampo(semente: number): Campo {
  const veio = new Float32Array(GRADE * GRADE)
  const grosso = new Float32Array(GRADE * GRADE)
  for (let j = 0; j < GRADE; j += 1) {
    for (let i = 0; i < GRADE; i += 1) {
      const [u, v] = [i / GRADE, j / GRADE]
      veio[j * GRADE + i] = fbm(u, v, 3, 4, semente)
      // O veio engrossa em trechos; entre um e outro sobra um fio, senão os pedaços soltos liam lagartas espalhadas.
      grosso[j * GRADE + i] = GROSSO * (FIO + (1 - FIO) * passoSuave(0.02, 0.34, fbm(u, v, 4, 2, semente + 9)))
    }
  }
  return { veio, grosso }
}

function lerNaGrade(campo: Float32Array, u: number, v: number): number {
  const [x, y] = [(u - Math.floor(u)) * GRADE, (v - Math.floor(v)) * GRADE]
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [fx, fy] = [x - i, y - j]
  const em = (a: number, b: number): number => campo[(b % GRADE) * GRADE + (a % GRADE)]
  return (em(i, j) * (1 - fx) + em(i + 1, j) * fx) * (1 - fy) + (em(i, j + 1) * (1 - fx) + em(i + 1, j + 1) * fx) * fy
}

/** A lasca de cristal que cobre o ponto: o tom sorteado, o lado aceso e o risco escuro entre duas. */
function lasca(u: number, v: number, [fundo, meio, claro, aceso]: Cristal, semente: number): Rgb {
  let [perto, segunda] = [Infinity, Infinity]
  let [qual, lx, ly] = [0, 0, 0]
  vizinhos(u, v, LASCAS, semente, 0.42, ({ dx, dy, ix, iy }) => {
    const longe = Math.hypot(dx, dy)
    if (longe >= perto) {
      segunda = Math.min(segunda, longe)
      return
    }
    segunda = perto
    perto = longe
    qual = hash(ix, iy, semente + 2)
    lx = dx
    ly = dy
  })
  const tom = qual < 0.3 ? misturar(fundo, meio, qual / 0.3) : qual < 0.85 ? misturar(meio, claro, (qual - 0.3) / 0.55) : aceso
  const voltada = -(lx + ly) * RUMO_DA_LUZ
  // O teto do claro: acima dele a lasca acesa estourava em branco.
  return luz(tom, Math.min(0.1, voltada * 0.26) - passoSuave(0.12, 0.02, segunda - perto) * 0.26)
}

/** `desvio` anda com o veio no ladrilho, para nenhum trecho grosso cair em cima da emenda. */
function comVeio(pedra: Pedra, cristal: Cristal, semente: number, [du, dv]: readonly [number, number]): CorDoChao {
  const chao = lisa(pedra)
  let campo: Campo | null = null
  return (u, v) => {
    campo ??= medirCampo(semente)
    const cor = chao(u, v)
    const c: Rgb = [(cor >> 16) & 255, (cor >> 8) & 255, cor & 255]
    const grosso = lerNaGrade(campo.grosso, u + du, v + dv)
    // Negativo dentro do veio; a beira é roída pelo miúdo da pedra.
    const d = Math.abs(lerNaGrade(campo.veio, u + du, v + dv)) - grosso + (valor(u * 96, v * 96, 96, semente + 4) - 0.5) * 0.008
    if (d > 0.03) return cor
    if (d > 0) return empacotar(luz(misturar(c, cristal[0], passoSuave(0.03, 0, d) * 0.2), -passoSuave(0.022, 0, d) * 0.26))
    return empacotar(misturar(luz(c, -0.3), lasca(u, v, cristal, semente + 20), passoSuave(0, -0.005, d)))
  }
}

const AZUL: Cristal = [rgb('#3f6f8c'), rgb('#5f9ab4'), rgb('#8abccb'), rgb('#b9d8de')]
const AMBAR: Cristal = [rgb('#80603c'), rgb('#aa8350'), rgb('#c5a36e'), rgb('#dccba4')]
const PARDA: Pedra = { semente: 7604, base: rgb('#706659'), funda: rgb('#645b4f'), clara: rgb('#7b7164'), outra: rgb('#6f685d'), trinca: rgb('#4e463c'), trincada: 0.06 }

const NOME = 'Caverna com cristais'
const GRUPO = 'caverna-com-cristais'
export const textura = formaDaPeca(GRUPO, NOME, 'caverna-com-cristais', 'Azuis', comVeio({ ...AZULADA, semente: 7601 }, AZUL, 7651, [0, 0.805]), { ...VIDA_DA_PEDRA, meio: AZULADA.base })
export const ambar = formaDaPeca(GRUPO, NOME, 'caverna-com-cristais-ambar', 'Âmbar', comVeio(PARDA, AMBAR, 7667, [0.57, 0.754]), { ...VIDA_DA_PEDRA, tom: [4, 0, -4], meio: PARDA.base })
