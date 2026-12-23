import { ehMovelDeCimaDaMesa } from '../../../lib/doMobilia/catalogo'
import type { TipoMobilia } from '../../../types/map'
import type { PecaPosta } from '../colocacao'

/*
 * AS PENDURADAS (22/12/2026, item 15): o catálogo marca como "de cima" também o que pende do teto ou da parede (a vara, o
 * aro de caça, o espelho). Elas não pousam no tampo: o móvel só com uma delas está vazio, e elas ocupam lugar.
 */

const PENDEM: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['varaDePendurar', 'aroDeCaca', 'suporteDeFunis', 'espetoDaLareira', 'espelhoRedondo', 'espelhoRetangular'])

export const pende = (peca: Pick<PecaPosta, 'tipo'>): boolean => PENDEM.has(peca.tipo)

/** A peça está POSTA num tampo: a do acabamento e as que a arrumação põe na mesa (o prato, a balança). */
export const pousaNoTampo = (peca: Pick<PecaPosta, 'tipo' | 'emCima'>): boolean => peca.emCima === true || (ehMovelDeCimaDaMesa(peca.tipo) && !pende(peca))
