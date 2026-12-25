import { describe, expect, it } from 'vitest'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { gradeDaSala } from '../gradeDaSala'
import { GRADE_DE_PROVA, retangulo, salaDeProva } from '../salasDeProva.fixture'
import { ladoDaPorta, portaPrincipal } from '../zonas'
import type { ContextoDaPosicao } from '../../posicaoValida'
import { aplicarPlanta } from './aplicarPlanta'
import { faltasDeCama, leitosDa, type OndeFicamAsCamas } from './camasDoQuarto'
import { soCompletaATela } from './escolhaDaTela'
import { gerarPlantas, type PlantaGerada } from './gerador'
import { dosDoisLados, jeitosDasCadeiras, LUGARES_ATE, mesaPrincipal, ONDE_SE_COME } from './mesaDaCasa'
import { casaQueOLotePede, programaDaCasa, type TipoDeCasa } from './programa'
import { porQueNaoServe } from './tipoDaCasa'
import { arestasDasPortas } from './vaoDaPorta'

/*
 * O CONSELHO DOS CÔMODOS, itens 12, 13 e 16 (24/12/2026): o que se confere numa casa de cada tipo. As 280 casas por
 * regra e as três partes dos robôs ficam nas medidas; aqui fica o que não pode voltar a quebrar.
 */

const PORTA_EMBAIXO = 2
/** Cada teste gera e mobilia casas inteiras: 2 s com a máquina livre, mais de 10 com ela cheia. */
const ESPERA_MS = 60_000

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
  }, ESPERA_MS)

  // O segundo conselho tirou a casa de um quarto só da tela; com isso várias telas ficaram com um ou dois cartões, e quem
  // conduz decidiu (25/12/2026): ela volta só para completar três, por último, e o cartão diz "Ficou sem: segundo quarto".
  it('nas sete medidas de 200 casas ou mais, a tela tem três cartões, e a casa de um quarto só completa os três, por último', () => {
    const medidas = [[15, 15], [16, 14], [22, 11], [20, 14], [22, 13], [24, 15], [25, 15]] as const
    const tipos = [['senhor', 'medieval', 'rico'], ['senhor', 'moderno', 'rico'], ['mercador', 'medieval', 'medio'], ['mercador', 'medieval', 'rico']] as const
    const erradas: string[] = []
    for (const [w, h] of medidas) {
      for (const [tipo, epoca, padrao] of tipos) {
        const casa = plantas(tipo, epoca, padrao, w, h)
        const quartos = casa.plantas.map((p) => usosDe(p).filter((u) => u === 'quarto').length)
        const deDois = quartos.filter((n) => n >= 2).length
        const porUltimo = quartos.slice(0, deDois).every((n) => n >= 2) && (deDois === quartos.length || quartos.length === 3)
        const avisadas = casa.plantas.every((p, k) => soCompletaATela(p) === quartos[k] < 2)
        if (quartos.length < 3 || !porUltimo || !avisadas) erradas.push(`${tipo} ${epoca} ${padrao} ${w}x${h}: ${quartos.join(' ')}`)
      }
    }
    expect(erradas).toEqual([])
  }, ESPERA_MS)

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
  }, ESPERA_MS)

  it('o quintal não passa da casa em nenhum tipo, salvo na que só completa o mínimo da tela, e a planta pobre num terreno enorme enche os tetos dela', () => {
    const casas = [['mercador', 'medio', 22, 13], ['senhor', 'rico', 22, 13], ['familia', 'medio', 18, 12], ['familia', 'pobre', 31, 15]] as const
    for (const [tipo, padrao, largura, altura] of casas) {
      const { plantas: daCasa } = plantas(tipo, 'medieval', padrao, largura, altura)
      expect(daCasa.length, `${tipo} ${largura}x${altura}`).toBeGreaterThanOrEqual(3)
      const naMedida = daCasa.filter((p) => p.quintalMaior !== true)
      expect(naMedida.length, `${tipo} ${largura}x${altura}: as na medida`).toBeGreaterThanOrEqual(2)
      expect(daCasa.slice(0, naMedida.length), `${tipo} ${largura}x${altura}: as de quintal maior por último`).toEqual(naMedida)
      for (const p of naMedida) {
        const quintal = p.comodos.filter((c) => c.comodo.uso === 'quintal').reduce((s, c) => s + c.casas.length, 0)
        const casa = largura * altura - quintal
        expect(casa >= quintal || casa >= casaQueOLotePede(p.programa), `${tipo} ${largura}x${altura}: quintal ${quintal}, casa ${casa}`).toBe(true)
        if (tipo !== 'familia' || padrao !== 'pobre') expect(quintal).toBeLessThanOrEqual(casa)
      }
    }
  }, ESPERA_MS)

  it('o quintal novo não ganha as caixas, os barris e os sacos do apoio (`apoio.ts`); o barril de água e o resto do modelo dele seguem', () => {
    const DO_APOIO = /^apoio(Barril|Caixas|Sacos)/
    let quintais = 0
    const deApoio: string[] = []
    for (const [tipo, padrao, largura, altura] of [['familia', 'pobre', 12, 9], ['familia', 'medio', 14, 14], ['familia', 'pobre', 15, 15]] as const) {
      const casa = plantas(tipo, 'medieval', padrao, largura, altura)
      for (const p of casa.plantas) {
        const aplicada = aplicarPlanta(casa.mapa, casa.grade, p, { epoca: 'medieval', padrao }, novoId())
        for (const c of aplicada?.comodos ?? []) {
          if (usosDe(p)[c.indice] !== 'quintal') continue
          quintais += 1
          deApoio.push(...c.arranjo.pecas.filter((q) => DO_APOIO.test(q.peca)).map((q) => `${tipo} ${largura}x${altura}: ${q.tipo}`))
        }
      }
    }
    expect(quintais).toBeGreaterThanOrEqual(6)
    expect(deApoio).toEqual([])
  }, ESPERA_MS)

  it('as banquetas em fila passam para os dois lados da mesa, e sem lugar do outro lado ficam onde estão', () => {
    const lado = GRADE_DE_PROVA
    const mesa = { peca: 'mesa', tipo: 'mesa' as const, x: 5 * lado, y: 5 * lado, largura: 2 * lado, altura: lado, giro: 0 }
    const fila = [-0.7, 0, 0.7].map((d) => ({ peca: 'mesa', tipo: 'banqueta' as const, x: (5 + d) * lado, y: 5.8 * lado, largura: 0.5 * lado, altura: 0.5 * lado, giro: 180 }))
    const onde = (outras: ContextoDaPosicao['outras']): OndeFicamAsCamas => ({ contexto: { paredes: [], portas: [], outras, lado }, lado, naoBarra: () => false })
    const depois = dosDoisLados([mesa, ...fila], onde([])) ?? []
    expect(depois.filter((p) => p.tipo === 'banqueta' && p.y < mesa.y).map((p) => p.giro)).toEqual([0])
    expect(depois.filter((p) => p.tipo === 'banqueta' && p.y > mesa.y)).toHaveLength(2)
    const parede = { x: 5 * lado, y: 4.2 * lado, largura: 6 * lado, altura: 0.6 * lado, giro: 0 }
    expect(dosDoisLados([mesa, ...fila], onde([parede]))).toBeNull()
  }, ESPERA_MS)

  it('a mesa encostada na parede sai dela, com as canecas em cima, e as cadeiras em fila vão para os dois lados', () => {
    const lado = GRADE_DE_PROVA
    const mesa = { peca: 'mesa', tipo: 'mesa' as const, x: 5 * lado, y: 0.5 * lado, largura: 2 * lado, altura: lado, giro: 0 }
    const canecas = { peca: 'mesa', tipo: 'canecasEJarro' as const, x: 5 * lado, y: 0.5 * lado, largura: 0.3 * lado, altura: 0.3 * lado, giro: 0, emCima: true as const }
    const fila = [-0.7, 0, 0.7].map((d) => ({ peca: 'mesa', tipo: 'banqueta' as const, x: (5 + d) * lado, y: 1.3 * lado, largura: 0.5 * lado, altura: 0.5 * lado, giro: 180 }))
    const parede = { x1: 0, y1: 0, x2: 10 * lado, y2: 0, meia: 0 }
    const sala = [{ x: 0, y: 0 }, { x: 10 * lado, y: 0 }, { x: 10 * lado, y: 8 * lado }, { x: 0, y: 8 * lado }]
    const onde: OndeFicamAsCamas = { contexto: { paredes: [parede], portas: [], outras: [], lado, sala }, lado, naoBarra: (p) => p.emCima === true }
    const [melhor] = jeitosDasCadeiras([mesa, canecas, ...fila], onde)
    const [m, p] = [melhor.find((x) => x.tipo === 'mesa'), melhor.find((x) => x.tipo === 'canecasEJarro')]
    if (m === undefined || p === undefined) throw new Error('a mesa ou as canecas sumiram')
    expect(m.y).toBeGreaterThan(mesa.y)
    expect(p.y - m.y).toBeCloseTo(0)
    const banquetas = melhor.filter((x) => x.tipo === 'banqueta')
    expect(banquetas.filter((x) => x.y < m.y)).toHaveLength(1)
    expect(banquetas.filter((x) => x.y > m.y)).toHaveLength(2)
  }, ESPERA_MS)

  it('cada tipo diz por que não serve, e o apartamento nunca tem quintal', () => {
    expect(porQueNaoServe('familia', 'medieval', 'pobre', 465)).toBeNull()
    expect(porQueNaoServe('senhor', 'medieval', 'medio', 200)).toEqual({ motivo: 'riqueza', so: ['rico'] })
    expect(porQueNaoServe('apartamento', 'medieval', 'medio', 100)).toEqual({ motivo: 'epoca', so: 'moderno' })
    // Trocar só a época deixava o botão parado de novo, agora pela riqueza: as duas saem na mesma frase.
    expect(porQueNaoServe('mercador', 'moderno', 'pobre', 200)).toEqual({ motivo: 'epocaERiqueza', so: 'medieval', riquezas: ['medio', 'rico'] })
    expect(porQueNaoServe('umComodo', 'medieval', 'pobre', 200)).toEqual({ motivo: 'grande', ate: 80 })
    expect(porQueNaoServe('apartamento', 'moderno', 'pobre', 465)).toEqual({ motivo: 'grande', ate: 100 })
    expect(porQueNaoServe('apartamento', 'moderno', 'medio', 108)).toBeNull()
    const { plantas: doPredio } = plantas('apartamento', 'moderno', 'medio', 12, 9)
    expect(doPredio.length).toBeGreaterThan(0)
    for (const p of doPredio) expect(usosDe(p)).not.toContain('quintal')
  }, ESPERA_MS)
})

const novoId = (): (() => string) => {
  let n = 0
  return () => `prova-${(n += 1)}`
}
