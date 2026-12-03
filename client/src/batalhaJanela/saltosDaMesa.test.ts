/**
 * L8e do laboratório ("Ficou da L8c" (b)): a Mesa da batalha pergunta o salto que "quem usa escolhe" e o pedido leva os
 * saltos pelo fio da janela (`lerPedido`). A conta de quem cabe é a da principal (`GolpeNoEspelho.salto.vizinhos`).
 */
import { describe, expect, it } from 'vitest'
import { lerPedido } from './protocolo'
import { escolhaDoSaltoNaMesa, saltosNaMesa } from './saltosDaMesa'
import type { SaltoNoEspelho } from './tipos'

/** O Bastião é o alvo; a Yume a 2 casas dele e a Sombra a 3; da Sombra, a Yume a 4 (fora do salto de 3, sem ninguém). */
const SALTO: SaltoNoEspelho = {
  saltos: 2,
  vizinhos: {
    bastiao: [{ id: 'yume', casas: 2 }, { id: 'sombra', casas: 3 }],
    yume: [{ id: 'bastiao', casas: 2 }],
    sombra: [{ id: 'bastiao', casas: 3 }],
  },
}

describe('L8e: o salto escolhido na Mesa da batalha', () => {
  it('abre no mais perto, segue a escolha do mestre, para no "Não saltar" e em quem não tem para onde ir', () => {
    const grupos = (escolha: readonly string[]) => {
      const lidos = saltosNaMesa(SALTO, ['bastiao'], escolha)
      return lidos === null ? null : [lidos.saltos.map((salto) => [salto.de, salto.opcoes.map((opcao) => opcao.id)]), lidos.escolhidos]
    }
    expect([grupos([]), grupos(['sombra']), grupos(escolhaDoSaltoNaMesa(['yume'], 0, null)), saltosNaMesa(SALTO, ['clériga'], [])]).toEqual([
      [[['bastiao', ['yume', 'sombra']]], ['yume']],
      [[['bastiao', ['yume', 'sombra']]], ['sombra']],
      [[['bastiao', ['yume', 'sombra']]], []],
      null,
    ])
  })

  it('o pedido "agir" da mesa leva os saltos pelo fio; o repetido e os a mais são recusados', () => {
    const agir = { acao: 'agir', sceneKey: 'cena', vez: 'vez_1', golpe: 'golpe_1', alvos: ['bastiao'] }
    const saltos = (valor: unknown) => {
      const lido = lerPedido(valor)
      return lido === null ? null : lido.acao === 'agir' ? lido.saltos : 'outro'
    }
    expect([saltos({ ...agir, saltos: ['sombra'] }), saltos({ ...agir, saltos: [] }), saltos(agir), saltos({ ...agir, saltos: ['sombra', 'sombra'] }), saltos({ ...agir, saltos: ['a', 'b', 'c', 'd'] })]).toEqual([['sombra'], [], undefined, null, null])
  })
})
