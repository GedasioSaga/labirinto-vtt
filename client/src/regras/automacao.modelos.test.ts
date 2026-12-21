import { describe, expect, it } from 'vitest'
import { alvoServeAVaga, emperradaDoModelo, listaDoModelo, MODELOS_PRONTOS } from './automacao/modelos'

/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia d2: os 6 MODELOS PRONTOS do plano (§4, "Modelos prontos"). O modelo é dado; o
 * mestre só aponta os alvos, um por um, e a lista sai pronta.
 */

const ligado = { ligado: true } as const

describe('os 6 modelos prontos', () => {
  it('cada modelo, com os alvos apontados, dá a lista certa', () => {
    const porId = (id: string) => {
      const modelo = MODELOS_PRONTOS.find((m) => m.id === id)
      if (modelo === undefined) throw new Error(`sem o modelo ${id}`)
      return modelo
    }
    // O 7º, o ralo que suga o gás, entrou em 21/12/2026 (`docs/planos/ralo-que-suga/PLANO.md`).
    expect(MODELOS_PRONTOS.map((m) => m.id)).toEqual(['porta', 'desvio', 'comportaEEnchente', 'vaporEPortas', 'luzes', 'emperrada', 'ralo'])
    expect(listaDoModelo(porId('ralo'), [['r1']])).toEqual([{ ...ligado, alvo: 'r1', tipo: 'ralo', valor: 'sugar' }])
    expect(listaDoModelo(porId('porta'), [['p1']])).toEqual([{ ...ligado, alvo: 'p1', tipo: 'porta', valor: 'abrir' }])
    expect(listaDoModelo(porId('desvio'), [['a1'], ['a2']])).toEqual([
      { ...ligado, alvo: 'a1', tipo: 'nivel', valor: 'baixa' },
      { ...ligado, alvo: 'a2', tipo: 'nivel', valor: 'alta' },
    ])
    expect(listaDoModelo(porId('comportaEEnchente'), [['c1'], ['a1']])).toEqual([
      { ...ligado, alvo: 'c1', tipo: 'comporta', valor: 'fechar' },
      { ...ligado, alvo: 'a1', tipo: 'enchente', valor: 'pausar' },
    ])
    expect(listaDoModelo(porId('vaporEPortas'), [['s1'], ['p1', 'p2', 'p3']])).toEqual([
      { ...ligado, alvo: 's1', tipo: 'perigo', valor: 'por', perigo: 'vapor' },
      { ...ligado, alvo: 'p1', tipo: 'porta', valor: 'fechar' },
      { ...ligado, alvo: 'p2', tipo: 'porta', valor: 'fechar' },
      { ...ligado, alvo: 'p3', tipo: 'porta', valor: 'fechar' },
    ])
    expect(listaDoModelo(porId('luzes'), [['l1', 'l2']])).toEqual([
      { ...ligado, alvo: 'l1', tipo: 'luz', valor: 'acender' },
      { ...ligado, alvo: 'l2', tipo: 'luz', valor: 'acender' },
    ])
    // Acima do máximo da vaga, o resto não entra; o mesmo alvo duas vezes, uma só.
    expect(listaDoModelo(porId('luzes'), [['l1', 'l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7']])).toHaveLength(6)
    // A emperrada não tem evento: ela liga o "emperrada quando" no primeiro estado, num valor que não é o de agora.
    expect(listaDoModelo(porId('emperrada'), [])).toEqual([])
    const esgoto = { id: 'esgoto', nome: 'Esgoto', valores: ['Parado', 'Andando'], atual: 'Andando' }
    expect(emperradaDoModelo([esgoto])).toEqual({
      ligada: true,
      quando: { tipo: 'estado', estadoId: 'esgoto', valor: 'Parado' },
      frase: '',
      fraseAoJogador: false,
    })
    expect(emperradaDoModelo([])).toBeNull()
  })

  it('a vaga só aceita o alvo do tipo dela (a sala que inunda pede água com cheia)', () => {
    const [comporta, agua] = MODELOS_PRONTOS.find((m) => m.id === 'comportaEEnchente')?.vagas ?? []
    if (comporta === undefined || agua === undefined) throw new Error('vagas')
    expect(alvoServeAVaga(comporta, { tipo: 'comporta', id: 'c', fechada: false })).toBe(true)
    expect(alvoServeAVaga(comporta, { tipo: 'porta', id: 'p', aberta: false, trancada: false })).toBe(false)
    expect(alvoServeAVaga(agua, { tipo: 'agua', id: 'a', alta: true, enche: true })).toBe(true)
    expect(alvoServeAVaga(agua, { tipo: 'agua', id: 'a', alta: true, enche: false })).toBe(false)
  })
})
