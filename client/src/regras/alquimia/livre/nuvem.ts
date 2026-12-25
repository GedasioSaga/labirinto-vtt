import { AGUA } from '../bancadaLivre'
import { corDosIngredientes } from '../cor'
import type { AjustesDaMistura } from '../grupo'
import { ingredienteDe } from '../tabela'
import { estaLigado, numeroDe } from './ajustes'
import { corDegrau } from './misturar'

/** A nuvem que o frasco de gás deixa no mapa quando estoura na batalha (`stores/nuvemDoFrasco.ts`). Puro. */

export interface CaraDaNuvem {
  cor: string
  /** De 0 a 1. */
  forca: number
  segundos: number
}

/** `alq_m_e_olho_liana_forte`: as plantas vêm logo depois da letra da página, e a cor é a delas. */
const PREFIXO = 'alq_m_e_'

/** `null` = o frasco não é gás (sem água é óleo ou pó, num alvo só), ou o mestre desligou a nuvem. */
export function nuvemDoFrasco(itemId: string, ajustes: AjustesDaMistura | undefined): CaraDaNuvem | null {
  if (!itemId.startsWith(PREFIXO) || !estaLigado(ajustes, 'regra.nuvem')) return null
  const partes = itemId.slice(PREFIXO.length).split('_')
  const fim = partes.findIndex((parte) => ingredienteDe(parte) === null)
  const ids = fim < 0 ? partes : partes.slice(0, fim)
  if (partes.includes('crua') || ids.length === 0) return null
  return { cor: corDegrau(corDosIngredientes([...ids, AGUA])), forca: numeroDe(ajustes, 'regra.nuvemForca') / 100, segundos: numeroDe(ajustes, 'regra.nuvemTempo') }
}
