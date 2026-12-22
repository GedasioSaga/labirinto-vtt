/**
 * NENÚFAR (22/12/2026): a folha redonda que boia no lago, no brejo e no fosso, vista reto de cima: sozinha, aos pares, em
 * grupo de cinco, com uma florzinha, de uma casa e meia e seca. Como lê a 25% de zoom: um disco verde com uma fatia a menos.
 *
 * A fatia é o que diz nenúfar: o corte em V que vem da beira até o talo, de onde saem as nervuras. A folha vem sem poça e sem
 * espuma, para servir em qualquer água, da azul à do esgoto; de água, só tem o vulto que faz embaixo dela. A vitória-régia
 * (`vitoriaRegia.ts`) é outra coisa: um trio inclinado, com a flor e a água presas nele. É rente: o programa não faz sombra.
 *
 * O que não serviu: a nervura inteira até a beira (roda de carroça), a beira virada em linha reta (papel dobrado), a flor de
 * pétala redonda (pipoca) e a folha seca sem murchar (tampa de barril).
 */
import { rgb, type Rgb } from '../../texturas/ruido'
import { elipse, type Forma } from '../../texturas/meioTermo/moveis/formas'
import { PISO_DA_FOLHA, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { CORES_DA_AGUA, porNenufar, type CoresDoNenufar, type Falta, type Mergulho, type Nenufar, type Virada } from './_nenufar'
import { LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASA = 56
const GRAU = Math.PI / 180

const VERDE: CoresDoNenufar = { escada: ['#3a6537', '#4a7a40', '#5d8a49', '#709a52', '#86ab60'].map(rgb), nervura: rgb('#a3bf7e'), luz: rgb('#b8d29c'), velha: rgb('#b0a050'), avesso: rgb('#9db06e'), coracao: rgb('#86a657') }
const OLIVA: CoresDoNenufar = { escada: ['#5c6a31', '#6c7b38', '#7f8f45', '#94a556', '#a9b86d'].map(rgb), nervura: rgb('#c3cb8c'), luz: rgb('#d2d8a4'), velha: rgb('#b08a4c'), avesso: rgb('#b9a874'), coracao: rgb('#aeb063') }
const SECA: CoresDoNenufar = { escada: ['#54412f', '#6c5036', '#826140', '#98704a', '#ac8a5e'].map(rgb), nervura: rgb('#b99c6c'), luz: rgb('#c4b088'), velha: rgb('#b39a5e'), avesso: rgb('#b0946a'), coracao: rgb('#7a7845') }

/** Uma folha sozinha no quadro: o raio em casas, a fenda e a meia abertura dela em graus. */
interface Retrato {
  readonly raio: number
  readonly fenda: number
  readonly corte: number
  readonly nervuras: number
  readonly oval?: number
  readonly idade?: number
  readonly murcha?: number
  /** Em graus, a partir da fenda. */
  readonly faltas?: readonly Falta[]
  readonly viradas?: readonly Virada[]
  readonly mergulho?: Mergulho
}

const SOZINHAS: readonly Retrato[] = [
  { raio: 0.29, fenda: 60, corte: 16, nervuras: 7, oval: 0.96, idade: 0.15 },
  { raio: 0.27, fenda: 200, corte: 27, nervuras: 6, faltas: [[150, 0.98, 0.2, 0.2]] },
  { raio: 0.3, fenda: 300, corte: 1, nervuras: 8, oval: 0.94, idade: 0.2 },
  { raio: 0.28, fenda: 20, corte: 33, nervuras: 7, viradas: [[-150, 40, 2.4]] },
  { raio: 0.29, fenda: 140, corte: 12, nervuras: 7, oval: 0.9, idade: 0.75 },
  { raio: 0.27, fenda: 250, corte: 20, nervuras: 6, faltas: [[-110, 0.6, 0.09, 0.12], [-84, 0.74, 0.06, 0.08]] },
  { raio: 0.3, fenda: 90, corte: 28, nervuras: 8, oval: 0.95, viradas: [[120, 34, 2.2]] },
  { raio: 0.28, fenda: 340, corte: 8, nervuras: 7, idade: 0.45, faltas: [[100, 1, 0.13, 0.13], [122, 1.02, 0.1, 0.1]] },
]
const GRANDES: readonly Retrato[] = [
  { raio: 0.73, fenda: 60, corte: 9, nervuras: 13, idade: 0.3, viradas: [[-140, 26, 3.2]] },
  { raio: 0.71, fenda: 200, corte: 15, nervuras: 12, oval: 0.96, faltas: [[130, 1, 0.12, 0.12], [118, 0.96, 0.08, 0.08]] },
  { raio: 0.74, fenda: 300, corte: 1, nervuras: 14, oval: 0.95, idade: 0.4 },
  { raio: 0.7, fenda: 20, corte: 18, nervuras: 12, viradas: [[-160, 24, 3.4], [70, 16, 2.6]] },
  { raio: 0.73, fenda: 140, corte: 7, nervuras: 13, oval: 0.94, idade: 0.8 },
  { raio: 0.71, fenda: 250, corte: 12, nervuras: 12, faltas: [[-110, 0.6, 0.05, 0.08], [-98, 0.7, 0.035, 0.05], [-120, 0.76, 0.04, 0.05]] },
  { raio: 0.74, fenda: 90, corte: 16, nervuras: 14, oval: 0.96, viradas: [[120, 24, 3.2]], idade: 0.2 },
  { raio: 0.72, fenda: 340, corte: 5, nervuras: 13, idade: 0.5, faltas: [[100, 1, 0.07, 0.07], [108, 1, 0.08, 0.08], [-60, 0.98, 0.1, 0.1]] },
]
const SECAS: readonly Retrato[] = [
  { raio: 0.28, fenda: 60, corte: 18, nervuras: 7, oval: 0.92, murcha: 0.24, idade: 0.6, faltas: [[130, 0.95, 0.05, 0.4]], viradas: [[-140, 40, 2.8]] },
  { raio: 0.28, fenda: 200, corte: 30, nervuras: 6, murcha: 0.28, idade: 0.4, faltas: [[150, 0.98, 0.24, 0.24]], viradas: [[80, 34, 2.4]] },
  { raio: 0.29, fenda: 300, corte: 10, nervuras: 8, oval: 0.88, murcha: 0.22, idade: 0.8, mergulho: [20, 0.35] },
  { raio: 0.28, fenda: 20, corte: 34, nervuras: 7, murcha: 0.26, idade: 0.5, viradas: [[-150, 44, 3], [110, 26, 2.2]] },
  { raio: 0.28, fenda: 140, corte: 14, nervuras: 7, oval: 0.9, murcha: 0.24, idade: 0.7, faltas: [[-120, 0.98, 0.2, 0.2], [100, 0.6, 0.08, 0.14]] },
  { raio: 0.28, fenda: 250, corte: 22, nervuras: 6, murcha: 0.3, idade: 0.4, faltas: [[-110, 0.62, 0.1, 0.17], [-70, 0.92, 0.05, 0.36]], mergulho: [200, 0.5] },
  { raio: 0.29, fenda: 90, corte: 26, nervuras: 8, oval: 0.94, murcha: 0.24, idade: 0.6, viradas: [[130, 38, 2.8]] },
  { raio: 0.28, fenda: 340, corte: 8, nervuras: 7, murcha: 0.26, idade: 0.9, faltas: [[100, 1, 0.16, 0.16], [128, 1, 0.14, 0.2], [-120, 0.94, 0.04, 0.4]] },
]

/** Onde fica cada folha do cacho, em casas: o meio e o raio. A última fica por cima. */
type Cacho = readonly (readonly [u: number, v: number, raio: number])[]
const PARES: readonly Cacho[] = [
  [[-0.16, 0.02, 0.27], [0.26, 0.12, 0.18]],
  [[0.24, 0.1, 0.2], [-0.14, -0.06, 0.26]],
  [[0.12, 0.05, 0.28], [-0.27, -0.04, 0.16]],
  [[0.22, 0.03, 0.23], [-0.2, 0, 0.23]],
  [[-0.12, 0.08, 0.28], [0.25, -0.14, 0.17]],
  [[-0.25, 0.1, 0.2], [0.14, -0.04, 0.25]],
  [[-0.17, 0.05, 0.26], [0.23, -0.06, 0.21]],
  [[-0.28, 0.08, 0.15], [0.1, 0, 0.29]],
]
const GRUPOS: readonly Cacho[] = [
  [[0.45, -0.23, 0.14], [-0.35, -0.02, 0.18], [-0.36, -0.32, 0.15], [0.12, 0.39, 0.23], [0.06, -0.12, 0.27]],
  [[-0.24, -0.46, 0.15], [-0.08, 0.1, 0.12], [-0.29, 0.36, 0.22], [0.21, 0.28, 0.26], [-0.06, -0.16, 0.19]],
  [[-0.07, -0.16, 0.26], [0.18, 0.41, 0.19], [-0.17, 0.37, 0.22], [0.17, -0.45, 0.14], [-0.47, -0.11, 0.14]],
  [[0, 0.47, 0.22], [-0.34, -0.44, 0.12], [0.2, 0.06, 0.26], [-0.16, -0.23, 0.19], [0.29, -0.36, 0.14]],
  [[0.14, -0.19, 0.21], [-0.14, -0.46, 0.13], [0.1, 0.33, 0.26], [-0.18, -0.14, 0.17], [-0.25, 0.27, 0.15]],
  [[0.39, -0.27, 0.19], [-0.36, 0.36, 0.13], [0.3, 0.07, 0.21], [-0.13, 0.01, 0.27], [-0.11, 0.46, 0.16]],
  [[-0.21, 0.01, 0.26], [0.52, -0.16, 0.16], [0.17, -0.15, 0.18], [0.19, 0.18, 0.21], [-0.44, 0.35, 0.13]],
  [[-0.21, -0.34, 0.22], [0.1, -0.5, 0.16], [0.09, 0.47, 0.18], [-0.11, 0.11, 0.26], [0.1, -0.18, 0.14]],
]

/** A folha sozinha, girada com o carimbo. */
function doRetrato(c: ContextoDoCarimbo, r: Retrato): Nenufar {
  const { raio, fenda, corte, faltas = [], viradas = [], mergulho, ...resto } = r
  return {
    ...resto,
    x: 0,
    y: 0,
    raio: raio * CASA,
    rumo: fenda * GRAU + c.giro,
    corte: corte * GRAU,
    semente: c.semente + 1,
    faltas: faltas.map(([rumo, ...f]) => [rumo * GRAU, ...f]),
    viradas: viradas.map(([rumo, abertura, largura]) => [rumo * GRAU, abertura * GRAU, largura]),
    mergulho: mergulho && [mergulho[0] * GRAU + c.giro, mergulho[1]],
  }
}

/** As folhas do cacho: o talo de cada uma vem do pé, no meio, e por isso a fenda olha mais ou menos para lá. */
function porCacho(c: ContextoDoCarimbo, cena: Cena, cacho: Cacho, tintas: readonly CoresDoNenufar[]): void {
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const sorte = sorteioDaPeca(c.semente, 6100)
  cacho.forEach(([u, v, raio], i) => {
    const x = (u * co - v * si) * CASA
    const y = (u * si + v * co) * CASA
    const paraOMeio = Math.atan2(-y, -x)
    const folha: Nenufar = {
      x,
      y,
      raio: raio * CASA,
      rumo: paraOMeio + (sorte(i, 1) - 0.5) * 2.6,
      corte: (4 + 26 * sorte(i, 2)) * GRAU,
      nervuras: raio > 0.2 ? 7 : 6,
      oval: 0.9 + 0.1 * sorte(i, 3),
      idade: sorte(i, 4) ** 2 * 0.8,
      semente: 20 + c.semente * 5 + i,
    }
    porNenufar(c, cena, folha, tintas[Math.floor(sorte(i, 5) * tintas.length)])
  })
}

// ---------- a florzinha ----------

const PETALA: readonly Rgb[] = ['#b08240', '#d2b26e', '#d8c9a4'].map(rgb)
const MIOLO: Rgb = rgb('#b07f38')

/** Pétalas em volta do miolo, cada uma com a ponta fina, numa forma só. */
function formaDaFlor(x: number, y: number, raio: number, petalas: number, giro: number): Forma {
  return {
    b: [x - raio, y - raio, x + raio, y + raio],
    d(px, py) {
      const dx = px - x
      const dy = py - y
      const fase = ((Math.atan2(dy, dx) - giro) * petalas) / VOLTA
      const q = Math.abs(fase - Math.round(fase)) * 2
      return (Math.sqrt(dx * dx + dy * dy) - raio * (1 - 0.52 * q ** 1.25)) * 0.8
    },
  }
}

/** Cada pétala clara na ponta e escura no pé, com o vão entre duas marcado. `tom` clareia a camada de dentro. */
function texturaDaFlor(x: number, y: number, raio: number, petalas: number, giro: number, tom: number): Textura {
  return (_u, _v, px, py, _p, s) => {
    const dx = px - x
    const dy = py - y
    const rho = Math.sqrt(dx * dx + dy * dy) + 1e-6
    const fase = ((Math.atan2(dy, dx) - giro) * petalas) / VOLTA
    const q = (fase - Math.round(fase)) * 2
    const claro = tom + 0.75 * (rho / raio) + 0.2 * ((dx * LUZ_X + dy * LUZ_Y) / rho) + 0.34 * q * ((-dy * LUZ_X + dx * LUZ_Y) / rho) - 1.6 * Math.max(0, Math.abs(q) - 0.7)
    const k = Math.max(0, Math.min(1.999, claro * 2))
    const de = Math.floor(k)
    for (let c = 0; c < 3; c += 1) s[c] = PETALA[de][c] + (PETALA[de + 1][c] - PETALA[de][c]) * (k - de)
  }
}

function porFlor(c: ContextoDoCarimbo, cena: Cena, x: number, y: number, raio: number): void {
  const sorte = sorteioDaPeca(c.semente, 6400)
  const petalas = 6 + Math.floor(sorte(0, 1) * 3)
  const giro = sorte(0, 2) * VOLTA
  const camada = (r: number, quantas: number, g: number, tom: number, semente: number, dist: number): void => {
    cena.partes.push(c.peca(formaDaFlor(x, y, r, quantas, g), { classe: 'liso', rgb: PETALA[1] }, { textura: texturaDaFlor(x, y, r, quantas, g, tom), bisel: 0.5, contorno: 0.12, semente, projeta: { dist, forca: 0.36, suave: 1.1 } }))
  }
  camada(raio, petalas, giro, 0.02, 70, 2)
  camada(raio * 0.58, petalas - 1, giro + 0.5, 0.45, 71, 1.2)
  cena.partes.push(c.peca(elipse(x, y, raio * 0.2, raio * 0.2), { classe: 'liso', rgb: MIOLO }, { bisel: raio * 0.12, contorno: 0.1, semente: 72 }))
}

// ---------- os carimbos ----------

function nenufar(id: string, nome: string, casas: number, montar: (c: ContextoDoCarimbo, cena: Cena) => void): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas,
    altura: 0,
    sombra: 'nenhuma',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      montar(c, cena)
    },
  })
}

const desenhoDe = <T>(lista: readonly T[], semente: number): T => lista[semente % lista.length]
const QUADRO = 0.76

export const carimbo = nenufar('nenufar', 'Folha de nenúfar', QUADRO, (c, cena) => porNenufar(c, cena, doRetrato(c, desenhoDe(SOZINHAS, c.semente)), VERDE))
export const oliva = nenufar('nenufar-oliva', 'Folha de nenúfar oliva', QUADRO, (c, cena) => porNenufar(c, cena, doRetrato(c, desenhoDe(SOZINHAS, c.semente)), OLIVA))
export const seca = nenufar('nenufar-seca', 'Folha de nenúfar seca', QUADRO, (c, cena) => porNenufar(c, cena, doRetrato(c, desenhoDe(SECAS, c.semente)), SECA))
export const comFlor = nenufar('nenufar-flor', 'Nenúfar com florzinha', QUADRO, (c, cena) => {
  const folha = { ...doRetrato(c, desenhoDe(SOZINHAS, c.semente + 3)), semente: 10 + c.semente }
  porNenufar(c, cena, folha, VERDE)
  porFlor(c, cena, Math.cos(folha.rumo) * 0.1 * folha.raio, Math.sin(folha.rumo) * 0.1 * folha.raio, 7)
})
export const par = nenufar('nenufar-par', 'Par de folhas de nenúfar', 1.12, (c, cena) => porCacho(c, cena, desenhoDe(PARES, c.semente), [VERDE]))
export const grupo = nenufar('nenufar-grupo', 'Cinco folhas de nenúfar', 1.6, (c, cena) => porCacho(c, cena, desenhoDe(GRUPOS, c.semente), [VERDE, VERDE, OLIVA]))
export const grande = nenufar('nenufar-grande', 'Folha grande de nenúfar', 1.68, (c, cena) => porNenufar(c, cena, doRetrato(c, desenhoDe(GRANDES, c.semente)), VERDE))

export const paleta: readonly Rgb[] = [...[VERDE, OLIVA, SECA].flatMap((t) => [...t.escada, t.nervura, t.luz, t.velha, t.avesso]), ...PETALA, MIOLO, ...CORES_DA_AGUA]
