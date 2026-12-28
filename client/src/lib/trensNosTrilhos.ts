/**
 * OS TRENS SEGUEM AS LINHAS (28/12/2026): apagar a linha leva o trem dela no mesmo Ctrl+Z, e a que encolheu segura o trem na ponta. Chamada
 * em todo `set` da store do mapa, ao lado das outras coisas presas. Pura.
 */
import type { MapData } from '../types/map'
import type { Trem } from '../types/mapa/trens'
import { linhaDoTrilho } from '../regras/ferrovia/linha'

/** O mapa com estes trens; a lista vazia tira o campo, e o mapa volta a gravar como antes de haver trem. */
export function comTrens(map: MapData, trens: Trem[]): MapData {
  if (trens.length > 0) return { ...map, trens }
  if (map.trens === undefined) return map
  const { trens: _fora, ...resto } = map
  return resto
}

export function comTrensNosTrilhos(antes: Pick<MapData, 'trilhos'>, depois: MapData): MapData {
  if (depois.trens === undefined || antes.trilhos === depois.trilhos) return depois
  const linhas = new Map((depois.trilhos ?? []).map((t) => [t.id, t]))
  let mudou = false
  const trens = depois.trens.flatMap((trem) => {
    const linha = linhas.get(trem.trilho)
    if (linha === undefined) {
      mudou = true
      return []
    }
    const { fim } = linhaDoTrilho(linha, depois.grid)
    if (trem.pos <= fim) return [trem]
    mudou = true
    return [{ ...trem, pos: fim }]
  })
  return mudou ? comTrens(depois, trens) : depois
}
