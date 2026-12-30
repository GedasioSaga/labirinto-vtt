/**
 * EMBARCAR NO QUE VOA (29/12/2026): baixo e com a escada de corda ligada, sobe quem está embaixo dele ou a uma casa; em qualquer altura,
 * sobe quem está ao lado de uma torre de atracar que o alcança. Alto e sem torre, ninguém sobe. Pura, a mesma conta no mestre e no botão
 * da jogadora. Só a parte do ar: pousado, quem responde é `isNearVehicle` (`lib/vehicle.ts`, que importa daqui).
 */
import { temEscadaDeCorda } from '../../lib/mobilia/dirigivel'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { tokenSizeInSquares } from '../../lib/tokenSize'
import type { MapData, Prop, RegionPoint, Token } from '../../types/map'
import { casasAteOCorpo, temCorpo } from './corpo'
import { nivelDe } from './noAr'

/** A quantas casas da torre o casco ainda está atracado. */
const ALCANCE_DA_TORRE = 2
/** A quantas casas da borda (do casco ou da torre) a ficha ainda alcança o degrau. */
const ALCANCE_DO_DEGRAU = 1
/** A ficha solta fora da grade não perde o embarque por um pixel. */
const FOLGA = 0.01

const ehTorreAVista = (p: Prop): boolean => p.mobilia === 'torreDeAtracar' && p.hidden !== true && p.secret !== true

/** As torres que alcançam este veículo, com o piso dele. */
function torresNoAlcance(map: Pick<MapData, 'props' | 'grid'>, veiculo: Token): Prop[] {
  if (!temCorpo(veiculo)) return []
  return map.props.filter((p) => ehTorreAVista(p) && pisoDe(p) === pisoDe(veiculo) && casasAteOCorpo(veiculo, map.grid, p) - Math.max(p.width, p.height) / map.grid / 2 <= ALCANCE_DA_TORRE + FOLGA)
}

/** Por onde a ficha sobe ou desce com o veículo no ar; `null` = daqui não dá. */
export type PorOndeSeEmbarca = 'escada' | 'torre'

/** Ao alcance da escada: embaixo dele ou a uma casa da borda, com ele baixo e a escada descida. */
function alcancaAEscada(map: Pick<MapData, 'grid'>, veiculo: Token, ficha: Token): boolean {
  if (!temCorpo(veiculo) || nivelDe(veiculo) !== 'baixo' || !temEscadaDeCorda(veiculo.corpo.objeto)) return false
  return casasAteOCorpo(veiculo, map.grid, ficha) - tokenSizeInSquares(ficha) / 2 <= ALCANCE_DO_DEGRAU + FOLGA
}

export function porOndeEmbarca(map: Pick<MapData, 'props' | 'grid'>, veiculo: Token, ficha: Token): PorOndeSeEmbarca | null {
  if (pisoDe(veiculo) !== pisoDe(ficha)) return null
  if (alcancaAEscada(map, veiculo, ficha)) return 'escada'
  const naTorre = torresNoAlcance(map, veiculo).some((torre) => Math.max(Math.abs(ficha.x - torre.x) - torre.width / 2, Math.abs(ficha.y - torre.y) - torre.height / 2) / map.grid - tokenSizeInSquares(ficha) / 2 <= ALCANCE_DO_DEGRAU + FOLGA)
  return naTorre ? 'torre' : null
}

/** Por onde quem já está a bordo desce sem cair: a escada, com ele baixo, ou a torre a que ele está atracado. `null` = só pulando. */
export function porOndeDesce(map: Pick<MapData, 'props' | 'grid'>, veiculo: Token): PorOndeSeEmbarca | null {
  if (temCorpo(veiculo) && nivelDe(veiculo) === 'baixo' && temEscadaDeCorda(veiculo.corpo.objeto)) return 'escada'
  return torresNoAlcance(map, veiculo).length > 0 ? 'torre' : null
}

/** Por onde a ficha desce e em volta de onde ela assenta: da torre, e não embaixo do casco; pela escada ou pulando, embaixo dela mesma. */
export function deOndeDesce(map: Pick<MapData, 'props' | 'grid'>, veiculo: Token, ficha: Token): { por: PorOndeSeEmbarca | null; meio: RegionPoint } {
  const por = porOndeDesce(map, veiculo)
  const { x, y } = (por === 'torre' ? torresNoAlcance(map, veiculo)[0] : undefined) ?? ficha
  return { por, meio: { x, y } }
}
