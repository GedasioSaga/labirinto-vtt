/**
 * O SOM DA CACHOEIRA PARA A JOGADORA (30/12/2026): o som mora na água, e só vai com ela quando a jogadora já viu uma queda daquele rio.
 * Sem isso, o som numa água de chão plano contaria que ela despenca mais adiante. O nome que o mestre deu ao som fica com ele, e o id
 * do vídeo do YouTube só vai enquanto ela o ouve, pela régua do objeto (`faseDosObjetosEPinos.ts`). Pura.
 *
 * O rio da Caverna que cai (`Agua.cai`) responde pelo recorte dela inteiro, água e caverna: só soa a queda que a tela dela também mostra.
 */
import type { Agua, MapData, RegionPoint } from '../../types/map'
import type { BlocoDoRelevo } from '../../types/mapa/relevo'
import { idDoBloco, LADO_DO_BLOCO } from '../../regras/caverna/malha'
import { lerBlocoVisto } from '../../regras/relevo/celulas'
import { relevosDoMapa, soORelevo, type RelevoDePe } from '../../regras/relevo/dePe'
import { lugarDoSom, meioDaCortina, quedasDoAndar } from '../agua/cachoeiraNoRelevo'
import type { Cortina } from '../agua/cachoeira'
import { quedasDaCena } from '../agua/quedasDaCena'
import { somParaJogador } from '../brilhoESomDoObjeto'
import { ouveOObjeto } from '../sons/sonsDosObjetos/mistura'
import { videoDaFonte } from '../sons/youtube/refDoYoutube'

const SEM_MUDANCA: Pick<MapData, 'aguas'> = {}

/** O que ela conhece das alturas: os blocos do relevo e a caverna, já cortados. */
export type AlturasDela = Pick<MapData, 'alturasVistas' | 'cavernaVista' | 'caraDaCaverna'>

/** `map`: o do mestre já sem o que está escondido dela. `ouvidos`: onde estão as fichas dela. */
export function somDaCachoeira(aguas: readonly Agua[] | undefined, map: MapData, { alturasVistas: vistas = [], cavernaVista, caraDaCaverna }: AlturasDela, ouvidos: readonly RegionPoint[]): Pick<MapData, 'aguas'> {
  if (aguas === undefined || (vistas.length === 0 && cavernaVista === undefined)) return SEM_MUDANCA
  const sons = new Map((map.aguas ?? []).flatMap((a) => {
    const som = somParaJogador(a)
    return som === undefined ? [] : [[a.id, som] as const]
  }))
  if (sons.size === 0) return SEM_MUDANCA
  const seOuve = (queda: Cortina): boolean => {
    const som = sons.get(queda.aguaId)
    return som !== undefined && (videoDaFonte(som.fonte) === null || ouveOObjeto(lugarDoSom(queda), som, ouvidos, map.grid))
  }
  const { width, height, grid } = map
  const daCaverna = cavernaVista === undefined ? [] : quedasDaCena({ width, height, grid, cavernaVista, caraDaCaverna }, aguas).filter(seOuve)
  const relevo = relevosDoMapa(soORelevo(map)).at(0)
  const comQuedaVista = new Set([...daCaverna, ...(relevo === undefined ? [] : doRelevoVisto(relevo, map, vistas).filter(seOuve))].map((queda) => queda.aguaId))
  return comQuedaVista.size === 0 ? SEM_MUDANCA : { aguas: aguas.map((a) => (comQuedaVista.has(a.id) ? { ...a, som: sons.get(a.id) } : a)) }
}

/** As quedas do relevo cujo meio ela já viu. */
function doRelevoVisto(relevo: RelevoDePe, map: MapData, vistas: readonly BlocoDoRelevo[]): Cortina[] {
  const porId = new Map(vistas.map((b) => [b.id, b]))
  const conhece = ([x, y]: readonly [number, number]): boolean => {
    const [i, j] = [Math.floor((x / relevo.grade) * 2), Math.floor((y / relevo.grade) * 2)]
    const bloco = porId.get(idDoBloco(Math.floor(i / LADO_DO_BLOCO), Math.floor(j / LADO_DO_BLOCO)))
    const alturas = bloco === undefined ? undefined : lerBlocoVisto(bloco)?.alturas
    return alturas !== undefined && alturas[(j % LADO_DO_BLOCO) * LADO_DO_BLOCO + (i % LADO_DO_BLOCO)] !== 0
  }
  return quedasDoAndar(relevo, map.grid, map.aguas).filter((queda) => conhece(meioDaCortina(queda)))
}
