/**
 * O CHÃO E A PEDRA DA CAVERNA num andar, como pergunta (29/12/2026): o ponto está sobre uma célula dela? A pedra conta como o chão: as
 * duas ficam embaixo de quem está no andar e em cima de quem está no de baixo. O que a jogadora não conhece não conta. Pura.
 */
import type { MapData, RegionPoint } from '../../types/map'
import { CELULAS, CHAO, ROCHA, celulaEm, lerBlocos } from './malha'

/** `map` é o de um andar só, o do mestre ou o recorte dela. Sem caverna: `null`. */
export function chaoDaCaverna(map: Pick<MapData, 'cavernas' | 'cavernaVista' | 'caraDaCaverna'>): ((p: RegionPoint) => boolean) | null {
  const daqui = map.cavernas?.[0]
  const blocos = map.cavernaVista ?? daqui?.blocos
  const grade = map.caraDaCaverna?.grade ?? daqui?.grade
  if (blocos === undefined || blocos.length === 0 || grade === undefined || !(grade > 0)) return null
  const leitura = lerBlocos(blocos)
  const lado = grade / CELULAS
  return ({ x, y }) => {
    const celula = celulaEm(leitura, Math.floor(x / lado), Math.floor(y / lado))
    return celula === CHAO || celula === ROCHA
  }
}
