/**
 * O QUE ELA LARGOU NA ZONA OCULTA (28/12/2026): o veículo de que desceu (`Token.largadaNaZona`) e o item que soltou
 * (`Prop.largadaNaZona`). Parado onde ela o deixou, segue à vista de quem olha para lá, como em volta: a zona é chão para quem joga.
 * Mudou de lugar, a marca não vale mais.
 */
import type { MapData, Prop, RegionPoint } from '../../types/map'
import { pointInRing } from '../floorContour'
import { mapaDoPiso, pisoDe } from '../pisos'
import { propSamplePoints } from './amostras'
import { activeConcealZones, secretRoomsOf } from './salaSecreta'

/** A peça ainda está onde ela a largou. O `?.` é para a marca torta de um arquivo mexido à mão: ela não vale, e o mapa abre. */
export const largadoAqui = ({ x, y, largadaNaZona }: RegionPoint & { largadaNaZona?: RegionPoint }): boolean =>
  largadaNaZona?.x === x && largadaNaZona.y === y

/**
 * A carga que o guindaste de quem dirige acaba de soltar (30/12/2026): com a marca, ela fica no chão que a tela dela mostra, onde quer que tenha
 * descido. Solta pelo mestre, a carga não leva marca nenhuma: vale a regra de todo objeto.
 */
export function comAMarcaDaCarga(map: MapData, carga: Prop): Prop {
  const andar = mapaDoPiso(map, pisoDe(carga))
  const lugares = [...activeConcealZones(andar), ...secretRoomsOf(andar)]
  return propSamplePoints(carga).some((p) => lugares.some(({ points }) => pointInRing(p, points))) ? { ...carga, largadaNaZona: { x: carga.x, y: carga.y } } : carga
}

/** O item que ela acaba de soltar, com a marca se alguma ponta dele cai numa zona oculta do andar dele: o recorte pergunta pelas mesmas. */
export function comAMarcaDaZona(map: MapData, prop: Prop): Prop {
  const zonas = activeConcealZones(mapaDoPiso(map, pisoDe(prop)))
  if (!propSamplePoints(prop).some((p) => zonas.some((zona) => pointInRing(p, zona.points)))) return prop
  return { ...prop, largadaNaZona: { x: prop.x, y: prop.y } }
}
