/**
 * A PORTA SECRETA QUE A IMAGEM AINDA MOSTRA (23/12/2026, item 27): o que a ficha da porta conta ao mestre. A conta é a mesma
 * que tapa a porta para a jogadora (`paredesTapadas.ts`), então a promessa e a tela dela não divergem. Pura.
 */
import type { DoorState, MapData } from '../../types/map'
import { fundoQueVaiAoJogador } from '../fundoDoJogador'
import { mapaDoPiso } from '../pisos'
import { paredesTapadas } from './paredesTapadas'

/** Em quantos lados da parede os jogadores ainda veem esta porta secreta na imagem do mapa. */
export function ladosComAPortaNaImagem(map: MapData, porta: DoorState): 0 | 1 | 2 {
  if (porta.secret !== true || fundoQueVaiAoJogador(map) === null) return 0
  // A imagem é do térreo: a porta de outro piso não está nela.
  const terreo = mapaDoPiso(map, 0)
  const parede = terreo.walls.find((w) => w.door === porta)
  return parede === undefined ? 0 : (paredesTapadas(terreo).aMostra.get(parede.id) ?? 0)
}
