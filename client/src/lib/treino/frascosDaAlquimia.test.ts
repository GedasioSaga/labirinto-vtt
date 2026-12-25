import { describe, expect, it } from 'vitest'
import { cadernoDoMestre } from '../../regras/alquimia/livre/caderno'
import { frascoDaMistura, misturar } from '../../regras/alquimia/livre/misturar'
import type { CarriedItem } from '../../types/map'
import { itemParaDar } from '../itemParaDar'
import { LIA, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { itensDoRobo } from './roboDosItens'

/**
 * OS FRASCOS DA MISTURA LIVRE NO BALANCEADOR (25/12/2026): o robô do "Comparar e balancear" usa o frasco da mochila como qualquer item
 * consumível ("Itens consumíveis e balas"). Todo frasco com efeito que o programa resolve entra na conta dele; o que é só texto, não.
 */
describe('os frascos da mistura livre no balanceador', () => {
  it('todo frasco com efeito é uma jogada do robô, e o que é só texto não é', () => {
    const misturas = cadernoDoMestre(undefined).map(({ receita }) => misturar(receita))
    const mochila: CarriedItem[] = misturas.map((mistura, i) => ({ ...itemParaDar(frascoDaMistura(mistura, 'boa', null), []), id: `f${i}` }))
    const usados = new Set(itensDoRobo({ ...LIA, mochila }, SISTEMA_DO_TESTE, undefined, null, {}).map(({ vaga }) => vaga.id))
    const comEfeito = misturas.flatMap(({ mecanica }, i) => ((mecanica?.efeitos.length ?? 0) > 0 ? [`f${i}`] : []))
    expect(comEfeito.length).toBeGreaterThan(60)
    expect([...usados].sort()).toEqual(comEfeito.sort())
  })
})
