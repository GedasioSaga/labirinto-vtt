/**
 * LEVAR O MAPA ATÉ O ACIONÁVEL (automação dos acionáveis, fatia d2): o mesmo "ir até lá" da lista Objetos do mapa
 * (`stores/mapObjectNavigation.ts`; o objeto pelo `goToProp`, porque a lista de lá só tem os que guardam coisas): vai ao
 * piso dele, seleciona e leva a câmera do editor até ele. O Livro passa à página Ficha, onde mora a seção "Ao acionar" dela (vindo da lista do Livro › Cena,
 * o mestre quer ler e mexer na ligação; o marcador Cena volta à lista). Só vista e seleção do mestre: o mapa não muda e
 * nada vai aos jogadores.
 */
import { mapObjectKey, mapObjectOf } from '../../lib/mapObjects'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { goToMapObject, goToProp } from '../../stores/mapObjectNavigation'
import { useMapStore } from '../../stores/mapStore'
import type { AcionavelNoMapa } from '../../regras/automacao/toque'

export function irAoAcionavel(acionavel: AcionavelNoMapa): void {
  if (acionavel.tipo === 'objeto') {
    if (!goToProp(acionavel.id)) return
  } else {
    const linha = mapObjectOf(useMapStore.getState().map, mapObjectKey('pin', acionavel.id))
    if (linha === null) return
    goToMapObject(linha)
  }
  useLivroDoMestreStore.getState().abrirPagina('ficha')
}
