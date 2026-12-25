import { describe, expect, it } from 'vitest'
import { lerMecanica } from '../../lib/batalha/mecanica/modelo'
import type { CarriedItem } from '../../types/map'
import { ITENS_DE_FABRICA } from './itens'
import { frascoDoPreparo, mochilaDepoisDoPreparo, purezaDe, qualidadeDe, receitaDe } from './preparo'

/**
 * ALQUIMIA, a tabela e o preparo (docs/design/alquimia/ENCAIXE.md, teste 1). Os números são os do dono, escritos à mão:
 * a Flor Vitalis com água cura 150, a Raiz Purifica com o Lírio Amarelo tira o Envenenado, e nada mais combina por enquanto.
 */

/** As peças que o frasco leva na vaga, lidas pelo mesmo leitor que a batalha usa. */
function mecanicaDoFrasco(ids: readonly string[], qualidade: 'boa' | 'fraca') {
  const receita = receitaDe(ids)
  if (receita === null) throw new Error('a receita sumiu da tabela')
  const lida = lerMecanica(frascoDoPreparo(receita, qualidade, null).efeito?.mecanica)
  if (lida.tipo !== 'pecas') throw new Error(`a batalha não lê o frasco: ${JSON.stringify(lida)}`)
  return lida.mecanica
}

describe('alquimia: a tabela do dono e o que sai no frasco', () => {
  it('Flor Vitalis com água cura 150 de vida, e a fraca cura a metade', () => {
    expect(mecanicaDoFrasco(['agua', 'vitalis'], 'boa')).toMatchObject({ acao: 'simples', efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { fixo: 150 } }] })
    expect(mecanicaDoFrasco(['vitalis', 'agua'], 'fraca')).toMatchObject({ acao: 'simples', efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { fixo: 75 } }] })
  })

  it('Raiz Purifica com Lírio Amarelo tira só o Envenenado, e a fraca tira gastando a Ação Completa', () => {
    expect(mecanicaDoFrasco(['purifica', 'amarelo'], 'boa')).toMatchObject({ acao: 'simples', efeitos: [{ tipo: 'tirarSelos', quais: { nomes: ['Envenenado'] } }] })
    expect(mecanicaDoFrasco(['amarelo', 'purifica'], 'fraca')).toMatchObject({ acao: 'completa', efeitos: [{ tipo: 'tirarSelos', quais: { nomes: ['Envenenado'] } }] })
  })

  it('o que não está na tabela não vira nada, e a mochila só muda com a receita inteira', () => {
    expect(receitaDe(['vitalis', 'amarelo'])).toBeNull()
    expect(receitaDe(['vitalis'])).toBeNull()

    const planta = (id: string, itemId: string, quantidade: number): CarriedItem => ({ id, nome: itemId, itemId, empilhavel: true, quantidade })
    const mochila = [planta('v1', 'alq_raiz_purifica', 3), planta('v2', 'alq_lirio_amarelo', 1)]
    const antidoto = receitaDe(['purifica', 'amarelo'])
    if (antidoto === null) throw new Error('o Antídoto sumiu da tabela')
    const depois = mochilaDepoisDoPreparo(mochila, antidoto, 'boa', null, 'nova')
    expect(depois?.mochila.map((vaga) => [vaga.itemId, vaga.quantidade ?? 1])).toEqual([['alq_raiz_purifica', 2], ['alq_antidoto', 1]])
    // Sem o Lírio, nada feito: a mochila não perde a Raiz.
    expect(mochilaDepoisDoPreparo(mochila.slice(0, 1), antidoto, 'boa', null, 'nova')).toBeNull()
    // Dezesseis ingredientes e duas poções de fábrica, cada um com o id fixo dele: é por ele que o mestre confere a posse.
    expect(new Set(ITENS_DE_FABRICA.map((item) => item.id)).size).toBe(18)
  })

  it('a pureza do frasco: metade é a média das etapas, metade é a pior', () => {
    expect(purezaDe([1, 0.5])).toBeCloseTo(0.625)
    expect([0.95, 0.8, 0.5, 0.2].map((pureza) => qualidadeDe(pureza).id)).toEqual(['obra', 'boa', 'fraca', 'borra'])
  })
})
