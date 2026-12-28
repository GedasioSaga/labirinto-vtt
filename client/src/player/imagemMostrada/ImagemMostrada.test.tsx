/**
 * A IMAGEM QUE O MESTRE MOSTROU, na página de quem joga: a mensagem entra pela conexão de verdade e a imagem abre grande. Quem
 * escrevia continua escrevendo, quem lia um cartão continua lendo, e o que o mestre apaga some. Dados inventados.
 */
import { act, useSyncExternalStore } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { createPlayerConnection, type PlayerConnection, type SocketLike } from '../playerConnection'
import { ImagemMostrada } from './ImagemMostrada'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

class FakeSocket implements SocketLike {
  readyState = 1
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  send(): void {}
  close(): void {}
  receive(message: unknown): void {
    act(() => this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(message) })))
  }
}

const fechouORevelado = vi.fn()

function Pagina({ connection, comJogo, cartao }: { connection: PlayerConnection; comJogo: boolean; cartao: boolean }) {
  const { imagensMostradas } = useSyncExternalStore(connection.subscribe, connection.getState)
  return (
    <>
      <textarea aria-label="Mensagem" />
      {cartao && <div role="dialog" aria-label="Carta inventada" />}
      <ImagemMostrada mostradas={imagensMostradas} comJogo={comJogo} antesDeVer={fechouORevelado} acoes={connection} />
    </>
  )
}

let raiz: Root
const refDa = (letra: string) => `midia:${letra.repeat(64)}.png`
const imagem = (letra: string) => ({ grande: refDa(letra), mini: refDa('f'), largura: 800, altura: 600, semLegenda: true })
const chat = (id: string, letra: string, abrir: true | undefined) => ({ type: 'chat.msg', channel: 'global', msg: { id, from: 'Mestre', fromMaster: true, text: '(mandou uma imagem)', at: 1, mentions: [], imagem: imagem(letra) }, abrir })
const sussurro = (id: string, letra: string) => ({ type: 'sussurro.msg', msg: { id, de: 'Mestre', deMestre: true, para: 'Ana', text: '(mandou uma imagem)', at: 1, imagem: imagem(letra) }, abrir: true })

/** A letra da imagem que está grande na tela; `null` = nenhuma. */
const naTela = () => /\/(\w)\w+\.png/.exec(document.querySelector('.ic-visor__foto')?.getAttribute('src') ?? '')?.[1] ?? null
const aviso = () => document.querySelector('.im-aviso, .pp-notice--por-cima')?.textContent ?? null
const campo = () => {
  const achado = document.querySelector('textarea')
  if (achado === null) throw new Error('sem o campo')
  return achado
}
const clicar = (seletor: string) => act(() => document.querySelector<HTMLElement>(seletor)?.click())
/** A tecla sai de onde está o foco; volta `true` se chegou lá, e não parou na imagem. */
function tecla(key: string): boolean {
  let chegou = false
  const ouvir = () => (chegou = true)
  const foco = document.activeElement
  foco?.addEventListener('keydown', ouvir)
  act(() => void foco?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })))
  foco?.removeEventListener('keydown', ouvir)
  return chegou
}

function naMesa() {
  const socket = new FakeSocket()
  const connection = createPlayerConnection({ url: 'ws://host/ws', code: 'ABC123', name: 'Ana', storage: null, createSocket: () => socket })
  socket.onopen?.(new Event('open'))
  socket.receive({ type: 'welcome', playerId: 'p1', resumeToken: 'tok', name: 'Ana' })
  socket.receive({ type: 'snapshot', rev: 1, map: createEmptyMap('m1', '', 10, 10, 50), vision: [], ownTokens: [], concealed: [] })
  const container = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(container)
  const pintar = ({ comJogo = false, cartao = false }) => act(() => raiz.render(<Pagina connection={connection} comJogo={comJogo} cartao={cartao} />))
  pintar({})
  return { socket, connection, pintar }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  act(() => raiz.unmount())
  document.body.replaceChildren()
  fechouORevelado.mockClear()
  vi.useRealTimers()
})

it('abre na hora sem tirar ninguém do que escreve, fecha com Esc ou clicando fora, e fica no chat', () => {
  const { socket, connection } = naMesa()
  // A imagem comum do chat não pula na tela.
  socket.receive(chat('1', 'a', undefined))
  expect(naTela()).toBeNull()

  campo().focus()
  campo().value = 'eu acho que'
  socket.receive(chat('2', 'b', true))
  expect([naTela(), aviso()]).toEqual(['b', null])
  expect(document.activeElement).toBe(campo())
  expect(tecla('m')).toBe(true)
  expect(tecla('Escape')).toBe(false)
  expect(naTela()).toBeNull()

  // Só para ela, pelo sussurro. O clique que já vinha não a fecha; depois, fora dela fecha, e o foco volta ao campo.
  socket.receive(sussurro('3', 'c'))
  clicar('.ic-visor__palco')
  expect(naTela()).toBe('c')
  act(() => vi.advanceTimersByTime(500))
  act(() => campo().blur())
  clicar('.ic-visor__palco')
  expect(naTela()).toBeNull()
  expect(document.activeElement).toBe(campo())
  expect(campo().value).toBe('eu acho que')
  expect(connection.getState().chat?.global.map(({ id }) => id)).toEqual(['1', '2'])
  expect(connection.getState().sussurros?.map(({ id }) => id)).toEqual(['3'])

  // O mestre apagou a linha: a imagem aberta fecha.
  socket.receive(chat('4', 'd', true))
  expect(naTela()).toBe('d')
  socket.receive({ type: 'chat.delete', channel: 'global', id: '4' })
  expect(naTela()).toBeNull()
})

it('com um cartão ou um jogo aberto ele continua, e vem o aviso; o prazo dele só conta com a tela livre', () => {
  const { socket, connection, pintar } = naMesa()
  pintar({ cartao: true })
  socket.receive(chat('1', 'a', true))
  expect([naTela(), aviso()]).toEqual([null, 'O mestre mostrou uma imagemVer'])
  act(() => vi.advanceTimersByTime(12_000))
  expect(aviso()).not.toBeNull()
  // Fechar o cartão não faz a imagem pular: quem abre é o "Ver".
  pintar({})
  expect(naTela()).toBeNull()
  clicar('.im-aviso button')
  expect([naTela(), aviso()]).toEqual(['a', null])
  expect(fechouORevelado).toHaveBeenCalledOnce()

  // Outra chega com esta aberta: também espera, e o "Ver" troca uma pela outra.
  socket.receive(chat('2', 'b', true))
  expect([naTela(), aviso()]).toEqual(['a', 'O mestre mostrou uma imagemVer'])
  clicar('.im-aviso button')
  expect([naTela(), aviso()]).toEqual(['b', null])

  // O jogo toma a tela: a imagem vira aviso sem botão, e espera por ela depois dele.
  pintar({ comJogo: true })
  expect([naTela(), aviso()]).toEqual([null, 'O mestre mostrou uma imagem. Ela está no chat.'])
  pintar({})
  act(() => vi.advanceTimersByTime(8000))
  expect(aviso()).toBe('O mestre mostrou uma imagemVer')
  act(() => vi.advanceTimersByTime(1500))
  expect([naTela(), aviso()]).toEqual([null, null])
  expect(connection.getState().chat?.global).toHaveLength(2)
})
