import { pisoDe } from '../../lib/pisoDaEntidade'
import { tokenSizeInSquares } from '../../lib/tokenSize'
import { medidaDaMalha, type MedidaDaMalha } from '../../regras/caverna/malha'
import { reservasDoMapa } from '../../regras/caverna/reservas'
import { relevoDoAndar, type RelevoDePe } from '../../regras/relevo/dePe'
import { alturasDoAndar } from '../../regras/relevo/noMapa'
import { pisoDaPonte } from '../../regras/relevo/passagens'
import { fichasNoAr } from '../../regras/veiculo/noAr'
import type { RelevoParaPintar } from '../../texturas/relevo/cenaDaPintura'
import { materialDoChaoPintado, relevoParaPintar } from '../../texturas/relevo/daMalha'
import type { MapData } from '../../types/map'
import type { Embaixo } from './relevoNoPalco'

/** O que, no mapa, decide onde o relevo não pinta e onde o mato não nasce. Ficha, objeto e pino ficam de fora: mudam a cada arrasto. */
const PECAS = ['regions', 'floor', 'walls', 'stairs', 'aguas', 'abismos', 'abismoPintado', 'barranco', 'trilhos', 'penhascos', 'drawings', 'pocas', 'cidade', 'width', 'height', 'grid'] as const satisfies readonly (keyof MapData)[]
export const doQueOChaoDepende = (map: MapData): readonly unknown[] => PECAS.map((k) => map[k])

let ultimas: { readonly pecas: readonly unknown[]; readonly piso: number; readonly grade: number; readonly bits: Uint8Array } | null = null
export function reservasDoAndar(map: MapData, piso: number, grade: number, medida: MedidaDaMalha): Uint8Array {
  const pecas = doQueOChaoDepende(map)
  if (ultimas === null || ultimas.piso !== piso || ultimas.grade !== grade || !ultimas.pecas.every((p, i) => p === pecas[i])) ultimas = { pecas, piso, grade, bits: reservasDoMapa({ ...map, tokens: [], props: [], pins: [] }, piso, grade, medida) }
  return ultimas.bits
}

/** De onde a névoa conta: o alto do andar. */
const maisAlto = ({ malha: { H } }: RelevoDePe): number => H.reduce((a, b) => Math.max(a, b), 0)

/** O relevo de um andar do mapa do mestre, pronto para pintar; `null` = sem relevo ali. */
export function relevoDoMapa(map: MapData, piso: number): RelevoParaPintar | null {
  const alturas = alturasDoAndar(map, piso)
  const dePe = relevoDoAndar(map, piso)
  if (alturas === undefined || dePe === undefined) return null
  const { grade, base, cara } = alturas
  const { sombra, beiraClara, mato, nevoa, corDaPedra } = cara
  return relevoParaPintar(dePe.malha, {
    grade,
    base,
    cara: { sombra, beiraClara, mato, nevoa, ...(corDaPedra === undefined ? {} : { corDaPedra }) },
    nevoaDe: nevoa > 0 ? maisAlto(dePe) : 0,
    reservas: reservasDoAndar(map, piso, grade, medidaDaMalha(map, grade)),
    chaoPintado: materialDoChaoPintado(map),
  })
}

/** Um palmo a mais que a ficha: o nome e o contorno dela também passam por baixo do piso. */
const SOBRA = 0.12

/** As fichas do andar que passam embaixo de uma ponte. Quem está no ar passa por cima dela. */
export function quemPassaEmbaixo(map: Pick<MapData, 'tokens' | 'grid'>, { malha, grade }: RelevoDePe, piso: number | null): Embaixo[] {
  if (malha.pontes.length === 0) return []
  const noAr = fichasNoAr(map)
  return map.tokens.filter((t) => !noAr.has(t.id) && (piso === null || pisoDe(t) === piso)).flatMap((t) => {
    const [x, y, raio] = [t.x / grade, t.y / grade, (tokenSizeInSquares(t) * map.grid) / grade / 2]
    return malha.pontes.filter((p) => p.id !== t.naPonte && pisoDaPonte(p, x, y, raio) !== null).map((p) => ({ ponte: p.id, x, y, raio: raio + SOBRA }))
  })
}
