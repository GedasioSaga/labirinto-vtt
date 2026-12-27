import { expect, it } from 'vitest'
import type { ForaNoFio } from '../../net/protocoloDaVista'
import { fundoDoPisoDela } from './fundoDoPiso'

const MAR: ForaNoFio = { paisagem: 'marAberto', tamanho: 100, desfoque: 0, escuro: 0, mexe: 100, beirada: true, noEscuro: true }
const desligada = ({ noEscuro: _, ...resto }: ForaNoFio): ForaNoFio => resto

/** O defeito de 27/12/2026: num andar de cima, com a opção ligada, o chão de baixo que ela já viu virava mar quando ela andava. */
it('num andar de cima, "Fundo no lugar do escuro" ligada é igual a desligada; no chão, ela vale', () => {
  expect(fundoDoPisoDela(MAR, true)).toEqual(fundoDoPisoDela(desligada(MAR), true))
  expect(fundoDoPisoDela(MAR, true)).toEqual({ fundoNoEscuro: false })
  expect(fundoDoPisoDela(MAR, false)).toEqual({ fundoDaCena: MAR, fundoNoEscuro: true })
})
