// @vitest-environment node
/**
 * L4 do laboratório ("Ficou da 9b-SOS" (a), docs/design/laboratorio-de-mecanicas/PLANO.md §6): a Arena vira a frente da
 * ficha pela tela (o "Frente" do menu da carta). Antes só o mapa tinha `rotation`: na Arena a frente nunca existia e o
 * "pelas costas" ficava sempre "não sei". A frente vai para a mesa da Arena (`posicaoDoToken().direcao`), que o host lê.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { novoPersonagem, type Personagem } from '../lib/personagem'
import { ID_ONE_PIECE, SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import { CENA_DA_ARENA } from '../lib/arena/tipos'
import { mesaDaArena, useArenaStore } from './arenaStore'

function ficha(id: string, nome: string): Personagem {
  const base = novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', nome)
  return { ...base, id, recursos: { hp: 600, sp: 100, escudo: 0 }, maximos: { hp: 600, sp: 100 } }
}

const SOMBRA = ficha('p-sombra', 'Sombra')
const BASTIAO = ficha('p-bastiao', 'Bastião')

afterEach(() => {
  useArenaStore.getState().sair()
})

describe('arena: a frente da ficha pela tela', () => {
  it('virar o Bastião para baixo dá a frente "sul" na mesa; virar de novo para o mesmo lado não muda nada', () => {
    const arena = useArenaStore.getState()
    arena.abrir(ID_ONE_PIECE)
    arena.escolher(SOMBRA.id, 'a')
    arena.escolher(BASTIAO.id, 'b')
    expect(useArenaStore.getState().lutar([SOMBRA, BASTIAO])).toBe(true)
    const tokenId = useArenaStore.getState().sessao?.tokens.find((token) => token.name === 'Bastião')?.id ?? ''

    const virou = useArenaStore.getState().virarFicha(tokenId, 'sul')
    const deNovo = useArenaStore.getState().virarFicha(tokenId, 'sul')
    expect([virou, deNovo, mesaDaArena.posicaoDoToken?.(CENA_DA_ARENA, tokenId)?.direcao]).toEqual([true, false, 'sul'])
  })
})
