import type { CamadaId, Wall } from '../types/map'

/**
 * CAMADA OCULTA no lado do jogador — o que da planta ele vê quando o mestre
 * esconde uma camada (`MapData.hiddenLayers`, a lista antiga que o recorte
 * manda). Antes: o `hidden.includes('salas' | 'paredes' | 'portas')` escrito
 * à mão em cada desenho de `player/PlayerView.tsx`. O mestre lê pelo mapa v2
 * (`contextoDeCamadas(map).mestreVe`), por isso o minimapa dele não usa isto.
 */

/** Que partes da planta aparecem: chão das salas, linhas de parede e marcas de porta. */
export interface PlanoVisivel {
  salas: boolean
  paredes: boolean
  portas: boolean
}

export function planoVisivel(hidden: readonly CamadaId[]): PlanoVisivel {
  return { salas: !hidden.includes('salas'), paredes: !hidden.includes('paredes'), portas: !hidden.includes('portas') }
}

/** As paredes que aparecem: parede comum some com a camada `paredes`, porta com a camada `portas`. */
export function paredesVisiveis<W extends Pick<Wall, 'door'>>(walls: readonly W[], hidden: readonly CamadaId[]): W[] {
  const plano = planoVisivel(hidden)
  return walls.filter((w) => (w.door === null ? plano.paredes : plano.portas))
}
