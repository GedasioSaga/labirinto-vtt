import { describe, expect, it } from 'vitest'
import type { TipoMobilia } from '../../types/map'
import { vestirDeHoje } from './acabamento/vestirDeHoje'
import type { PecaPosta } from './colocacao'
import { mobiliada, type SalaMobiliada } from './comodosDaMesa.testkit'
import { LOJA } from './modelos/comercio'
import { GRADE_DE_PROVA as G } from './salasDeProva.fixture'

/*
 * O MOBILIAR DE HOJE (28/12/2026): a loja e a lanchonete modernas não ganham o que é de taverna medieval, nem uma segunda
 * balança, e a casa, o quarto, a cozinha e a enfermaria usam os móveis modernos por troca, sem somar peça.
 * Vermelho antes: 414 cestos, barris, sacos e segundas balanças em 175 das 216 salas, e nenhuma peça nova nas casas.
 */

const VEZES = 12
const QUANTIDADES = ['pouca', 'media', 'cheia'] as const
const DE_TAVERNA: readonly TipoMobilia[] = ['barril', 'barrisDeitados', 'sacosDeGrao', 'cestoDeVime', 'navioNaGarrafa']
const BALANCAS: readonly TipoMobilia[] = ['balancaDeMostrador', 'balancaDeMercador']

const tiposDe = (s: SalaMobiliada): string[] => s.mapa.props.map((p) => p.mobilia ?? '')
const quantas = (s: SalaMobiliada, tipos: readonly TipoMobilia[]): number => tiposDe(s).filter((t) => tipos.some((q) => q === t)).length

describe('o Mobiliar moderno', () => {
  it('a loja e a lanchonete não têm nada de taverna medieval, e a loja tem no máximo uma balança', { timeout: 240_000 }, () => {
    const lojas = ['base', ...(LOJA.variantes ?? []).filter((v) => v.epoca !== 'medieval').map((v) => v.id)]
    const cenas = [...lojas.map((variante) => ({ modelo: 'loja', variante }) as const), { modelo: 'taverna', variante: 'lanchonete' } as const] // o literal é o modelo da régua
    const erradas = cenas.flatMap(({ modelo, variante }) => QUANTIDADES.flatMap((quantidade) => Array.from({ length: VEZES }, (_, k) => {
      const sala = mobiliada({ modelo, semente: k + 1, epoca: 'moderno', largura: 8, altura: 6, opcoes: { variante, quantidade, padrao: 'medio' } })
      const deTaverna = tiposDe(sala).filter((t) => DE_TAVERNA.some((q) => q === t))
      const demais = quantas(sala, BALANCAS) > 1 ? ['duas balanças'] : []
      return [...deTaverna, ...demais].map((o) => `${modelo}/${variante} ${quantidade} ${k + 1}: ${o}`)
    }).flat()))
    expect(erradas).toEqual([])
  })

  it('a casa, o quarto, a cozinha e a enfermaria usam as peças de hoje', { timeout: 240_000 }, () => {
    const salas = (modelo: 'salaDeEstar' | 'quarto' | 'cozinha' | 'templo', largura: number, altura: number, variante?: string): SalaMobiliada[] =>
      Array.from({ length: VEZES }, (_, k) => mobiliada({ modelo, semente: k + 1, epoca: 'moderno', largura, altura, opcoes: { padrao: k % 2 === 0 ? 'medio' : 'rico', quantidade: 'cheia', ...(variante === undefined ? {} : { variante }) } }))
    const usam = (lista: readonly SalaMobiliada[]): Set<string> => new Set(lista.flatMap(tiposDe))
    const sala = usam(salas('salaDeEstar', 8, 6, 'base'))
    expect([...sala]).toEqual(expect.arrayContaining(['sofaModerno', 'poltronaReclinavel', 'estanteModerna', 'ventiladorDePe']))
    expect([...sala].filter((t) => ['sofa', 'poltrona'].includes(t))).toEqual([])
    const quarto = usam(salas('quarto', 7, 6))
    expect(quarto.has('camaBox')).toBe(true)
    expect(quarto.has('camaDeCasal')).toBe(false)
    const cozinhas = salas('cozinha', 7, 6)
    const armarios = cozinhas.flatMap((s) => s.mapa.props.filter((p) => p.mobilia === 'armario'))
    expect(armarios.length).toBeGreaterThan(0)
    expect(armarios.every((p) => p.mobiliaVersao === 'deHoje')).toBe(true)
    expect(usam(cozinhas).has('microOndas')).toBe(true)
    expect(Math.max(...cozinhas.map((s) => quantas(s, ['microOndas'])))).toBe(1)
    const enfermaria = usam(salas('templo', 8, 14, 'enfermaria'))
    expect([...enfermaria]).toEqual(expect.arrayContaining(['biomboHospitalar', 'suporteDeSoro', 'armarioDeRemedios', 'lixeiraHospitalar']))
    expect([...enfermaria].filter((t) => ['biombo', 'velasEOferendas', 'balde', 'bancoCorrido'].includes(t))).toEqual([])
  })

  it('a troca é uma por uma, dentro do lugar da antiga e com as costas na mesma beira', () => {
    const velha = (tipo: TipoMobilia, giro: number, largura: number, altura: number): PecaPosta => ({ peca: tipo, tipo, x: 500, y: 300, giro, largura: largura * G, altura: altura * G })
    const antes = [velha('sofa', 0, 2, 1), velha('sofa', 90, 2, 1), velha('poltrona', 180, 1, 1), velha('camaDeCasal', 0, 1.8, 2), velha('estanteDeLivros', 270, 2, 0.5), velha('estanteDeLivros', 0, 2, 0.5)]
    const depois = vestirDeHoje(antes, { modeloId: 'salaDeEstar', epoca: 'moderno', padrao: 'medio', lado: G })
    expect(depois.map((p) => p.tipo)).toEqual(['sofaModerno', 'sofaModerno', 'poltronaReclinavel', 'camaBox', 'estanteModerna', 'estanteDeLivros'])
    const costasDe = (p: PecaPosta): readonly number[] => {
      const a = (p.giro * Math.PI) / 180
      return [p.x + (Math.sin(a) * p.altura) / 2, p.y - (Math.cos(a) * p.altura) / 2].map((v) => Math.round(v * 100) / 100)
    }
    depois.forEach((p, i) => {
      expect(p.largura).toBeLessThanOrEqual(antes[i].largura)
      expect(p.altura).toBeLessThanOrEqual(antes[i].altura)
      expect(costasDe(p)).toEqual(costasDe(antes[i]))
    })
    // A sala vitoriana guarda o sofá dela, a casa pobre e a medieval ficam como estavam.
    expect(vestirDeHoje(antes, { modeloId: 'salaDeEstar', variante: 'salaVitoriana', epoca: 'moderno', padrao: 'rico', lado: G }).slice(0, 3)).toEqual(antes.slice(0, 3))
    expect(vestirDeHoje(antes, { modeloId: 'salaDeEstar', epoca: 'moderno', padrao: 'pobre', lado: G })).toEqual(antes)
    expect(vestirDeHoje(antes, { modeloId: 'salaDeEstar', epoca: 'medieval', padrao: 'medio', lado: G })).toEqual(antes)
  })
})
