import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { conjuntoDeEtiquetas } from '../lib/batalha/conjuntoDeEtiquetas'
import { useConjuntoDeEtiquetasStore } from './conjuntoDeEtiquetasStore'
import { ligarOConjuntoDeEtiquetas, useEtiquetasCriadasStore } from './etiquetasCriadasStore'

/**
 * O CATÁLOGO DE ETIQUETAS DO MESTRE (pedido de 04/12/2026, docs/design/kit-magnetico/PLANO.md "Etiquetas para
 * escolher"): o "Criar etiqueta" de uma ficha guarda a etiqueta no catálogo, e ela aparece no conjunto de toda ficha.
 * Sem pasta aberta (aqui, sem Tauri), o catálogo mora neste computador, como a lista de condições criadas.
 */
const CHAVE = 'lb-etiquetas-criadas'
let desligar: () => void = () => undefined

beforeEach(() => {
  localStorage.removeItem(CHAVE)
  useEtiquetasCriadasStore.setState({ catalogo: [] })
  desligar = ligarOConjuntoDeEtiquetas()
})

afterEach(() => desligar())

describe('catálogo de etiquetas do mestre', () => {
  it('criar numa ficha guarda no catálogo e a etiqueta aparece no conjunto de outra ficha', () => {
    const acoes = useConjuntoDeEtiquetasStore.getState().catalogo
    expect(acoes?.criar('  Voador ')).toBe(true)
    const { leitores, usadas, criadas } = useConjuntoDeEtiquetasStore.getState()
    const daOutraFicha = conjuntoDeEtiquetas({ leitores, usadas, criadas, postas: [] })
    expect(daOutraFicha.find((etiqueta) => etiqueta.nome === 'Voador')).toMatchObject({ criada: true, lidaPor: [], emUso: false })
    expect(JSON.parse(localStorage.getItem(CHAVE) ?? 'null')).toEqual(['Voador'])
  })

  it('não cria a repetida (sem acento nem caixa) e apaga do catálogo a que ninguém usa', () => {
    const acoes = useConjuntoDeEtiquetasStore.getState().catalogo
    expect(acoes?.criar('Voador')).toBe(true)
    expect(acoes?.criar('VOADÔR')).toBe(false)
    acoes?.apagar('voador')
    expect(useConjuntoDeEtiquetasStore.getState().criadas).toEqual([])
    expect(JSON.parse(localStorage.getItem(CHAVE) ?? 'null')).toEqual([])
  })
})
