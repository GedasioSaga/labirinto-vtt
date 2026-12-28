/** Os trilhos (`MapData.trilhos`) no editor: a lista, o clique, o laço, o mover e a caixa (28/12/2026). Moram na camada Terreno. Puro. */
import type { MapData, RegionPoint } from '../types/map'
import type { Trilho } from '../types/mapa/ferrovia'
import { caixaDaLinha, linhaDoTrilho, maisPerto } from '../regras/ferrovia/linha'
import { comPontasLigadas } from '../regras/ferrovia/malha'
import { comprimentoDoDormente, larguraDoLeito } from '../regras/ferrovia/tabelas'
import type { CamadaId } from '../types/mapa/camadas'
import { pisoDe } from './pisoDaEntidade'

export const CAMADA_DOS_TRILHOS: CamadaId = 'terreno'

/** O mapa com esta lista; a vazia tira o campo, e o mapa volta a gravar como antes de haver trilhos. */
export function comTrilhos(map: MapData, trilhos: Trilho[]): MapData {
  if (trilhos.length > 0) return { ...map, trilhos }
  if (map.trilhos === undefined) return map
  const { trilhos: _fora, ...resto } = map
  return resto
}

export function semOsTrilhos(map: MapData, ids: ReadonlySet<string>): MapData {
  const ficam = (map.trilhos ?? []).filter((t) => !ids.has(t.id))
  return ids.size === 0 || ficam.length === map.trilhos?.length ? map : comTrilhos(map, ficam)
}

/** O trilho de cima no ponto: em qualquer lugar entre as pontas dos dormentes. */
export function trilhoNoPonto(trilhos: readonly Trilho[] | undefined, piso: number, grid: number, p: RegionPoint): Trilho | null {
  for (const trilho of [...(trilhos ?? [])].reverse()) {
    if (pisoDe(trilho) !== piso) continue
    const linha = linhaDoTrilho(trilho, grid)
    const alcance = (comprimentoDoDormente(trilho.bitola) / 2) * grid
    const caixa = caixaDaLinha(linha, alcance)
    if (p.x < caixa.minX || p.x > caixa.maxX || p.y < caixa.minY || p.y > caixa.maxY) continue
    if ((maisPerto(linha, p)?.distancia ?? Infinity) <= alcance) return trilho
  }
  return null
}

export function caixaDoTrilho(trilho: Trilho, grid: number): { minX: number; minY: number; maxX: number; maxY: number } {
  return caixaDaLinha(linhaDoTrilho(trilho, grid), (larguraDoLeito(trilho.bitola) / 2) * grid)
}

/** Para o laço: a linha pela curva que se vê, e não pelos pontos que o mestre guardou. */
export function curvaDoTrilho(trilho: Trilho, grid: number): RegionPoint[] {
  const { xy } = linhaDoTrilho(trilho, grid)
  return Array.from({ length: xy.length / 2 }, (_, i) => ({ x: xy[i * 2], y: xy[i * 2 + 1] }))
}

export function idsDosTrilhosNaArea(map: MapData, naArea: (forma: { kind: 'polyline'; points: RegionPoint[] }) => boolean): string[] {
  return (map.trilhos ?? []).filter((t) => naArea({ kind: 'polyline', points: curvaDoTrilho(t, map.grid) })).map((t) => t.id)
}

export function caixasDosTrilhos(map: MapData, ids: readonly string[] = []): { minX: number; minY: number; maxX: number; maxY: number }[] {
  const escolhidos = new Set(ids)
  return ids.length === 0 ? [] : (map.trilhos ?? []).filter((t) => escolhidos.has(t.id)).map((t) => caixaDoTrilho(t, map.grid))
}

export const trilhoMovido = (trilho: Trilho, dx: number, dy: number): Trilho => ({ ...trilho, pontos: trilho.pontos.map((p) => ({ x: p.x + dx, y: p.y + dy })) })

export function comTrilhosMovidos(map: MapData, ids: readonly string[] = [], dx: number, dy: number): MapData {
  if (ids.length === 0 || map.trilhos === undefined || (dx === 0 && dy === 0)) return map
  const escolhidos = new Set(ids)
  return { ...map, trilhos: map.trilhos.map((t) => (escolhidos.has(t.id) ? trilhoMovido(t, dx, dy) : t)) }
}

/**
 * As pontas ligadas às linhas que o Selecionar moveu (`ids`) vão junto, como na ferramenta Trilhos: o ramal não fica para trás solto.
 * `antes`: o mapa do COMEÇO do gesto. Com o do quadro passado, a ponta alheia por que a linha só passa grudaria nela no caminho.
 */
export function comRamaisDosMovidos(antes: MapData, depois: MapData, ids: readonly string[] = []): MapData {
  const [eram, sao] = [antes.trilhos, depois.trilhos]
  if (ids.length === 0 || eram === undefined || sao === undefined || eram === sao) return depois
  const trilhos = comPontasLigadas(eram, sao, new Set(ids), depois.grid)
  return trilhos.every((t, i) => t === sao[i]) ? depois : { ...depois, trilhos }
}
