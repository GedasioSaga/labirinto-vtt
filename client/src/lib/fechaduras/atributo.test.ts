import { describe, expect, it } from 'vitest'
import { criarPartida as partidaDoCofre, CONFIG_DO_COFRE } from '../../fechaduras/cofre/logica'
import type { AtributoDoSistema } from '../sistemaDeRpg'
import { alargarDoAtributo, alargarDoValor, atributoQueAjuda, valorNaFicha } from './atributo'
import { fechaduraLida, fechaduraParaOJogador } from './fechadura'

const SISTEMA: readonly AtributoDoSistema[] = [
  { id: 'for', nome: 'Força', abreviacao: 'FOR' },
  { id: 'agi', nome: 'Agilidade', abreviacao: 'AGI' },
  { id: 'per', nome: 'Percepção', abreviacao: 'PER' },
]

describe('o atributo que ajuda na fechadura', () => {
  it('cada tipo de reação tem o seu por padrão; o mestre troca o nome ou desliga; os outros tipos não têm', () => {
    expect(atributoQueAjuda({ tipo: 'arrombar', dificuldade: 'normal' })).toBe('Força')
    expect(atributoQueAjuda({ tipo: 'lockpick', dificuldade: 'normal' })).toBe('Agilidade')
    expect(atributoQueAjuda({ tipo: 'cofre', dificuldade: 'normal' })).toBe('Percepção')
    expect(atributoQueAjuda({ tipo: 'arrombar', dificuldade: 'normal', atributo: 'Vigor' })).toBe('Vigor')
    expect(atributoQueAjuda({ tipo: 'arrombar', dificuldade: 'normal', atributo: false })).toBeNull()
    expect(atributoQueAjuda({ tipo: 'mecanismo', dificuldade: 'normal' })).toBeNull()
  })

  it('o valor sai da ficha pelo nome sem acento ou pela sigla, base mais modificador; atributo que a mesa não tem = null', () => {
    const ficha = { atributos: { for: 14, agi: 6 }, modificadoresDosAtributos: { for: 3 } }
    expect(valorNaFicha('Força', ficha, SISTEMA)).toBe(17)
    expect(valorNaFicha('forca', ficha, SISTEMA)).toBe(17)
    expect(valorNaFicha(' AGI ', ficha, SISTEMA)).toBe(6)
    expect(valorNaFicha('Percepção', ficha, SISTEMA)).toBeNull()
    expect(valorNaFicha('Sorte', ficha, SISTEMA)).toBeNull()
  })

  it('sem tabela de rank, 1 ponto = 1% a mais; sem ficha ou negativo não alarga', () => {
    expect(alargarDoAtributo(null)).toBe(0)
    expect(alargarDoValor(-4, null)).toBe(0)
    expect(alargarDoValor(12, null)).toBeCloseTo(0.12)
  })

  it('a porta guarda o nome ou o desligado, vai ao jogador e volta do disco igual', () => {
    expect(fechaduraLida({ tipo: 'arrombar', dificuldade: 'facil', atributo: 'Vigor' })).toEqual({ tipo: 'arrombar', dificuldade: 'facil', atributo: 'Vigor' })
    expect(fechaduraLida({ tipo: 'cofre', dificuldade: 'facil', atributo: false })).toEqual({ tipo: 'cofre', dificuldade: 'facil', atributo: false })
    expect(fechaduraLida({ tipo: 'cofre', dificuldade: 'facil', atributo: 'x'.repeat(200) })).toEqual({ tipo: 'cofre', dificuldade: 'facil' })
    expect(fechaduraParaOJogador({ tipo: 'lockpick', dificuldade: 'normal', atributo: 'Destreza' }).atributo).toBe('Destreza')
  })

  it('o Cofre aceita o alargar como o Lock pick e o Arrombar: a janela do clique cresce, até 25%', () => {
    const cofre = { tipo: 'cofre' as const, dificuldade: 'normal' as const }
    const base = CONFIG_DO_COFRE.normal.janelaMs
    expect(partidaDoCofre(cofre, 7).config.janelaMs).toBe(base)
    expect(partidaDoCofre(cofre, 7, { alargar: 0.2 }).config.janelaMs).toBeCloseTo(base * 1.2)
    expect(partidaDoCofre(cofre, 7, { alargar: 3 }).config.janelaMs).toBeCloseTo(base * 1.25)
  })
})
