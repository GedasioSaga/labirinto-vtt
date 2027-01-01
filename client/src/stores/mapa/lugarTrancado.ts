/** O lugar, a base ou a megaestrutura que o mestre trancou inteiros: refazer e tirar também esperam ele destrancar. */
import { acharInteiro, type RefDoInteiro } from '../../regras/lugares/inteiro'
import { estaTrancado } from '../../regras/lugares/trancar'
import type { MapData } from '../../types/map'
import { useToastStore } from '../toastStore'

export const TRANCADO = (nome: string): string => `“${nome}” está trancado. Com a seta, clique nele, pegue inteiro e destranque na barrinha.`

/** Está trancado? Se está, o mestre ouve qual e onde destrancar. */
export function seguraOTrancado(map: MapData, ref: RefDoInteiro): boolean {
  const inteiro = acharInteiro(map, ref)
  if (inteiro === null || !estaTrancado(map, inteiro)) return false
  useToastStore.getState().push('info', TRANCADO(inteiro.nome), undefined, { chave: 'lugar-inteiro' })
  return true
}
