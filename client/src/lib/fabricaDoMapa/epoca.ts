/** O setter da ÉPOCA DA CENA (`types/mapa/epoca.ts`), puro, no molde dos vizinhos: a mesma época devolve o mesmo `map`. */
import type { MapData } from '../../types/map'
import type { Epoca } from '../../types/mapa/epoca'

/** `null` = sem escolha: a chave SAI do mapa, que volta a gravar como o de antes. */
export function definirEpocaDaCena(map: MapData, epoca: Epoca | null): MapData {
  const { epoca: antes, ...semEpoca } = map
  if ((antes ?? null) === epoca) return map
  return epoca === null ? semEpoca : { ...map, epoca }
}
