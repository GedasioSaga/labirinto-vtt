import { pisoDe } from '../../lib/pisoDaEntidade'
import { tokenSizeInSquares } from '../../lib/tokenSize'
import { classeDoChao } from '../../regras/bordas/tabelas'
import { medidaDaMalha, type MedidaDaMalha } from '../../regras/caverna/malha'
import { reservasDoMapa } from '../../regras/caverna/reservas'
import { alturaDaFicha } from '../../regras/movimento/altura'
import { alturaDeQuemEsta } from '../../regras/relevo/altura'
import { relevoDoAndar, soORelevo, type RelevoDePe } from '../../regras/relevo/dePe'
import { vivosDe } from '../../regras/relevo/malha'
import { FOLGA_EMBAIXO } from '../../regras/relevo/medidas'
import { alturasDoAndar } from '../../regras/relevo/noMapa'
import { pisoDaPonte } from '../../regras/relevo/passagens'
import { caraQueSePinta } from '../../regras/relevo/plantas'
import { cadaPedaco } from '../../regras/relevo/vivos'
import { fichasNoAr } from '../../regras/veiculo/noAr'
import type { RelevoParaPintar } from '../../texturas/relevo/cenaDaPintura'
import { materialDoChaoPintado, relevoParaPintar } from '../../texturas/relevo/daMalha'
import type { FloorPiece, MapData } from '../../types/map'
import type { Embaixo } from './relevoNoPalco'

/** O que, no mapa, decide onde o relevo não pinta e onde o mato não nasce. Ficha, objeto e pino ficam de fora: mudam a cada arrasto. */
const PECAS = ['regions', 'floor', 'walls', 'stairs', 'aguas', 'abismos', 'abismoPintado', 'barranco', 'trilhos', 'penhascos', 'drawings', 'pocas', 'cidade', 'width', 'height', 'grid'] as const satisfies readonly (keyof MapData)[]
export const doQueOChaoDepende = (map: MapData): readonly unknown[] => PECAS.map((k) => map[k])

/**
 * O Chão que é o próprio terreno (grama, terra, areia, neve, rocha), e não um piso feito por gente: em cima dele o material que o
 * mestre escolheu aparece, tenha a peça o tamanho que tiver. O Caminho continua por cima de tudo.
 */
const ehTerreno = ({ shape, material }: FloorPiece): boolean => shape.kind !== 'corridor' && material !== undefined && (material === 'gelo' || classeDoChao(material) !== null)

let ultimas: { readonly pecas: readonly unknown[]; readonly piso: number; readonly grade: number; readonly bits: Uint8Array } | null = null
export function reservasDoAndar(map: MapData, piso: number, grade: number, medida: MedidaDaMalha): Uint8Array {
  const pecas = doQueOChaoDepende(map)
  if (ultimas === null || ultimas.piso !== piso || ultimas.grade !== grade || !ultimas.pecas.every((p, i) => p === pecas[i])) ultimas = { pecas, piso, grade, bits: reservasDoMapa({ ...map, floor: map.floor.filter((peca) => !ehTerreno(peca)), tokens: [], props: [], pins: [] }, piso, grade, medida) }
  return ultimas.bits
}

/** De onde a névoa conta: o alto do andar. */
function maisAlto({ malha }: RelevoDePe): number {
  let alto = 0
  cadaPedaco(vivosDe(malha), (de, ate) => {
    for (let q = de; q < ate; q += 1) if (malha.H[q] > alto) alto = malha.H[q]
  })
  return alto
}

/** O relevo de um andar do mapa do mestre, pronto para pintar; `null` = sem relevo ali. */
export function relevoDoMapa(map: MapData, piso: number): RelevoParaPintar | null {
  const alturas = alturasDoAndar(map, piso)
  // Os níveis da caverna são pintados por ela.
  const dePe = relevoDoAndar(soORelevo(map), piso)
  if (alturas === undefined || dePe === undefined) return null
  const { grade, base, cara } = alturas
  return relevoParaPintar(dePe.malha, {
    grade,
    base,
    cara: caraQueSePinta(cara),
    nevoaDe: cara.nevoa > 0 ? maisAlto(dePe) : 0,
    reservas: reservasDoAndar(map, piso, grade, medidaDaMalha(map, grade)),
    chaoPintado: materialDoChaoPintado(map),
  })
}

/** Um palmo a mais que a ficha: o nome e o contorno dela também passam por baixo do piso. */
const SOBRA = 0.12

/**
 * As fichas do andar que passam embaixo de uma ponte: quem está mais baixo que o piso dela o bastante para caber ali. Na ponta, o
 * chão e o piso se encontram, e quem chega por cima fica à vista. Quem vai no ar (`regras/veiculo/noAr.ts`) passa por cima dela.
 */
export function quemPassaEmbaixo(map: Pick<MapData, 'tokens' | 'grid'>, relevo: RelevoDePe, piso: number | null): Embaixo[] {
  const { malha, grade } = relevo
  if (malha.pontes.length === 0) return []
  const noAr = fichasNoAr(map)
  return map.tokens.filter((t) => !noAr.has(t.id) && (piso === null || pisoDe(t) === piso)).flatMap((t) => {
    const [x, y, raio] = [t.x / grade, t.y / grade, (tokenSizeInSquares(t) * map.grid) / grade / 2]
    // O voo conta pela altura que a ficha leva: na tela da jogadora ela chega sem o jeito de andar.
    const altura = alturaDeQuemEsta(relevo, { x: t.x, y: t.y, naPonte: t.naPonte }) + alturaDaFicha(t)
    return malha.pontes.filter((p) => (pisoDaPonte(p, x, y, raio) ?? -Infinity) - altura >= FOLGA_EMBAIXO).map((p) => ({ ponte: p.id, x, y, raio: raio + SOBRA }))
  })
}
