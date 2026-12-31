/**
 * AS ÁRVORES, O MATO E AS PEDRAS do relevo, cada um com a régua dele (31/12/2026). Até ali os três andavam juntos no `mato`, e o mapa
 * gravado assim segue igual: o que falta vale o `mato`. Puro.
 */
import type { CaraDasAlturas, CaraDoRelevo } from '../../types/mapa/relevo'

export type PlantaDoRelevo = 'arvores' | 'mato' | 'pedras'
export type PlantasDoRelevo = Readonly<Record<PlantaDoRelevo, number>>

/** Quanto há de cada um, de 0 a 1. */
export const plantasDaCara = ({ mato, arvores = mato, pedras = mato }: Pick<CaraDoRelevo, PlantaDoRelevo>): PlantasDoRelevo => ({ arvores, mato, pedras })

/** O que a pintura usa da cara do andar, no mestre e na jogadora: o resto dela (a visão do alto, a neve) já entrou na conta de outro lado. */
export function caraQueSePinta({ sombra, beiraClara, mato, nevoa, corDaPedra, arvores, pedras }: CaraDoRelevo): CaraDasAlturas['cara'] {
  return {
    sombra,
    beiraClara,
    mato,
    nevoa,
    ...(corDaPedra === undefined ? {} : { corDaPedra }),
    ...(arvores === undefined ? {} : { arvores }),
    ...(pedras === undefined ? {} : { pedras }),
  }
}
