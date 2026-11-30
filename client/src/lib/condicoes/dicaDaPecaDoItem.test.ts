// @vitest-environment node
/**
 * A dica da peça Condição do item (LC-3c, docs/design/laboratorio-de-mecanicas/PLANO.md, fila nº 7c (b); print
 * LC3c-01): com o "Ajustar só neste item", a dica descreve a condição ajustada (não a original), e nunca termina a frase
 * com dois pontos antes do prazo ("(vezes as pilhas).. O prazo dela"). 1 teste.
 */
import { describe, expect, it } from 'vitest'
import { catalogoDeCondicoes } from './catalogo'
import { dicaDaCondicaoDoItem } from './dicaDaPecaDoItem'
import { fraseCurta } from './frasesDaCondicao'
import type { CondicaoMontada } from './modelo'

function envenenado(): CondicaoMontada {
  const achada = catalogoDeCondicoes([]).find((condicao) => condicao.nome === 'Envenenado')
  if (achada === undefined) throw new Error('o Envenenado saiu do catálogo do app')
  return achada.montada
}

describe('a dica da peça Condição do item', () => {
  it('descreve a ajustada quando há ajuste, e tem um ponto só antes do prazo', () => {
    const original = envenenado()
    const daOriginal = fraseCurta(original)
    const semAjuste = dicaDaCondicaoDoItem(original, undefined)
    const ajustada = dicaDaCondicaoDoItem(original, { rotulo: 'Adaga do Item', pecas: [] })
    expect([daOriginal.endsWith('.'), semAjuste.includes('..'), semAjuste.includes(' O prazo dela: ')]).toEqual([true, false, true])
    expect([ajustada === semAjuste, ajustada.includes(daOriginal.slice(0, -1))]).toEqual([false, false])
  })
})
