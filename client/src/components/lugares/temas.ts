import { CREME_DO_LUGAR } from '../../regras/lugares/cores'
import { ehDoDieselpunk, ehDoFrostpunk, TIPOS_DE_LUGAR, TIPOS_DO_DIESELPUNK, TIPOS_DO_FROSTPUNK, type TipoDeLugar } from '../../types/mapa/lugares'

/** Os temas em que a lista dos lugares prontos se divide. */
export type Tema = 'passeio' | 'dieselpunk' | 'frostpunk'
export const TEMAS: readonly { readonly id: Tema; readonly nome: string }[] = [{ id: 'passeio', nome: 'Passeio' }, { id: 'dieselpunk', nome: 'Dieselpunk' }, { id: 'frostpunk', nome: 'Frostpunk' }]
export const TIPOS_DO_TEMA: Readonly<Record<Tema, readonly TipoDeLugar[]>> = { passeio: TIPOS_DE_LUGAR, dieselpunk: TIPOS_DO_DIESELPUNK, frostpunk: TIPOS_DO_FROSTPUNK }
export const temaDoTipo = (tipo: TipoDeLugar): Tema => (ehDoDieselpunk(tipo) ? 'dieselpunk' : ehDoFrostpunk(tipo) ? 'frostpunk' : 'passeio')
/** O que fica do lado da cor na amostra: o creme da lona, o concreto da faixa ou a neve. */
export const AO_LADO_DA_COR: Readonly<Record<Tema, string>> = { passeio: CREME_DO_LUGAR, dieselpunk: '#8f8c80', frostpunk: '#dce5ec' }
