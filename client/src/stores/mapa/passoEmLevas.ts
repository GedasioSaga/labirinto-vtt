/**
 * UM PASSO EM LEVAS (31/12/2026): a base da Marinha, o lugar pronto e a quadra dieselpunk entram no mapa em pedaços, um por quadro, para a tela não parar enquanto são desenhados. O mapa
 * pronto já existe quando a primeira leva entra: as outras só trazem o que falta, por cima do mapa de agora, e por isso a ficha que anda no meio não
 * volta para trás. As salas e as paredes vêm antes do chão e das coisas: quem joga não vê, nem por um quadro, o que elas escondem. Puro.
 */
import type { MapData, Prop } from '../../types/map'

/** Quantos objetos cabem numa leva, e de quantos tipos novos: o desenho é feito uma vez por tipo, e é ele que pesa. */
const OBJETOS_POR_LEVA = 24
const TIPOS_POR_LEVA = 5

type Listas = Pick<MapData, 'regions' | 'walls' | 'floor' | 'stairs' | 'props' | 'aguas' | 'carimbos' | 'gente' | 'plataformas' | 'trilhos' | 'trens'>
/** `ordemDoChao` = os ids na ordem do mapa pronto, quando o chão novo não vai todo para o fim da lista (`regras/lugares/ordemDoChao.ts`). */
export type LevaDoPasso = Partial<Listas> & { readonly ordemDoChao?: readonly string[] }

type ComId = { readonly id: string }

function partida<T extends ComId>(antes: readonly T[] | undefined, depois: T[] | undefined): { readonly fica: T[]; readonly nova: T[] } {
  const havia = new Set((antes ?? []).map((p) => p.id))
  return { fica: (depois ?? []).filter((p) => havia.has(p.id)), nova: (depois ?? []).filter((p) => !havia.has(p.id)) }
}

function objetosEmLevas(props: readonly Prop[]): Prop[][] {
  const levas: Prop[][] = []
  const feitos = new Set<string>()
  let novos = 0
  for (const prop of props) {
    const tipo = `${prop.mobilia ?? ''}/${prop.mobiliaVersao ?? ''}`
    const novo = !feitos.has(tipo)
    if (levas.length === 0 || levas[levas.length - 1].length === OBJETOS_POR_LEVA || (novo && novos === TIPOS_POR_LEVA)) {
      levas.push([])
      novos = 0
    }
    levas[levas.length - 1].push(prop)
    feitos.add(tipo)
    if (novo) novos += 1
  }
  return levas
}

/** O que muda entre os dois mapas, em pedaços: o mapa da primeira leva, com tudo o que não é peça nova, e as peças novas de cada uma das outras. */
export function emLevas(antes: MapData, depois: MapData): { readonly primeira: MapData; readonly outras: readonly LevaDoPasso[] } {
  const [regions, walls, floor, stairs, props] = [partida(antes.regions, depois.regions), partida(antes.walls, depois.walls), partida(antes.floor, depois.floor), partida(antes.stairs, depois.stairs), partida(antes.props, depois.props)]
  const [aguas, carimbos, gente] = [partida(antes.aguas, depois.aguas), partida(antes.carimbos, depois.carimbos), partida(antes.gente, depois.gente)]
  const [plataformas, trilhos, trens] = [partida(antes.plataformas, depois.plataformas), partida(antes.trilhos, depois.trilhos), partida(antes.trens, depois.trens)]
  const noFim = [...floor.fica, ...floor.nova].every((p, i) => p.id === depois.floor[i].id)
  const levas: LevaDoPasso[] = [
    { regions: regions.nova, walls: walls.nova },
    { floor: floor.nova, aguas: aguas.nova, ...(noFim ? {} : { ordemDoChao: depois.floor.map((p) => p.id) }) },
    { stairs: stairs.nova, carimbos: carimbos.nova, gente: gente.nova, plataformas: plataformas.nova, trilhos: trilhos.nova, trens: trens.nova },
    ...objetosEmLevas(props.nova).map((leva) => ({ props: leva })),
  ]
  return {
    primeira: {
      ...depois, regions: regions.fica, walls: walls.fica, floor: floor.fica, stairs: stairs.fica, props: props.fica,
      ...(aguas.nova.length === 0 ? {} : { aguas: antes.aguas === undefined ? undefined : aguas.fica }),
      ...(carimbos.nova.length === 0 ? {} : { carimbos: antes.carimbos === undefined ? undefined : carimbos.fica }),
      ...(gente.nova.length === 0 ? {} : { gente: antes.gente === undefined ? undefined : gente.fica }),
      ...(plataformas.nova.length === 0 ? {} : { plataformas: antes.plataformas === undefined ? undefined : plataformas.fica }),
      ...(trilhos.nova.length === 0 ? {} : { trilhos: antes.trilhos === undefined ? undefined : trilhos.fica }),
      ...(trens.nova.length === 0 ? {} : { trens: antes.trens === undefined ? undefined : trens.fica }),
    },
    outras: levas.filter((leva) => Object.values(leva).some((lista) => (lista?.length ?? 0) > 0)),
  }
}

const mais = <T>(tem: T[], leva: T[] | undefined): T[] => (leva === undefined || leva.length === 0 ? tem : [...tem, ...leva])

/** O chão na ordem do mapa pronto; o que não está nela fica por cima. */
function naOrdem(chao: MapData['floor'], ordem: readonly string[] | undefined): MapData['floor'] {
  if (ordem === undefined) return chao
  const posto = new Map(ordem.map((id, i) => [id, i]))
  const de = (id: string): number => posto.get(id) ?? ordem.length
  return [...chao].sort((a, b) => de(a.id) - de(b.id))
}

/** O mapa de agora com as peças desta leva. A lista que ela não toca continua a mesma: quem a desenha não refaz nada. */
export const comALeva = (map: MapData, { regions, walls, floor, stairs, props, aguas, carimbos, gente, plataformas, trilhos, trens, ordemDoChao }: LevaDoPasso): MapData => ({
  ...map, regions: mais(map.regions, regions), walls: mais(map.walls, walls), floor: naOrdem(mais(map.floor, floor), ordemDoChao), stairs: mais(map.stairs, stairs), props: mais(map.props, props),
  ...(aguas === undefined || aguas.length === 0 ? {} : { aguas: mais(map.aguas ?? [], aguas) }),
  ...(carimbos === undefined || carimbos.length === 0 ? {} : { carimbos: mais(map.carimbos ?? [], carimbos) }),
  ...(gente === undefined || gente.length === 0 ? {} : { gente: mais(map.gente ?? [], gente) }),
  ...(plataformas === undefined || plataformas.length === 0 ? {} : { plataformas: mais(map.plataformas ?? [], plataformas) }),
  ...(trilhos === undefined || trilhos.length === 0 ? {} : { trilhos: mais(map.trilhos ?? [], trilhos) }),
  ...(trens === undefined || trens.length === 0 ? {} : { trens: mais(map.trens ?? [], trens) }),
})
