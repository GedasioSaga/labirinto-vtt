import { molduraDaFicha } from '../../../lib/molduras'
import type { MapData } from '../../../types/map'
import { SEM_APARENCIA, type AparenciaDasFichas } from '../../fichas/aparenciaDasFichas'

/**
 * A APARÊNCIA DAS FICHAS no editor (22/12/2026, itens 33 e 34): a moldura e a segunda barra de cada ficha da cena, lidas do
 * mapa e da ficha do sistema. A segunda barra (item 34) ainda não: `segundas` vem vazio.
 */
export function aparenciaDasFichas(map: MapData): AparenciaDasFichas {
  const cena = map.visualDasFichas
  if (cena === undefined || !cena.ligado) return SEM_APARENCIA
  return { moldura: (ficha) => molduraDaFicha(cena, ficha), segundas: SEM_APARENCIA.segundas }
}
