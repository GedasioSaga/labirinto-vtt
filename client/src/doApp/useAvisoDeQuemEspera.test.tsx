import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useAdventureStore } from '../stores/adventureStore'
import { useLivroDaMesaStore } from '../stores/livroDaMesaStore'
import { useToastStore } from '../stores/toastStore'
import type { PlayerInfo } from '../tipos/rede'
import { useAvisoDeQuemEspera } from './useAvisoDeQuemEspera'

type Jogadora = Pick<PlayerInfo, 'status'>
const COM: Jogadora = { status: 'playing' }
const SEM: Jogadora = { status: 'waiting' }
const abrirOLivro = vi.fn()
function Mesa({ jogadores }: { jogadores: readonly Jogadora[] }) {
  useAvisoDeQuemEspera(jogadores, true, abrirOLivro)
  return null
}

let raiz: Root
const mostrar = (jogadores: readonly Jogadora[]) => act(async () => raiz.render(<Mesa jogadores={jogadores} />))
const passar = (ms: number) => act(async () => void vi.advanceTimersByTime(ms))
const avisos = () => useToastStore.getState().toasts.map((toast) => toast.text)

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers()
  useToastStore.setState({ toasts: [] })
  raiz = createRoot(document.createElement('div'))
})
afterEach(async () => {
  await act(async () => raiz.unmount())
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('mapa novo com a mesa aberta: diz quantas esperam personagem até todas terem, com o botão que leva ao Grupo; sem abertura, fica calado', async () => {
  await mostrar([SEM])
  await passar(20_000)
  expect(avisos(), 'quem entra agora já tem o aviso da entrada').toEqual([])

  await act(async () => useAdventureStore.getState().reset())
  await mostrar([SEM, SEM])
  await passar(1_000)
  expect(avisos()).toEqual(['2 esperando personagem neste mapa.'])
  await passar(60_000)

  await mostrar([COM, SEM])
  await passar(1_000)
  expect(avisos()).toEqual(['1 esperando personagem neste mapa.'])

  useLivroDaMesaStore.getState().abrirPagina('chat')
  useToastStore.getState().toasts[0]?.actions?.[0]?.run()
  expect([useLivroDaMesaStore.getState().pagina, abrirOLivro.mock.calls.length]).toEqual(['grupo', 1])

  await mostrar([COM, COM])
  expect(avisos()).toEqual([])
})
