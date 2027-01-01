/**
 * O FORMATO 87 DO MAPA (01/01/2027): a estrada do mapa do mundo que o mestre abriu, puxou ou tirou (`MapData.mundo.gestos`).
 * O app de antes não entende esse traço e o jogaria fora ao gravar. Com o 87 ele abre só para leitura e avisa. Mundo sem estrada mexida
 * grava igual ao que era. Quem lê é `regras/mundo/leitura.ts`.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato87 = Pick<MapData, 'mundo'>

export const usaCampoDoFormato87 = ({ mundo }: MapaDoFormato87): boolean => (mundo?.gestos ?? []).some((g) => g.tipo === 'estrada')
