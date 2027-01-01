/**
 * O CANHÃO EM CIMA DO MURO: o objeto é o canhão de muralha do catálogo, que atira de verdade; o muro guarda só qual é e onde ele está
 * (`Muro.canhoes`). Puxar, girar ou alargar o muro leva o objeto junto. O que o mestre arrastou para longe com a Seta não volta. Puro.
 */
import type { MapData, Prop } from '../../types/map'
import { canhaoPadraoDaPeca } from '../canhao'
import { PECA_DO_CANHAO } from '../cidade/canhoesNaMuralha'
import { comprimento, curto, type Ponto } from '../cidade/contas'
import { noLugarDoMuro } from './noMuro'
import type { CanhaoDoMuro, Muro } from './tipos'


/** O canhão no muro fino, e quanto a boca passa da pedra, em casas. */
const [MENOR_CANHAO, BOCA_PARA_FORA] = [3, 0.7]
/** Mais longe que isto do lugar dele, em casas, o canhão é do mestre: o muro não o leva. */
const AINDA_NO_MURO = 1

/** O lado da linha para onde o canhão atira: na muralha que dá a volta, sempre para fora; na aberta, o lado deste ponto. */
export function ladoDoCanhao(muro: Muro, lugar: CanhaoDoMuro['em'], [x, y]: Ponto): 1 | -1 {
  if (muro.fechada) return muro.p.reduce((soma, [ax, ay], i) => soma + ax * muro.p[(i + 1) % muro.p.length][1] - muro.p[(i + 1) % muro.p.length][0] * ay, 0) > 0 ? -1 : 1
  const { em, rumo } = noLugarDoMuro(muro, lugar)
  return (x - em[0]) * -Math.sin(rumo) + (y - em[1]) * Math.cos(rumo) < 0 ? -1 : 1
}

/** A medida, o meio e o giro dele no mapa. `grade` = px por casa da cidade. */
export function canhaoNoMapa(muro: Muro, { em: lugar, lado }: CanhaoDoMuro, grade: number): Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation'> {
  const { em: [x, y], rumo } = noLugarDoMuro(muro, lugar)
  const comprido = Math.max(MENOR_CANHAO, muro.largura + 1)
  const paraFora = muro.largura / 2 + BOCA_PARA_FORA - comprido / 2
  const [nx, ny] = [-Math.sin(rumo) * lado, Math.cos(rumo) * lado]
  return { x: curto(x + nx * paraFora) * grade, y: curto(y + ny * paraFora) * grade, width: comprido * grade, height: (comprido / 2) * grade, rotation: Math.round((Math.atan2(ny, nx) * 1800) / Math.PI) / 10 }
}

const perto = (prop: Prop, lugar: Pick<Prop, 'x' | 'y'>, grade: number): boolean => comprimento(prop.x - lugar.x, prop.y - lugar.y) <= AINDA_NO_MURO * grade
/** O objeto deste canhão, se ele ainda está no muro. */
export function objetoDoCanhao({ props }: Pick<MapData, 'props'>, muro: Muro, canhao: CanhaoDoMuro, grade: number): Prop | null {
  const prop = props.find((p) => p.id === canhao.peca)
  return prop !== undefined && perto(prop, canhaoNoMapa(muro, canhao, grade), grade) ? prop : null
}

const canhoesDe = (muros: readonly Muro[]): ReadonlyMap<string, { readonly muro: Muro; readonly canhao: CanhaoDoMuro }> => new Map(muros.flatMap((muro) => (muro.canhoes ?? []).map((canhao) => [canhao.peca, { muro, canhao }] as const))) // as const: o par vira entrada do Map
/** O mapa com os canhões onde os muros estão agora. Nada mudou: o próprio mapa. */
export function comOsCanhoesDoMuro(map: MapData, antes: readonly Muro[], depois: readonly Muro[]): MapData {
  const [eram, sao] = [canhoesDe(antes), canhoesDe(depois)]
  if (eram.size + sao.size === 0) return map
  const grade = map.cidade?.grade ?? map.grid
  let mudou = false
  const ja = new Set(map.props.map((p) => p.id))
  const props = map.props.flatMap((prop): Prop[] => {
    const [era, e] = [eram.get(prop.id), sao.get(prop.id)]
    if (era === undefined || era.muro === e?.muro || !perto(prop, canhaoNoMapa(era.muro, era.canhao, grade), grade)) return [prop]
    mudou = true
    return e === undefined ? [] : [{ ...prop, ...canhaoNoMapa(e.muro, e.canhao, grade) }]
  })
  const novos = [...sao].flatMap(([id, { muro, canhao }]): Prop[] => (eram.has(id) || ja.has(id) ? [] : [{ id, src: '', ...canhaoNoMapa(muro, canhao, grade), linkedMapPath: null, mobilia: PECA_DO_CANHAO, canhao: canhaoPadraoDaPeca(PECA_DO_CANHAO) }]))
  return mudou || novos.length > 0 ? { ...map, props: [...props, ...novos] } : map
}
