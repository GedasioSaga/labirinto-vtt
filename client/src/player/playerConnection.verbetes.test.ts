/**
 * O QUE VOCÊ JÁ SABE na página da jogadora: os cartões do Prelúdio entram na lista, o "Ler agora" abre com o retrato e
 * o texto inteiro, e ocultar tira o cartão, fecha o que estiver aberto e a pista que o colega mostrou.
 */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { chaveDaRevelacao, comOCartaoDeAgora, revelacaoDoLerAgora } from './cenarioNaTela'
import { createPlayerConnection, type SocketLike } from './playerConnection'

class FakeSocket implements SocketLike {
  readyState = 1
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  send(): void {}
  close(): void {}
  receive(message: unknown): void {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(message) }))
  }
}

function jogando() {
  const socket = new FakeSocket()
  const connection = createPlayerConnection({ url: 'ws://host/ws', code: 'ABC123', name: 'Ana', storage: null, createSocket: () => socket })
  socket.onopen?.(new Event('open'))
  socket.receive({ type: 'welcome', playerId: 'p1', resumeToken: 'tok', name: 'Ana' })
  socket.receive({ type: 'snapshot', rev: 1, map: createEmptyMap('m1', '', 10, 10, 50), vision: [], ownTokens: [], concealed: [] })
  return { connection, socket }
}

const FOTO = 'data:image/png;base64,AAAA'
const mensagem = (resto: object) => ({ type: 'verbetes.revelados', verbetes: [], sairam: [], fechar: [], ...resto })

it('o cartão entra, abre com o retrato, muda e sai; a mensagem torta não derruba nada', () => {
  const { connection, socket } = jogando()
  const nomes = () => connection.getState().verbetes?.map((um) => um.nome)
  socket.receive(mensagem({ zera: true }))
  socket.receive(mensagem({ verbetes: [{ id: 'v1', nome: 'Capitão', texto: 'O texto inteiro.', imagem: FOTO, partes: ['f1'] }] }))
  socket.receive(mensagem({ verbetes: [{ id: 'v2', nome: 'Cais', texto: '' }] }))
  socket.receive({ type: 'cenario.ler', pinId: 'verbete:v1', nome: 'Capitão', texto: 'O texto' })
  // A página de antes também abre este cartão, pelo que veio na própria mensagem.
  const lido = connection.getState().cenarioLido
  expect(lido).toMatchObject({ pinId: 'verbete:v1', nome: 'Capitão', texto: 'O texto' })
  expect(nomes()).toEqual(['Capitão', 'Cais'])
  expect(connection.getState().verbetes?.[0]).toEqual({ id: 'v1', nome: 'Capitão', texto: 'O texto inteiro.', imagem: FOTO })
  if (lido === undefined) throw new Error('esperava o cartão')
  expect(revelacaoDoLerAgora(lido, undefined, connection.getState().verbetes)).toMatchObject({ pinId: 'verbete:v1', descricao: 'O texto inteiro.', imagem: { src: FOTO } })

  socket.receive({ type: 'clue.shown', from: 'Bia', clue: { id: 'c1', title: 'Bilhete', text: 'x', image: null, at: 1 } })
  expect(connection.getState().shownClue).toBeDefined()
  socket.receive(mensagem({ verbetes: [{ id: 7 }] }))
  socket.receive(mensagem({ sairam: ['v1'], fechar: ['verbete:v1', 'pino-1'] }))
  socket.receive({ type: 'clues.book', clues: [] })
  expect(nomes()).toEqual(['Cais'])
  expect(connection.getState().ocultados?.pinIds).toEqual(['verbete:v1', 'pino-1'])
  expect(connection.getState().shownClue).toBeUndefined()
})

it('o cartão aberto segue a lista: o que virou segredo some da leitura, sem abrir de novo nem contar como lido', () => {
  const praca = { id: 'v1', nome: 'Praça', texto: 'O poço.\n\nO alçapão.', imagem: FOTO }
  const aberta = { ...revelacaoDoLerAgora({ pinId: 'verbete:v1', nome: '', texto: '' }, undefined, [praca]), leitura: 3 }
  expect(comOCartaoDeAgora(aberta, [praca])).toBe(aberta)
  const cortada = comOCartaoDeAgora(aberta, [{ ...praca, texto: 'O poço.' }])
  expect(cortada).toMatchObject({ descricao: 'O poço.', nome: 'Praça', leitura: 3, refeita: 1 })
  // A mesma leitura: o overlay não remonta inteiro, só o painel, e já escrito.
  expect(cortada && chaveDaRevelacao(cortada)).toBe(chaveDaRevelacao(aberta))
  // De um pino, ou de um cartão que saiu da lista: quem fecha é o aviso do mestre.
  expect(comOCartaoDeAgora({ ...aberta, pinId: 'pino-1' }, [praca])).toMatchObject({ pinId: 'pino-1', descricao: 'O poço.\n\nO alçapão.' })
  expect(comOCartaoDeAgora(aberta, [])).toBe(aberta)
})
