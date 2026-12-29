import type { MapData } from '../types/map'

/**
 * O PASSO DO NPC NÃO É TRABALHO POR SALVAR (29/12/2026): o guarda em ronda troca o mapa a cada tique, e o app pedia para
 * salvar logo depois do Ctrl+S. O mapa que nasceu só de NPC andando sozinho guarda de qual mapa ele veio, a raiz; quem
 * pergunta "mudou desde o Salvar?" compara raízes. A mudança do mestre faz um mapa sem essa marca, que é raiz de si mesmo.
 * O lugar novo do NPC vai no próximo Salvar, como sempre foi.
 */
const raizes = new WeakMap<MapData, MapData>()

export function raizDoMapa(map: MapData): MapData {
  return raizes.get(map) ?? map
}

/** `mudar`, com o mapa que sai dela marcado como passo de NPC. Vale em cada mapa por onde ela passa, os do Ctrl+Z inclusive. */
export function comoPassoDeNpc(mudar: (map: MapData) => MapData): (map: MapData) => MapData {
  return (map) => {
    const depois = mudar(map)
    if (depois !== map) raizes.set(depois, raizDoMapa(map))
    return depois
  }
}
