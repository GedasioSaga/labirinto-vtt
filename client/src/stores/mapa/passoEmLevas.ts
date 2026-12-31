/**
 * UM PASSO EM LEVAS (31/12/2026): a base da Marinha entra no mapa em pedaços, um por quadro, para a tela não parar enquanto ela é desenhada. O mapa
 * pronto já existe quando a primeira leva entra: as outras só trazem o que falta, por cima do mapa de agora, e por isso a ficha que anda no meio não
 * volta para trás. As salas e as paredes vêm antes do chão e das coisas: quem joga não vê, nem por um quadro, o que elas escondem. Puro.
 */
import type { MapData } from '../../types/map'

/** Quantos objetos cabem numa leva: cada um pode ter o desenho dele por fazer. */
const OBJETOS_POR_LEVA = 24

type Listas = Pick<MapData, 'regions' | 'walls' | 'floor' | 'stairs' | 'props' | 'aguas' | 'carimbos' | 'gente'>
export type LevaDoPasso = Partial<Listas>

type ComId = { readonly id: string }

function partida<T extends ComId>(antes: readonly T[] | undefined, depois: T[] | undefined): { readonly fica: T[]; readonly nova: T[] } {
  const havia = new Set((antes ?? []).map((p) => p.id))
  return { fica: (depois ?? []).filter((p) => havia.has(p.id)), nova: (depois ?? []).filter((p) => !havia.has(p.id)) }
}

/** O que muda entre os dois mapas, em pedaços: o mapa da primeira leva, com tudo o que não é peça nova, e as peças novas de cada uma das outras. */
export function emLevas(antes: MapData, depois: MapData): { readonly primeira: MapData; readonly outras: readonly LevaDoPasso[] } {
  const [regions, walls, floor, stairs, props] = [partida(antes.regions, depois.regions), partida(antes.walls, depois.walls), partida(antes.floor, depois.floor), partida(antes.stairs, depois.stairs), partida(antes.props, depois.props)]
  const [aguas, carimbos, gente] = [partida(antes.aguas, depois.aguas), partida(antes.carimbos, depois.carimbos), partida(antes.gente, depois.gente)]
  const levas: LevaDoPasso[] = [
    { regions: regions.nova, walls: walls.nova },
    { floor: floor.nova, aguas: aguas.nova },
    { stairs: stairs.nova, carimbos: carimbos.nova, gente: gente.nova },
  ]
  for (let i = 0; i < props.nova.length; i += OBJETOS_POR_LEVA) levas.push({ props: props.nova.slice(i, i + OBJETOS_POR_LEVA) })
  return {
    primeira: {
      ...depois, regions: regions.fica, walls: walls.fica, floor: floor.fica, stairs: stairs.fica, props: props.fica,
      ...(aguas.nova.length === 0 ? {} : { aguas: antes.aguas === undefined ? undefined : aguas.fica }),
      ...(carimbos.nova.length === 0 ? {} : { carimbos: antes.carimbos === undefined ? undefined : carimbos.fica }),
      ...(gente.nova.length === 0 ? {} : { gente: antes.gente === undefined ? undefined : gente.fica }),
    },
    outras: levas.filter((leva) => Object.values(leva).some((lista) => (lista?.length ?? 0) > 0)),
  }
}

const mais = <T>(tem: T[], leva: T[] | undefined): T[] => (leva === undefined || leva.length === 0 ? tem : [...tem, ...leva])

/** O mapa de agora com as peças desta leva. A lista que ela não toca continua a mesma: quem a desenha não refaz nada. */
export const comALeva = (map: MapData, { regions, walls, floor, stairs, props, aguas, carimbos, gente }: LevaDoPasso): MapData => ({
  ...map, regions: mais(map.regions, regions), walls: mais(map.walls, walls), floor: mais(map.floor, floor), stairs: mais(map.stairs, stairs), props: mais(map.props, props),
  ...(aguas === undefined || aguas.length === 0 ? {} : { aguas: mais(map.aguas ?? [], aguas) }),
  ...(carimbos === undefined || carimbos.length === 0 ? {} : { carimbos: mais(map.carimbos ?? [], carimbos) }),
  ...(gente === undefined || gente.length === 0 ? {} : { gente: mais(map.gente ?? [], gente) }),
})
