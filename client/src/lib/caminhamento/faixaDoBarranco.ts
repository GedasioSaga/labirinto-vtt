/**
 * A FAIXA DO BARRANCO (28/12/2026, o NPC e o barranco): onde fica a terra e a margem em volta dela, para quem planeja
 * caminho. As linhas de `segmentosQueSeguram` já vêm afastadas pelo corpo de quem anda, então quem o mestre pôs colado na
 * terra (o guarda na beira do platô) nasce ENTRE as duas linhas: sem a faixa, ele ficaria preso ali, e o posto dele também
 * não seria alcançado. Aqui se responde se um ponto está nesse meio e se uma reta cruza a terra de verdade.
 *
 * Quem está em cima da terra (o mestre riscou o barranco por baixo dele) sai pelo lado mais perto, nunca pelo outro.
 *
 * Pura. Guardada pelos barrancos do piso (`geosDoBarranco` devolve o mesmo array enquanto o barranco não muda).
 */
import { corridas, ehParedeDoBarranco, geosDoBarranco, pontoAfastado, segmentosQueSeguram, type GeoDoBarranco, type SegmentoDeBarranco } from '../barranco'
import { segmentsIntersect } from '../collision'
import { caixaDosPontos, repartirPelasCasas, type CaixaNoMapa, type PorCasa } from '../../regras/movimento/porCasa'
import type { MapData, RegionPoint } from '../../types/map'
import { maisPerto } from '../doBarranco/curvas'

/**
 * Quanto o caminho guarda da linha do barranco, em fração da casa. A linha já vem afastada pelo corpo: outra folga inteira
 * em cima dela fecharia a rampa em diagonal, que tem 2 casas de boca.
 */
const RENTE_AO_BARRANCO = 0.05

export interface FaixaDoBarranco {
  /** Quanto o caminho guarda da linha do barranco (px). */
  readonly rente: number
  /** A parede deste id é uma linha do barranco (já vem afastada pelo corpo). */
  ehLinha(paredeId: string): boolean
  /** O ponto está na terra ou na margem dela (até a linha que segura quem anda, com o triz do `RENTE_AO_BARRANCO`). */
  dentro(p: RegionPoint): boolean
  /** O ponto está em cima da terra. */
  naTerra(p: RegionPoint): boolean
  /** A reta cruza a terra. Quem já está em cima dela (`de`) pode sair pelo lado mais perto, e só por ele. */
  cruzaATerra(de: RegionPoint, ate: RegionPoint): boolean
}

type Quina = readonly [RegionPoint, RegionPoint, RegionPoint, RegionPoint]

interface Pedaco {
  readonly quina: Quina
  readonly caixa: CaixaNoMapa
}

function deQueLado(p: RegionPoint, a: RegionPoint, b: RegionPoint): number {
  return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)
}

function noTriangulo(p: RegionPoint, a: RegionPoint, b: RegionPoint, c: RegionPoint): boolean {
  const lados = [deQueLado(p, a, b), deQueLado(p, b, c), deQueLado(p, c, a)]
  return !(lados.some((l) => l > 0) && lados.some((l) => l < 0))
}

/** A caixa antes: na ponta do risco a terra afina até sumir, e o triângulo sem área aceitaria a reta inteira. */
function noPedaco(p: RegionPoint, { quina: [a, b, c, d], caixa }: Pedaco): boolean {
  if (p.x < caixa.minX || p.x > caixa.maxX || p.y < caixa.minY || p.y > caixa.maxY) return false
  return noTriangulo(p, a, b, c) || noTriangulo(p, a, c, d)
}

/** A terra de cada trecho fora de rampa, engrossada `folga` px para cada lado. */
function pedacosDaTerra(geos: readonly GeoDoBarranco[], folga: number): Pedaco[] {
  const ponto = (g: GeoDoBarranco, i: number, quanto: number): RegionPoint => {
    const [x = 0, y = 0] = pontoAfastado(g, i, quanto)
    return { x, y }
  }
  return geos.flatMap((g) =>
    corridas(g).flatMap(({ idx, fechada }) => {
      const pontos = fechada ? [...idx, idx[0] ?? 0] : idx
      return pontos.slice(1).map((j, k): Pedaco => {
        const i = pontos[k] ?? j
        const quina: Quina = [ponto(g, i, -folga), ponto(g, j, -folga), ponto(g, j, (g.t[j] ?? 0) + folga), ponto(g, i, (g.t[i] ?? 0) + folga)]
        return { quina, caixa: caixaDosPontos(quina) }
      })
    }),
  )
}

function porCasaDosPedacos(pedacos: readonly Pedaco[], grid: number, doMapa: CaixaNoMapa): PorCasa<Pedaco> {
  return repartirPelasCasas(pedacos.map((item) => ({ item, caixa: item.caixa })), grid, doMapa)
}

const pontas = (s: SegmentoDeBarranco): [RegionPoint, RegionPoint] => [
  { x: s.ax, y: s.ay },
  { x: s.bx, y: s.by },
]

function montarFaixa(geos: GeoDoBarranco[], grid: number, folga: number, doMapa: CaixaNoMapa): FaixaDoBarranco {
  const rente = grid * RENTE_AO_BARRANCO
  const margem = porCasaDosPedacos(pedacosDaTerra(geos, folga + rente), grid, doMapa)
  const terra = porCasaDosPedacos(pedacosDaTerra(geos, 0), grid, doMapa)
  const linhas = repartirPelasCasas(segmentosQueSeguram(geos).map((s) => ({ item: s, caixa: caixaDosPontos(pontas(s)) })), grid, doMapa)
  const em = (pedacos: PorCasa<Pedaco>, p: RegionPoint): boolean => pedacos.em(caixaDosPontos([p])).some((q) => noPedaco(p, q))

  /** A linha da terra mais perto de quem está em cima dela: a terra tem menos de uma casa, então basta olhar em volta. */
  const saidaDe = (p: RegionPoint): SegmentoDeBarranco | null => {
    let melhor: SegmentoDeBarranco | null = null
    let perto = Number.POSITIVE_INFINITY
    for (const s of linhas.em({ minX: p.x - grid, minY: p.y - grid, maxX: p.x + grid, maxY: p.y + grid })) {
      const { d } = maisPerto(p.x, p.y, s.ax, s.ay, s.bx, s.by)
      if (d >= perto) continue
      perto = d
      melhor = s
    }
    return melhor
  }

  return {
    rente,
    ehLinha: ehParedeDoBarranco,
    dentro: (p) => em(margem, p),
    naTerra: (p) => em(terra, p),
    cruzaATerra: (de, ate) => {
      const cruzadas = linhas.em(caixaDosPontos([de, ate])).filter((s) => segmentsIntersect(de, ate, ...pontas(s)))
      if (cruzadas.length === 0) return false
      const saida = em(terra, de) ? saidaDe(de) : null
      return saida === null || cruzadas.some((s) => s.geo !== saida.geo || s.linha !== saida.linha)
    },
  }
}

const guardadas = new WeakMap<GeoDoBarranco[], Map<string, FaixaDoBarranco>>()

/** A faixa deste piso para quem guarda `folga` px da terra; `undefined` = o piso não tem barranco. */
export function faixaDoBarranco(map: Pick<MapData, 'barranco' | 'grid' | 'width' | 'height'>, piso: number, folga: number): FaixaDoBarranco | undefined {
  const { barranco, grid, width, height } = map
  if (barranco === undefined || !(grid > 0)) return undefined
  const geos = geosDoBarranco(barranco, piso, grid)
  if (geos.length === 0) return undefined
  let porCaso = guardadas.get(geos)
  if (porCaso === undefined) {
    porCaso = new Map()
    guardadas.set(geos, porCaso)
  }
  const caso = `${folga}:${width}x${height}`
  const guardada = porCaso.get(caso)
  if (guardada !== undefined) return guardada
  const nova = montarFaixa(geos, grid, folga, { minX: 0, minY: 0, maxX: width * grid, maxY: height * grid })
  porCaso.set(caso, nova)
  return nova
}
