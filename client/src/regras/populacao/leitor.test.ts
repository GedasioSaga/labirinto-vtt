/**
 * A POPULAÇÃO NO `adventure.json` (Cidade viva, contrato da V4): a cidade vai e volta pelo `parseAdventure`; a
 * aventura sem ela abre e grava sem a chave; o torto sai com aviso e o resto vale.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ADVENTURE_VERSION, parseAdventure, serializeAdventure } from '../../lib/adventure'
import type { Cidade, PopulacaoDaCampanha, Zona } from '../../types/populacao'

afterEach(() => {
  vi.restoreAllMocks()
})

const CAIS: Zona = { id: 'z_cais', nome: 'Cais', uso: 'porto', padrao: 'pobre', moradores: 1200, porHora: { ligada: true, dia: 100, tarde: 80, noite: 20 } }
const NOBREZA: Zona = { id: 'z_nobreza', nome: 'Nobreza', uso: 'moradia', padrao: 'rico', moradores: 800, fazer: 'passeia', moradoresPorCasa: { ligado: true, valor: 3 } }
const VILA: Cidade = {
  id: 'cid_vila',
  nome: 'Vila Tasmaturi',
  semente: 'tasmaturi-7',
  epoca: 'medieval',
  moradores: 5000,
  zonas: [CAIS, NOBREZA],
  consultados: [
    { zona: 'z_cais', n: 17, oficio: 'Pescador', desde: 1, vista: 3, memorias: [{ sessao: 1, texto: 'Viu o navio negro.' }, { sessao: 3, texto: 'Deve um favor ao grupo.' }] },
    { zona: 'z_cais', n: 402, oficio: 'Estivador', desde: 2, vista: 2, memorias: [] },
    { zona: 'z_nobreza', n: 5, oficio: 'Herdeira', desde: 3, vista: 3, memorias: [] },
  ],
  eventos: { feira: { ligado: true, valor: 70 }, incendio: { ligado: false, valor: 60, onde: 'z_cais' } },
  cenas: ['s_vila', 's_cais'],
}
const POPULACAO: PopulacaoDaCampanha = { sessao: 3, cidades: [VILA] }

const aventura = (populacao?: unknown): string =>
  JSON.stringify({ version: ADVENTURE_VERSION, id: 'adv', name: 'Reino', startSceneId: 's_vila', scenes: [{ id: 's_vila', name: 'Vila', file: 'map.json' }], ...(populacao === undefined ? {} : { populacao }) })

describe('a população no adventure.json', () => {
  it('a cidade vai e volta; a aventura sem ela abre e grava sem a chave', () => {
    const lida = parseAdventure(aventura(POPULACAO))
    expect(lida.populacao).toEqual(POPULACAO)
    expect(parseAdventure(serializeAdventure(lida))).toEqual(lida)
    const antiga = parseAdventure(aventura())
    expect('populacao' in antiga).toBe(false)
    expect(serializeAdventure(antiga)).not.toContain('populacao')
  })

  it('torto (zona de tipo errado, uso inventado, consultado sem zona, cidade sem semente) sai com aviso e o resto vale', () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const torta = {
      sessao: 'tres',
      cidades: [
        {
          ...VILA,
          zonas: [CAIS, { ...NOBREZA, id: 7 }, { ...NOBREZA, id: 'z_lua', uso: 'lua' }],
          consultados: [...VILA.consultados, { zona: 'z_cais', n: -1, oficio: 'Ninguém', desde: 1, vista: 1, memorias: [] }],
          eventos: { feira: { ligado: true, valor: 999 }, festa: 'sim' },
        },
        { ...VILA, id: 'cid_sem_semente', semente: undefined },
      ],
    }
    const lida = parseAdventure(aventura(torta))
    expect(lida.populacao).toEqual({
      sessao: 1,
      cidades: [{ ...VILA, zonas: [CAIS], consultados: VILA.consultados.slice(0, 2), eventos: { feira: { ligado: true, valor: 150 } } }],
    })
    expect(lida.name, 'o resto da aventura vale').toBe('Reino')
    expect(aviso).toHaveBeenCalledWith(expect.stringContaining('"populacao.cidades[0].zonas"'))
    expect(aviso).toHaveBeenCalledWith(expect.stringContaining('"populacao.cidades"'))
    // A população inteira torta: a chave nem fica.
    expect('populacao' in parseAdventure(aventura('muita gente'))).toBe(false)
  })
})
