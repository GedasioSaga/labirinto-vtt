/**
 * Migração das habilidades, Fechamento da rodada 2: o app de dev deixou de abrir com
 * "ReferenceError: Cannot access 'CORES_DE_CONDICAO' before initialization". Ciclo de import:
 * condicoesProprias.ts -> (condicoes/leitura.ts ou itens/pecasDoItem.ts) -> ... -> batalha/mecanica/modelo.ts ->
 * condicoes/fabrica.ts -> condicoesProprias.ts, e a fábrica monta as condições no topo com `corDaPaleta` antes de a paleta
 * existir. O tsc e os testes que carregam a fábrica antes não viam. Aqui o módulo das condições carrega PRIMEIRO, num
 * registro limpo, como o app carrega.
 */
import { describe, expect, it, vi } from 'vitest'

const COR_EM_HEX = /^#[0-9a-f]{6}$/u

describe('as condições carregam sem ciclo de import parado na paleta', () => {
  it('condicoesProprias.ts carregado primeiro termina sem erro, e a fábrica sai com as cores da paleta', async () => {
    vi.resetModules()
    const proprias = await import('../condicoesProprias')
    const fabrica = await import('./fabrica')
    expect([typeof proprias.corDaPaleta, fabrica.LISTA_DA_FABRICA.length > 0, fabrica.LISTA_DA_FABRICA.every((condicao) => COR_EM_HEX.test(condicao.cor))]).toEqual(['function', true, true])
  })
})
