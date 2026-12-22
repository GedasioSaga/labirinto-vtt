import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { criarParDeCanais, type Canal } from '../net/visaoDeTeste/canal'
import { iniciarMesaDaBatalha, useMesaDaBatalha } from './controleDaJanela'
import { JanelaDaBatalha } from './JanelaDaBatalha'

/**
 * A janela da batalha minimizada: o Edge acorda o relógio de 2 s dela uma vez por minuto (medido em 22/12/2026).
 * A principal não pode tomar isso por janela morta; a janela à vista que se cala continua caindo em segundos.
 */

const lados: Canal[] = []
vi.mock('../net/visaoDeTeste/canal', async (original) => ({
  ...(await original<typeof import('../net/visaoDeTeste/canal')>()),
  abrirCanalDoNavegador: () => lados.shift(),
}))
vi.mock('./MesaDaBatalha', () => ({ MesaDaBatalha: () => null }))

const SESSAO = 'sessao-de-teste'
const SEGUNDO = 1000
const MINUTO = 60 * SEGUNDO

/** O relógio da janela fica na mão do teste: é nele que o motor pisa no freio. */
const relogioDaJanela: Array<() => void> = []

async function passar(ms: number, passoDaJanela: number): Promise<void> {
  for (let t = SEGUNDO; t <= ms; t += SEGUNDO) {
    await vi.advanceTimersByTimeAsync(SEGUNDO)
    if (t % passoDaJanela === 0) await act(async () => relogioDaJanela.forEach((bater) => bater()))
  }
}

async function mostrar(estado: 'visible' | 'hidden'): Promise<void> {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(estado)
  await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
}

let raiz: Root
let desligar: () => void
const avisos: string[] = []

beforeEach(() => {
  vi.useFakeTimers()
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  window.sessionStorage.setItem('lb-batalha:sessao-da-janela', SESSAO)
  lados.push(...criarParDeCanais())
  avisos.length = 0
  relogioDaJanela.length = 0
})

afterEach(() => {
  act(() => raiz.unmount())
  desligar()
  vi.restoreAllMocks()
  vi.useRealTimers()
  window.sessionStorage.clear()
  window.localStorage.clear()
})

it('minimizada por 10 minutos, a batalha segue na janela; à vista e calada, volta para o app', async () => {
  desligar = iniciarMesaDaBatalha((texto) => avisos.push(texto))
  raiz = createRoot(document.createElement('div'))
  const agendar = vi.spyOn(globalThis, 'setInterval').mockImplementation((bater) => {
    relogioDaJanela.push(bater as () => void)
    return 0 as unknown as ReturnType<typeof setInterval>
  })
  await act(async () => raiz.render(createElement(JanelaDaBatalha, { sessao: SESSAO })))
  agendar.mockRestore()
  expect(relogioDaJanela).toHaveLength(1)
  await passar(20 * SEGUNDO, 2 * SEGUNDO)
  expect(useMesaDaBatalha.getState().modo).toBe('janela')

  await mostrar('hidden')
  await passar(10 * MINUTO, MINUTO)
  expect(avisos).toEqual([])
  expect(useMesaDaBatalha.getState().modo).toBe('janela')

  await mostrar('visible')
  await passar(10 * SEGUNDO, MINUTO)
  expect(avisos).toHaveLength(1)
  expect(avisos[0]).toContain('parou de responder')
  expect(useMesaDaBatalha.getState().modo).toBe('minimalista')
})
