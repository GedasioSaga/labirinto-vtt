/**
 * TÁBUAS SOLTAS (22/12/2026): tábuas inteiras deitadas no chão, com o veio, o nó, o prego com a nódoa de ferrugem e uma
 * ponta quebrada em bicos. Vão em ponte caída, naufrágio, porto, obra e casa em ruína. Como lê a 25% de zoom: duas ou três
 * ripas cor de mel, cada uma num rumo, com o chão aparecendo entre elas.
 *
 * Por que assim: o arranjo é escrito à mão, desenho por desenho, porque sorteado as tábuas se empilhavam ou formavam
 * figura. A sombra é pintada tábua por tábua: a do programa desloca a peça inteira e deixava a tábua no ar.
 * O que não serviu: a cor do inventário crua (salmão, acima do teto de saturação); o nó no meio da tábua, que lia como
 * furo de maçaneta; e a quebra só na silhueta, sem o miolo claro, que lia como tábua recortada a tesoura.
 */
import { misturar, type Rgb } from '../../texturas/ruido'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import { girar } from './_entulho'
import { sorteioDaPeca } from './_folha'
import { CERNE, MADEIRAS, porFarpa, porPedaco, type Madeira, type Pedaco, type Ponta, type Sorte } from './_madeiraCaida'
import { CORES_DA_AGUA, porBoiando, type Mergulho } from './_madeiraNaAgua'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56
const CASAS = 1.8
const CASAS_DO_GRUPO = 2.2

/** Uma tábua: da ponta serrada à quebrada (px, com o carimbo sem giro), a largura e a madeira. A última é a de cima. */
type Tabua = readonly [x0: number, y0: number, x1: number, y1: number, largura: number, madeira: Madeira, pontas?: readonly [Ponta, Ponta]]
type Arranjo = readonly Tabua[]

/** A cara da família: duas ou três caídas ao acaso, sem formar figura. Girar troca o arranjo. */
const AO_ACASO: readonly Arranjo[] = [
  [[-34, 31, 30, 9, 12, 'madeira'], [-45, -5, 43, -15, 14, 'pinho']],
  [[-39, -23, 21, -38, 11, 'escura'], [-11, 20, 34, 31, 12, 'pinho'], [-45, 11, 38, -13, 14, 'pinho']],
  [[12, -43, 34, 27, 12, 'pinho'], [-46, 5, 31, -9, 15, 'madeira']],
  [[-43, -10, -25, 38, 10, 'escura'], [42, 7, -36, 23, 13, 'madeira'], [-29, -36, 40, -9, 13, 'pinho']],
  [[-43, 19, 14, 37, 12, 'pinho'], [-36, -29, 42, 15, 15, 'pinho']],
  [[25, -37, 44, -3, 10, 'pinho'], [-9, -46, 2, 13, 13, 'madeira'], [-37, 25, 41, 12, 14, 'pinho']],
  // Uma tábua só, partida ao meio e meio desencontrada, e a curta que caiu perto.
  [[-13, 32, 25, 37, 10, 'pinho'], [-46, -12, -3, -2, 14, 'madeira'], [45, 11, 6, 1, 14, 'madeira']],
  [[31, -33, -25, -20, 12, 'escura'], [-31, 33, 9, 13, 12, 'pinho'], [-43, -3, 44, 13, 14, 'pinho']],
]

const UMA: readonly Arranjo[] = [
  [[-46, 4, 44, -5, 14, 'pinho']],
  [[45, 8, -42, -3, 12, 'madeira']],
  [[-40, -3, 41, 5, 16, 'escura']],
  [[-47, -2, 45, 3, 11, 'pinho']],
  [[38, -4, -40, 3, 15, 'madeira', ['lascada', 'lascada']]],
  [[-46, 2, 43, -2, 13, 'funda']],
  [[44, 4, -45, -4, 16, 'pinho', ['serrada', 'rasgada']]],
  [[-43, -5, 44, 6, 13, 'madeira']],
]

const EM_V: readonly Arranjo[] = [
  [[-38, -6, 25, 30, 12, 'madeira'], [-44, 4, 42, -17, 14, 'pinho']],
  [[42, -8, -22, 36, 15, 'pinho'], [40, -20, -43, -8, 13, 'escura']],
  [[4, -40, 30, 28, 11, 'pinho'], [-6, -44, -20, 39, 14, 'madeira']],
  [[-40, 2, 34, 27, 15, 'pinho'], [-42, -12, 38, -26, 12, 'pinho']],
  [[-30, 4, 10, 38, 14, 'escura'], [-46, 8, 44, -4, 13, 'madeira']],
  [[30, -34, 24, 40, 12, 'madeira'], [20, -42, -29, 35, 15, 'pinho']],
  // Uma tábua só, partida no meio: as duas metades se abrem da quebra.
  [[-45, -14, 1, 9, 14, 'pinho'], [45, -18, 5, 14, 14, 'pinho']],
  [[42, 18, -37, 30, 12, 'funda'], [44, 14, -39, -20, 14, 'madeira']],
]

const EM_CRUZ: readonly Arranjo[] = [
  [[-46, -8, 44, 12, 14, 'pinho'], [-8, 42, 28, -38, 12, 'madeira']],
  [[-42, 20, 42, -10, 12, 'escura'], [-34, -28, 26, 38, 15, 'pinho']],
  [[-46, 8, 44, -9, 15, 'madeira'], [26, -37, -8, 35, 11, 'pinho']],
  [[38, 24, -40, -20, 13, 'pinho'], [38, -22, -28, 36, 13, 'madeira']],
  [[-44, 12, 45, 2, 12, 'pinho'], [-34, -32, -2, 42, 14, 'escura']],
  [[-24, 40, 30, -34, 15, 'madeira'], [-44, -14, 36, 22, 11, 'pinho']],
  [[44, -14, -44, -4, 14, 'pinho'], [30, -36, -2, 45, 13, 'madeira']],
  [[-36, -28, 42, 18, 11, 'funda'], [-42, 14, 38, -16, 15, 'pinho']],
]

const EM_LEQUE: readonly Arranjo[] = [
  [[-40, 20, 28, 38, 12, 'madeira'], [-46, 11, 44, 5, 14, 'pinho'], [-43, 2, 39, -25, 12, 'pinho']],
  [[-8, -44, -35, 28, 13, 'pinho'], [10, -42, 32, 30, 12, 'escura'], [0, -46, 3, 44, 14, 'pinho']],
  [[42, -6, -34, -33, 12, 'pinho'], [46, 2, -44, 0, 11, 'madeira'], [42, 12, -29, 37, 15, 'pinho']],
  [[-34, 34, 14, -39, 13, 'madeira'], [-28, 38, 41, 3, 12, 'pinho'], [-38, 26, -26, -35, 11, 'pinho']],
  [[-46, -10, 37, -29, 14, 'pinho'], [-44, 14, 35, 34, 13, 'pinho'], [-47, 0, 44, 6, 12, 'escura']],
  [[24, 40, -39, -9, 12, 'pinho'], [30, 36, 5, -44, 15, 'madeira'], [36, 28, 40, -27, 11, 'pinho']],
  [[44, 18, -40, 22, 14, 'escura'], [46, 8, -43, -16, 13, 'pinho'], [40, -2, -13, -40, 12, 'pinho']],
  [[-30, -36, 35, -28, 11, 'pinho'], [-36, -28, 39, 20, 14, 'pinho'], [-42, -20, -9, 42, 13, 'madeira']],
]

/** Cinco caídas juntas, cada uma num rumo e uma curta de lado. Com três quase paralelas e uma por cima, liam como grade e como contagem de risco. */
const GRUPO: readonly Arranjo[] = [
  [[-50, -26, 40, -14, 13, 'madeira'], [-50, 18, -18, 46, 11, 'escura'], [44, -34, -14, 40, 14, 'pinho'], [-40, 6, 48, 28, 12, 'pinho'], [18, -50, 28, 42, 13, 'pinho']],
  [[-36, 42, 46, 34, 12, 'escura'], [28, -46, 53, -8, 11, 'pinho'], [-46, 28, 46, 6, 14, 'madeira'], [-52, 16, 26, -40, 13, 'pinho'], [-18, -48, 18, 42, 13, 'pinho']],
  [[50, -16, -40, -34, 13, 'pinho'], [28, 24, 46, -34, 11, 'escura'], [-50, -2, 26, 42, 14, 'madeira'], [44, 6, -42, 30, 12, 'pinho'], [-6, -53, 8, 36, 13, 'pinho']],
  [[-20, -50, -38, 38, 13, 'pinho'], [52, -14, -42, 8, 12, 'madeira'], [-2, -48, 40, 32, 14, 'pinho'], [16, 52, 50, 24, 11, 'funda'], [-26, 46, 30, -30, 13, 'pinho']],
  [[-52, 14, 28, 44, 14, 'pinho'], [14, -52, 50, -28, 11, 'pinho'], [50, 28, -20, -40, 13, 'escura'], [-48, -26, 44, -18, 12, 'pinho'], [-34, -40, 0, 46, 13, 'madeira']],
  [[46, -30, -42, -38, 14, 'pinho'], [42, 10, 20, 50, 11, 'escura'], [-52, -8, 24, 44, 13, 'pinho'], [52, 0, -36, 24, 12, 'madeira'], [16, -50, -14, 36, 13, 'pinho']],
  [[-40, -36, 6, 42, 14, 'pinho'], [20, -50, 36, 36, 13, 'funda'], [-36, 34, 14, 50, 11, 'madeira'], [-54, 10, 40, -16, 12, 'pinho'], [50, 16, -26, -34, 13, 'pinho']],
  [[-36, 40, 26, -42, 13, 'madeira'], [50, 20, 18, 48, 11, 'escura'], [48, -26, -32, -44, 12, 'pinho'], [-52, -14, 42, 10, 14, 'pinho'], [-42, 26, 48, 24, 13, 'pinho']],
]

/** Uma tábua na água: a mesma linha das outras, e o que a água cobre. */
type Boia = readonly [tabua: Tabua, mergulho: Mergulho]

const BOIANDO: readonly (readonly Boia[])[] = [
  [[[-44, 8, 42, -12, 14, 'pinho'], { lado: 1, linha: 0.25 }]],
  [[[40, -26, -38, -16, 12, 'madeira'], { lado: 1, linha: -0.1 }], [[-42, 6, 40, 24, 14, 'pinho'], { lado: 1, linha: 0.45 }]],
  [[[-36, -30, 30, 34, 13, 'pinho'], { lado: 0, linha: 0 }], [[-44, 12, 42, -8, 14, 'madeira'], { lado: 1, linha: 0.5 }]],
  [[[-14, 27, 20, 32, 9, 'escura'], { lado: 1, linha: 0.1 }], [[44, -6, -42, 4, 15, 'pinho'], { lado: -1, linha: -0.3 }]],
  // A mesma tábua partida, cada metade afundando pela ponta serrada ou pela quebra.
  [[[-46, -12, -2, 6, 13, 'pinho'], { lado: 1, linha: 0.2 }], [[44, -20, 6, 12, 13, 'pinho'], { lado: -1, linha: -0.35 }]],
  [[[-40, -4, 40, -28, 12, 'madeira'], { lado: 1, linha: 0.1 }], [[-42, 8, 30, 34, 14, 'pinho'], { lado: 1, linha: -0.1 }]],
  [[[-38, -20, -4, -34, 10, 'madeira'], { lado: 1, linha: 0.2 }], [[36, -34, -22, 38, 14, 'pinho'], { lado: 1, linha: 0.35 }]],
  [[[-42, -8, 4, -26, 12, 'pinho'], { lado: 1, linha: 0.3 }], [[44, -6, 2, 6, 11, 'madeira'], { lado: 1, linha: 0 }], [[-30, 24, 26, 34, 13, 'pinho'], { lado: 1, linha: 0.4 }]],
]

interface Jeito {
  /** A madeira de todas, no lugar da escrita no arranjo. */
  readonly cinza?: true
}

function daLinha(c: ContextoDoCarimbo, [x0, y0, x1, y1, largura, madeira, pontas]: Tabua, k: number, sorte: Sorte, jeito: Jeito): Pedaco {
  const comprida = Math.hypot(x1 - x0, y1 - y0) > 60
  return {
    de: girar(c.giro, x0, y0),
    ate: girar(c.giro, x1, y1),
    largura,
    cor: MADEIRAS[jeito.cinza ? 'velha' : madeira],
    pontas: pontas ?? ['serrada', sorte(1, 5) < 0.8 ? 'lascada' : 'rasgada'],
    numero: k + 1,
    veios: Math.round(largura / 3.8),
    nos: sorte(1, 1) < 0.3 ? 0 : comprida && sorte(1, 1) > 0.8 ? 2 : 1,
    pregos: sorte(1, 2) < 0.5 ? 2 : sorte(1, 2) < 0.86 ? 1 : 0,
    rachas: sorte(1, 3) < 0.6 ? 1 : 2,
    cavacos: sorte(1, 6) < 0.35 ? 0 : sorte(1, 6) < 0.8 ? 1 : 2,
    gasta: jeito.cinza ? 1 : 0,
  }
}

/** Uma ou duas farpas que caíram da quebra, soltas na frente dela e sem sair do quadro. Encostadas na ponta, liam como rabo da tábua. */
function porFarpasDaQuebra(c: ContextoDoCarimbo, cena: Cena, t: Pedaco, casas: number, sorte: Sorte): void {
  const rumo = Math.atan2(t.ate[1] - t.de[1], t.ate[0] - t.de[0])
  const cabe = (casas / 2) * PX - 6
  const quantas = 1 + Math.floor(sorte(1, 8) * 1.9)
  for (let k = 0; k < quantas; k += 1) {
    const lado = (k === 0 ? 1 : -1) * (sorte(1, 9) < 0.5 ? 1 : -1)
    const longe = 4 + 5 * sorte(2 + k, 9)
    const deLado = lado * t.largura * (0.3 + 0.5 * sorte(2 + k, 10))
    const x = t.ate[0] + Math.cos(rumo) * longe - Math.sin(rumo) * deLado
    const y = t.ate[1] + Math.sin(rumo) * longe + Math.cos(rumo) * deLado
    if (Math.max(Math.abs(x), Math.abs(y)) > cabe) continue
    porFarpa(c, cena, x, y, rumo + lado * (0.7 + 1.1 * sorte(2 + k, 11)), 7 + 6 * sorte(2 + k, 12), 1.7 + 0.6 * sorte(2 + k, 13), misturar(t.cor, CERNE, 0.35 * sorte(2 + k, 14)), 20 + t.numero * 4 + k, sorte, t.gasta)
  }
}

function montar(c: ContextoDoCarimbo, cena: Cena, casas: number, arranjo: Arranjo, jeito: Jeito): void {
  arranjo.forEach((linha, k) => {
    const sorte = sorteioDaPeca(c.semente, (jeito.cinza ? 12100 : 9100) + k * 71)
    const tabua = daLinha(c, linha, k, sorte, jeito)
    if (sorte(1, 7) < 0.55) porFarpasDaQuebra(c, cena, tabua, casas, sorte)
    porPedaco(c, cena, tabua, sorte, { z: 3 + k * 0.9, tom: 0.93 + 0.11 * sorte(1, 4) })
  })
}

function tabuas(id: string, nome: string, casas: number, desenhos: readonly Arranjo[], jeito: Jeito = {}): CarimboPintado {
  return carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar: (c, cena) => montar(c, cena, casas, desenhos[c.semente % desenhos.length], jeito) })
}

function montarNaAgua(c: ContextoDoCarimbo, cena: Cena): void {
  BOIANDO[c.semente % BOIANDO.length].forEach(([linha, mergulho], k) => {
    const sorte = sorteioDaPeca(c.semente, 9400 + k * 71)
    porBoiando(c, cena, daLinha(c, linha, k, sorte, {}), mergulho, sorte, 0.93)
  })
}

export const carimbo = tabuas('tabuas-soltas', 'Tábuas soltas', CASAS, AO_ACASO)
export const uma = tabuas('tabuas-soltas-uma', 'Tábua solta', CASAS, UMA)
export const emV = tabuas('tabuas-soltas-em-v', 'Duas tábuas em V', CASAS, EM_V)
export const emCruz = tabuas('tabuas-soltas-em-cruz', 'Duas tábuas em cruz', CASAS, EM_CRUZ)
export const emLeque = tabuas('tabuas-soltas-em-leque', 'Três tábuas em leque', CASAS, EM_LEQUE)
export const grupo = tabuas('tabuas-soltas-grupo', 'Monte de tábuas', CASAS_DO_GRUPO, GRUPO)
export const velhas = tabuas('tabuas-soltas-velhas', 'Tábuas velhas', CASAS, AO_ACASO, { cinza: true })

/** Só serve em cima da água. */
export const boiando = carimboPintado({ id: 'tabuas-soltas-boiando', nome: 'Tábuas boiando', casas: CASAS, altura: 0, sombra: 'nenhuma', montar: montarNaAgua })

export const paleta: readonly Rgb[] = [...Object.values(MADEIRAS), CERNE, ...CORES_DA_AGUA]
