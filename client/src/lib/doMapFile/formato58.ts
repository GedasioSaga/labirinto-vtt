/**
 * O FORMATO 58 DO MAPA (30/12/2026): a cor e o vento que o mestre escolheu para a fumaça e o vapor de uma peça, no objeto, no corpo do veículo e
 * na carga dele. O app de antes leria a peça sem os dois e gravaria por cima sem eles, sem aviso. Com o 58 ele abre só para leitura e avisa. O 56
 * e o 57 são de recursos que entram por outros ramos.
 */
import type { MapData } from '../../types/map'
import type { EfeitoDaPeca } from '../../types/mapa/objetos'

export type MapaDoFormato58 = Pick<MapData, 'props' | 'tokens'>

const comCorOuVento = (efeito: EfeitoDaPeca | undefined): boolean => efeito?.cor !== undefined || efeito?.vento !== undefined

export const usaCampoDoFormato58 = ({ props, tokens }: MapaDoFormato58): boolean =>
  [...props, ...tokens.flatMap(({ corpo }) => [corpo?.objeto ?? [], corpo?.carga?.objeto ?? []].flat())].some(({ efeitos }) => comCorOuVento(efeitos?.fumaca) || comCorOuVento(efeitos?.vapor))
