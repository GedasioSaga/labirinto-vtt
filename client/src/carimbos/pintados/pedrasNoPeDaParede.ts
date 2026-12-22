/**
 * PEDRAS NO PÉ DA PAREDE (22/12/2026): pedras coladas umas nas outras que saem de baixo da parede, vistas de cima. Como lê
 * a 25% de zoom: um cordão de topos claros com o escuro cheio nos vãos, reto de um lado e desmanchando em pedrisco do
 * outro. Disfarça a emenda da parede com o chão. Tentado e não serviu: pedra de tampo liso com a quina macia, que de
 * longe virava uma fileira de dentes; por isso cada encosta tem um tom e o tampo da grande tem dois planos.
 *
 * TEM LADO CERTO: sem giro, a parede fica no alto do quadro, e o giro leva a parede junto (a da direita é 90 graus). As
 * pedras são cortadas em linha reta ali, sem chanfro na beira cortada, como quem some debaixo dela. O giro e o desenho são
 * independentes: qualquer dos oito serve em qualquer rumo.
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, ruido, type Cena, type MaterialDaPeca } from '../../texturas/meioTermo/moveis/motor'
import { sorteioDaPeca, VOLTA } from './_folha'
import { ARDOSIA, atravessada, corDoVao, cortada, formaDaPedra, GRANITO, ladosDaOval, MACIO, noGiro, porTrinca, rochaEscrita, TERRA, texturaDaPedra, vaosEntre, type Corte, type PedraEscrita } from './_pedrasDeBeira'
import { espalharPunhado } from './_punhado'
import { formaDaRocha, type TonsDaRocha } from './_rocha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1.6
/** A que distância do meio do quadro fica a beira da parede, em casas: quem encosta a peça por código usa este número. */
export const PAREDE_DAS_PEDRAS_EM_CASAS = 0.35
const PAREDE = PAREDE_DAS_PEDRAS_EM_CASAS * 56

interface Monte {
  /** De fora da parede para dentro: a primeira fica embaixo das outras. A distância é contada da face da parede. */
  readonly pedras: readonly PedraEscrita[]
  /** Quantos pedriscos, em quantos ninhos e o meio deles ao longo da parede. */
  readonly pedrisco: number
  readonly ninhos: number
  readonly doMeio: number
  /** A trinca da maior, no mesmo lugar escrito das pedras. */
  readonly trinca?: readonly Ponto[]
}

const MONTES: readonly Monte[] = [
  // Cordão cheio, de ponta a ponta.
  {
    pedras: [
      [-38, 16, 5.5, 4.6, 0, 3, 'quina'], [-18, 17, 8, 6.5, 20, 4, 'quina'], [6, 20, 7, 6, -12, 3.6, 'quina'], [31, 18, 6.5, 5.5, 8, 3.4, 'quina'],
      [38, 4, 8, 9, 0, 5, 'quina'], [-29, 5, 15, 13, -8, 7, 'quina'], [19, 6, 17, 13, 4, 7.5, 'quina'], [-6, 4, 14, 15, 10, 8, 'quina'],
    ],
    pedrisco: 18, ninhos: 5, doMeio: 0,
  },
  // Punhado de três.
  {
    pedras: [[-23, 9, 9, 8, 14, 4.6, 'quina'], [18, 10, 11, 9.5, -16, 5.5, 'quina'], [-4, 6, 19, 15, -6, 9, 'quina']],
    pedrisco: 9, ninhos: 3, doMeio: 2, trinca: [[-12, 1], [-8, 5], [-7, 10], [-1, 13]],
  },
  // Mais alto no meio.
  {
    pedras: [
      [2, 24, 9, 7, 0, 4.2, 'quina'], [-30, 7, 11, 9, 8, 5, 'quina'], [30, 6, 12, 10, -6, 5.5, 'quina'], [-16, 15, 12, 9, 18, 6, 'quina'],
      [16, 17, 11, 9, -14, 5.5, 'quina'], [-1, 8, 20, 17, 5, 11, 'quina'],
    ],
    pedrisco: 14, ninhos: 4, doMeio: 0, trinca: [[6, 1], [3, 6], [5, 10], [1, 15]],
  },
  // Com pedrisco na frente.
  {
    pedras: [[34, 5, 8, 7, 0, 4, 'quina'], [-26, 4, 14, 11, 6, 6.5, 'quina'], [17, 4, 13, 12, -10, 6.5, 'quina'], [-3, 5, 12, 10, 12, 5.5, 'quina']],
    pedrisco: 40, ninhos: 6, doMeio: -4,
  },
  // Que acaba em pedra solta.
  {
    pedras: [
      [34, 13, 7, 6, 25, 4, 'quina'], [19, 6, 6, 6, 0, 3.4, 'quina'], [-18, 20, 8, 6.5, -14, 4, 'quina'], [8, 5, 9.5, 9, 10, 5, 'quina'],
      [-8, 5, 12, 12, -8, 6.5, 'quina'], [-28, 6, 16, 15, 4, 8.5, 'quina'],
    ],
    pedrisco: 14, ninhos: 4, doMeio: 6, trinca: [[-36, 3], [-31, 6], [-30, 10], [-25, 13]],
  },
  // Lisas e redondas.
  {
    pedras: [
      [-32, 19, 5, 4.5, 0, 2.6, 'seixo'], [24, 17, 5.5, 5, 20, 2.8, 'seixo'], [-14, 18, 8, 7, -12, 4, 'seixo'], [8, 20, 7.5, 6.5, 8, 3.8, 'seixo'],
      [35, 6, 8, 7.5, 0, 4.4, 'seixo'], [-25, 5, 14, 12, 10, 7, 'seixo'], [20, 4, 12, 11, -8, 6.4, 'seixo'], [-3, 6, 15, 13, -6, 8, 'seixo'],
    ],
    pedrisco: 10, ninhos: 4, doMeio: 0,
  },
  // Cordão de lajes compridas.
  {
    pedras: [
      [-34, 16, 6, 5, 0, 3, 'quina'], [38, 17, 5, 4.5, 14, 2.8, 'quina'], [-13, 15, 9, 6.5, 6, 4, 'quina'], [13, 19, 8.5, 6, -10, 3.8, 'quina'],
      [26, 4, 14, 14, 8, 7.5, 'quina'], [-26, 4, 17, 10, -5, 6, 'quina'], [2, 6, 16, 12, 4, 7, 'quina'],
    ],
    pedrisco: 16, ninhos: 5, doMeio: 0,
  },
  // Dois montes com um vão no meio.
  {
    pedras: [[21, 17, 6, 5, 10, 3, 'quina'], [-9, 10, 8, 7.5, 0, 4.2, 'quina'], [16, 4, 10, 9, -8, 5, 'quina'], [-25, 5, 14, 13, 8, 7, 'quina'], [29, 7, 12, 11, 14, 6.5, 'quina']],
    pedrisco: 16, ninhos: 5, doMeio: 2,
  },
]

/** O quarto das pedras que leva neve no irmão nevado: as mais altas pegam primeiro. */
const NEVE: Rgb = rgb('#e2e8ea')
const NEVE_NA_BEIRA: Rgb = rgb('#aebcc4')

function pedras(id: string, nome: string, tons: TonsDaRocha, temNeve = false): CarimboPintado {
  const material: MaterialDaPeca = { classe: 'pedra', pedra: 'granito', rgb: tons[1] }
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = [0x45, 0x43, 0x40]
    const sorte = sorteioDaPeca(c.semente, 7600)
    const monte = MONTES[c.semente % MONTES.length]
    const lugar = (ao: number, fora: number): Ponto => noGiro(c.giro, ao, fora - PAREDE)
    const parede: Corte = { nx: -Math.sin(c.giro), ny: Math.cos(c.giro), c: -PAREDE }

    // ---------- o pedrisco, por baixo de tudo ----------
    const graos = espalharPunhado({
      quantos: monte.pedrisco,
      ninhos: monte.ninhos,
      alcance: 11,
      semente: 7610 + c.semente,
      raioMenor: 1.05,
      raioMaior: 3.4,
      vao: 0.6,
      limite: CASAS * 28 * 0.97,
      lugar: (a, b): Ponto => lugar(monte.doMeio + (a * 2 - 1) * 36, 21 + 11 * b),
    })
    for (const { x, y, raio, numero } of graos) porCaco(c, cena, x, y, raio, numero, tons, sorte)

    // ---------- as pedras ----------
    const rochas = monte.pedras.map(([ao, fora, ...resto], k) => rochaEscrita([ao, fora - PAREDE, ...resto], c.giro, sorteioDaPeca(c.semente, 7630 + k * 13)))
    const formas = rochas.map((r, k) => formaDaPedra(r, monte.pedras[k][6]))
    // O escuro para um tico antes das pedras: na linha do corte ele não pode aparecer.
    const vaos = cortada(vaosEntre(formas, 3.2, 1.6), { ...parede, c: parede.c + 0.8 })
    cena.sombras.push(contato(vaos, 0.3))
    cena.partes.push(c.peca(vaos, { classe: 'liso', rgb: corDoVao(tons) }, { bisel: 0, contorno: 0, suave: 1, semente: 60 }))
    const maisAltas = rochas.map((r, k) => ({ alto: r.alto, k })).sort((a, b) => b.alto - a.alto)
    const nevadas = new Set(temNeve ? maisAltas.slice(0, Math.max(1, Math.round(rochas.length / 4))).map((r) => r.k) : [])
    rochas.forEach((rocha, k) => {
      const tom = 0.93 + 0.14 * sorte(k, 3)
      cena.sombras.push(contato(cortada(formas[k], parede), 0.24))
      cena.partes.push(
        c.peca(atravessada(formas[k], parede), material, {
          bisel: 1.3,
          contorno: 0.16,
          tom,
          semente: 70 + k * 3,
          textura: texturaDaPedra(rocha, tons, { macio: MACIO[monte.pedras[k][6]], grao: 0.4, corte: parede, acabar: nevadas.has(k) ? nevar(rocha.alto) : undefined }),
          projeta: { dist: 1.6 + rocha.alto * 0.22, forca: 0.36, suave: 1.6 },
        }),
      )
    })
    if (monte.trinca !== undefined && !temNeve) porTrinca(c, cena, monte.trinca.map(([ao, fora]) => lugar(ao, fora)), tons, 160)
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 0.3, sombra: 'deitada', montar })
}

/** A neve do tampo: cobre o alto da pedra e para em ondas antes da encosta, com a beira azulada de quem tem espessura. */
function nevar(alto: number): (x: number, y: number, z: number, s: Float32Array) => void {
  return (x, y, z, s) => {
    const nevou = z + ruido(x * 0.24, y * 0.24) * alto * 0.36
    const cobre = passoSuave(alto * 0.6, alto * 0.72, nevou)
    // A faceta aparece por baixo da neve: branca por igual ela era um remendo de papel.
    const faceta = passoSuave(118, 212, s[0])
    const meio = passoSuave(alto * 0.68, alto * 0.92, nevou) * (0.45 + 0.55 * faceta)
    for (let q = 0; q < 3; q += 1) s[q] += (NEVE_NA_BEIRA[q] + (NEVE[q] - NEVE_NA_BEIRA[q]) * meio - s[q]) * cobre
    s[3] *= 1 - cobre * 0.8
    s[6] *= 1 - cobre
  }
}

/** Um pedrisco: um caco de cinco lados, com a sombrinha dele. */
function porCaco(c: ContextoDoCarimbo, cena: Cena, x: number, y: number, raio: number, numero: number, tons: TonsDaRocha, sorte: (i: number, k: number) => number): void {
  const eixo = sorte(numero, 14) * VOLTA
  const forma = formaDaRocha({
    x,
    y,
    alto: 0,
    pende: [0, 0],
    lascas: [],
    canto: raio * 0.32,
    lados: ladosDaOval(raio * (1.02 + 0.2 * sorte(numero, 13)), raio * 0.84, eixo, raio < 1.6 ? 4 : 5, 0.36, (i, k) => sorte(numero * 9 + i, 15 + k)),
  })
  const cor = misturar(tons[0], tons[2], 0.15 + 0.75 * sorte(numero, 16))
  cena.sombras.push({ forma, z: 1 + raio * 0.7, suave: 0.8 + raio * 0.12, forca: 0.28 })
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: cor }, { bisel: Math.min(1.5, raio * 0.42), contorno: 0.16, semente: numero + 1 }))
}

export const carimbo = pedras('pedras-no-pe-da-parede', 'Pedras encostadas na parede', GRANITO)
export const ardosia = pedras('pedras-no-pe-da-parede-ardosia', 'Pedras de ardósia na parede', ARDOSIA)
export const terra = pedras('pedras-no-pe-da-parede-terra', 'Pedras de terra na parede', TERRA)
export const nevado = pedras('pedras-no-pe-da-parede-nevado', 'Pedras nevadas na parede', GRANITO, true)

export const paleta: readonly Rgb[] = [...GRANITO, ...ARDOSIA, ...TERRA, NEVE]
