/**
 * O caso do print do dono de 04/12 (PEDIDOS.md, "Achar os números" em situações extremas): o Pintor e o Pistoleiro (2 de 6)
 * contra a Armadura (1 de 6), com os números e as técnicas das fichas dele (HP 600 / Escudo 20, HP 500 / Escudo 100 e
 * HP 1.500 / Escudo 200 com o Apertar, o Abraço Armado e a Defesa de Ferro), sem texto pessoal e com os nomes trocados.
 * Só dados de teste: a bateria do "Achar os números" (`achar.extremos.test.ts`).
 */
import { personagemDoArquivo, type Personagem } from '../personagem'
// O atributo `type: 'json'`: o Playwright importa o testkit como ESM do Node, que pede o atributo no JSON.
import dados from './achar.casoDoDono.json' with { type: 'json' }
import { lutadoresDe } from './fichasDeTreino.testkit'
import { comOsCompanionsDasFichas, comOsMoldesDoBestiario, type LutadoresDoTreino } from './mesaEmMemoria'

function lida(crua: unknown, nome: string): Personagem {
  const ficha = personagemDoArquivo(crua)
  if (ficha === null) throw new Error(`a ficha ${nome} do caso do dono não leu`)
  return ficha
}

export const PINTOR = lida(dados.fichas.Pintor, 'Pintor')
export const PISTOLEIRO = lida(dados.fichas.Pistoleiro, 'Pistoleiro')
export const ARMADURA = lida(dados.fichas.Armadura, 'Armadura')

/** O 2×1 do print como a tela monta (`montar` do BalanceadorDaLuta): as vagas, os companions e os moldes do bestiário. */
export function lutadoresDoDono(): LutadoresDoTreino {
  const livro = [PINTOR, PISTOLEIRO, ARMADURA]
  const montados = lutadoresDe([
    { ficha: PINTOR, lado: 'a' },
    { ficha: PISTOLEIRO, lado: 'a' },
    { ficha: ARMADURA, lado: 'b' },
  ])
  return comOsMoldesDoBestiario(comOsCompanionsDasFichas(montados, livro), livro)
}
