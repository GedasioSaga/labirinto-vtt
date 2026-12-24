import { describe, expect, it } from 'vitest'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { gradeDaSala } from '../gradeDaSala'
import { GRADE_DE_PROVA, retangulo, salaDeProva } from '../salasDeProva.fixture'
import { ladoDaPorta, portaPrincipal } from '../zonas'
import { aplicarPlanta } from './aplicarPlanta'
import { faltasDeCama, leitosDa } from './camasDoQuarto'
import { gerarPlantas, type PlantaGerada } from './gerador'
import { LUGARES_ATE, mesaPrincipal, ONDE_SE_COME } from './mesaDaCasa'
import { programaDaCasa, type TipoDeCasa } from './programa'
import { porQueNaoServe } from './tipoDaCasa'
import { arestasDasPortas } from './vaoDaPorta'

/*
 * O CONSELHO DOS CÔMODOS, itens 12, 13 e 16 (24/12/2026): o que se confere numa casa de cada tipo. As 280 casas por
 * regra e as três partes dos robôs ficam nas medidas; aqui fica o que não pode voltar a quebrar.
 */

const PORTA_EMBAIXO = 2

function plantas(tipo: TipoDeCasa, epoca: Epoca, padrao: PadraoDaZona, largura: number, altura: number) {
  const { mapa, salaId } = salaDeProva({ nome: tipo, pontos: retangulo(largura, altura), portas: [{ aresta: PORTA_EMBAIXO, casa: Math.floor(largura / 2) }] })
  const grade = gradeDaSala(mapa, salaId)
  const principal = grade === null ? undefined : portaPrincipal(grade)
  const lado = grade === null || principal === undefined ? undefined : ladoDaPorta(grade, principal.ancora)
  const programa = programaDaCasa(tipo, epoca, padrao, largura * altura)
  if (grade === null || principal === undefined || lado === undefined || programa === null) throw new Error(`${tipo} não serve a esta casa`)
  const entrada = { casa: principal.ancora, lado, ...arestasDasPortas(grade) }
  return { mapa, grade, entrada, plantas: gerarPlantas(grade, { entrada, programa, vez: 1 }).plantas }
}
const usosDe = (p: PlantaGerada): string[] => p.comodos.map((c) => c.comodo.uso)

describe('o conselho dos cômodos', () => {
  it('na casa do mercador o depósito abre para a loja em toda planta, e a loja recebe a rua', () => {
    const casa = plantas('mercador', 'medieval', 'medio', 24, 14)
    expect(casa.plantas.length).toBeGreaterThanOrEqual(3)
    for (const p of casa.plantas) {
      const usos = usosDe(p)
      const [loja, deposito] = [usos.indexOf('loja'), usos.indexOf('deposito')]
      expect(p.comodos[loja].casas).toContain(casa.entrada.casa)
      if (deposito >= 0) expect(p.portas.some((d) => d.comodos.includes(loja) && d.comodos.includes(deposito))).toBe(true)
    }
  })

  it('camas paralelas com passagem, cama de casal no quarto do casal, e à mesa um lugar para cada um que dorme', () => {
    const casa = plantas('familia', 'medieval', 'medio', 20, 13)
    let certas = 0
    for (const p of casa.plantas) {
      const aplicada = aplicarPlanta(casa.mapa, casa.grade, p, { epoca: 'medieval', padrao: 'medio' }, novoId())
      if (aplicada === null) throw new Error('a casa de prova sumiu')
      const pecas = (uso: (u: string) => boolean) => aplicada.comodos.filter((c) => uso(usosDe(p)[c.indice]))
      for (const c of pecas((u) => u === 'quarto')) expect(faltasDeCama(c.arranjo.pecas, p.comodos[c.indice].comodo.variante, GRADE_DE_PROVA)).toBe(0)
      const leitos = pecas((u) => u === 'quarto').reduce((n, c) => n + c.arranjo.pecas.reduce((s, q) => s + leitosDa(q.tipo), 0), 0)
      const lugares = Math.max(...pecas((u) => ONDE_SE_COME.some((o) => o === u)).map((c) => mesaPrincipal(c.arranjo.pecas, GRADE_DE_PROVA)?.lugares ?? 0))
      if (lugares === Math.min(LUGARES_ATE, leitos)) certas += 1
    }
    expect(certas, 'uma planta pode não ter lugar para mais uma cadeira').toBeGreaterThanOrEqual(casa.plantas.length - 1)
  })

  it('cada tipo diz por que não serve, e o apartamento nunca tem quintal', () => {
    expect(porQueNaoServe('familia', 'medieval', 'pobre', 465)).toBeNull()
    expect(porQueNaoServe('senhor', 'medieval', 'medio', 200)).toEqual({ motivo: 'riqueza', so: ['rico'] })
    expect(porQueNaoServe('apartamento', 'medieval', 'medio', 100)).toEqual({ motivo: 'epoca', so: 'moderno' })
    expect(porQueNaoServe('umComodo', 'medieval', 'pobre', 200)).toEqual({ motivo: 'grande', ate: 80 })
    expect(porQueNaoServe('apartamento', 'moderno', 'pobre', 465)).toEqual({ motivo: 'grande', ate: 100 })
    expect(porQueNaoServe('apartamento', 'moderno', 'medio', 108)).toBeNull()
    const { plantas: doPredio } = plantas('apartamento', 'moderno', 'medio', 12, 9)
    expect(doPredio.length).toBeGreaterThan(0)
    for (const p of doPredio) expect(usosDe(p)).not.toContain('quintal')
  })
})

const novoId = (): (() => string) => {
  let n = 0
  return () => `prova-${(n += 1)}`
}
