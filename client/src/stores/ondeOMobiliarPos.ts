/**
 * ONDE O MOBILIAR PÔS CADA MÓVEL (01/01/2027), desta sessão: por aqui se sabe qual o mestre arrastou depois, e esse fica no "Outro"
 * (`regras/interior/lugarDoMestre.ts`). Fora do mapa de propósito: não muda o arquivo nem entra no Ctrl+Z. Com o programa reaberto, o
 * móvel arrastado antes volta a ser um solto como os outros.
 */
import type { LugarDoMovel, LugaresDoMobiliar } from '../regras/interior/lugarDoMestre'
import type { MapData } from '../types/map'

const lugares = new Map<string, LugarDoMovel>()

export const ondeOMobiliarPos = (): LugaresDoMobiliar => lugares

/** Guarda o lugar dos móveis `postos` agora em `map`. */
export function lembrarOndeOMobiliarPos(map: Pick<MapData, 'props' | 'regions'>, salaId: string, postos: readonly string[]): void {
  const novos = new Set(postos)
  const sala = map.regions.find((r) => r.id === salaId)
  const daSala = sala === undefined ? null : { id: sala.id, points: sala.points }
  for (const p of map.props) if (novos.has(p.id)) lugares.set(p.id, { x: p.x, y: p.y, giro: p.rotation ?? 0, sala: daSala })
}
