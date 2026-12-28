/**
 * ESBARRAR NA SALA SECRETA FECHADA (27/12/2026). A parede dela segura o passo, e a tela da jogadora não a mostra: a sala secreta
 * solta no meio do mapa some inteira (`paredesDaPortaSecreta.ts`). Quem para nela passa a ver aquele lado, liso e sem porta, como
 * em qualquer parede; antes disso nada muda na tela de ninguém. Quem chama: `net/sessao/movimentoNaSessao.ts`.
 */
import type { MapData, RegionPoint, Wall } from '../../types/map'
import { findTokenPath, moveCrossesWall } from '../collision'
import { salasFechadasPara } from './escondidoDela'

/** Quanto do trecho `de`-`ate` se anda até a parede: 0 = já nela, 1 = no fim. */
function ondeCruza(de: RegionPoint, ate: RegionPoint, w: Wall): number {
  const [dx, dy, ex, ey] = [ate.x - de.x, ate.y - de.y, w.x2 - w.x1, w.y2 - w.y1]
  const cruz = dx * ey - dy * ex
  return cruz === 0 ? 0 : ((w.x1 - de.x) * ey - (w.y1 - de.y) * ex) / cruz
}

/**
 * A primeira parede de sala secreta fechada no `caminho` que o mestre barrou, quando só ela explica a parada. `null` se a tela
 * da jogadora (`naTela`) já tem o que a segura, ou se outra parede, que ela ainda não viu, vem antes. `map`: o mapa em que ela anda.
 */
export function paredeSecretaNoCaminho(map: MapData, caminho: readonly RegionPoint[], naTela: readonly Wall[], salasDescobertas: ReadonlySet<string> | undefined): Wall | null {
  const { secretRoomIds } = salasFechadasPara(map, salasDescobertas)
  const daSecreta = (w: Wall): boolean => w.regionId !== undefined && secretRoomIds.has(w.regionId)
  const secretas = map.walls.filter(daSecreta)
  if (secretas.length === 0) return null
  for (let i = 1; i < caminho.length; i += 1) {
    const [de, ate] = [caminho[i - 1], caminho[i]]
    if (findTokenPath(de, ate, naTela, map.grid) === null) return null
    const [primeira] = secretas.filter((w) => moveCrossesWall(de, ate, w)).sort((a, b) => ondeCruza(de, ate, a) - ondeCruza(de, ate, b))
    const outra = map.walls.filter((w) => !daSecreta(w) && findTokenPath(de, ate, [w], map.grid) === null)
    if (primeira !== undefined) return outra.some((w) => ondeCruza(de, ate, w) < ondeCruza(de, ate, primeira)) ? null : primeira
    if (outra.length > 0) return null
  }
  return null
}
