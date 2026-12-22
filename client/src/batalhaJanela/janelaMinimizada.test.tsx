import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { criarParDeCanais, type Canal } from '../net/visaoDeTeste/canal'
import { iniciarMesaDaBatalha, trazerMesaParaOApp, useMesaDaBatalha } from './controleDaJanela'
import { JanelaDaBatalha } from './JanelaDaBatalha'

/**
 * A janela da batalha minimizada: o Edge acorda o relógio de 2 s dela uma vez por minuto (medido em 22/12/2026).
 * A principal não pode tomar isso por janela morta; a janela à vista que se cala continua caindo em segundos.
 * E a janela que FECHA também passa por escondida e ainda pode bater o relógio mais uma vez, depois do `adeus` (medido
 * no WebView2 e no Chromium): esses `ping` não podem trazê-la de volta.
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

async function abrirAJanela(): Promise<void> {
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
}

it('minimizada por 10 minutos, a batalha segue na janela; à vista e calada, volta para o app', async () => {
  await abrirAJanela()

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

const esconder = () => mostrar('hidden')
const adeus = () => act(async () => void window.dispatchEvent(new Event('pagehide')))
const trazer = () => act(async () => trazerMesaParaOApp())
const ultimaBatida = () => act(async () => relogioDaJanela.splice(0).forEach((bater) => bater()))

it.each([
  { como: 'pelo X, com o adeus antes de ficar escondida', passos: [adeus, esconder, ultimaBatida], quantosAvisos: 1 },
  { como: 'pelo X, com o adeus depois de ficar escondida', passos: [esconder, adeus, ultimaBatida], quantosAvisos: 1 },
  { como: 'por "Trazer para o app"', passos: [trazer, esconder, adeus, ultimaBatida], quantosAvisos: 0 },
])('fechada $como, a janela que morre não volta', async ({ passos, quantosAvisos }) => {
  await abrirAJanela()
  vi.spyOn(window, 'close').mockImplementation(() => undefined)
  const modos: string[] = []
  const pararDeAnotar = useMesaDaBatalha.subscribe((estado) => modos.push(estado.modo))
  for (const passo of passos) await passo()
  await passar(4 * MINUTO, MINUTO)
  pararDeAnotar()
  expect(modos).toEqual(['minimalista'])
  expect(avisos).toHaveLength(quantosAvisos)
})
