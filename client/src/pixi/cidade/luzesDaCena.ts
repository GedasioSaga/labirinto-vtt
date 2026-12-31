/** AS LUZES DA CIDADE NESTA CENA (P58), a mesma no editor e na tela da jogadora: o que o mapa de luz acende, guardado enquanto nada muda. */
import { forcaDasLuzes, luzesDaCidade, type LuzDaCidade } from '../../regras/cidade/luzes'
import { portoesDePe } from '../../regras/cidade/portoes'
import type { MapData } from '../../types/map'
import { cidadeDoMapa } from './cenaDaCidade'

export interface LuzesDaCena {
  /** Em casas da grade. A MESMA lista enquanto a cidade é a mesma. */
  readonly luzes: readonly LuzDaCidade[]
  /** Px do mapa por casa da grade da cidade. */
  readonly grade: number
  /** De 0 a 1, já com a hora. */
  readonly forca: number
}

/** O que se vê da cidade agora: sem os telhados não há janela, e sem o chão não há lanterna. */
interface OQueAparece {
  readonly telhados: boolean
  readonly chao: boolean
}

const NADA: readonly LuzDaCidade[] = []

/** Um por tela. `null` = apagadas, de dia, ou sem cidade. */
export function criarLuzesDaCena(): (map: MapData, fatorDaLuz: number, aparece: OQueAparece) => LuzesDaCena | null {
  let lido: readonly unknown[] = []
  let luzes = NADA
  return (map, fatorDaLuz, { telhados, chao }) => {
    const { cidade, estiloDasCasas } = map
    const forca = forcaDasLuzes(cidade === undefined ? estiloDasCasas?.luz : cidade.luzes, fatorDaLuz)
    if (forca === 0) return null
    const grade = cidade?.grade ?? map.gradeDasCasas ?? map.grid
    const agora = [map.id, grade, telhados, chao, map.floor, map.walls, cidade?.casas, cidade?.abertas, cidade?.quintal, cidade?.muralhas, map.casasVistas, map.quintalVisto]
    if (agora.length !== lido.length || agora.some((v, i) => v !== lido[i])) {
      lido = agora
      const cena = cidadeDoMapa(map)
      luzes = cena === null ? NADA : luzesDaCidade({ casas: telhados ? cena.casas : [], quintal: chao ? cena.quintal : [], ruas: chao ? cena.ruas : [], ...(chao && cena.obras !== undefined ? { obras: cena.obras } : {}) }, telhados ? portoesDePe(map).values() : [])
    }
    return luzes.length === 0 ? null : { luzes, grade, forca }
  }
}
