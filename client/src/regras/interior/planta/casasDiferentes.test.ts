import { expect, it } from 'vitest'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { gradeDaSala } from '../gradeDaSala'
import { retangulo, salaDeProva } from '../salasDeProva.fixture'
import { ladoDaPorta, portaPrincipal } from '../zonas'
import { gerarPlantas, type PlantaGerada } from './gerador'
import { programaDaCasa } from './programa'
import { arestasDasPortas } from './vaoDaPorta'

/*
 * SEIS CASAS, E NUNCA NENHUMA (24/12/2026). As plantas oferecidas para a mesma casa eram quase todas a mesma: 14 de 345
 * eram só o espelho de outra e 118 repetiam mais de 70% dela. E com a porta da rua a 2 casas e meia do canto, as casas
 * médias de 20,4x15,6, 31x15 e 40,5x25,5 ficavam sem planta nenhuma.
 */

/** Quanto do chão pode ter o mesmo uso nas duas, já com a mais virada das voltas (espelho de lado ou de fundo). */
const IGUAL_ATE = 0.7
const MINIMO_NA_TELA = 4
/** Com a porta da rua no meio da frente, nenhuma parede fica na beirada dela, e a casa mostra menos cartões. */
const MINIMO_COM_A_PORTA_NO_MEIO = 2

interface Pedida {
  readonly W: number
  readonly H: number
  readonly porta: number
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
}

function plantasDa({ W, H, porta, epoca, padrao }: Pedida): { plantas: readonly PlantaGerada[]; colunas: number; linhas: number } {
  const sala = salaDeProva({ nome: `${W}x${H}`, pontos: retangulo(W, H), portas: [{ aresta: 2, casa: porta }] }, { material: 'castelo', thickness: 'medium' })
  const grade = gradeDaSala(sala.mapa, sala.salaId)
  const principal = grade === null ? undefined : portaPrincipal(grade)
  const lado = grade === null || principal === undefined ? undefined : ladoDaPorta(grade, principal.ancora)
  const programa = programaDaCasa('familia', epoca, padrao, Math.floor(W) * Math.floor(H))
  if (grade === null || principal === undefined || lado === undefined || programa === null) throw new Error(`casa sem grade: ${W}x${H}`)
  const { plantas } = gerarPlantas(grade, { entrada: { casa: principal.ancora, lado, ...arestasDasPortas(grade) }, programa, vez: 1 })
  return { plantas, colunas: grade.colunas, linhas: grade.linhas }
}

/** O uso de cada casa do chão, linha a linha, só da caixa da casa: vira de lado e de fundo sem conta de índice. */
function chaoDa(p: PlantaGerada, colunas: number): string[][] {
  const casas = p.comodos.flatMap((c) => c.casas.map((i) => ({ x: i % colunas, y: Math.floor(i / colunas), uso: c.comodo.uso })))
  const x0 = Math.min(...casas.map((c) => c.x))
  const y0 = Math.min(...casas.map((c) => c.y))
  const chao: string[][] = []
  for (const c of casas) (chao[c.y - y0] ??= [])[c.x - x0] = c.uso
  return chao
}

function igualdade(a: string[][], b: string[][]): number {
  const casas = a.flatMap((linha, y) => linha.map((uso, x) => [uso, b[y]?.[x]] as const)).filter(([u, v]) => u !== 'quintal' || v !== 'quintal')
  return casas.filter(([u, v]) => u === v).length / casas.length
}

it('as plantas oferecidas para a mesma casa são casas diferentes, e o espelho não conta como outra', () => {
  const iguais: string[] = []
  for (const [W, H, porta] of [[13, 10, 6], [16, 12, 5], [20, 15, 9]] as const) {
    for (const epoca of ['medieval', 'moderno'] as const) {
      for (const padrao of ['pobre', 'medio', 'rico'] as const) {
        const { plantas, colunas } = plantasDa({ W, H, porta, epoca, padrao })
        expect(plantas.length, `${W}x${H} ${epoca} ${padrao}`).toBeGreaterThanOrEqual(MINIMO_COM_A_PORTA_NO_MEIO)
        const chaos = plantas.map((p) => chaoDa(p, colunas))
        chaos.forEach((a, i) =>
          chaos.slice(0, i).forEach((b, j) => {
            const deLado = b.map((linha) => [...linha].reverse())
            const maior = Math.max(igualdade(a, b), igualdade(a, deLado), igualdade(a, [...b].reverse()))
            if (maior > IGUAL_ATE) iguais.push(`${W}x${H} ${epoca} ${padrao}: ${i + 1} e ${j + 1}, ${Math.round(maior * 100)}%`)
          }),
        )
      }
    }
  }
  expect(iguais).toEqual([])
}, 60_000)

it('a porta da rua perto do canto não deixa a casa sem planta, e a de quintal maior que a casa só completa a tela, no fim', () => {
  for (const [W, H] of [[20.4, 15.6], [31, 15], [40.5, 25.5]] as const) {
    const { plantas } = plantasDa({ W, H, porta: 2.5, epoca: 'medieval', padrao: 'medio' })
    expect(plantas.length, `${W}x${H}`).toBeGreaterThanOrEqual(MINIMO_NA_TELA)
    const maiores = plantas.map((p) => p.quintalMaior === true)
    expect(maiores, `${W}x${H}: as de quintal maior`).toEqual([...maiores].sort((a, b) => Number(a) - Number(b)))
    // Fora do mínimo da tela, só a casa de salão que a cota pede, e uma.
    const soADaCota = maiores.filter(Boolean).length === 1 && plantas.filter((p) => p.estrategia === 'salao').length === 1 && plantas.at(-1)?.estrategia === 'salao'
    if (maiores.includes(true) && !soADaCota) expect(plantas.length, `${W}x${H}`).toBe(MINIMO_NA_TELA)
  }
}, 60_000)
