/**
 * AS PAREDES QUE SEGURAM ESTA FICHA (22/12/2026, item 22): a porta única por onde o jeito de andar e a altura entram no
 * passo, a mesma no mestre, no host e na tela da jogadora. Pura. Hoje são as paredes de sempre: a frente F1 enche. Quem
 * guarda conta pela referência da lista (`lib/obstaculosDeObjeto.ts`) continua recebendo o MESMO array.
 */
import { paredesParaAndar } from '../../lib/barranco'
import { mapaParaAndarDoJogador, paredesParaAndarDoJogador, type MapaComObjetos } from '../../lib/obstaculosDeObjeto'
import { pisoDe } from '../../lib/pisos'
import type { Abismo, Carimbo, MapData, Prop, Wall } from '../../types/map'
import type { FichaQueAnda } from './jeito'

/** O que o recorte nunca entrega a ESTE jogador não barra: a recusa contaria que existe. */
export interface EscondidosDoPasso {
  objeto?: (prop: Prop) => boolean
  carimbo?: (carimbo: Carimbo) => boolean
  abismo?: (abismo: Abismo) => boolean
}

/** Parede e barranco, para o mestre e para o jogador. */
export function paredesDoChaoParaAFicha(walls: Wall[], map: Pick<MapData, 'barranco' | 'grid'>, ficha: FichaQueAnda): Wall[] {
  return paredesParaAndar(walls, map, pisoDe(ficha))
}

/** Tudo o que segura o passo da jogadora: as de cima, mais objeto, carimbo e abismo. */
export function paredesParaAndarDaFicha(walls: Wall[], map: MapaComObjetos, ficha: FichaQueAnda, escondidos: EscondidosDoPasso = {}): Wall[] {
  return paredesParaAndarDoJogador(walls, map, pisoDe(ficha), { x: ficha.x, y: ficha.y }, escondidos.objeto, escondidos.carimbo, escondidos.abismo)
}

/** O mapa com essas paredes, para quem planeja caminho. */
export function mapaParaAndarDaFicha(map: MapData, ficha: FichaQueAnda): MapData {
  return mapaParaAndarDoJogador(map, pisoDe(ficha), { x: ficha.x, y: ficha.y })
}
