/**
 * O FORMATO 55 DO MAPA (30/12/2026): o dirigível, o balão e o planador destruídos (a versão "Destruído", com o fogo e a fumaça dela), no objeto e
 * no corpo do veículo. O app de antes não conhece a versão: mostraria a nave nova e gravaria por cima sem ela, sem aviso. Com o 55 ele abre só
 * para leitura e avisa. Do 51 ao 54 são de recursos que entram por outros ramos.
 */
import type { MapData } from '../../types/map'
import { estaDestruido } from '../mobilia/destrocos'

export type MapaDoFormato55 = Pick<MapData, 'props' | 'tokens'>

export const usaCampoDoFormato55 = ({ props, tokens }: MapaDoFormato55): boolean =>
  [...props, ...tokens.flatMap(({ corpo }) => corpo?.objeto ?? [])].some((prop) => estaDestruido(prop) || prop.efeitos?.fogo !== undefined)
