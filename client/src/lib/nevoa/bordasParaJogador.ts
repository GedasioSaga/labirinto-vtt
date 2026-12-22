/**
 * AS BORDAS VIVAS DO JOGADOR (22/12/2026, itens 6 a 9): do mapa do mestre vai só o que a tela dele pinta sozinha, o encontro
 * dos chãos e a margem da água. Nunca a semente, a beira nem o pé da parede: com eles o jogador preveria onde falta uma
 * peça, e a falta aponta o segredo. As peças vão prontas (`bordasVistas`), da conta da mesa. Pura.
 */
import type { MapData, Region, RegionPoint } from '../../types/map'
import type { BlocoDeBordas, BordasDoMapa } from '../../types/mapa/bordas'

export function bordasParaJogador(bordas: BordasDoMapa | undefined): BordasDoMapa | undefined {
  if (bordas === undefined) return undefined
  const { encontro, margem } = bordas
  if (encontro === undefined && margem === undefined) return undefined
  return { ...(encontro === undefined ? {} : { encontro }), ...(margem === undefined ? {} : { margem }) }
}

export interface OlhosDasBordas {
  secretRoomIds: ReadonlySet<string>
  playerRegions: readonly Region[]
  /** A maioria dos pontos mora em sala secreta fechada para ele? */
  moraEmSalaSecreta: (pontos: readonly RegionPoint[]) => boolean
  /** O ponto é conhecido e não é escondido? */
  conhece: (p: RegionPoint) => boolean
}

/**
 * As peças que ele conhece, contadas no mapa SEM o segredo, para toda jogadora receber a mesma conta: o mesmo mapa com e
 * sem um rio secreto dá a mesma lista. VAZIA até a frente B encher.
 */
export function bordasVistasDoJogador(_map: MapData, _olhos: OlhosDasBordas): BlocoDeBordas[] | undefined {
  return undefined
}
