/** A NEVE CAINDO na cena de um lugar gelado: a do Ambiente, que o mestre desliga lá. Entra só onde a cena ainda não tem a dela. Pura. */
import type { MapData } from '../../types/map'
import type { TipoDeLugar } from '../../types/mapa/lugares'
import type { MapaNaHora } from '../dieselpunk/noite'

/** A nevasca do posto, e a neve fina do bairro. */
export const NEVASCA = 60
export const NEVE_FINA = 35

export function comNeveCaindo(map: MapData, intensidade: number): MapData | null {
  return map.ambiente?.neve === undefined ? { ...map, ambiente: { ...map.ambiente, neve: { ligada: true, intensidade } } } : null
}

/** Só o posto traz a nevasca com ele, e só quando é posto: refazer não a liga de novo. */
export function comANevascaDele(map: MapData, tipo: TipoDeLugar): MapaNaHora {
  const nevando = tipo === 'postoNaNevasca' ? comNeveCaindo(map, NEVASCA) : null
  return nevando === null ? { map, avisos: [] } : { map: nevando, avisos: ['Começou a nevar na cena. Você muda ou desliga a neve em Ambiente.'] }
}
