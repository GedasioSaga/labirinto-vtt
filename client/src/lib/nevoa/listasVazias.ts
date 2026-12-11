/** As listas vazias que o recorte (`recorteDoGrupo`) usa no lugar das do mapa. Saíram do fogFilter sem mudar nada (Fase 3). */
import type { MapData, PinceladaDeTextura } from '../../types/map'


/** Lista vazia de objetos: a visão sem construção que tape (`mapaDaVisao`). */
export const SEM_PROPS: MapData['props'] = []
/** Nenhuma tinta: a visão de quem tem a camada Terreno escondida (`texturasDaVisao`). */
export const SEM_TEXTURAS: PinceladaDeTextura[] = []
