/**
 * PEDRA DA CAVERNA (29/12/2026): o torrão de rocha pintado pela mesma conta da caverna cavada (`texturas/caverna/pintor.ts`), para o monte
 * posto à mão ter a cara da parede que está atrás dele. Seis cores, oito desenhos em cada uma: torrões tortos de um e de dois lóbulos,
 * compridos e montes de pedra, de tamanhos diferentes. O clique sorteia um deles, e cada cor sai de outro lugar do relevo: nada se repete.
 *
 * Substitui na lista a `rochaDeCaverna.ts`, que segue desenhando o mapa que já a tem.
 */
import { entre, sorte } from '../../regras/cidade/contas'
import { APARENCIA_PADRAO } from '../../regras/caverna/aparencia'
import { ruido } from '../../regras/caverna/ruido'
import { criarPintor } from '../../texturas/caverna/pintor'
import type { PedraSolta } from '../../texturas/caverna/pintorDaRocha'
import type { RochaDaCaverna } from '../../types/mapa/caverna'
import { QUADRO_CENTRADO } from './definicao'
import type { CarimboDePixels } from './pintura'

const CASAS = 3
/** De quantos em quantos quadrados do relevo mora um desenho: cada um pega dobras só dele. */
const LUGAR = 16
/** O enrugado da caverna, sem planta e quase sem umidade: o torrão é só pedra. */
const APARENCIA = { ...APARENCIA_PADRAO, enrugada: 0.7, plantas: 0, umidade: 0.1 }
/** Quanto a beira entorta, e em quanto dois lóbulos se fundem, em quadrados. */
const TORTA = { larga: 0.46, media: 0.3, miuda: 0.1 } as const
const FUSAO = 0.45
/** Até onde do meio o torrão vai, em quadrados: depois dele ainda cabe o escuro do pé, antes da beira do quadro. */
const ATE_ONDE = 1.52

/** Um lóbulo do torrão: o meio, os dois raios e o giro, em quadrados e radianos, a partir do meio do carimbo. */
type Lobulo = readonly [x: number, y: number, rx: number, ry: number, giro: number]
interface Desenho {
  readonly lobulos: readonly Lobulo[]
  /** As pedras soltas: quantas, o raio da menor e o da maior, e até onde do meio elas ficam. */
  readonly pedras: readonly [quantas: number, menor: number, maior: number, longe: number]
}

const FEITIOS: readonly Desenho[] = [
  { lobulos: [[0, 0, 1.34, 1.08, 0.35]], pedras: [7, 0.09, 0.34, 1.62] },
  { lobulos: [[-0.55, -0.26, 0.86, 0.78, 0.2], [0.6, 0.36, 0.8, 0.72, -0.4]], pedras: [8, 0.08, 0.36, 1.62] },
  { lobulos: [[0, 0, 1.42, 0.66, -0.55]], pedras: [7, 0.09, 0.32, 1.62] },
  { lobulos: [], pedras: [22, 0.13, 0.56, 1.6] },
  { lobulos: [[0.1, 0, 1, 0.82, 1.1]], pedras: [8, 0.08, 0.36, 1.6] },
  { lobulos: [[0.26, -0.6, 0.8, 0.72, 0.6], [-0.26, 0.52, 0.98, 0.7, 0.1]], pedras: [6, 0.09, 0.32, 1.62] },
  { lobulos: [[-0.72, 0.52, 0.66, 0.58, 0], [0, -0.04, 0.76, 0.62, 0.8], [0.76, -0.5, 0.64, 0.52, 0.3]], pedras: [8, 0.08, 0.3, 1.62] },
  { lobulos: [[-0.42, -0.28, 0.72, 0.6, 0.4]], pedras: [15, 0.1, 0.46, 1.5] },
]

/** A distância até a beira de um lóbulo, positiva dentro dele. */
function noLobulo(x: number, y: number, [cx, cy, rx, ry, giro]: Lobulo): number {
  const [dx, dy, c, s] = [x - cx, y - cy, Math.cos(giro), Math.sin(giro)]
  const [u, v] = [dx * c + dy * s, dy * c - dx * s]
  const longe = Math.hypot(u / rx, v / ry)
  return longe < 1e-4 ? Math.min(rx, ry) : ((1 - longe) * longe) / Math.hypot(u / (rx * rx), v / (ry * ry))
}

/** O contorno do torrão: os lóbulos fundidos, com a beira torta. */
function noTorrao(x: number, y: number, lobulos: readonly Lobulo[]): number {
  let d = -9
  for (const lobulo of lobulos) {
    const deste = noLobulo(x, y, lobulo)
    const h = entre(0.5 + (deste - d) / (2 * FUSAO), 0, 1)
    d = d + (deste - d) * h + FUSAO * h * (1 - h)
  }
  return d
}

/** No monte, as grandes no meio e as miúdas em volta; no torrão, caídas no pé dele em dois punhados. Do fundo da tela para a frente. */
function pedrasDe({ lobulos, pedras: [quantas, menor, maior, longe] }: Desenho, grao: number, noRelevo: (x: number, y: number) => number): PedraSolta[] {
  const lista: PedraSolta[] = []
  const monte = quantas > 10
  const lado = sorte(grao, 5) * Math.PI * 2
  for (let k = 0; k < quantas; k += 1) {
    const acaso = (n: number): number => sorte(grao, k, n, 71)
    const parte = (k + 0.5) / quantas
    const r = monte ? (menor + (maior - menor) * (1 - parte) ** 1.3) * (0.78 + acaso(1) * 0.4) : menor + (maior - menor) * acaso(1) ** 1.6
    const rumo = lado + (monte ? k * 2.4 + acaso(2) * 0.9 : (k % 3 === 2 ? 2.7 : 0) + (acaso(2) - 0.5) * 1.7)
    const [ux, uy] = [Math.cos(rumo), Math.sin(rumo)]
    let d = monte ? Math.sqrt(parte) * (longe - r) : 0
    if (lobulos.length > 0 && !monte) {
      while (d < longe - r && noRelevo(ux * d, uy * d) > -r * 0.4) d += 0.04
      d = Math.min(longe - r, d + acaso(3) * 0.14)
    }
    lista.push({ tipo: 'pedra', x: ux * d, y: uy * d, r, jeito: Math.floor(acaso(4) * 65536) })
  }
  return lista.sort((a, b) => a.y - b.y)
}

function pedra(id: string, nome: string, rocha: RochaDaCaverna, grao: number): CarimboDePixels {
  return {
    id,
    nome,
    casas: CASAS,
    altura: 1,
    sombra: 'deitada',
    pixels(variante, lado) {
      const feitio = FEITIOS[variante]
      const [meioX, meioY] = [(variante + 0.5) * LUGAR, (grao + 0.5) * LUGAR]
      const largura = QUADRO_CENTRADO.lado * CASAS
      const contorno = (x: number, y: number): number => {
        const [dx, dy] = [x - meioX, y - meioY]
        const d = noTorrao(dx, dy, feitio.lobulos)
        return d < -1.2 ? d : Math.min(ATE_ONDE - Math.sqrt(Math.hypot(dx * dx, dy * dy)), d + ruido(x * 0.95, y * 0.95 + 31) * TORTA.larga + ruido(x * 2.1 + 9, y * 2.1) * TORTA.media + ruido(x * 5.2, y * 5.2 + 3) * TORTA.miuda)
      }
      const pedras = pedrasDe(feitio, grao * 100 + variante, (x, y) => contorno(x + meioX, y + meioY))
      // Um pintor por desenho: o motor pinta mais de um carimbo por vez, um passo de cada.
      return criarPintor().pintarAvulsa({
        aparencia: { ...APARENCIA, rocha }, grao, x0: meioX - largura / 2, y0: meioY - largura / 2, largura, w: lado, h: lado, contorno,
        pedras: pedras.map((p) => ({ ...p, x: p.x + meioX, y: p.y + meioY })),
      })
    },
  }
}

export const carimbo = pedra('pedra-da-caverna', 'Pedra da caverna cinza', 'cinza', 0)
export const parda = pedra('pedra-da-caverna-parda', 'Pedra da caverna parda', 'parda', 1)
export const vulcanica = pedra('pedra-da-caverna-vulcanica', 'Pedra da caverna vulcânica', 'vulcanica', 2)
export const gelo = pedra('pedra-da-caverna-gelo', 'Pedra da caverna de gelo', 'gelo', 3)
export const deserto = pedra('pedra-da-caverna-deserto', 'Pedra da caverna de deserto', 'arenito', 4)
export const cristal = pedra('pedra-da-caverna-cristal', 'Pedra da caverna de cristal', 'cristal', 5)
