import { describe, expect, it } from 'vitest'
import {
  acoesDevidas,
  ajustarCronometro,
  comecarCronometro,
  comoTremeAoZerar,
  cronometrosParaGuardar,
  lerCronometrosGuardados,
  marcarZerado,
  novoCronometro,
  pausarCronometro,
  proximoZeroEm,
  restanteEm,
  zerouAgora,
  type AcaoAoZerar,
} from './cronometro'

describe('cronômetro: a regra pura', () => {
  it('zera na hora certa, com pausa no meio e o -30 s contando', () => {
    let bomba = novoCronometro({ id: 'c1', rotulo: 'Bomba', totalMs: 10_000, cena: 'cena_porao' })
    expect(restanteEm(bomba, 0)).toBe(10_000)
    bomba = comecarCronometro(bomba, 1_000)
    expect(restanteEm(bomba, 5_000)).toBe(6_000)
    // Pausado não anda: 20 s depois, ainda faltam os mesmos 6 s.
    bomba = pausarCronometro(bomba, 5_000)
    expect(restanteEm(bomba, 25_000)).toBe(6_000)
    expect(zerouAgora(bomba, 25_000)).toBe(false)
    expect(proximoZeroEm([bomba], 25_000)).toBeNull()
    bomba = comecarCronometro(bomba, 25_000)
    expect(proximoZeroEm([bomba], 25_000)).toBe(6_000)
    expect(zerouAgora(bomba, 30_999)).toBe(false)
    expect(zerouAgora(bomba, 31_000)).toBe(true)
    bomba = marcarZerado(bomba)
    // Zerado uma vez não dispara de novo, e "Começar" recomeça do total.
    expect(zerouAgora(bomba, 40_000)).toBe(false)
    bomba = comecarCronometro(bomba, 40_000)
    expect(restanteEm(bomba, 40_000)).toBe(10_000)
    // -30 s com 10 s faltando leva ao zero na hora, sem número negativo.
    bomba = ajustarCronometro(bomba, -30_000, 41_000)
    expect(restanteEm(bomba, 41_000)).toBe(0)
    expect(zerouAgora(bomba, 41_000)).toBe(true)
  })

  it('ação desligada não dispara, e Segurar cancela todas', () => {
    const ponte = novoCronometro({
      id: 'c2',
      rotulo: 'Ponte',
      totalMs: 60_000,
      cena: null,
      aoZerar: [
        { tipo: 'frase', ligada: true, texto: 'A ponte caiu!' },
        { tipo: 'tremer', ligada: false },
        { tipo: 'pausar', ligada: true },
        { tipo: 'estado', ligada: true, estadoId: 'est_ponte', valor: 'caída' },
      ],
    })
    expect(acoesDevidas(ponte).map((acao) => acao.tipo)).toEqual(['frase', 'pausar', 'estado'])
    expect(acoesDevidas({ ...ponte, segurar: true })).toEqual([])
  })

  it('o tremor do zero: com a frase, um evento só; sem frase, o recado; segurado, nada (conselho, volta 4)', () => {
    const base = { id: 'c5', rotulo: 'Bomba', totalMs: 10_000, cena: 'cena_porao' }
    const tremer: AcaoAoZerar = { tipo: 'tremer', ligada: true }
    const comFrase = novoCronometro({ ...base, aoZerar: [{ tipo: 'frase', ligada: true, texto: 'A ponte desaba!' }, tremer] })
    expect(comoTremeAoZerar(comFrase)).toBe('com-a-frase')
    // Frase desligada ou só de espaços não chega ao jogador: o tremor volta a ser o recado.
    expect(comoTremeAoZerar(novoCronometro({ ...base, aoZerar: [{ tipo: 'frase', ligada: false, texto: 'A ponte desaba!' }, tremer] }))).toBe('recado')
    expect(comoTremeAoZerar(novoCronometro({ ...base, aoZerar: [{ tipo: 'frase', ligada: true, texto: '   ' }, tremer] }))).toBe('recado')
    expect(comoTremeAoZerar({ ...comFrase, segurar: true })).toBeNull()
    expect(comoTremeAoZerar(novoCronometro(base))).toBeNull()
  })

  it('vai à mesa pausado e volta pausado; o torto sai sem quebrar o resto', () => {
    const rodando = comecarCronometro(novoCronometro({ id: 'c3', rotulo: 'Gás', totalMs: 90_000, cena: 'cena_tunel' }), 0)
    const guardados = cronometrosParaGuardar([rodando], 30_000)
    expect(guardados[0]).toMatchObject({ restanteMs: 60_000, rodandoDesde: null })
    const lidos = lerCronometrosGuardados(JSON.parse(JSON.stringify([guardados[0], { id: 7 }, 'lixo', { ...guardados[0], id: 'c4', rodandoDesde: 123 }])))
    expect(lidos?.map((c) => [c.id, c.restanteMs, c.rodandoDesde])).toEqual([
      ['c3', 60_000, null],
      ['c4', 60_000, null],
    ])
    expect(lerCronometrosGuardados({ nao: 'lista' })).toBeNull()
  })
})
