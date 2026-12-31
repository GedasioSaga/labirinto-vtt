/** A NEVE CAINDO na cena de um lugar gelado: a do Ambiente, que o mestre desliga lá. Entra só onde a cena ainda não tem a dela. Pura. */
import type { MapData } from '../../types/map'
import type { EscolhasDoLugar } from '../../types/mapa/lugares'
import { numerosDaEscolha } from '../atmosfera/receitas'
import type { MapaNaHora } from '../dieselpunk/noite'

/** A nevasca do posto, e a neve fina do bairro. */
export const NEVASCA = 60
export const NEVE_FINA = 35

/** Já neva nesta cena: a do mestre, ligada ou desligada, ou a que a atmosfera dela traz. */
const jaTemNeve = ({ ambiente, atmosfera }: MapData): boolean => ambiente?.neve !== undefined || (atmosfera?.sempre !== undefined && numerosDaEscolha(atmosfera.sempre).neve > 0)

export function comNeveCaindo(map: MapData, intensidade: number): MapData | null {
  return !jaTemNeve(map) ? { ...map, ambiente: { ...map.ambiente, neve: { ligada: true, intensidade } } } : null
}

/** Só o posto traz a nevasca com ele, e só quando é posto: refazer não a liga de novo. Com "Quanta neve: Nenhuma" ela não vem. */
export function comANevascaDele(map: MapData, { tipo, neve }: Pick<EscolhasDoLugar, 'tipo' | 'neve'>): MapaNaHora {
  const nevando = tipo === 'postoNaNevasca' && neve !== 'nenhuma' ? comNeveCaindo(map, NEVASCA) : null
  return nevando === null ? { map, avisos: [] } : { map: nevando, avisos: ['Começou a nevar na cena. Você muda ou desliga a neve em Ambiente.'] }
}
