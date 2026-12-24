import { expect, it } from 'vitest'
import { mulberry32 } from '../../../lib/dados3d/acaso'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { gradeDaSala } from '../gradeDaSala'
import { retangulo, salaDeProva } from '../salasDeProva.fixture'
import { ladoDaPorta, portaPrincipal } from '../zonas'
import { gerarPlantas } from './gerador'
import { programaDaCasa, type TipoDeCasa } from './programa'
import { porQueNaoServe } from './tipoDaCasa'
import { conferirCasa } from './reguaDaCasa'

/*
 * A CASA BOA (24/12/2026; o dono, sobre o "Dividir em cômodos": "faz a mesma coisa que ta precisando"). As plantas de
 * cada tipo de casa passam na régua da casa: cômodo no tamanho e na proporção dele, corredor que não come a casa, todo
 * cômodo com porta, banheiro fora da cozinha, quarto longe da entrada. Medido com 560 casas antes do gerador em faixas:
 * 7,5% das plantas sem falta. Na última conta a régua se prova: os cômodos trocados de lugar têm de dar falta.
 */

const TIPOS: readonly TipoDeCasa[] = ['familia', 'umComodo', 'mercador', 'senhor', 'apartamento']
const EPOCAS: readonly Epoca[] = ['medieval', 'moderno']
const PADROES: readonly PadraoDaZona[] = ['pobre', 'medio', 'rico']
const CASAS_POR_COMBINACAO = 5
/** A meta: de cada tipo, pelo menos estas plantas sem nenhuma falta. */
const SEM_FALTA_MINIMO = 0.9

it('as plantas de cada tipo de casa passam na régua da casa, e a régua acusa a casa trocada', () => {
  const porTipo = new Map<TipoDeCasa, { plantas: number; boas: number; semArrumacao: number }>()
  let trocadas = 0
  let acusadas = 0
  for (const tipo of TIPOS) for (const epoca of EPOCAS) for (const padrao of PADROES) {
    for (let n = 0; n < CASAS_POR_COMBINACAO; n += 1) {
      const sorte = mulberry32(n * 7919 + 41)
      // A casa de um cômodo é pequena (até 80 casas); as outras vão de 9x8 a 24x18.
      const um = tipo === 'umComodo'
      const w = um ? 7 + Math.floor(sorte() * 4) : 9 + Math.floor(sorte() * 16)
      const h = um ? 6 + Math.floor(sorte() * 3) : 8 + Math.floor(sorte() * 11)
      const programa = programaDaCasa(tipo, epoca, padrao, w * h)
      if (programa === null) continue
      const aresta = Math.floor(sorte() * 4)
      const casa = 1 + Math.floor(sorte() * ((aresta % 2 === 0 ? w : h) - 2))
      // O tipo com o botão parado nesta casa não chega ao gerador.
      if (porQueNaoServe(tipo, epoca, padrao, w * h) !== null) continue
      const sala = salaDeProva({ nome: `${tipo} ${w}x${h}`, pontos: retangulo(w, h), portas: [{ aresta, casa }] })
      const grade = gradeDaSala(sala.mapa, sala.salaId)
      const principal = grade === null ? undefined : portaPrincipal(grade)
      const lado = grade === null || principal === undefined ? undefined : ladoDaPorta(grade, principal.ancora)
      if (grade === null || principal === undefined || lado === undefined) throw new Error(`sem grade: ${sala.nome}`)
      const entrada = { casa: principal.ancora, lado }
      const { plantas, recusa } = gerarPlantas(grade, { entrada, programa, vez: 1 + (n % 3) })
      const conta = porTipo.get(tipo) ?? { plantas: 0, boas: 0, semArrumacao: 0 }
      porTipo.set(tipo, conta)
      // A casa em que nem os mínimos com a circulação cabem (o mercador rico na 10x8) pode recusar; as outras, nunca.
      const minimos = programa.comodos.reduce((soma, c) => soma + c.minimo[0] * c.minimo[1], 0)
      if (recusa === 'semArrumacao' && minimos * 1.25 <= w * h) conta.semArrumacao += 1
      for (const planta of plantas) {
        conta.plantas += 1
        const faltas = conferirCasa({ planta, grade, entrada, epoca, padrao })
        expect(planta.faltas, `${sala.nome}: a conta do gerador é a da régua`).toBe(faltas.length)
        if (faltas.length === 0) conta.boas += 1
      }
      const [primeira] = plantas
      if (um || primeira === undefined) continue
      // Os cômodos andam uma posição: a cozinha fica no lugar do quarto, o quarto no do banheiro...
      const { comodos } = primeira
      const girada = { ...primeira, comodos: comodos.map((c, k) => ({ ...c, comodo: comodos[(k + 1) % comodos.length].comodo })) }
      trocadas += 1
      if (conferirCasa({ planta: girada, grade, entrada, epoca, padrao }).length > 0) acusadas += 1
    }
  }
  expect([...porTipo.keys()]).toEqual(TIPOS)
  for (const [tipo, c] of porTipo) {
    expect(c.semArrumacao, `${tipo}: casas sem planta nenhuma`).toBe(0)
    expect(c.boas / c.plantas, `${tipo}: ${c.boas} de ${c.plantas} plantas sem falta`).toBeGreaterThanOrEqual(SEM_FALTA_MINIMO)
  }
  expect(acusadas, `a régua acusa a casa trocada (${trocadas} casas)`).toBe(trocadas)
}, 120_000)
