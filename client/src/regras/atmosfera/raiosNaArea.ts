/**
 * RAIOS NUMA ÁREA (31/12/2026, `types/mapa/raiosNaArea.ts`): a forma da área, onde cada raio cai dentro dela e de quanto em quanto tempo. Quem
 * roda o relógio é o app do mestre (`doApp/useRaiosNaArea.ts`). Pura.
 */
import { pointInPolygonInclusive } from '../../lib/roomNesting'
import type { MapData, RegionPoint } from '../../types/map'
import type { AreaDeRaios, FormaDaArea, TipoDaForma } from '../../types/mapa/raiosNaArea'
import { criarTesteDoCeuAberto, pontosAltos, telhadoEmCima } from './altos'
import { LIMITES_DA_AREA, LIMITES_DO_JOGO } from './limites'
import { ENTRE_CLAROES_S } from './raios'

type Caixa = { readonly x: number; readonly y: number; readonly largura: number; readonly altura: number }
/** O canto de cima à esquerda é `[0, 0]`; o de baixo à direita, `[1, 1]`. */
export type CantoDaArea = readonly [0 | 1, 0 | 1]
export const CANTOS_DA_AREA: readonly CantoDaArea[] = [[0, 0], [1, 0], [1, 1], [0, 1]]

export function areaNova(id: string, forma: FormaDaArea, piso: number): AreaDeRaios {
  return { id, forma, porMinuto: LIMITES_DA_AREA.porMinuto.padrao, forca: LIMITES_DA_AREA.forca.padrao, ...(piso === 0 ? {} : { piso }) }
}

// ---------- a forma ----------

export function caixaDaForma(forma: FormaDaArea): Caixa {
  if (forma.tipo === 'retangulo') return forma
  if (forma.tipo === 'circulo') return { x: forma.x - forma.raio, y: forma.y - forma.raio, largura: forma.raio * 2, altura: forma.raio * 2 }
  const [xs, ys] = [forma.pontos.map((p) => p.x), forma.pontos.map((p) => p.y)]
  const [x, y] = [Math.min(...xs), Math.min(...ys)]
  return { x, y, largura: Math.max(...xs) - x, altura: Math.max(...ys) - y }
}

export function dentroDaForma(forma: FormaDaArea, p: RegionPoint): boolean {
  if (forma.tipo === 'circulo') return Math.hypot(p.x - forma.x, p.y - forma.y) <= forma.raio
  if (forma.tipo === 'mao') return pointInPolygonInclusive(p, forma.pontos, 0)
  return p.x >= forma.x && p.x <= forma.x + forma.largura && p.y >= forma.y && p.y <= forma.y + forma.altura
}

/** Do arrasto à forma, como as ferramentas de desenho: o retângulo de canto a canto, o círculo do meio para fora, à mão pelo caminho todo. */
export function formaDoArrasto(tipo: TipoDaForma, caminho: readonly RegionPoint[]): FormaDaArea {
  const [de, ate] = [caminho[0], caminho[caminho.length - 1]]
  if (tipo === 'mao') return { tipo, pontos: caminho }
  if (tipo === 'circulo') return { tipo, x: de.x, y: de.y, raio: Math.hypot(ate.x - de.x, ate.y - de.y) }
  return { tipo, x: Math.min(de.x, ate.x), y: Math.min(de.y, ate.y), largura: Math.abs(ate.x - de.x), altura: Math.abs(ate.y - de.y) }
}

/** Menor que uma casa é clique solto, não área. */
export function formaServe(forma: FormaDaArea, grid: number): boolean {
  if (forma.tipo === 'mao' && forma.pontos.length < 3) return false
  const { largura, altura } = caixaDaForma(forma)
  return largura >= grid && altura >= grid
}

export function comFormaMovida(forma: FormaDaArea, dx: number, dy: number): FormaDaArea {
  if (forma.tipo === 'mao') return { ...forma, pontos: forma.pontos.map((p) => ({ x: p.x + dx, y: p.y + dy })) }
  return { ...forma, x: forma.x + dx, y: forma.y + dy }
}

/** O canto puxado até `ponto`, com o canto oposto parado; o círculo cresce do meio. Nunca menor que uma casa. */
export function comFormaEsticada(forma: FormaDaArea, [cx, cy]: CantoDaArea, ponto: RegionPoint, grid: number): FormaDaArea {
  if (forma.tipo === 'circulo') return { ...forma, raio: Math.max(grid / 2, Math.abs(ponto.x - forma.x), Math.abs(ponto.y - forma.y)) }
  const antes = caixaDaForma(forma)
  const largura = Math.max(grid, cx === 1 ? ponto.x - antes.x : antes.x + antes.largura - ponto.x)
  const altura = Math.max(grid, cy === 1 ? ponto.y - antes.y : antes.y + antes.altura - ponto.y)
  const x = cx === 1 ? antes.x : antes.x + antes.largura - largura
  const y = cy === 1 ? antes.y : antes.y + antes.altura - altura
  if (forma.tipo === 'retangulo') return { ...forma, x, y, largura, altura }
  const [kx, ky] = [largura / Math.max(1, antes.largura), altura / Math.max(1, antes.altura)]
  return { ...forma, pontos: forma.pontos.map((p) => ({ x: x + (p.x - antes.x) * kx, y: y + (p.y - antes.y) * ky })) }
}

// ---------- onde cai ----------

/** O céu dos raios numa área: o da atmosfera; na cena sem ela, o espaço fechado por paredes continua dentro, até o tamanho de fábrica do pátio. */
export const ceuDaArea = (map: MapData, piso: number): ((p: RegionPoint) => boolean) => criarTesteDoCeuAberto(map, piso, LIMITES_DO_JOGO.patio.padrao)

/** Sobra para achar a fresta de uma área quase toda coberta. */
const TENTATIVAS = 160

const sortear = <T>(lista: readonly T[], sorteio: () => number): T => lista[Math.min(lista.length - 1, Math.floor(sorteio() * lista.length))]

/** Um ponto da área a céu aberto ou em cima de um telhado. Embaixo de laje, em sala só de paredes e em caverna não cai raio. */
function qualquerPonto({ forma, piso = 0 }: AreaDeRaios, map: MapData, aberto: (p: RegionPoint) => boolean, sorteio: () => number): RegionPoint | null {
  const { x, y, largura, altura } = caixaDaForma(forma)
  const [x0, y0] = [Math.max(0, x), Math.max(0, y)]
  const [x1, y1] = [Math.min(map.width * map.grid, x + largura), Math.min(map.height * map.grid, y + altura)]
  if (x1 <= x0 || y1 <= y0) return null
  for (let i = 0; i < TENTATIVAS; i += 1) {
    const p = { x: x0 + sorteio() * (x1 - x0), y: y0 + sorteio() * (y1 - y0) }
    if (dentroDaForma(forma, p) && (aberto(p) || telhadoEmCima(map, p, piso) !== undefined)) return p
  }
  return null
}

/**
 * Onde cai o próximo raio desta área; `null` = ela está toda coberta (ou fora do mapa). O para-raios de dentro dela puxa todos, como no raio da
 * atmosfera. Em "só no que é alto", sem nada alto na área, cai num telhado dela; sem telhado, em qualquer lugar.
 */
export function lugarNaArea(area: AreaDeRaios, map: MapData, sorteio: () => number): RegionPoint | null {
  const piso = area.piso ?? 0
  const aberto = ceuDaArea(map, piso)
  const daArea = pontosAltos(map).filter((p) => p.piso === piso && dentroDaForma(area.forma, p) && (p.tipo !== 'objeto' || aberto(p)))
  const paraRaios = daArea.filter((p) => p.tipo === 'paraRaios')
  const altos = area.soNosAltos === true ? daArea.filter((p) => p.tipo !== 'telhado') : []
  const telhados = area.soNosAltos === true ? daArea : []
  const escolhidos = [paraRaios, altos, telhados].find((lista) => lista.length > 0)
  if (escolhidos === undefined) return qualquerPonto(area, map, aberto, sorteio)
  const { x, y } = sortear(escolhidos, sorteio)
  return { x, y }
}

// ---------- quando cai ----------

/** Quanto falta para o próximo, em segundos: em volta da média, nunca em compasso. */
export function esperaDaArea(porMinuto: number, sorteio: () => number): number {
  return (60 / porMinuto) * (0.5 + sorteio())
}

/** Uma área em que está caindo raio agora. Em segundos do relógio de parede. */
export interface AreaChovendo {
  readonly id: string
  readonly proximo: number
}

/**
 * De quem é a vez nesta cena. Todas as áreas dela dividem um raio por segundo: é o que cabe na fila da tela sem passar de três piscadas
 * (`criarFilaDosRaios`), e o raio que ninguém veria também não pode ferir. Quem espera há mais tempo vai primeiro.
 */
export function deQuemEAVez<T extends AreaChovendo>(chovendo: readonly T[], t: number, ultimoNaCena: number): T | null {
  if (t - ultimoNaCena >= 0 && t - ultimoNaCena < ENTRE_CLAROES_S) return null
  const prontas = chovendo.filter(({ proximo }) => proximo <= t)
  return prontas.length === 0 ? null : prontas.reduce((antes, a) => (a.proximo < antes.proximo ? a : antes))
}

/** O maior dano de um raio das áreas desta cena; 0 = nenhuma fere. É o que o balanceador conta. */
export const danoDosRaiosNaArea = ({ areasDeRaios = [] }: Pick<MapData, 'areasDeRaios'>): number => Math.max(0, ...areasDeRaios.map(({ fere }) => fere?.dano ?? 0))
