/**
 * OS TRENS SEGUEM AS LINHAS (28/12/2026): apagar a linha leva o trem dela no mesmo Ctrl+Z; cortada, emendada ou aberta, o trem fica no
 * mesmo lugar do chão (`acompanharALinha`). Chamada em todo `set` da store do mapa, ao lado das outras coisas presas. Pura.
 */
import type { MapData } from '../types/map'
import type { Trem } from '../types/mapa/trens'
import { acompanharALinha, type LugarDoTrem } from '../regras/ferrovia/acompanhar'
import { linhaDoTrilho } from '../regras/ferrovia/linha'

/** O mapa com estes trens; a lista vazia tira o campo, e o mapa volta a gravar como antes de haver trem. */
export function comTrens(map: MapData, trens: Trem[]): MapData {
  if (trens.length > 0) return { ...map, trens }
  if (map.trens === undefined) return map
  const { trens: _fora, ...resto } = map
  return resto
}

export const mesmoLugar = (a: LugarDoTrem, b: LugarDoTrem): boolean => a.trilho === b.trilho && a.pos === b.pos && a.sentido === b.sentido

export function comTrensNosTrilhos(antes: Pick<MapData, 'id' | 'trilhos' | 'trens'>, depois: MapData): MapData {
  if (depois.trens === undefined || antes.trilhos === depois.trilhos) return depois
  const linhas = new Map((depois.trilhos ?? []).map((t) => [t.id, t]))
  // Só no mesmo mapa a linha de antes diz alguma coisa. O passo que já traz outro lugar para o trem (o Ctrl+Z, o mestre que o mudou) sabe onde ele vai.
  const deAntes = new Map((antes.id === depois.id ? (antes.trens ?? []) : []).map((t) => [t.id, t]))
  let mudou = false
  const trens = depois.trens.flatMap((trem) => {
    const era = deAntes.get(trem.id)
    const onde = era !== undefined && mesmoLugar(era, trem) ? acompanharALinha(antes.trilhos ?? [], depois.trilhos ?? [], trem, depois.grid) : trem
    const linha = onde === null ? undefined : linhas.get(onde.trilho)
    if (onde === null || linha === undefined) {
      mudou = true
      return []
    }
    const { trilho, sentido } = onde
    const lugar = { trilho, sentido, pos: Math.min(onde.pos, linhaDoTrilho(linha, depois.grid).fim) }
    if (mesmoLugar(lugar, trem)) return [trem]
    mudou = true
    return [{ ...trem, ...lugar }]
  })
  return mudou ? comTrens(depois, trens) : depois
}
