import { expect, it } from 'vitest'
import { EPOCAS, PADROES_DA_ZONA } from '../../../types/mapa/epoca'
import { gradeDaSala } from '../gradeDaSala'
import { retangulo, salaDeProva } from '../salasDeProva.fixture'
import { ladoDaPorta, portaPrincipal } from '../zonas'
import { faltasDasPortas, faltasDoCorredor, faltasDoSalao, type CasaNaTela, type FaltaDaCasa } from './faltasDaCasa.testkit'
import { gerarPlantas } from './gerador'
import { programaDaCasa } from './programa'
import { arestasDasPortas } from './vaoDaPorta'

/*
 * A CASA COMO CASA (24/12/2026, o conselho dos cômodos): o que o conselho achou nas plantas, um caso por item, contado por
 * regra em `faltasDaCasa.testkit.ts`. As mesmas casas para todos: de 13x10 a 31x15, com a porta da rua perto do meio.
 */

const TAMANHOS = [[13, 10, 5], [18, 12, 7], [31, 15, 13]] as const

/** A moderna de 13x10 é funda de menos para o hall de dentro com quartos dos dois lados em toda posição da porta. */
const SEM_CASA_DE_SALAO = /^moderno (medio|rico|pobre) 13x10/

function casasDeProva(): CasaNaTela[] {
  return TAMANHOS.flatMap(([W, H, porta]) => {
    const sala = salaDeProva({ nome: `${W}x${H}`, pontos: retangulo(W, H), portas: [{ aresta: 2, casa: porta }] }, { material: 'castelo', thickness: 'medium' })
    const grade = gradeDaSala(sala.mapa, sala.salaId)
    const principal = grade === null ? undefined : portaPrincipal(grade)
    const lado = grade === null || principal === undefined ? undefined : ladoDaPorta(grade, principal.ancora)
    if (grade === null || principal === undefined || lado === undefined) throw new Error(`casa sem grade: ${W}x${H}`)
    return EPOCAS.flatMap((epoca) =>
      PADROES_DA_ZONA.map((padrao) => {
        const programa = programaDaCasa('familia', epoca, padrao, W * H)
        if (programa === null) throw new Error(`sem programa: ${epoca} ${padrao}`)
        const { plantas } = gerarPlantas(grade, { entrada: { casa: principal.ancora, lado, ...arestasDasPortas(grade) }, programa, vez: 1 })
        return { nome: `${epoca} ${padrao} ${W}x${H}`, programa, plantas, colunas: grade.colunas, grade, mapa: sala.mapa }
      }),
    )
  })
}

const CASAS = casasDeProva()
const faltas = (regua: (casa: CasaNaTela) => FaltaDaCasa[]): string[] => CASAS.flatMap(regua).map((f) => `${f.regra} ${f.quem}`)

it('a casa medieval sem corredor é a regra: a cota de cartões, o salão no primeiro e o maior cômodo', () => {
  expect(CASAS.every((c) => c.plantas.length > 0)).toBe(true)
  expect(faltas(faltasDoSalao).filter((f) => !SEM_CASA_DE_SALAO.test(f.split(' ').slice(1).join(' ')))).toEqual([])
})

it('o corredor tem 2 casas de largura na casa de 200 casas por dentro em diante; abaixo, 1, até 8 em reta', () => {
  expect(CASAS.some((c) => c.plantas.some((p) => p.estrategia !== 'salao'))).toBe(true)
  expect(faltas(faltasDoCorredor)).toEqual([])
})

it('a sala abre para o corredor, a oficina para a rua, e o muro do quintal tem portão', () => {
  expect(CASAS.some((c) => c.plantas.some((p) => p.comodos.some((k) => k.comodo.uso === 'quintal')))).toBe(true)
  expect(faltas(faltasDasPortas)).toEqual([])
})
