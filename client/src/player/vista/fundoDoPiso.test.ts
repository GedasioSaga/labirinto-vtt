import { expect, it } from 'vitest'
import type { ForaNoFio } from '../../net/protocoloDaVista'
import type { ViagemDaCena } from '../../regras/veiculo/viagem'
import { fundoDoPisoDela } from './fundoDoPiso'
import { viagemNaTelaDela } from './viagemNaTela'

const MAR: ForaNoFio = { paisagem: 'marAberto', tamanho: 100, desfoque: 0, escuro: 0, mexe: 100, beirada: true, noEscuro: true }
const desligada = ({ noEscuro: _, ...resto }: ForaNoFio): ForaNoFio => resto

/** O defeito de 27/12/2026: num andar de cima, com a opção ligada, o chão de baixo que ela já viu virava mar quando ela andava. */
it('num andar de cima, "Fundo no lugar do escuro" ligada é igual a desligada; no chão, ela vale', () => {
  expect(fundoDoPisoDela(MAR, true)).toEqual(fundoDoPisoDela(desligada(MAR), true))
  expect(fundoDoPisoDela(MAR, true)).toEqual({ fundoNoEscuro: false })
  expect(fundoDoPisoDela(MAR, false)).toEqual({ fundoDaCena: MAR, fundoNoEscuro: true })
})

/** O fundo sai da tela do piso de cima, e o balanço dela virava o de terra: os dois pisos escorregavam um sobre o outro. */
it('no andar de cima do navio, a tela balança como o mar que está lá fora, com ou sem o fundo nela', () => {
  const viagem: ViagemDaCena = { ritmo: 2, frente: 'direita', fundo: 60, balanco: 30, som: 50 }
  expect(viagemNaTelaDela(viagem, MAR.paisagem, true)).toEqual({ ...viagem, familia: 'agua' })
  expect(viagemNaTelaDela(viagem, MAR.paisagem, false), 'na batalha, só o balanço sai').toEqual({ ...viagem, balanco: 0, familia: 'agua' })
  expect(viagemNaTelaDela(viagem, undefined, true)?.familia, 'sem fundo na cena, anda em terra').toBe('terra')
  expect(viagemNaTelaDela(undefined, MAR.paisagem, true)).toBeUndefined()
})
