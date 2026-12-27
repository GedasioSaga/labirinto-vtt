/**
 * O LINK DE FICHA DE UM CARTÃO, na janela própria do Prelúdio: o pedido chega
 * inteiro à mesa, e o que ela não achou volta à faixa da mesa. Dados inventados.
 */
import { expect, it } from 'vitest'
import { ligarFioDoPreludio, type DepsDoFio } from './fioDaJanela'
import { lerPedidoDoPreludio, recadoDaMesa, type PedidoDoPreludio } from './protocolo'

const nada = () => undefined

it('o link de ficha vira um pedido que a mesa entende, e a recusa dela aparece; pedido torto é ignorado', () => {
  const pedidos: PedidoDoPreludio[] = []
  const avisos: (string | null)[] = []
  let ouvir: (dado: unknown) => void = nada
  const canal: DepsDoFio['canal'] = {
    enviar: (dado) => {
      const lido = lerPedidoDoPreludio(structuredClone(dado), 'sessao-de-prova')
      if (lido !== null) pedidos.push(lido)
    },
    ouvir: (ouvinte) => {
      ouvir = ouvinte
      return nada
    },
    fechar: nada,
  }
  const fio = ligarFioDoPreludio({ sessao: 'sessao-de-prova', canal, aoAbrirQuadro: nada, aoAbrirLugar: nada, aoEstado: nada, aoViva: nada, aoAviso: (aviso) => avisos.push(aviso), aoAbrirVerbete: nada, aoPondo: nada, aoNaMesa: nada, aoMudar: nada, salvarTudo: async () => null })
  const ficha = { pastaId: 'pasta_prova', personagemId: 'ficha-ana' }
  fio.irAFicha(ficha, 'Ana Ficha')
  const pedido = pedidos.at(-1)
  expect(pedido).toMatchObject({ tipo: 'ir-a-ficha', ficha, nome: 'Ana Ficha' })
  if (pedido?.tipo !== 'ir-a-ficha') throw new Error('o pedido não chegou')

  ouvir(recadoDaMesa('sessao-de-prova', { tipo: 'resposta', pedido: pedido.pedido, ok: false, motivo: 'Nenhum boneco de Ana Ficha nesta cena.' }))
  ouvir(recadoDaMesa('sessao-de-prova', { tipo: 'resposta', pedido: pedido.pedido, ok: true, motivo: null }))
  expect(avisos).toEqual(['Nenhum boneco de Ana Ficha nesta cena.', null])
  expect(lerPedidoDoPreludio({ ...pedido, ficha: null }, 'sessao-de-prova')).toBeNull()
  expect(lerPedidoDoPreludio({ ...pedido, ficha: { pastaId: '../fora', personagemId: 'x' } }, 'sessao-de-prova')).toBeNull()
  fio.desligar()
})
