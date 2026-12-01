import { describe, expect, it } from 'vitest'
import type { AtributoDoSistema } from '../../lib/sistemaDeRpg'
import type { Personagem } from '../../lib/personagem'
import { fichaNaFechadura } from './FechaduraDoJogador'

const SISTEMA: readonly AtributoDoSistema[] = [
  { id: 'for', nome: 'Força', abreviacao: 'FOR' },
  { id: 'agi', nome: 'Agilidade', abreviacao: 'AGI' },
]

type FichaLida = Pick<Personagem, 'atributos' | 'modificadoresDosAtributos' | 'mochila'>

/** Só os campos que a fechadura lê; o resto da ficha não entra na conta. */
function ficha(parcial: Partial<FichaLida>): FichaLida {
  return { atributos: {}, modificadoresDosAtributos: {}, mochila: [], ...parcial }
}

describe('o que a ficha que tenta traz à tela da fechadura', () => {
  it('Arrombar: a Força da ficha (base + modificador); sem ficha ou sem sistema = nenhum', () => {
    const forte = ficha({ atributos: { for: 15 }, modificadoresDosAtributos: { for: 2 } })
    expect(fichaNaFechadura({ tipo: 'arrombar', dificuldade: 'normal' }, { mochila: [] }, forte, SISTEMA)).toEqual({ atributo: { nome: 'Força', valor: 17, rank: null, alargar: 0.17 }, temAPeca: null })
    expect(fichaNaFechadura({ tipo: 'arrombar', dificuldade: 'normal' }, { mochila: [] }, null, SISTEMA).atributo).toBeNull()
    expect(fichaNaFechadura({ tipo: 'arrombar', dificuldade: 'normal' }, { mochila: [] }, forte, []).atributo).toBeNull()
    expect(fichaNaFechadura({ tipo: 'arrombar', dificuldade: 'normal', atributo: false }, { mochila: [] }, forte, SISTEMA).atributo).toBeNull()
  })

  it('Mecanismo com peça: diz antes de jogar se a mochila que conta tem a peça (a da ficha; sem ficha, a do boneco)', () => {
    const mecanismo = { tipo: 'mecanismo' as const, dificuldade: 'facil' as const, peca: 'Engrenagem de latão' }
    const comPeca = ficha({ mochila: [{ id: 'i1', nome: 'engrenagem de latão ' }] })
    expect(fichaNaFechadura(mecanismo, { mochila: [] }, comPeca, SISTEMA).temAPeca).toBe(true)
    expect(fichaNaFechadura(mecanismo, { mochila: [{ id: 'i1', nome: 'Engrenagem de latão' }] }, ficha({}), SISTEMA).temAPeca).toBe(false)
    expect(fichaNaFechadura(mecanismo, { mochila: [{ id: 'i1', nome: 'Engrenagem de latão' }] }, null, SISTEMA).temAPeca).toBe(true)
    expect(fichaNaFechadura({ tipo: 'mecanismo', dificuldade: 'facil' }, { mochila: [] }, comPeca, SISTEMA).temAPeca).toBeNull()
  })

  it('G3: a ficha chega à jogadora pela LAN sem a mochila (`paraOFio`); aí conta o boneco, que espelha a mochila da ficha', () => {
    const mecanismo = { tipo: 'mecanismo' as const, dificuldade: 'facil' as const, peca: 'Engrenagem de latão' }
    const pelaLan = { atributos: {}, modificadoresDosAtributos: {} }
    expect(fichaNaFechadura(mecanismo, { mochila: [{ id: 'i1', nome: 'Engrenagem de latão' }] }, pelaLan, SISTEMA).temAPeca).toBe(true)
    expect(fichaNaFechadura(mecanismo, { mochila: [] }, pelaLan, SISTEMA).temAPeca).toBe(false)
  })
})
