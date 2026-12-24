import type { PlantaGerada } from './gerador'
import type { ProgramaDaCasa } from './programa'
import { semCorredorEm, temCota } from './salaoNaTela'

/*
 * AS FALTAS DA CASA COMO CASA, POR REGRA (24/12/2026, o conselho dos cômodos, itens 8 a 13): o conjunto que vai à tela e
 * cada planta dele, contra o que uma casa é. Cada defeito é uma regra com o número dela, sem porcentagem única: a meta de
 * toda regra é 0. O que é do desenho das peças e das paredes está em `faltasDaPlanta.testkit.ts`.
 */

export type RegraDaCasa =
  // Item 8: a casa de salão, sem corredor.
  | 'corredorDemaisNaTela'
  | 'primeiroCartaoSemSalao'
  | 'salaoNaoEOMaior'

export interface FaltaDaCasa {
  readonly regra: RegraDaCasa
  readonly quem: string
}

/** O conjunto que o mestre vê para uma casa. */
export interface CasaNaTela {
  readonly nome: string
  readonly programa: ProgramaDaCasa
  readonly plantas: readonly PlantaGerada[]
}

const tem = (p: PlantaGerada, uso: string): boolean => p.comodos.some((c) => c.comodo.uso === uso)

/** Item 8: quantos cartões não têm corredor, qual vem primeiro, e o salão que é o maior cômodo da casa. */
export function faltasDoSalao({ nome, programa, plantas }: CasaNaTela): FaltaDaCasa[] {
  if (!temCota(programa) || plantas.length === 0) return []
  const saida: FaltaDaCasa[] = []
  const sem = plantas.filter((p) => !tem(p, 'corredor'))
  const pede = semCorredorEm(programa, plantas.length)
  if (sem.length < pede) saida.push({ regra: 'corredorDemaisNaTela', quem: `${nome}: ${sem.length} de ${plantas.length} sem corredor, pedia ${pede}` })
  if (programa.epoca === 'medieval' && tem(plantas[0], 'corredor')) saida.push({ regra: 'primeiroCartaoSemSalao', quem: nome })
  for (const p of sem) {
    const outros = p.comodos.filter((c) => c.comodo.uso !== 'quintal' && c.comodo.uso !== 'salaDeEstar').map((c) => c.casas.length)
    const salao = p.comodos.find((c) => c.comodo.uso === 'salaDeEstar')?.casas.length ?? 0
    if (salao < Math.max(...outros, 0)) saida.push({ regra: 'salaoNaoEOMaior', quem: `${nome}: ${salao} contra ${Math.max(...outros)}` })
  }
  return saida
}
