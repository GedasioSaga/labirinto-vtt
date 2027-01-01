/** A LINHA DO BARRANCO MUDA DE FORMA OU DE LUGAR (01/01/2027): as rampas dela continuam no mesmo pedaço da parede. Puro. */
import { geosDoBarranco, pontoEm } from '../../lib/barranco'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { BarrancoDoMapa, RegionPoint } from '../../types/map'

/** O barranco com a linha nova destes riscos (`linhas`: id e pontos, em px do mapa). Nenhum deles nele: o MESMO barranco. */
export function comLinhasNovas(b: BarrancoDoMapa, grid: number, linhas: ReadonlyMap<string, readonly RegionPoint[]>): BarrancoDoMapa {
  const mudados = b.riscos.filter((r) => linhas.has(r.id))
  if (mudados.length === 0) return b
  const novo: BarrancoDoMapa = { ...b, riscos: b.riscos.map((r) => ({ ...r, pontos: [...(linhas.get(r.id) ?? r.pontos)] })) }
  if (b.rampas.length === 0) return novo
  const lugar = new Map<string, RegionPoint>()
  for (const piso of new Set(mudados.map((r) => pisoDe(r)))) {
    const depois = new Map(geosDoBarranco({ ...novo, rampas: [] }, piso, grid).map((g) => [g.id, g]))
    for (const era of geosDoBarranco(b, piso, grid)) {
      const agora = linhas.has(era.id) ? depois.get(era.id) : undefined
      if (agora === undefined || era.len === 0) continue
      for (const { s, rampaId } of era.vaos) {
        const p = pontoEm(agora, (s / era.len) * agora.len)
        lugar.set(rampaId, { x: p.x + p.ux * p.t * 0.5, y: p.y + p.uy * p.t * 0.5 })
      }
    }
  }
  return { ...novo, rampas: b.rampas.map((r) => ({ ...r, ...lugar.get(r.id) })) }
}
