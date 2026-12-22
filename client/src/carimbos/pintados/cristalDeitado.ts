/**
 * CRISTAL GRANDE DEITADO (22/12/2026): prismas enormes meio tombados, que saem do mesmo pé e apontam para o mesmo lado.
 * Como lê a 25% de zoom: um feixe de lâminas facetadas, forte no pé e quase branco na ponta, um bem maior que os outros.
 *
 * TEM LADO CERTO: sem giro, a parede fica no alto do quadro, e o pé é cortado em linha reta ali, no escuro. O de pé de
 * rocha não tem corte: vai solto na caverna, ou por cima da parede.
 *
 * O sólido e a pintura saem de `_cristais.ts`; o cristal grande mostra por dentro as quinas de trás. A sombra jogada no
 * chão é do programa.
 *
 * O que não serviu: ponta com chanfro grande, que lia como poste serrado; três lanças separadas, que liam como garra; e
 * cinco do mesmo tamanho, que liam como mão. O feixe se cobre no pé e só um cristal manda.
 */
import type { Rgb } from '../../texturas/ruido'
import { contato, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { AMBAR, AZUL, escuroDoCristal, fazerCristal, LILAS, porCristal, VERDE, VERMELHO, type EscadaDoCristal, type PinturaDoCristal } from './_cristais'
import { sorteioDaPeca } from './_folha'
import { cortada, type Corte } from './_pedrasDeBeira'
import { ARDOSIA } from './_pedrasSoltas'
import { fazerBloco, formaDoBloco, girar, pedraSolta, texturaDoBloco } from './_rochaGrande'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 4
const GRAU = Math.PI / 180
/** A que distância do meio do quadro fica a beira da parede, em casas. */
export const PAREDE_DO_DEITADO_EM_CASAS = 1.6
const PAREDE = PAREDE_DO_DEITADO_EM_CASAS * 56

/**
 * [onde nasce ao longo da parede (px), rumo em graus (90 = de frente para fora dela), até onde vai (px), largura, quanto
 * sobe, quanto roda, para que lado olha o chanfro da ponta, quanto ele come]. Do que fica embaixo ao que fica em cima.
 */
type Lanca = readonly [number, number, number, number, number, number, number, number]

/** O primeiro é o da parede do alto, o mais usado: todos tombam para o mesmo lado, e um cobre o outro. */
const TRIOS: readonly (readonly Lanca[])[] = [
  [[-29, 88, 112, 42, 12, 24, 20, 0.04], [27, 58, 134, 43, 12, 36, -14, 0.08], [-3, 72, 200, 64, 14, 28, -10, 0.06]],
  [[27, 69, 112, 36, 12, 22, 10, 0.06], [-23, 101, 146, 44, 14, 36, -20, 0.04], [2, 85, 196, 60, 12, 30, 14, 0.08]],
  [[27, 90, 92, 36, 10, 34, -12, 0.06], [-25, 118, 136, 43, 14, 24, 16, 0.04], [4, 102, 194, 58, 12, 32, 10, 0.1]],
  [[5, 82, 194, 64, 10, 30, -16, 0.06], [-29, 97, 138, 43, 16, 26, 12, 0.06], [36, 64, 96, 37, 18, 34, 0, 0.04]],
  [[-37, 93, 104, 40, 12, 26, -10, 0.06], [33, 82, 154, 47, 14, 34, 14, 0.04], [-3, 88, 192, 58, 14, 30, 0, 0.1]],
  [[31, 72, 108, 47, 14, 34, 12, 0.04], [-31, 107, 122, 51, 14, 26, -12, 0.06], [0, 91, 178, 78, 14, 30, 8, 0.08]],
  [[31, 86, 162, 50, 12, 24, 12, 0.06], [-31, 106, 98, 40, 12, 34, -14, 0.04], [-1, 94, 200, 68, 14, 30, 10, 0.08]],
  [[26, 76, 140, 38, 10, 36, -10, 0.04], [-24, 104, 110, 41, 12, 24, 18, 0.06], [0, 88, 201, 54, 12, 28, 12, 0.1]],
]

/** Cinco: os pés se cobrem, o tamanho muda muito e o maior fica fora do meio. Com o maior no meio, liam como uma mão. */
const QUINTETOS: readonly (readonly Lanca[])[] = [
  [[43, 50, 92, 34, 10, 24, 10, 0.06], [-41, 107, 104, 37, 12, 34, -10, 0.06], [22, 66, 170, 52, 12, 30, 12, 0.04], [-13, 81, 198, 66, 14, 26, -10, 0.08], [10, 75, 88, 34, 26, 32, 0, 0.06]],
  [[43, 90, 98, 36, 10, 30, 10, 0.06], [-31, 121, 110, 40, 12, 24, -10, 0.06], [-6, 112, 160, 50, 12, 34, 12, 0.06], [21, 103, 198, 62, 14, 28, -12, 0.08], [9, 110, 86, 33, 26, 30, 0, 0.06]],
  [[-2, 94, 198, 68, 12, 30, 10, 0.08], [30, 71, 152, 47, 12, 24, -12, 0.06], [-31, 109, 128, 42, 14, 34, 14, 0.04], [15, 81, 104, 37, 22, 28, 0, 0.06], [-15, 101, 78, 31, 26, 32, -10, 0.06]],
  [[42, 60, 84, 32, 10, 34, 0, 0.06], [-41, 105, 114, 39, 12, 26, 14, 0.06], [22, 75, 188, 57, 12, 30, -10, 0.06], [-17, 95, 166, 51, 16, 24, 12, 0.06], [5, 83, 98, 35, 26, 32, 0, 0.04]],
  [[-42, 121, 74, 32, 12, 26, -12, 0.06], [40, 68, 116, 40, 12, 34, 12, 0.06], [14, 83, 158, 52, 12, 30, 10, 0.04], [-17, 97, 196, 64, 16, 32, 0, 0.1], [2, 88, 84, 33, 26, 28, -10, 0.06]],
  [[41, 60, 88, 35, 10, 24, 10, 0.06], [-42, 108, 98, 37, 10, 34, -10, 0.04], [-20, 102, 178, 56, 12, 30, 12, 0.06], [17, 76, 191, 63, 14, 26, 0, 0.08], [-3, 90, 104, 37, 24, 32, -8, 0.06]],
  [[30, 58, 124, 41, 10, 30, 12, 0.04], [42, 74, 74, 30, 16, 24, 0, 0.06], [-31, 104, 142, 45, 12, 34, -12, 0.06], [4, 78, 199, 63, 14, 28, 10, 0.08], [-13, 93, 106, 37, 24, 30, -8, 0.06]],
  [[-39, 114, 118, 39, 10, 34, 12, 0.06], [39, 68, 72, 30, 12, 26, 0, 0.06], [25, 80, 138, 45, 14, 30, -12, 0.04], [-8, 98, 197, 63, 14, 32, 14, 0.08], [10, 87, 94, 34, 26, 24, 0, 0.06]],
]

/** Uma lança só, com dois tocos no pé. */
const LANCAS: readonly (readonly Lanca[])[] = [
  [[-24, 128, 40, 20, 16, 26, 0, 0.04], [27, 48, 34, 17, 16, 32, 0, 0.04], [0, 88, 200, 70, 12, 30, 12, 0.08]],
  [[24, 54, 48, 21, 16, 34, 0, 0.04], [-27, 122, 30, 16, 16, 24, 0, 0.04], [-4, 78, 198, 62, 14, 26, -14, 0.06]],
  [[-26, 118, 54, 22, 14, 24, 0, 0.04], [29, 62, 32, 17, 16, 34, 0, 0.04], [4, 99, 196, 74, 14, 32, 10, 0.08]],
  [[28, 38, 36, 18, 16, 26, 0, 0.04], [20, 62, 56, 22, 18, 30, 0, 0.04], [-6, 87, 201, 58, 10, 34, 16, 0.1]],
  [[-31, 138, 38, 20, 14, 30, 0, 0.04], [32, 52, 42, 20, 14, 26, 0, 0.04], [0, 92, 186, 80, 16, 28, -10, 0.06]],
  [[24, 56, 52, 22, 16, 24, 0, 0.04], [-24, 130, 44, 20, 18, 34, 0, 0.04], [2, 82, 201, 64, 12, 32, -12, 0.06]],
  [[-20, 110, 64, 24, 18, 30, 0, 0.04], [26, 42, 32, 17, 16, 24, 0, 0.04], [3, 94, 200, 60, 12, 28, 14, 0.1]],
  [[29, 70, 48, 21, 14, 34, 0, 0.04], [-29, 120, 40, 19, 16, 26, 0, 0.04], [-1, 103, 196, 68, 14, 30, 0, 0.06]],
]

const CRUZADOS: readonly (readonly Lanca[])[] = [
  [[30, 116, 182, 50, 10, 30, 12, 0.06], [-30, 62, 190, 56, 18, 28, -10, 0.08]],
  [[-28, 66, 178, 49, 10, 34, -14, 0.06], [30, 121, 192, 58, 18, 26, 12, 0.06]],
  [[34, 108, 194, 58, 10, 28, 10, 0.08], [-34, 52, 168, 47, 20, 32, 0, 0.06]],
  [[-34, 72, 195, 60, 10, 26, -12, 0.06], [34, 128, 166, 47, 20, 34, 14, 0.06]],
  [[27, 124, 168, 47, 10, 32, 0, 0.06], [-28, 71, 196, 60, 16, 30, 10, 0.08]],
  [[-30, 58, 178, 53, 10, 24, 12, 0.04], [27, 110, 188, 54, 18, 34, -12, 0.08]],
  [[36, 119, 188, 62, 10, 30, -8, 0.06], [-32, 64, 158, 45, 20, 28, 12, 0.06]],
  [[-36, 64, 192, 62, 10, 32, 10, 0.06], [30, 114, 164, 45, 20, 26, 0, 0.06]],
]

/** O tamanho com que os desenhos cabem no quadro em qualquer giro. */
const TAMANHO_NA_PAREDE = 0.965
/** Quanto do pé fica por trás da parede, em larguras: o corte cai no corpo, e a beira de trás do prisma nunca aparece. */
const ATRAS_DA_PAREDE = 0.75

/** `linha` é a altura do quadro (px, sem o giro) de onde os cristais saem. */
function porLancas(c: ContextoDoCarimbo, cena: Cena, lancas: readonly Lanca[], linha: number, tamanho: number, pintura: PinturaDoCristal): void {
  lancas.forEach(([onde, rumo, ate, largura, sobe, roda, ladoDoChanfro, come], k) => {
    const recuo = largura * ATRAS_DA_PAREDE
    const x = onde - Math.cos(rumo * GRAU) * recuo
    const y = -Math.sin(rumo * GRAU) * recuo
    const cristal = fazerCristal(
      { x: x * tamanho, y: linha + y * tamanho, rumo, comprimento: (ate + recuo) * tamanho, largura: largura * tamanho, sobe, roda, bico: 1.6, afina: 0.3, agudo: 0.4, cortes: largura > 30 ? 3 : 1, chanfro: [ladoDoChanfro, come] },
      c.giro,
      c.semente * 10 + k + 1,
    )
    cena.sombras.push(contato(pintura.corte === undefined ? cristal.forma : cortada(cristal.forma, pintura.corte), 0.26))
    porCristal(c, cena, cristal, pintura)
  })
}

// ---------- o pé de rocha ----------

/** De onde os cristais saem no desenho com rocha (px, sem o giro): mais para dentro do quadro, para a rocha caber. */
const LINHA_DA_ROCHA = -66
const TAMANHO_COM_ROCHA = 0.84
/** As rochas que cobrem o pé: [ao longo, para fora da linha, raio], do que fica embaixo ao que fica em cima. */
const ROCHAS: readonly (readonly [number, number, number])[] = [
  [-50, 1, 17], [47, -2, 19], [-27, -11, 23], [21, -14, 25], [-4, -3, 23], [35, 7, 14], [-33, 10, 13], [14, 11, 10],
]

/** O afloramento de onde os cristais nascem: rochas por cima do pé deles, encostadas umas nas outras. */
function porRochas(c: ContextoDoCarimbo, cena: Cena): void {
  const sorte = sorteioDaPeca(c.semente, 17900)
  const espelho = c.semente % 2 === 0 ? 1 : -1
  ROCHAS.forEach(([ao, fora, raio], k) => {
    const [x, y] = girar(c.giro, [ao * espelho + (sorte(k, 1) - 0.5) * 7, LINHA_DA_ROCHA + fora + (sorte(k, 2) - 0.5) * 5])
    const numero = c.semente * 20 + k + 1
    const bloco = fazerBloco(pedraSolta(x, y, raio * (0.94 + 0.16 * sorte(k, 3)), numero), 0, numero)
    const forma = formaDoBloco(bloco)
    cena.sombras.push(contato(forma, 0.28))
    cena.partes.push(c.peca(forma, { classe: 'pedra', pedra: 'granito', rgb: ARDOSIA[2] }, { bisel: 1.5, contorno: 0.18, semente: 300 + numero, textura: texturaDoBloco(bloco, ARDOSIA), projeta: { dist: 3.5, forca: 0.42, suave: 2.4 } }))
  })
}

// ---------- os carimbos ----------

type Montagem = (c: ContextoDoCarimbo, cena: Cena, pintura: PinturaDoCristal) => void

const naParede = (desenhos: readonly (readonly Lanca[])[]): Montagem => (c, cena, pintura) => {
  const corte: Corte = { nx: -Math.sin(c.giro), ny: Math.cos(c.giro), c: -PAREDE }
  porLancas(c, cena, desenhos[c.semente % desenhos.length], -PAREDE, TAMANHO_NA_PAREDE, { ...pintura, corte })
}
const naRocha: Montagem = (c, cena, pintura) => {
  // O pé é cortado debaixo das rochas: solto, a ponta de trás do prisma aparecia entre elas.
  const corte: Corte = { nx: -Math.sin(c.giro), ny: Math.cos(c.giro), c: LINHA_DA_ROCHA - 6 }
  porLancas(c, cena, TRIOS[(c.semente + 3) % TRIOS.length], LINHA_DA_ROCHA, TAMANHO_COM_ROCHA, { ...pintura, corte })
  porRochas(c, cena)
}

function deitado(id: string, nome: string, montagem: Montagem, escada: EscadaDoCristal, mais: Partial<PinturaDoCristal> = {}): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = escuroDoCristal(escada)
    montagem(c, cena, { escada, acende: 0.42, pe: -0.42, contraste: 1.2, ...mais })
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 1, sombra: 'deitada', montar })
}

const trio = naParede(TRIOS)

export const carimbo = deitado('cristal-deitado', 'Cristais grandes na parede', trio, AZUL)
export const quinteto = deitado('cristal-deitado-quinteto', 'Cinco cristais grandes na parede', naParede(QUINTETOS), AZUL)
export const lanca = deitado('cristal-deitado-lanca', 'Lança de cristal na parede', naParede(LANCAS), AZUL)
export const cruzado = deitado('cristal-deitado-cruzado', 'Dois cristais cruzados na parede', naParede(CRUZADOS), AZUL)
export const comRocha = deitado('cristal-deitado-rocha', 'Cristais grandes num pé de rocha', naRocha, AZUL)
export const lilas = deitado('cristal-deitado-lilas', 'Cristais lilás na parede', trio, LILAS)
export const verde = deitado('cristal-deitado-verde', 'Cristais verdes na parede', trio, VERDE)
export const vermelho = deitado('cristal-deitado-vermelho', 'Cristais vermelhos na parede', trio, VERMELHO)
export const ambar = deitado('cristal-deitado-ambar', 'Cristais de âmbar na parede', trio, AMBAR, { acende: 0.8, tom: -0.04, pe: 0.4 })

export const paleta: readonly Rgb[] = [...AZUL, ...LILAS, ...VERDE, ...VERMELHO, ...AMBAR, ...ARDOSIA]
