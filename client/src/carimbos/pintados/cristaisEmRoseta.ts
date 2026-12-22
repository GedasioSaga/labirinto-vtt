/**
 * CACHO DE CRISTAIS (22/12/2026): prismas curtos e gordos que saem de um miolo escuro, uns por cima dos outros. Como lê a
 * 25% de zoom: um punhado de pontas quase brancas em volta de um meio fundo.
 *
 * Oito cachos escritos à mão, cada um com o arranjo dele (três grandes em estrela, um gigante com o gêmeo do lado, dois
 * compridos em V...). O prisma e a pintura saem de `_cristais.ts`. A sombra jogada no chão é do programa.
 *
 * O LEQUE TEM LADO CERTO: sem giro, a parede fica no alto do quadro, e o pé dos cristais é cortado em linha reta ali.
 *
 * O que não serviu: todos os pés no mesmo ponto e prismas magros, que liam como flor; e o ouriço de dezesseis iguais em
 * volta, que em vermelho e em lilás ainda era uma dália. Em todo cacho um ou dois mandam.
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { elipse } from '../../texturas/meioTermo/moveis/formas'
import { contato, type Cena } from '../../texturas/meioTermo/moveis/motor'
import type { DefinicaoDeCarimbo } from '../embutidos'
import { AMBAR, AZUL, escuroDoCristal, fazerCristal, LILAS, porCristal, VERDE, VERMELHO, type EscadaDoCristal, type PinturaDoCristal } from './_cristais'
import { sorteioDaPeca, VOLTA } from './_folha'
import type { EscadaDaPedra } from './_pedrasSoltas'
import { fazerBloco, formaDoBloco, pedraSolta, texturaDoBloco } from './_rochaGrande'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const GRAU = Math.PI / 180

/**
 * [rumo em graus, até onde vai a ponta (px), largura, quanto sobe, quanto roda, quanto o pé sai de lado (px)], a partir do
 * pé do grupo. Do que fica embaixo ao que fica em cima: o mais em pé cai por cima do deitado.
 */
type Prisma = readonly [number, number, number, number, number, number?]

/** Os prismas que saem do mesmo pé, em px do meio do quadro. */
interface Grupo {
  readonly x: number
  readonly y: number
  readonly prismas: readonly Prisma[]
}
type Cacho = readonly Grupo[]

const CACHOS: readonly Cacho[] = [
  // Três grandes em estrela.
  [{ x: 0, y: 0, prismas: [[150, 31, 13, 12, -6], [262, 33, 14, 18, 30], [24, 32, 14, 16, 14], [116, 27, 11, 12, 0], [292, 28, 11, 16, 8], [52, 29, 12, 14, -8], [205, 41, 20, 16, 8], [324, 40, 19, 20, -10], [84, 40, 19, 18, 28], [236, 25, 17, 42, 10], [350, 26, 16, 40, -12], [118, 22, 15, 48, 6]] }],
  // Um gigante com o gêmeo do lado.
  [{ x: -4, y: 5, prismas: [[30, 30, 14, 14, 10], [78, 31, 15, 14, -8], [128, 33, 16, 14, 28], [178, 31, 14, 12, -10], [222, 32, 14, 14, 30], [258, 29, 12, 18, 4], [343, 30, 14, 14, 12], [326, 35, 16, 20, 20, 8], [300, 46, 25, 24, -8], [105, 20, 16, 54, 10]] }],
  // Laço: dois grandes, um para cada lado.
  [{ x: 0, y: 0, prismas: [[28, 29, 13, 12, 8], [66, 31, 15, 14, 28], [104, 27, 12, 12, -6], [205, 28, 13, 12, -8], [240, 33, 16, 18, 6], [284, 28, 13, 16, 28], [160, 42, 21, 16, 10], [345, 42, 20, 18, -8], [128, 24, 15, 40, 10], [48, 22, 17, 50, 8], [228, 23, 17, 48, -10]] }],
  // Dois compridos em V, com os curtos do outro lado.
  [{ x: -4, y: 6, prismas: [[100, 26, 13, 12, 6], [140, 30, 14, 12, -8], [185, 31, 14, 14, 28], [228, 29, 13, 14, 10], [60, 27, 13, 12, -6], [18, 30, 14, 16, 28], [262, 30, 14, 18, 6], [345, 45, 20, 18, -8], [292, 47, 22, 20, 10], [320, 30, 17, 40, 28], [205, 20, 15, 46, -8], [110, 17, 15, 54, 8]] }],
  // Pesado de um lado.
  [{ x: 9, y: -7, prismas: [[300, 22, 13, 14, 6], [345, 24, 13, 14, -8], [35, 28, 15, 12, 28], [250, 26, 14, 16, -6], [218, 33, 16, 16, 30], [78, 34, 17, 14, 8], [112, 42, 19, 16, -8], [188, 46, 20, 16, 8], [150, 49, 23, 18, -6], [205, 27, 17, 44, 10], [98, 24, 16, 48, -10], [160, 27, 18, 46, 26]] }],
  // De pé: três pontas viradas para quem olha.
  [{ x: 2, y: 1, prismas: [[8, 32, 15, 14, 8], [50, 38, 18, 14, 28], [96, 30, 14, 14, -6], [146, 34, 16, 12, 10], [184, 42, 18, 16, -10], [226, 29, 13, 16, 6], [268, 39, 17, 18, 30], [318, 31, 14, 18, -8], [212, 19, 21, 58, 10], [328, 21, 22, 58, -8], [92, 19, 20, 62, 28]] }],
  // Seis, dos mais gordos.
  [{ x: 3, y: -2, prismas: [[8, 35, 21, 14, 8], [58, 32, 19, 14, -10], [286, 36, 20, 22, -8], [112, 40, 24, 16, 28], [186, 45, 26, 18, 6], [236, 25, 21, 50, 14]] }],
  // Dois cachos que se encostam.
  [
    { x: 12, y: -8, prismas: [[328, 25, 14, 16, 8], [12, 26, 14, 14, -10], [60, 29, 15, 12, 28], [272, 28, 14, 18, 6], [180, 20, 13, 14, 8], [120, 22, 13, 14, -8], [300, 21, 14, 36, -6], [30, 15, 13, 50, 4]] },
    { x: -8, y: 5, prismas: [[72, 31, 16, 14, 8], [112, 30, 15, 14, -10], [152, 31, 17, 14, -8], [198, 31, 18, 16, 28], [246, 34, 17, 18, 6], [290, 27, 14, 22, -6], [128, 20, 18, 50, 10], [232, 21, 18, 52, -8]] },
  ],
]

/** O cacho de meia casa: poucos prismas, para salpicar em volta dos grandes. */
const MIUDOS: readonly Cacho[] = [
  [{ x: 0, y: 0, prismas: [[205, 12, 5.8, 14, 6], [325, 13, 6.4, 20, -8], [92, 12.5, 6, 18, 28], [30, 8.5, 4.6, 16, 0], [250, 8, 5.6, 46, 8]] }],
  [{ x: 0, y: 0, prismas: [[60, 10, 5, 14, 8], [170, 11, 5.6, 14, -6], [300, 13.4, 7.6, 24, 6], [115, 9, 5.8, 44, 20]] }],
  [{ x: 0, y: 0, prismas: [[250, 9, 5, 18, 28], [70, 10, 5.4, 14, 6], [165, 13, 6.6, 16, -8], [345, 13, 6.2, 18, 10], [35, 7.5, 5.8, 50, 0]] }],
  [{ x: 0, y: 0, prismas: [[20, 12, 5.8, 16, -8], [95, 12, 5.8, 14, 28], [168, 12.6, 6, 16, 8], [240, 12, 5.6, 20, -6], [305, 12.4, 5.8, 22, 8], [200, 7, 5.6, 52, 4]] }],
  [{ x: 2.5, y: -2, prismas: [[330, 8, 4.8, 14, 6], [60, 10, 5.2, 12, 28], [115, 13, 6, 16, -8], [190, 13.6, 6.2, 16, 8], [152, 15, 7.4, 20, -6]] }],
  [{ x: 0, y: 0, prismas: [[15, 11, 5.4, 14, 8], [110, 12, 5.6, 14, -6], [215, 11.4, 5.4, 16, 28], [280, 12, 5.6, 20, 6], [330, 7, 6.6, 56, 10], [170, 6.6, 6.2, 58, -8]] }],
  [{ x: 0, y: 0, prismas: [[120, 10, 5.2, 12, 28], [205, 11, 5.8, 16, -8], [248, 11.6, 5.8, 20, 8], [226, 13.6, 6.8, 20, 0], [42, 13, 6.6, 14, -10]] }],
  [{ x: 0, y: 0, prismas: [[12, 13, 6.2, 16, 8], [108, 11, 5.6, 14, -10], [196, 12.4, 6.2, 16, 26], [290, 12.6, 6.2, 22, -6], [62, 7.4, 5.6, 46, 10]] }],
]

/** A que distância do meio do quadro fica a beira da parede no leque, em casas: a mesma das pedras de encostar. */
export const PAREDE_DO_LEQUE_EM_CASAS = 0.35
const PAREDE = PAREDE_DO_LEQUE_EM_CASAS * 56

/** O leque: `y` conta da face da parede para dentro da sala. */
const LEQUES: readonly Cacho[] = [
  // Um leque aberto.
  [{ x: 0, y: -4, prismas: [[166, 30, 13, 12, 8], [13, 31, 14, 14, -8], [140, 39, 16, 14, 28], [38, 38, 15, 14, 6], [113, 50, 20, 16, -6], [66, 54, 23, 18, 10], [92, 34, 17, 42, 28], [148, 25, 15, 44, 8], [32, 25, 15, 46, -10]] }],
  // Um grande que tomba para a esquerda.
  [
    { x: 21, y: -4, prismas: [[20, 18, 11, 14, 8], [58, 27, 13, 14, -8], [96, 29, 14, 14, 28]] },
    { x: 4, y: -4, prismas: [[150, 41, 17, 14, 8], [76, 40, 17, 14, -10], [118, 56, 24, 18, 6], [98, 30, 16, 44, 28], [152, 24, 15, 46, -8]] },
  ],
  // Dois cachos.
  [
    { x: 18, y: -4, prismas: [[150, 25, 12, 14, 8], [28, 24, 12, 14, -8], [104, 41, 17, 14, 28], [62, 39, 17, 16, 6], [84, 24, 15, 46, -8]] },
    { x: -17, y: -4, prismas: [[30, 27, 12, 14, 8], [152, 25, 13, 14, -8], [122, 41, 17, 14, 6], [78, 50, 20, 16, 10], [106, 26, 16, 46, 28]] },
  ],
  // Uma fila curta, cada um para um lado.
  [
    { x: -27, y: -4, prismas: [[138, 21, 12, 14, 8], [88, 27, 13, 14, -8]] },
    { x: 27, y: -4, prismas: [[40, 20, 12, 14, 8], [98, 28, 13, 14, -8]] },
    { x: -13, y: -4, prismas: [[128, 33, 14, 14, 28], [80, 42, 17, 16, 6]] },
    { x: 11, y: -4, prismas: [[50, 34, 14, 14, 28], [104, 46, 18, 16, 10], [78, 28, 15, 42, -8]] },
  ],
  // Um gigante no meio, com os pequenos no pé dele.
  [{ x: -1, y: -5, prismas: [[163, 29, 14, 12, 8], [18, 31, 14, 14, -8], [134, 34, 15, 14, 28], [48, 35, 15, 14, 6], [84, 61, 28, 18, -6], [128, 24, 15, 48, 8], [40, 23, 14, 48, -10]] }],
  // Que corre para a direita.
  [
    { x: -23, y: -4, prismas: [[140, 20, 12, 14, 8], [92, 26, 14, 14, -8]] },
    { x: -8, y: -4, prismas: [[100, 34, 15, 14, 28], [22, 43, 16, 14, 8], [70, 47, 19, 16, -8], [44, 52, 22, 18, 6], [74, 27, 16, 46, 10]] },
  ],
  // Cinco, dos mais gordos.
  [{ x: 0, y: -5, prismas: [[158, 34, 19, 14, 8], [22, 35, 19, 14, -8], [122, 48, 24, 16, 28], [62, 52, 25, 18, 6], [94, 31, 20, 46, 10]] }],
  // Três montes, o do meio maior.
  [
    { x: -25, y: -4, prismas: [[142, 23, 12, 14, 8], [100, 29, 14, 14, -8], [70, 20, 12, 46, 6]] },
    { x: 25, y: -4, prismas: [[36, 22, 12, 14, 8], [78, 30, 14, 14, -8], [112, 20, 12, 46, 6]] },
    { x: 0, y: -4, prismas: [[136, 36, 15, 14, 28], [44, 35, 15, 14, 6], [102, 54, 21, 16, -8], [76, 45, 18, 18, 10], [96, 26, 16, 48, 28]] },
  ],
]

function porCacho(c: ContextoDoCarimbo, cena: Cena, cacho: Cacho, pintura: PinturaDoCristal, tamanho = 1): void {
  let numero = c.semente * 40
  for (const grupo of cacho) {
    for (const [rumo, ate, largura, sobe, roda, deLado = 0] of grupo.prismas) {
      numero += 1
      const r = rumo * GRAU
      // Os pés não saem todos do mesmo ponto: num ponto só o cacho lia como flor.
      const longe = largura * (0.12 + 0.1 * (numero % 3))
      const x = (grupo.x + Math.cos(r) * longe - Math.sin(r) * deLado) * tamanho
      const y = (grupo.y + Math.sin(r) * longe + Math.cos(r) * deLado) * tamanho
      porCristal(c, cena, fazerCristal({ x, y, rumo, comprimento: (ate - longe) * tamanho, largura: largura * tamanho, sobe, roda }, c.giro, numero), pintura)
    }
  }
}

/** O fundo do cacho, que tapa o chão entre os pés. */
function porMiolo(c: ContextoDoCarimbo, cena: Cena, cor: Rgb, cacho: Cacho, tamanho: number): void {
  const co = Math.cos(c.giro) * tamanho
  const si = Math.sin(c.giro) * tamanho
  for (const { x, y, prismas } of cacho) {
    const raio = Math.max(...prismas.map(([, ate]) => ate)) * 0.24 * tamanho
    cena.partes.push(c.peca(elipse(x * co - y * si, x * si + y * co, raio, raio), { classe: 'liso', rgb: cor }, { bisel: 0, contorno: 0, suave: raio * 0.3, semente: 7 }))
  }
}

// ---------- o ninho de pedras ----------

/** A ardósia molhada, mais escura que a das pedras soltas: é ela que faz o cristal acender no meio do ninho. */
const PEDRA_ESCURA: EscadaDaPedra = [rgb('#32383c'), rgb('#4a5257'), rgb('#646d72'), rgb('#7f888c'), rgb('#a0a8aa')]
const PEDRAS_DO_NINHO = 9

/** Um anel de pedras de tamanhos desiguais, encostadas: as de fora caem por baixo do cacho. */
function porNinho(c: ContextoDoCarimbo, cena: Cena): void {
  const sorte = sorteioDaPeca(c.semente, 17300)
  for (let i = 0; i < PEDRAS_DO_NINHO; i += 1) {
    const rumo = ((i + 0.2 + 0.6 * sorte(i, 1)) / PEDRAS_DO_NINHO) * VOLTA + c.giro
    const raio = 9 + 5 * sorte(i, 2)
    const longe = 41 - raio * 1.06 - 4 * sorte(i, 3)
    const numero = c.semente * 20 + i + 1
    const bloco = fazerBloco(pedraSolta(Math.cos(rumo) * longe, Math.sin(rumo) * longe, raio, numero), 0, numero)
    const forma = formaDoBloco(bloco, 2, 0.8)
    cena.sombras.push(contato(forma, 0.24))
    cena.partes.push(c.peca(forma, { classe: 'pedra', pedra: 'granito', rgb: PEDRA_ESCURA[2] }, { bisel: 1.1, contorno: 0.16, semente: 60 + i, textura: texturaDoBloco(bloco, PEDRA_ESCURA), projeta: { dist: 2, forca: 0.38, suave: 1.4 } }))
  }
}

// ---------- o cordão ----------

/** Do meio do quadro ao último pé do cordão (px): no traço, uma ponta entra na outra. */
const MEIO_CORDAO = 46
const PES_DO_CORDAO = 9

/** O cordão que sai de uma fenda: cachinhos dos dois lados, cheio no meio e ralo nas pontas, sem marca que se repita. */
function cordaoDaVez(semente: number): Cacho {
  const sorte = sorteioDaPeca(semente, 17500)
  return Array.from({ length: PES_DO_CORDAO }, (_, ordem): Grupo => {
    // De fora para o meio: os maiores caem por cima.
    const i = ordem % 2 === 0 ? ordem / 2 : PES_DO_CORDAO - (ordem + 1) / 2
    const x = ((i + 0.5 + 0.6 * (sorte(i, 1) - 0.5)) / PES_DO_CORDAO) * 2 * MEIO_CORDAO - MEIO_CORDAO
    const cheio = (1 - 0.4 * Math.abs(x / MEIO_CORDAO)) * (0.78 + 0.34 * sorte(i, 7))
    const lado = i % 2 === semente % 2 ? 90 : 270
    const inclina = 130 * (sorte(i, 3) - 0.5)
    const grande = 26 * cheio
    return {
      x,
      y: (sorte(i, 6) - 0.5) * 9,
      prismas: [
        [lado + 180 + inclina * 0.6, grande * 0.72, grande * 0.38, 14, 28 * sorte(i, 8)],
        [lado + inclina + (inclina > 0 ? -58 : 58), grande * (0.6 + 0.2 * sorte(i, 2)), grande * 0.36, 12, 8],
        [lado + inclina, grande, grande * (0.44 + 0.1 * sorte(i, 4)), 20, 30 * sorte(i, 5) - 8],
        [lado + 180 - inclina, grande * 0.46, grande * 0.36, 46, 10],
      ],
    }
  })
}

// ---------- os carimbos ----------

const pintura = (escada: EscadaDoCristal): PinturaDoCristal => ({ escada, acende: 0.42 })
const daVez = <T>(lista: readonly T[], c: ContextoDoCarimbo): T => lista[c.semente % lista.length]

/** O tamanho com que os oito cachos cabem no quadro, e o do cacho que divide o quadro com as pedras. */
const NO_QUADRO = 0.98
const NO_NINHO = 0.78

interface Jeito {
  readonly casas: number
  readonly altura: number
  readonly montar: (c: ContextoDoCarimbo, cena: Cena, pintura: PinturaDoCristal) => void
}

const ROSETA: Jeito = {
  casas: 1.5,
  altura: 0.6,
  montar(c, cena, p) {
    porMiolo(c, cena, p.escada[p.pe === undefined ? 0 : 2], daVez(CACHOS, c), NO_QUADRO)
    porCacho(c, cena, daVez(CACHOS, c), p, NO_QUADRO)
  },
}
const MIUDO: Jeito = { casas: 0.5, altura: 0.2, montar: (c, cena, p) => porCacho(c, cena, daVez(MIUDOS, c), p) }
const COM_PEDRAS: Jeito = {
  casas: 1.5,
  altura: 0.6,
  montar(c, cena, p) {
    porNinho(c, cena)
    porMiolo(c, cena, p.escada[0], daVez(CACHOS, c), NO_NINHO)
    porCacho(c, cena, daVez(CACHOS, c), p, NO_NINHO)
  },
}
const LEQUE: Jeito = {
  casas: 1.5,
  altura: 0.6,
  montar(c, cena, p) {
    const corte = { nx: -Math.sin(c.giro), ny: Math.cos(c.giro), c: -PAREDE }
    const leque = daVez(LEQUES, c).map((g): Grupo => ({ ...g, y: g.y - PAREDE }))
    porCacho(c, cena, leque, { ...p, corte })
  },
}
const CORDAO: Jeito = { casas: 2, altura: 0.4, montar: (c, cena, p) => porCacho(c, cena, cordaoDaVez(c.semente), p) }

function cristais(id: string, nome: string, jeito: Jeito, p: PinturaDoCristal): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    cena.corDoPiso = escuroDoCristal(p.escada)
    jeito.montar(c, cena, p)
  }
  return carimboPintado({ id, nome, casas: jeito.casas, altura: jeito.altura, sombra: 'deitada', montar })
}

export const carimbo = cristais('cristais-em-roseta', 'Cacho de cristais', ROSETA, pintura(AZUL))
export const leque = cristais('cristais-em-roseta-leque', 'Leque de cristais na parede', LEQUE, pintura(AZUL))
export const miudo = cristais('cristais-em-roseta-miudo', 'Cachinho de cristais', MIUDO, pintura(AZUL))
export const comPedras = cristais('cristais-em-roseta-pedras', 'Cristais num ninho de pedras', COM_PEDRAS, pintura(AZUL))
export const cordao: CarimboPintado & Pick<DefinicaoDeCarimbo, 'traco'> = {
  ...cristais('cristais-em-roseta-cordao', 'Cordão de cristais', CORDAO, pintura(AZUL)),
  traco: { espaco: 0.8, emenda: true, rumo: true, preferido: true },
}
export const lilas = cristais('cristais-em-roseta-lilas', 'Cacho de cristais lilás', ROSETA, pintura(LILAS))
export const verde = cristais('cristais-em-roseta-verde', 'Cacho de cristais verdes', ROSETA, pintura(VERDE))
export const vermelho = cristais('cristais-em-roseta-vermelho', 'Cacho de cristais vermelhos', ROSETA, pintura(VERMELHO))
export const ambar = cristais('cristais-em-roseta-ambar', 'Cacho de cristais de âmbar', ROSETA, { escada: AMBAR, acende: 0.8, tom: -0.06, pe: 0.5, contraste: 1.3 })

export const paleta: readonly Rgb[] = [...AZUL, ...LILAS, ...VERDE, ...VERMELHO, ...AMBAR, ...PEDRA_ESCURA]
