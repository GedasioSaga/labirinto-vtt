/**
 * O FORMATO 66 DO MAPA (31/12/2026): os lugares do dieselpunk, com o estado, a hora e as chaminés, e as peças novas de um lugar pronto (escada,
 * elevador, trilho e trem). O app de antes jogaria fora o lugar que não conhece e perderia o jeito de refazer e tirar, sem aviso. Com o 66 ele
 * abre só para leitura e avisa.
 */
import type { MapData } from '../../types/map'
import { ehDoDieselpunk, type TipoDePecaDoLugar } from '../../types/mapa/lugares'

export type MapaDoFormato66 = Pick<MapData, 'lugares'>

const PECAS_NOVAS: ReadonlySet<TipoDePecaDoLugar> = new Set<TipoDePecaDoLugar>(['escada', 'plataforma', 'trilho', 'trem'])

export const usaCampoDoFormato66 = ({ lugares }: MapaDoFormato66): boolean => (lugares ?? []).some((l) => ehDoDieselpunk(l.tipo) || l.pecas.some((p) => PECAS_NOVAS.has(p.tipo)))
