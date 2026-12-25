import { arrumarFluxo } from '../../lib/preparo/arrumarFluxo'
import { caixaNova, comLugares, comSeta, type TipoDeCaixa } from '../../lib/preparo/fluxo'
import type { CaixaDoFluxo, Fluxo } from '../../lib/preparo/tipos'

/** UM FLUXO PRONTO, para quem quer ver antes de fazer: uma de cada caixa, com uma escolha que muda o resto da noite. */

const NOITE: readonly (readonly [TipoDeCaixa, string])[] = [
  ['cena', 'O grupo chega ao cais'],
  ['escolha', 'Confiam no capitão?'],
  ['encontro', 'Emboscada no beco'],
  ['pista', 'O bilhete no casaco'],
  ['fim', 'O navio parte'],
]
/** De qual caixa para qual, e o que leva até lá. */
const SETAS: readonly (readonly [number, number, string])[] = [
  [0, 1, ''],
  [1, 4, 'se confiarem'],
  [1, 2, 'se fugirem'],
  [2, 3, ''],
  [3, 4, ''],
]

export function exemploDeFluxo(): Fluxo {
  const caixas = NOITE.map(([tipo, texto]): CaixaDoFluxo => ({ ...caixaNova(tipo, 0, 0), texto }))
  const id = (indice: number) => caixas[indice]?.id ?? ''
  const ligado = SETAS.reduce((fluxo: Fluxo, [de, para, rotulo]) => comSeta(fluxo, id(de), id(para), rotulo), { caixas, setas: [], caminho: [] })
  return comLugares(ligado, arrumarFluxo(ligado))
}
