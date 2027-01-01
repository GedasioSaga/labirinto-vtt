import { CREME_DO_LUGAR } from '../../regras/lugares/cores'
import { ehCena, ehDoDieselpunk, ehDoFrostpunk, TIPOS_DE_CENA, TIPOS_DE_LUGAR, TIPOS_DO_DIESELPUNK, TIPOS_DO_FROSTPUNK, type TipoDeCena, type TipoDeLugar } from '../../types/mapa/lugares'

/** Os temas em que a lista dos lugares prontos se divide. */
export type Tema = 'passeio' | 'dieselpunk' | 'frostpunk' | 'cenas'
export const TEMAS: readonly { readonly id: Tema; readonly nome: string }[] = [{ id: 'passeio', nome: 'Passeio' }, { id: 'dieselpunk', nome: 'Dieselpunk' }, { id: 'frostpunk', nome: 'Frostpunk' }, { id: 'cenas', nome: 'Cenas' }]
export const TIPOS_DO_TEMA: Readonly<Record<Tema, readonly TipoDeLugar[]>> = { passeio: TIPOS_DE_LUGAR, dieselpunk: TIPOS_DO_DIESELPUNK, frostpunk: TIPOS_DO_FROSTPUNK, cenas: TIPOS_DE_CENA }
export const temaDoTipo = (tipo: TipoDeLugar): Tema => (ehCena(tipo) ? 'cenas' : ehDoDieselpunk(tipo) ? 'dieselpunk' : ehDoFrostpunk(tipo) ? 'frostpunk' : 'passeio')
/** O que fica do lado da cor na amostra: o creme da lona, o concreto da faixa ou a neve. */
export const AO_LADO_DA_COR: Readonly<Record<Exclude<Tema, 'cenas'>, string>> = { passeio: CREME_DO_LUGAR, dieselpunk: '#8f8c80', frostpunk: '#dce5ec' }

/** O que cada cena pronta traz, numa frase. */
export const O_QUE_TRAZ: Readonly<Record<TipoDeCena, string>> = {
  baseNoCeu: 'Plataformas, pontes, prédios e cascatas.',
  baseDeTransmissao: 'Uma base murada à beira do mar, com torre-farol, antenas e sala de rádio.',
  quadraDieselpunk: 'Uma fábrica e um arranha-céu onde se entra, a avenida, o trem que cruza e o pátio das chaminés.',
  bairroDoGerador: 'O gerador numa cratera de neve com as casas em volta, as caldeiras, a estufa, os silos e a muralha com o portão.',
}
