/**
 * PLATÔ DE ROCHA (22/12/2026): a mesa de rocha solta onde se anda em cima. Como lê a 25% de zoom: uma mancha clara de
 * contorno mole com duas ou três faixas escuras debaixo dela, embaixo à direita.
 *
 * Oito mesas escritas à mão, como aparecem na tela: girar o carimbo troca a mesa, e a parede fica sempre do lado da
 * sombra. Juntas, encavalam: a parede de uma cai sobre o tampo da outra. O tampo e a parede vêm de `_mesaDeRocha.ts`; a
 * sombra jogada no chão é do programa.
 */
import { type Rgb } from '../../texturas/ruido'
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import { contato, type Cena } from '../../texturas/meioTermo/moveis/motor'
import { fazerMesa, LUZ_DO_TAMPO, TONS_DA_NEVE, type MesaEscrita } from './_mesaDeRocha'
import { ARDOSIA, ARENITO, GRANITO, TERRA, type EscadaDaPedra } from './_pedrasSoltas'
import { escuroDaRocha, fazerBloco, formaDoBloco, girar, pedraSolta, porLascaSaltada, porTrincaDaRocha, texturaDoBloco } from './_rochaGrande'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 6
/** Quanto escurece a pedra caída no pé: ela fica na sombra da parede. Clara como o tampo, lia como pipoca. */
const NA_SOMBRA_DA_PAREDE = 0.24

interface Desenho {
  /** Da mesa de baixo à de cima. */
  readonly mesas: readonly MesaEscrita[]
  /** As trincas do tampo de cima: de onde nascem e até onde vão (px, na tela). */
  readonly trincas: readonly (readonly [Ponto, Ponto])[]
  /** Onde a beira do tampo de cima perdeu uma placa: o contorno do raso que ficou, passando para fora do tampo (px, na tela). */
  readonly rasos: readonly (readonly Ponto[])[]
  /** As pedras que caíram no pé: x, y e raio (px, na tela). */
  readonly caidas: readonly (readonly [x: number, y: number, raio: number])[]
}

const DESENHOS: readonly Desenho[] = [
  // Feijão.
  {
    mesas: [{ parede: 42, camadas: 3, contorno: [[-160, -20], [-140, -82], [-78, -112], [-4, -102], [62, -112], [110, -80], [122, -16], [100, 44], [56, 58], [22, 32], [-22, 26], [-58, 56], [-104, 78], [-146, 42]] }],
    trincas: [[[-20, 28], [-46, -36]], [[-46, -36], [-104, -58]], [[118, -30], [58, -48]]],
    rasos: [[[40, -120], [52, -90], [82, -80], [100, -58], [128, -58], [124, -104], [80, -126]], [[-150, 38], [-120, 32], [-98, 46], [-86, 86], [-122, 92], [-156, 62]]],
    caidas: [[8, 80, 14], [27, 92, 9], [-7, 94, 6]],
  },
  // Gota.
  {
    mesas: [{ parede: 40, camadas: 3, contorno: [[-152, 18], [-122, -44], [-60, -72], [4, -88], [62, -110], [104, -108], [118, -78], [88, -20], [50, 36], [0, 74], [-66, 86], [-126, 68]] }],
    trincas: [[[-72, 86], [-44, 22]], [[-44, 22], [8, -10]]],
    rasos: [[[-160, 14], [-124, 8], [-106, 28], [-112, 58], [-128, 82], [-164, 50]], [[56, -116], [68, -90], [92, -84], [98, -58], [126, -56], [124, -112], [88, -122]]],
    caidas: [[104, 37, 13], [121, 22, 8], [90, 53, 6], [42, 98, 10]],
  },
  // Comprida.
  {
    mesas: [{ parede: 36, camadas: 3, contorno: [[-162, -14], [-134, -56], [-72, -62], [0, -48], [62, -66], [118, -52], [130, -6], [96, 32], [34, 26], [-30, 40], [-96, 46], [-146, 26]] }],
    trincas: [[[30, 26], [14, -44]], [[-100, 44], [-84, 0]]],
    rasos: [[[66, -74], [80, -42], [102, -30], [106, 2], [126, 14], [144, -28], [112, -68]], [[-154, 16], [-120, 10], [-98, 24], [-88, 52], [-134, 54]]],
    caidas: [[60, 70, 13], [80, 76, 8], [44, 80, 6]],
  },
  // Com uma laje solta no canto.
  {
    mesas: [
      { parede: 26, camadas: 2, contorno: [[64, 44], [88, 12], [119, -1], [136, 26], [130, 62], [100, 84], [70, 80]] },
      { parede: 40, camadas: 3, contorno: [[-160, -28], [-124, -94], [-42, -112], [40, -104], [96, -78], [104, -30], [66, 2], [34, 44], [-14, 76], [-86, 82], [-142, 44]] },
    ],
    trincas: [[[-160, -20], [-88, -4]], [[-88, -4], [-60, 42]], [[36, 42], [2, -20]]],
    rasos: [[[-66, -120], [-46, -90], [-10, -84], [10, -62], [42, -66], [54, -108], [0, -124]], [[-154, 26], [-118, 32], [-100, 58], [-94, 90], [-142, 84], [-164, 48]]],
    caidas: [[29, 99, 12], [48, 90, 7]],
  },
  // Y.
  {
    mesas: [{ parede: 38, camadas: 3, contorno: [[-152, -92], [-108, -118], [-56, -84], [0, -62], [50, -94], [98, -118], [122, -80], [94, -32], [48, 2], [34, 48], [8, 84], [-38, 78], [-50, 28], [-88, -10], [-138, -46]] }],
    trincas: [[[-54, -84], [-28, -26]], [[-28, -26], [-6, 40]]],
    rasos: [[[64, -110], [78, -86], [102, -76], [110, -48], [134, -66], [124, -118], [90, -128]], [[-160, -78], [-130, -82], [-112, -66], [-116, -38], [-142, -42], [-166, -66]]],
    caidas: [[84, 30, 14], [104, 38, 8], [73, 50, 6]],
  },
  // Pão, de quatro camadas.
  {
    mesas: [{ parede: 48, camadas: 4, contorno: [[-158, -8], [-134, -70], [-62, -110], [28, -114], [96, -86], [118, -26], [98, 36], [38, 72], [-44, 80], [-122, 54]] }],
    trincas: [[[116, -40], [44, -52]], [[44, -52], [4, -108]], [[-44, 80], [-62, 26]]],
    rasos: [[[-166, -22], [-128, -26], [-110, -4], [-116, 24], [-128, 54], [-172, 24]], [[-24, 88], [-10, 58], [24, 50], [42, 28], [72, 28], [74, 70], [20, 92]]],
    caidas: [[128, 80, 12], [146, 66, 7]],
  },
  // Dois patamares.
  {
    mesas: [
      { parede: 38, camadas: 3, contorno: [[-158, 6], [-136, -58], [-74, -96], [20, -100], [98, -78], [126, -16], [102, 44], [34, 76], [-52, 84], [-128, 62]] },
      { parede: 26, camadas: 2, contorno: [[-140, -22], [-112, -78], [-46, -104], [24, -96], [56, -58], [30, -14], [-28, 2], [-76, 28], [-126, 20]] },
    ],
    trincas: [[[28, -14], [-10, -62]], [[-140, -18], [-92, -34]]],
    rasos: [[[-154, -22], [-118, -24], [-100, -6], [-104, 24], [-128, 36], [-160, 10]]],
    caidas: [[58, 20, 10], [74, 30, 6], [44, 32, 5]],
  },
  // Meia-lua.
  {
    mesas: [{ parede: 40, camadas: 3, contorno: [[-152, 36], [-156, -42], [-108, -100], [-22, -118], [64, -108], [118, -70], [108, -34], [58, -44], [2, -40], [-42, -10], [-54, 42], [-82, 80], [-128, 78]] }],
    trincas: [[[2, -40], [-20, -88]], [[-54, 40], [-110, 24]]],
    rasos: [[[-166, 8], [-132, 4], [-112, 24], [-110, 54], [-118, 92], [-164, 70]], [[58, -120], [70, -94], [92, -86], [96, -56], [124, -46], [134, -90], [100, -118]]],
    caidas: [[24, 36, 14], [46, 28, 8], [12, 54, 7], [66, 40, 5]],
  },
]

function plato(id: string, nome: string, escada: EscadaDaPedra, neve = false): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = escuroDaRocha(escada)
    const desenho = DESENHOS[c.semente % DESENHOS.length]
    // As mesas foram escritas como aparecem na tela, já no giro do desenho delas.
    const giro = c.giro - (c.semente * Math.PI) / 4
    desenho.mesas.forEach((escrita, k) => {
      const numero = c.semente * 5 + k + 1
      const mesa = fazerMesa(escrita, giro, numero)
      cena.sombras.push(contato(mesa.forma, 0.28))
      cena.partes.push(c.peca(mesa.forma, { classe: 'pedra', pedra: 'granito', rgb: escada[2] }, { bisel: 0, contorno: 0.16, semente: 1 + k * 7, textura: mesa.textura(escada, neve), ...(k > 0 ? { projeta: { dist: 6, forca: 0.42, suave: 4 } } : {}) }))
      if (k < desenho.mesas.length - 1) return
      // A neve cobre a trinca e o raso.
      if (neve) return
      desenho.rasos.forEach((raso, i) => porLascaSaltada(c.peca, cena, raso.map((p) => girar(giro, p)), mesa.tampo, escada, LUZ_DO_TAMPO, numero * 9 + i))
      desenho.trincas.forEach(([de, ate], i) => {
        porTrincaDaRocha(c.peca, cena, girar(giro, de), girar(giro, ate), mesa.tampo, escada, i === 0 ? 1.1 : 0.8, numero * 9 + i)
      })
    })
    desenho.caidas.forEach(([x, y, raio], i) => {
      const pedra = fazerBloco(pedraSolta(x, y, raio, c.semente * 11 + i), giro, c.semente * 11 + i + 60)
      const forma = formaDoBloco(pedra, 1.6, 0.6)
      cena.sombras.push(contato(forma, 0.24))
      cena.partes.push(c.peca(forma, { classe: 'pedra', pedra: 'granito', rgb: escada[2] }, { bisel: 1.2, contorno: 0.16, semente: 60 + i, textura: texturaDoBloco(pedra, escada, NA_SOMBRA_DA_PAREDE), projeta: { dist: 3, forca: 0.36, suave: 2 } }))
    })
  }
  return carimboPintado({ id, nome, casas: CASAS, altura: 1.5, sombra: 'deitada', montar })
}

export const carimbo = plato('plato-de-rocha', 'Platô de rocha', GRANITO)
export const ardosia = plato('plato-de-rocha-ardosia', 'Platô de ardósia', ARDOSIA)
export const terra = plato('plato-de-rocha-terra', 'Platô de terra', TERRA)
/** O mesmo platô em arenito, para deserto e cânion. */
export const areia = plato('plato-de-rocha-areia', 'Platô de arenito', ARENITO)
/** Com neve no tampo e nos patamares da parede. */
export const nevado = plato('plato-de-rocha-nevado', 'Platô com neve', ARDOSIA, true)

export const paleta: readonly Rgb[] = [...GRANITO, ...ARDOSIA, ...TERRA, ...ARENITO, ...TONS_DA_NEVE]
