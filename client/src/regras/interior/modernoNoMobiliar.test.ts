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
 * No mesmo dia, as sobras: a cozinha, a sala e a loja sem peça de taverna em riqueza nenhuma, e o modelo Hospital.
 */

const VEZES = 12
const RIQUEZAS = ['pobre', 'medio', 'rico'] as const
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

  it('a cozinha não tem barril, saco nem cesto, a sala e a loja não têm baú, o micro-ondas não encolhe, e o Hospital é hospital, sem altar', { timeout: 240_000 }, () => {
    const erros = { deTaverna: [] as string[], microOndas: [] as string[], hospital: [] as string[] }
    const lojas = ['base', ...(LOJA.variantes ?? []).filter((v) => v.epoca !== 'medieval').map((v) => v.id)]
    const cenas: readonly { readonly modelo: 'cozinha' | 'salaDeEstar' | 'loja'; readonly fora: readonly TipoMobilia[]; readonly variantes: readonly (string | undefined)[] }[] = [
      { modelo: 'cozinha', fora: ['barril', 'barrisDeitados', 'sacosDeGrao', 'cestoDeVime'], variantes: [undefined] },
      { modelo: 'salaDeEstar', fora: ['bau'], variantes: [undefined] },
      { modelo: 'loja', fora: ['bau'], variantes: lojas },
    ]
    let comMicroOndas = 0
    for (const { modelo, fora, variantes } of cenas)
      for (const variante of variantes)
        for (const padrao of RIQUEZAS)
          for (const quantidade of QUANTIDADES)
            for (let semente = 1; semente <= (modelo === 'loja' ? 4 : VEZES); semente += 1) {
              const sala = mobiliada({ modelo, semente, epoca: 'moderno', largura: 7, altura: 6, opcoes: { padrao, quantidade, ...(variante === undefined ? {} : { variante }) } })
              const onde = `${modelo} ${variante ?? ''} ${padrao} ${quantidade} ${semente}`
              for (const p of sala.mapa.props) {
                if (fora.some((t) => t === p.mobilia)) erros.deTaverna.push(`${onde}: ${p.mobilia}`)
                if (p.mobilia !== 'microOndas') continue
                comMicroOndas += 1
                if (p.width / G < 0.49 || p.height / G < 0.4) erros.microOndas.push(`${onde}: ${(p.width / G).toFixed(2)}x${(p.height / G).toFixed(2)}`)
              }
            }

    const SALAS: readonly (readonly [string, number, number, readonly TipoMobilia[]])[] = [
      ['base', 6, 5, ['leitoHospitalar', 'armarioDeRemedios', 'mesaComComputador']], ['recepcao', 5, 4, ['balcaoDeAtendimento', 'bancoDeEspera', 'cadeiraGiratoria']],
      ['cirurgia', 6, 6, ['mesaDeCirurgia', 'monitorCardiaco', 'suporteDeSoro']], ['consultorio', 5, 5, ['mesaComComputador', 'leitoHospitalar', 'cadeiraDePlastico']],
    ]
    for (const [variante, largura, altura, dela] of SALAS) {
      const salas = Array.from({ length: VEZES * 2 }, (_, k) => mobiliada({ modelo: 'hospital', semente: k + 1, epoca: 'moderno', largura, altura, opcoes: { variante, padrao: RIQUEZAS[k % 3], quantidade: QUANTIDADES[(k + Math.floor(k / 3)) % 3] } }))
      if (salas.some((s) => tiposDe(s).some((t) => t.startsWith('altar') || t === 'velasEOferendas'))) erros.hospital.push(`${variante} com altar`)
      // O soro da Pouca saía sem o leito dele e ficava de pé no meio da sala.
      const soltos = salas.flatMap((s) => {
        const leitos = s.moveis.filter((m) => m.mobilia === 'leitoHospitalar' || m.mobilia === 'mesaDeCirurgia')
        return s.moveis.filter((m) => m.mobilia === 'suporteDeSoro' && !leitos.some((l) => Math.hypot(l.x - m.x, l.y - m.y) < 2 * G))
      })
      if (soltos.length > 0) erros.hospital.push(`${variante}: ${soltos.length} soros longe do leito`)
      for (const tipo of dela) if (salas.filter((s) => quantas(s, [tipo]) > 0).length < salas.length * 0.9) erros.hospital.push(`${variante} sem ${tipo}`)
      const boas = salas.filter((s) => s.faltas.length === 0).length
      if (boas < salas.length * 0.9) erros.hospital.push(`${variante}: ${boas} de ${salas.length} salas sem falta na régua`)
    }
    expect(erros).toEqual({ deTaverna: [], microOndas: [], hospital: [] })
    expect(comMicroOndas).toBeGreaterThan(50)
  })
})
