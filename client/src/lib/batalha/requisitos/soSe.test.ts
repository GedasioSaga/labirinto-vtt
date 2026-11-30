import { describe, expect, it } from 'vitest'
import { atrasDaFrente } from '../area'
import type { AlvoNoContexto, ContextoDosRequisitos } from './contexto'
import { lerSoSe, soSeVale, type SoSe } from './soSe'

/**
 * Laboratório L4 (SOS): o "Só se" confere cada alvo sozinho (o retrato com aquele alvo). Pelas costas sai da frente
 * da ficha na grade (`atrasDaFrente`); sem frente, não liga.
 */

function retratoCom(alvo: Partial<AlvoNoContexto>, vida?: { atual: number; max: number }): ContextoDosRequisitos {
  const quemUsa = vida === undefined ? { tokenId: 'sombra', nome: 'Sombra' } : { tokenId: 'sombra', nome: 'Sombra', vida }
  return { quemUsa, alvos: [{ tokenId: 'alvo', nome: 'Alvo', barraVisivel: true, ...alvo }] }
}

function lido(cru: unknown, onde: 'golpe' | 'passiva'): SoSe {
  const leitura = lerSoSe(cru, onde)
  if (!leitura.ok) throw new Error(leitura.motivo)
  return leitura.soSe
}

describe('o "Só se" em cada alvo (L4, SOS)', () => {
  it('pelas costas: atrás da frente vale, de frente e de lado não, e sem frente não liga', () => {
    const bastiao = { col: 5, row: 3, tamanho: 1 }
    // O Bastião olha para o norte: a Sombra ao sul (embaixo) está atrás dele; ao norte, de frente; a leste, de lado.
    expect(atrasDaFrente(bastiao, 'norte', { col: 5, row: 4, tamanho: 1 })).toBe(true)
    expect(atrasDaFrente(bastiao, 'norte', { col: 5, row: 2, tamanho: 1 })).toBe(false)
    expect(atrasDaFrente(bastiao, 'norte', { col: 6, row: 3, tamanho: 1 })).toBe(false)
    expect(atrasDaFrente(bastiao, 'leste', { col: 4, row: 3, tamanho: 1 })).toBe(true)

    const pelasCostas = lido([{ tipo: 'alvoDeCostas' }], 'golpe')
    expect(soSeVale(pelasCostas, retratoCom({ deCostas: true }))).toBe(true)
    expect(soSeVale(pelasCostas, retratoCom({ deCostas: false }))).toBe(false)
    // Sem frente (o campo ausente): o app não sabe, e o "Só se" não liga.
    expect(soSeVale(pelasCostas, retratoCom({}))).toBe(false)
  })

  it('até 3 estados, todos valendo; o "Enquanto" da passiva não aceita estado do alvo nem gasto', () => {
    // A Execução: alvo abaixo de 30% E pelas costas; um a 25% de costas liga, o mesmo de frente não.
    const execucao = lido([{ tipo: 'alvoVida', porcento: 30, lado: 'abaixo' }, { tipo: 'alvoDeCostas' }], 'golpe')
    expect(soSeVale(execucao, retratoCom({ vida: { atual: 25, max: 100 }, deCostas: true }))).toBe(true)
    expect(soSeVale(execucao, retratoCom({ vida: { atual: 25, max: 100 }, deCostas: false }))).toBe(false)
    expect(soSeVale(execucao, retratoCom({ vida: { atual: 80, max: 100 }, deCostas: true }))).toBe(false)

    const limiar = lido([{ tipo: 'vida', porcento: 30, lado: 'abaixo' }], 'passiva')
    expect(soSeVale(limiar, retratoCom({}, { atual: 20, max: 100 }))).toBe(true)
    expect(soSeVale(limiar, retratoCom({}, { atual: 60, max: 100 }))).toBe(false)

    expect(lerSoSe([{ tipo: 'alvoDeCostas' }], 'passiva').ok).toBe(false)
    expect(lerSoSe([{ tipo: 'contador', acumulador: { nome: 'Fúria' }, nivel: 1, gasta: true }], 'golpe').ok).toBe(false)
    expect(lerSoSe([1, 2, 3, 4].map(() => ({ tipo: 'escudo' })), 'golpe').ok).toBe(false)
  })
})
