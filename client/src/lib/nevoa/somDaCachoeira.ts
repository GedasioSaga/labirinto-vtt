/**
 * O SOM DA CACHOEIRA PARA A JOGADORA (30/12/2026): o som mora na água, e só vai com ela quando a jogadora já viu uma queda daquele rio.
 * Sem isso, o som numa água de chão plano contaria que ela despenca mais adiante. O nome que o mestre deu ao som fica com ele. Pura.
 */
import type { Agua, MapData } from '../../types/map'
import type { BlocoDoRelevo } from '../../types/mapa/relevo'
import { idDoBloco, LADO_DO_BLOCO } from '../../regras/caverna/malha'
import { lerBlocoVisto } from '../../regras/relevo/celulas'
import { relevosDoMapa, soORelevo } from '../../regras/relevo/dePe'
import { meioDaCortina, quedasDoAndar } from '../agua/cachoeiraNoRelevo'
import { somParaJogador } from '../brilhoESomDoObjeto'

const SEM_MUDANCA: Pick<MapData, 'aguas'> = {}

/** `map`: o do mestre já sem o que está escondido dela. `vistas`: as células do relevo que ela conhece. */
export function somDaCachoeira(aguas: readonly Agua[] | undefined, map: MapData, vistas: readonly BlocoDoRelevo[] | undefined): Pick<MapData, 'aguas'> {
  if (aguas === undefined || vistas === undefined) return SEM_MUDANCA
  const sons = new Map((map.aguas ?? []).flatMap((a) => {
    const som = somParaJogador(a)
    return som === undefined ? [] : [[a.id, som] as const]
  }))
  if (sons.size === 0) return SEM_MUDANCA
  const relevo = relevosDoMapa(soORelevo(map)).at(0)
  if (relevo === undefined) return SEM_MUDANCA
  const porId = new Map(vistas.map((b) => [b.id, b]))
  const conhece = ([x, y]: readonly [number, number]): boolean => {
    const [i, j] = [Math.floor((x / relevo.grade) * 2), Math.floor((y / relevo.grade) * 2)]
    const bloco = porId.get(idDoBloco(Math.floor(i / LADO_DO_BLOCO), Math.floor(j / LADO_DO_BLOCO)))
    const alturas = bloco === undefined ? undefined : lerBlocoVisto(bloco)?.alturas
    return alturas !== undefined && alturas[(j % LADO_DO_BLOCO) * LADO_DO_BLOCO + (i % LADO_DO_BLOCO)] !== 0
  }
  const comQuedaVista = new Set(quedasDoAndar(relevo, map.grid, map.aguas).filter((queda) => sons.has(queda.aguaId) && conhece(meioDaCortina(queda))).map((queda) => queda.aguaId))
  return { aguas: aguas.map((a) => (comQuedaVista.has(a.id) ? { ...a, som: sons.get(a.id) } : a)) }
}
