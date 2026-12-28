import type { MapData, Region, Wall } from '../../../types/map'
import { distanciaAoSegmento, noPoligono } from '../gradeDaSala'

/*
 * AS PAREDES QUE O MESTRE PÔS DENTRO DA CASA (27/12/2026, a casa com as próprias paredes): as que não são do contorno
 * nem da planta do programa. Saíram de `components/interior/plantasDaCasa.ts`: a ficha as conta, a pergunta de "Trocar a
 * planta" diz quantas saem, e a store as tira no passo em que a planta entra (`stores/mapa/plantaNaCasa.ts`).
 */

/** A parede "de dentro": o meio dela fica a mais disto da borda da casa, em casas. */
const DENTRO_DA_BORDA_EM_CASAS = 0.25

type MapaDasParedes = Pick<MapData, 'walls' | 'grid'>

const pisoDe = (coisa: { readonly piso?: number }): number => coisa.piso ?? 0

/** O ponto fica a mais de `folga` de toda aresta do polígono. */
const longeDaBorda = (p: { readonly x: number; readonly y: number }, pontos: Region['points'], folga: number): boolean =>
  pontos.every((a, i) => distanciaAoSegmento(p, a, pontos[(i + 1) % pontos.length]) > folga)

/** Uma parede que não é do contorno nem da planta desta casa, com o meio dentro dela: o mestre a desenhou. */
function paredeDeDentro(w: Wall, sala: Region, casa: number): boolean {
  if (w.planta?.casa === sala.id || pisoDe(w) !== pisoDe(sala)) return false
  const meio = { x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }
  return noPoligono(meio, sala.points, 0) && longeDaBorda(meio, sala.points, casa * DENTRO_DA_BORDA_EM_CASAS)
}

/** As paredes do mestre dentro da casa, as portas inclusive. */
export const paredesDoMestre = (map: MapaDasParedes, sala: Region): Wall[] => map.walls.filter((w) => paredeDeDentro(w, sala, map.grid > 0 ? map.grid : 1))

/** O mestre pôs uma parede dele dentro da casa. */
export const temParedeDoMestre = (map: MapaDasParedes, sala: Region): boolean => map.walls.some((w) => paredeDeDentro(w, sala, map.grid > 0 ? map.grid : 1))

/** Uma parede de dentro nasceu de um desenho ("Paredes ao redor"): ela anda e some com ele, e não se tira sozinha. */
export const temParedePresa = (map: MapaDasParedes, sala: Region): boolean => paredesDoMestre(map, sala).some((w) => w.desenhoId !== undefined)

/** O mapa sem as paredes do mestre dentro da casa; as presas a um desenho ficam. Nada a tirar = o mesmo mapa. */
export function semParedesDoMestre<M extends Pick<MapData, 'walls' | 'grid' | 'regions'>>(map: M, salaId: string): M {
  const sala = map.regions.find((r) => r.id === salaId && r.room !== undefined)
  if (sala === undefined) return map
  const saem = new Set(paredesDoMestre(map, sala).filter((w) => w.desenhoId === undefined).map((w) => w.id))
  return saem.size === 0 ? map : { ...map, walls: map.walls.filter((w) => !saem.has(w.id)) }
}
