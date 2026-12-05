/**
 * A FICHA MÍNIMA EM QUALQUER SISTEMA (pedido de 16/11/2026, E3 "Virar NPC"):
 * antes ela só enchia a vida com o recurso `hp` e o golpe na aba
 * `habilidades`, e no Dragon Ball saía vazia. Agora acha o recurso de vida e
 * o lugar das técnicas de cada sistema.
 *
 * Linha 3 da fila (L2, bloco 17): a invocação no mesmo sistema do mestre. A
 * criatura simples (`fichaDoInvocado`) e a cópia com molde (`fichaDoMolde`)
 * acham a vida e a aba das técnicas como a ficha mínima.
 */
import { describe, expect, it } from 'vitest'
import { SISTEMA_DRAGON_BALL } from '../dbt/sistemaDragonBall'
import { novoCartao, type Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { fichaDoInvocado, fichaDoMolde, fichaMinima, FICHA_MINIMA_HP, NOME_DO_GOLPE_MINIMO } from './combate'

/** Um sistema do mestre: a vida é o "Vigor" (outro id que o `hp`) e as técnicas moram em "Poderes", com o campo "Dano". */
const SISTEMA_DO_MESTRE: SistemaDeRpg = {
  formato: 1,
  id: 'meu',
  nome: 'Meu sistema',
  versao: '1',
  descricao: '',
  cor: '#336699',
  atributos: [],
  escolhas: [],
  recursos: [
    { id: 'escudo', nome: 'Escudo', tom: 'neutro' },
    { id: 'vigor', nome: 'Vigor', tom: 'vida', atualEMaximo: true },
  ],
  abas: [
    { id: 'notas', nome: 'Notas', item: 'Nota', vazio: '', campos: [{ id: 'texto', rotulo: 'Texto', forma: 'paragrafo' }] },
    { id: 'poderes', nome: 'Poderes', item: 'Poder', vazio: '', campos: [{ id: 'p_dano', rotulo: 'Dano', forma: 'linha' }] },
  ],
}

describe('fichaMinima', () => {
  it('no Dragon Ball tem PV 300/300 fixado no bloco de NPC e o Golpe de 80 na ficha estruturada', () => {
    const ficha = fichaMinima(SISTEMA_DRAGON_BALL, 'Kuro')
    expect(ficha.tipo).toBe('npc')
    expect(ficha.recursos.pv).toBe(FICHA_MINIMA_HP)
    expect(ficha.maximos.pv).toBe(FICHA_MINIMA_HP)
    expect(ficha.dbt?.ajustes.pvMax).toBe(FICHA_MINIMA_HP)
    expect(ficha.dbt?.npc).toMatchObject({ nd: null, categoria: 'comum' })
    expect(ficha.dbt?.tecnicas).toHaveLength(1)
    expect(ficha.dbt?.tecnicas[0]).toMatchObject({ nome: NOME_DO_GOLPE_MINIMO, ativa: true, efeitoDaFaixa: 'dano', danoManual: { completo: 80 } })
  })

  it('num sistema do mestre acha a vida pelo tom e a aba do golpe pelo rótulo "Dano"', () => {
    const ficha = fichaMinima(SISTEMA_DO_MESTRE, 'Kuro')
    expect(ficha.recursos.vigor).toBe(FICHA_MINIMA_HP)
    expect(ficha.maximos).toEqual({ vigor: FICHA_MINIMA_HP })
    expect(ficha.abas.poderes).toHaveLength(1)
    expect(ficha.abas.poderes?.[0]).toMatchObject({ nome: NOME_DO_GOLPE_MINIMO, campos: { p_dano: '80' } })
    expect(ficha.abas.notas).toEqual([])
  })
})

describe('invocar num sistema do mestre (linha 3, L2)', () => {
  it('a criatura simples nasce com a vida da peça no Vigor e o Golpe com o dano da peça em Poderes', () => {
    const lobo = fichaDoInvocado(SISTEMA_DO_MESTRE, 'Lobo', { hp: 150, dano: 40 }, 'dono_kael', 'cena_1')
    expect(lobo.recursos.vigor).toBe(150)
    expect(lobo.maximos).toEqual({ vigor: 150 })
    expect(lobo.abas.poderes).toHaveLength(1)
    expect(lobo.abas.poderes?.[0]).toMatchObject({ nome: NOME_DO_GOLPE_MINIMO, campos: { p_dano: '40' } })
    expect(lobo.abas.habilidades).toBeUndefined()
    expect(lobo.combate).toMatchObject({ invocadoPor: 'dono_kael', invocadoNaCena: 'cena_1' })
  })

  it('a cópia com molde fica com a vida da peça (sem o +N do Vigor do molde) e só as técnicas que ficam, depois do Golpe', () => {
    const lamina = novoCartao('Lâmina')
    const escudo = novoCartao('Escudo de Sombra')
    const base = fichaMinima(SISTEMA_DO_MESTRE, 'Kael')
    const molde: Personagem = {
      ...base,
      recursos: { ...base.recursos, vigor: 900 },
      maximos: { vigor: 900 },
      modificadoresDosRecursos: { vigor: 300, escudo: 5 },
      abas: { ...base.abas, poderes: [lamina, escudo] },
    }
    const copia = fichaDoMolde(SISTEMA_DO_MESTRE, molde, 'Kael 2', { hp: 450, dano: 30 }, (cartao) => cartao.id === lamina.id, 'dono_kael', 'cena_1')
    expect(copia.recursos.vigor).toBe(450)
    expect(copia.maximos.vigor).toBe(450)
    expect(copia.modificadoresDosRecursos).toEqual({ escudo: 5 })
    expect(copia.abas.poderes?.map((cartao) => cartao.nome)).toEqual([NOME_DO_GOLPE_MINIMO, 'Lâmina'])
    expect(copia.abas.poderes?.[0]?.campos).toEqual({ p_dano: '30' })
    expect(copia.abas.habilidades).toBeUndefined()
  })
})
