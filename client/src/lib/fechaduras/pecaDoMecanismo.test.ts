import { describe, expect, it } from 'vitest'
import type { ItemDoCatalogo } from '../acervoDeItens'
import { fechaduraLida, fechaduraParaOJogador } from './fechadura'
import { ID_DA_PASTA_DAS_FERRAMENTAS, ID_DO_ITEM_LOCK_PICK, itemDoLockPick, lockPickNoAcervo } from './lockPick'

/**
 * OS ITENS QUE AS PORTAS PEDEM, PRONTOS NO ACERVO (pedido de 01/12/2026): o
 * Lock pick entra sozinho, com desenho, na pasta Ferramentas; a peça do
 * Mecanismo é um item do Acervo, guardado na porta pelo id (e a porta de antes,
 * só com o nome, continua lida igual).
 */
const IMAGEM = `midia:${'a'.repeat(64)}.png`

describe('o Lock pick no Acervo, sozinho', () => {
  it('entra com o desenho na pasta Ferramentas: a que já existe em cima, ou uma nova de id fixo', () => {
    const novo = lockPickNoAcervo([], [], IMAGEM)
    expect(novo?.item).toEqual({ ...itemDoLockPick(), imagem: IMAGEM, pasta: ID_DA_PASTA_DAS_FERRAMENTAS })
    expect(novo?.pastas).toEqual([{ id: ID_DA_PASTA_DAS_FERRAMENTAS, nome: 'Ferramentas' }])
    const naDoMestre = lockPickNoAcervo([], [{ id: 'p-armas', nome: 'Armas' }, { id: 'p-ferr', nome: 'ferramenta' }], IMAGEM)
    expect([naDoMestre?.item.pasta, naDoMestre?.pastas.length]).toEqual(['p-ferr', 2])
  })

  it('não duplica: o que já está lá sem imagem só ganha a imagem (o que o mestre mexeu fica); com imagem, nada a gravar', () => {
    const editado: ItemDoCatalogo = { ...itemDoLockPick(), descricao: 'A gazua do Zé.', preco: 30, pasta: 'p-bolsa' }
    expect(lockPickNoAcervo([editado], [], IMAGEM)?.item).toEqual({ ...editado, imagem: IMAGEM })
    // Pelo nome também: o "lock PICK" que o mestre criou à mão, com outro id.
    const aMao: ItemDoCatalogo = { ...itemDoLockPick(), id: 'item_meu', nome: ' lock PICK ' }
    expect(lockPickNoAcervo([aMao], [], IMAGEM)?.item.id).toBe('item_meu')
    expect(lockPickNoAcervo([{ ...itemDoLockPick(), imagem: IMAGEM }], [], IMAGEM)).toBeNull()
    expect(lockPickNoAcervo([{ ...aMao, imagem: IMAGEM }], [], IMAGEM)).toBeNull()
    expect(ID_DO_ITEM_LOCK_PICK).toBe('item_lock_pick')
  })
})

describe('a peça do Mecanismo na porta', () => {
  it('o item e a imagem da peça são lidos só junto do nome, vão ao jogador, e imagem fora da mídia da mesa cai', () => {
    const lida = fechaduraLida({ tipo: 'mecanismo', dificuldade: 'facil', peca: 'Mola de aço', pecaItemId: 'item_peca_mec-mola', pecaImagem: IMAGEM, ondeEstaAPeca: 'No baú' })
    expect(lida).toEqual({ tipo: 'mecanismo', dificuldade: 'facil', peca: 'Mola de aço', pecaItemId: 'item_peca_mec-mola', pecaImagem: IMAGEM, ondeEstaAPeca: 'No baú' })
    expect(lida === undefined ? null : fechaduraParaOJogador(lida)).toEqual({ tipo: 'mecanismo', dificuldade: 'facil', peca: 'Mola de aço', pecaItemId: 'item_peca_mec-mola', pecaImagem: IMAGEM })
    expect(fechaduraLida({ tipo: 'mecanismo', dificuldade: 'facil', pecaItemId: 'item_peca_mec-mola', pecaImagem: IMAGEM })).toEqual({ tipo: 'mecanismo', dificuldade: 'facil' })
    expect(fechaduraLida({ tipo: 'mecanismo', dificuldade: 'facil', peca: 'Mola', pecaImagem: 'https://x.test/a.png' })).toEqual({ tipo: 'mecanismo', dificuldade: 'facil', peca: 'Mola' })
  })

  it('a porta de antes da lista (só o nome) é lida igual, sem campo novo', () => {
    expect(fechaduraLida({ tipo: 'mecanismo', dificuldade: 'normal', peca: 'Engrenagem de bronze' })).toEqual({ tipo: 'mecanismo', dificuldade: 'normal', peca: 'Engrenagem de bronze' })
  })
})
