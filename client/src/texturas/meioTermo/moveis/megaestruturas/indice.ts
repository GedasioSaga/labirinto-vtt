/** O ÍNDICE DAS MEGAESTRUTURAS (31/12/2026): as versões de cada peça, no molde de `../marinhaDeGuerra/indice.ts`. */
import { IDS_DAS_MEGAS, type IdDaMega } from '../../../../lib/mobilia/doMovelDaArteNova/ids'
import type { MontarMovel } from '../contexto'
import type { VersoesDaMaquina } from '../vapor/apoio'
import type { VersoesDesenhadas } from '../versoes'
import { barragemReta, barragemTorre, canhaoDeBarragem, paramentoDaBarragem } from './barragem'
import { ponteDeTrelica, sombraDeColosso } from './ponteESombra'

const VERSOES: Readonly<Record<IdDaMega, VersoesDaMaquina>> = { ponteDeTrelica, sombraDeColosso, barragemReta, barragemTorre, paramentoDaBarragem, canhaoDeBarragem }

function porId<T>(fazer: (versoes: VersoesDaMaquina) => T): Record<IdDaMega, T> {
  return Object.fromEntries(IDS_DAS_MEGAS.map((id) => [id, fazer(VERSOES[id])])) as Record<IdDaMega, T> // as: as chaves saem da lista dos ids
}

/** A 1ª versão de cada tipo, a de `MONTADORES`. */
export const MONTADORES_DAS_MEGAS: Record<IdDaMega, MontarMovel> = porId((versoes) => Object.values(versoes)[0].inteira)
/** As outras versões, sem a 1ª. */
export const VERSOES_DAS_MEGAS: Record<IdDaMega, VersoesDesenhadas> = porId((versoes) => Object.fromEntries(Object.entries(versoes).slice(1).map(([id, v]) => [id, v.inteira])))
