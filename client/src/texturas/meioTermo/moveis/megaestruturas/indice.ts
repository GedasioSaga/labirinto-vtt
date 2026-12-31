/** O ÍNDICE DAS MEGAESTRUTURAS (31/12/2026): as versões de cada peça, no molde de `../marinhaDeGuerra/indice.ts`. */
import { IDS_DAS_MEGAS, type IdDaMega } from '../../../../lib/mobilia/doMovelDaArteNova/ids'
import type { TipoMobilia } from '../../../../lib/mobilia/tipos'
import type { MontarMovel } from '../contexto'
import type { VersaoDaMaquina, VersoesDaMaquina } from '../vapor/apoio'
import type { VersoesDesenhadas } from '../versoes'
import { barragemReta, barragemTorre, canhaoDeBarragem, paramentoDaBarragem } from './barragem'
import { cidadeQueAnda } from './cidadeQueAnda'
import { maoDoColosso, rostoDoColosso } from './colosso'
import { ponteDeTrelica, sombraDeColosso } from './ponteESombra'

const VERSOES: Readonly<Record<IdDaMega, VersoesDaMaquina>> = { ponteDeTrelica, sombraDeColosso, barragemReta, barragemTorre, paramentoDaBarragem, canhaoDeBarragem, rostoDoColosso, maoDoColosso, cidadeQueAnda }

/** A versão da peça com o que ela mexe; `undefined` = a de fábrica. `null` = o tipo ou a versão não são daqui. */
export function versaoDaMega(tipo: TipoMobilia, versao: string | undefined): VersaoDaMaquina | null {
  const versoes = Object.hasOwn(VERSOES, tipo) ? VERSOES[tipo as IdDaMega] : undefined // as: a chave existe na tabela
  return versoes?.[versao ?? Object.keys(versoes)[0]] ?? null
}

function porId<T>(fazer: (versoes: VersoesDaMaquina) => T): Record<IdDaMega, T> {
  return Object.fromEntries(IDS_DAS_MEGAS.map((id) => [id, fazer(VERSOES[id])])) as Record<IdDaMega, T> // as: as chaves saem da lista dos ids
}

const comAlguma = (tem: (v: VersaoDaMaquina) => boolean): ReadonlySet<TipoMobilia> => new Set(IDS_DAS_MEGAS.filter((id) => Object.values(VERSOES[id]).some(tem)))
export const TIPOS_DAS_MEGAS_QUE_MEXEM = comAlguma((v) => v.mexe !== null)
export const TIPOS_DAS_MEGAS_COM_NUVEM = comAlguma((v) => v.vapor !== null)

/** A 1ª versão de cada tipo, a de `MONTADORES`. */
export const MONTADORES_DAS_MEGAS: Record<IdDaMega, MontarMovel> = porId((versoes) => Object.values(versoes)[0].inteira)
/** As outras versões, sem a 1ª. */
export const VERSOES_DAS_MEGAS: Record<IdDaMega, VersoesDesenhadas> = porId((versoes) => Object.fromEntries(Object.entries(versoes).slice(1).map(([id, v]) => [id, v.inteira])))
