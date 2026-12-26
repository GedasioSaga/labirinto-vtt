/** A MÁQUINA NO MAPA: enquanto alguém joga, o objeto aparece aceso. É só o que se vê: o mapa guardado não muda, e o Ctrl+Z não sabe disso. */
import { pecaDoObjeto } from '../../minigames/cassino/tipos'
import type { MapData, Prop } from '../../types/map'

const LIGADA = 'jogando'

/** O objeto tem o desenho aceso: as máquinas e a ilha; o balcão, não. */
const acende = ({ mobilia }: Prop): boolean => {
  const peca = pecaDoObjeto(mobilia)
  return peca !== null && peca !== 'balcao'
}

/** O mapa com as máquinas em que alguém joga acesas; nenhuma = o MESMO mapa. */
export function mapaComMaquinasAcesas(map: MapData, acesas: ReadonlySet<string>): MapData {
  if (acesas.size === 0 || !map.props.some((prop) => acesas.has(prop.id) && acende(prop))) return map
  return { ...map, props: map.props.map((prop) => (acesas.has(prop.id) && acende(prop) ? { ...prop, mobiliaVersao: LIGADA } : prop)) }
}
