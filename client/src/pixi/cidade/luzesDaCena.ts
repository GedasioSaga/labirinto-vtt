/** AS LUZES DA CIDADE NESTA CENA (P58), a mesma no editor e na tela da jogadora: o que o mapa de luz acende, guardado enquanto nada muda. */
import { pontoNaAgua } from '../../lib/agua/forma'
import { luzesDoImperio } from '../../regras/cidade/imperio/luzesDoImperio'
import { forcaDasLuzes, luzesDaCidade, luzesDasRuas, naParte, type LuzDaCidade } from '../../regras/cidade/luzes'
import { portoesDePe } from '../../regras/cidade/portoes'
import { corDaHoraDaCena } from '../../regras/luz/corDaHora'
import type { MapData } from '../../types/map'
import { cidadeDoMapa } from './cenaDaCidade'

export interface LuzesDaCena {
  /** Em casas da grade. A MESMA lista enquanto a cidade é a mesma. */
  readonly luzes: readonly LuzDaCidade[]
  /** Px do mapa por casa da grade da cidade. */
  readonly grade: number
  /** De 0 a 1, já com a hora. */
  readonly forca: number
  /** A cor da hora da cidade (`regras/luz/corDaHora.ts`): de 0 (a luz cobre a tinta, na cor viva) a 1 (soma na tinta, na cor dela, como na pintura). */
  readonly pintura: number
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
    const dasCasas = forcaDasLuzes(cidade === undefined ? estiloDasCasas?.luz : cidade.luzes, fatorDaLuz)
    const dasRuas = chao ? forcaDasLuzes(cidade === undefined ? estiloDasCasas?.ruas : cidade.ruasAcesas, fatorDaLuz) : 0
    const forca = Math.max(dasCasas, dasRuas)
    if (forca === 0) return null
    const grade = cidade?.grade ?? map.gradeDasCasas ?? map.grid
    const pintura = corDaHoraDaCena(map)
    const comACorDaHora = pintura > 0
    const agora = [map.id, grade, telhados, chao, map.floor, map.walls, cidade?.casas, cidade?.abertas, cidade?.quintal, cidade?.tirado, cidade?.muralhas, cidade?.obras, comACorDaHora, map.casasVistas, map.quintalVisto, dasCasas / forca, dasRuas / forca, dasRuas === 0 ? null : map.aguas]
    if (agora.length !== lido.length || agora.some((v, i) => v !== lido[i])) {
      lido = agora
      const cena = cidadeDoMapa(map)
      const daCapital = cena === null || dasCasas === 0 || !comACorDaHora ? NADA : luzesDoImperio(telhados ? cena.pilhas ?? [] : [], chao ? cena.quintal : [])
      const comuns = cena === null || dasCasas === 0 ? NADA : luzesDaCidade({ casas: telhados ? cena.casas : [], quintal: chao ? cena.quintal : [], ruas: chao ? cena.ruas : [], ...(chao && cena.obras !== undefined ? { obras: cena.obras } : {}) }, telhados ? portoesDePe(map).values() : [])
      const { aguas = [] } = map
      const acesas = cena === null || dasRuas === 0 ? NADA : luzesDasRuas(cena, aguas.length === 0 ? null : (x, y) => aguas.some((a) => pontoNaAgua(a, map.grid, x * grade, y * grade)))
      luzes = [...naParte(comuns, dasCasas / forca), ...naParte(daCapital, dasCasas / forca), ...naParte(acesas, dasRuas / forca)]
    }
    return luzes.length === 0 ? null : { luzes, grade, forca, pintura }
  }
}
