/** OS LIMITES DAS BORDAS VIVAS (22/12/2026, itens 6 a 9; `types/mapa/bordas.ts`). Pura. */
import type { MapData } from '../../types/map'
import type { BordasDoMapa } from '../../types/mapa/bordas'
import type { Faixa } from '../faixa'

export const FORCA_DAS_BORDAS: Faixa = { minimo: 0, maximo: 100, padrao: 60 }
export const SEMENTE_MAXIMA = 2147483647
export const TETO_DE_TEXTURAS_COM_BORDA = 200

/** O que um mapa novo traz. Função: cada mapa ganha o seu objeto. */
export function bordasNovas(): BordasDoMapa {
  return {
    beira: { ligado: true, valor: 60 },
    parede: { ligado: true, valor: 50 },
    encontro: { ligado: true, valor: 60 },
    margem: { ligado: true, valor: 60 },
  }
}

/** Uma parte está ligada e com que força, de 0 a 1? É a pergunta de todo desenho. */
export function forcaDaParte(parte: { ligado: boolean; valor: number } | undefined): number {
  return parte?.ligado === true ? parte.valor / 100 : 0
}

/** O mapa com as bordas vivas, se ainda não tem o campo: o que o mestre já escolheu, até desligado, fica como está. */
export function comBordasNovas(map: MapData): MapData {
  return map.bordas === undefined ? { ...map, bordas: bordasNovas() } : map
}
