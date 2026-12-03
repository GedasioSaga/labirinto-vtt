/**
 * INVENTÁRIO ESTILO RE com itens do acervo (`player/inventario.ts`): a pilha
 * conta inteira, cada vaga do acervo é uma vaga da grade (desde a E5a,
 * 92dddb9e3: a soma do mesmo item empilhável acontece ao ENTRAR na mochila,
 * `darDoAcervoChange`, não na tela), o pego de pino de antes junta pelo nome,
 * e o item leva a imagem e o texto dele ao visor.
 */
import { describe, expect, it } from 'vitest'
import { inventorySlots, slotDescription } from './inventario'

const IMAGEM = `midia:${'9'.repeat(64)}.webp`

describe('inventorySlots com itens do acervo', () => {
  it('a pilha soma na vaga, cada vaga do acervo é uma vaga (nem homônimos nem o mesmo item juntam), o pego de pino junta pelo nome', () => {
    const slots = inventorySlots({
      mochila: [
        { id: 'a', nome: 'Anel', itemId: 'item_anel_ouro', imagem: IMAGEM, quantidade: 2, descricao: 'De ouro.' },
        { id: 'b', nome: 'Anel', itemId: 'item_anel_ferro' },
        { id: 'c', nome: 'Anel', itemId: 'item_anel_ouro' },
        { id: 'd', nome: 'Chave' },
        { id: 'e', nome: 'Chave' },
      ],
    })
    expect(slots.map((slot) => [slot.key, slot.quantidade, slot.itemIds])).toEqual([
      ['vaga:a', 2, ['a']],
      ['vaga:b', 1, ['b']],
      ['vaga:c', 1, ['c']],
      ['item:Chave', 2, ['d', 'e']],
    ])
    expect(slots[0]?.imagem).toBe(IMAGEM)
    expect(slots[3]?.imagem).toBeUndefined()
  })

  it('o texto do acervo vai ao visor; o do pino continua vindo da memória da tela', () => {
    const [anel, chave] = inventorySlots({ mochila: [{ id: 'a', nome: 'Anel', itemId: 'item_anel', descricao: 'De ouro.' }, { id: 'd', nome: 'Chave' }] })
    const memoria = new Map([['d', 'Abre o porão.']])
    expect(anel === undefined ? null : slotDescription(anel, memoria)).toBe('De ouro.')
    expect(chave === undefined ? null : slotDescription(chave, memoria)).toBe('Abre o porão.')
  })
})
