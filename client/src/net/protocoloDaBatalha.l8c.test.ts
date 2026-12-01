/**
 * L8c do laboratório de mecânicas (SAL, "quem usa escolhe"; docs/design/laboratorio-de-mecanicas/PLANO.md §6, L8): o pedido
 * do jogador leva pela LAN para quem cada salto vai. O leitor do fio aceita a lista (até `SALTOS_MAX`, sem repetir; vazia =
 * não saltar) na técnica e no Atacar; se cada salto cabe, quem confere é a store (`motivoDosSaltos`).
 */
import { describe, expect, it } from 'vitest'
import { lerPedidoDeAcao } from './protocoloDaBatalha'

/** Os saltos do pedido lido: `null` = pedido torto (recusado no fio); `undefined` = sem a escolha. */
function saltosLidos(valor: unknown): readonly string[] | null | undefined {
  const lido = lerPedidoDeAcao(valor)
  if (lido === null) return null
  return lido.tipo === 'habilidade' || lido.tipo === 'atacar' ? lido.saltos : undefined
}

describe('L8c: os saltos escolhidos pelo fio', () => {
  it('lê os saltos da técnica e do Atacar (a lista vazia também); recusa o salto repetido e os saltos a mais', () => {
    const tecnica = { tipo: 'habilidade', cartaoId: 'cartao_ricochete', armaId: null, alvos: [{ tokenId: 'tok_bastiao', dano: 40 }], surpresa: false, perfurante: false, custo: null, acao: null }
    const atacar = { tipo: 'atacar', armaId: 'arma_boomerang', alvos: [{ tokenId: 'tok_bastiao', dano: 40 }], surpresa: false, perfurante: false }
    expect([
      saltosLidos({ ...tecnica, saltos: ['tok_sombra'] }),
      saltosLidos({ ...tecnica, saltos: [] }),
      saltosLidos({ ...atacar, saltos: ['tok_sombra', 'tok_yume'] }),
      saltosLidos(tecnica),
      saltosLidos({ ...tecnica, saltos: ['tok_sombra', 'tok_sombra'] }),
      saltosLidos({ ...tecnica, saltos: ['a', 'b', 'c', 'd'] }),
    ]).toEqual([['tok_sombra'], [], ['tok_sombra', 'tok_yume'], undefined, null, null])
  })
})
