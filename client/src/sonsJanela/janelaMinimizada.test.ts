import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { criarParDeCanais } from '../net/visaoDeTeste/canal'
import type { FiosDosSons } from './controleDaJanela'

/**
 * A janela dos sons minimizada: o Edge acorda o relógio de 2 s dela uma vez por minuto (medido em 22/12/2026).
 * A principal não pode tomar isso por janela morta, nem quando é ela que recarrega com a janela minimizada.
 * E a janela que FECHA também passa por escondida e ainda pode bater o relógio mais uma vez, depois do `adeus` (medido
 * no WebView2 e no Chromium): esses `ping` não podem trazê-la de volta.
 */

const SESSAO = 'sessao-de-teste'
const SEGUNDO = 1000
const MINUTO = 60 * SEGUNDO
/** A primeira importação da página Sons, a frio, passa dos 5 s do `it`. */
const PRAZO_MS = 60_000
const SEM_SOM = { motor: { assinar: () => () => undefined }, ponte: {} } as unknown as FiosDosSons

/** O relógio da janela fica na mão do teste: é nele que o motor pisa no freio. */
const relogioDaJanela: Array<() => void> = []

async function passar(ms: number, passoDaJanela: number): Promise<void> {
  for (let t = SEGUNDO; t <= ms; t += SEGUNDO) {
    await vi.advanceTimersByTimeAsync(SEGUNDO)
    if (t % passoDaJanela === 0) relogioDaJanela.forEach((bater) => bater())
  }
}

function mostrar(estado: 'visible' | 'hidden'): void {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(estado)
  document.dispatchEvent(new Event('visibilitychange'))
}

const desligar: Array<() => void> = []
const avisos: string[] = []

beforeEach(() => {
  vi.useFakeTimers()
  window.sessionStorage.setItem('lb-sons:sessao-da-janela', SESSAO)
  relogioDaJanela.length = 0
  avisos.length = 0
})

afterEach(() => {
  desligar.splice(0).forEach((parar) => parar())
  vi.restoreAllMocks()
  vi.useRealTimers()
  window.sessionStorage.clear()
  window.localStorage.clear()
})

async function abrirAJanela() {
  // Duas janelas, duas cópias das lojas: sem isso o espelho que a janela aplica mudaria a loja do app, que o mandaria de novo, sem fim.
  const { ligarSonsEmJanela, trazerSonsParaOApp, useSonsEmJanela } = await import('./controleDaJanela')
  vi.resetModules()
  const { criarFioDosSons } = await import('./fioDaJanela')
  const [doApp, daJanela] = criarParDeCanais()
  // O canal é o mesmo antes e depois do F5 da principal: `fechar` não pode derrubar o par em memória.
  const ligarApp = () => ligarSonsEmJanela(SEM_SOM, (texto) => avisos.push(texto), () => ({ ...doApp, fechar: () => undefined }))
  const desligarApp = ligarApp()
  const agendar = vi.spyOn(globalThis, 'setInterval').mockImplementation((bater) => {
    relogioDaJanela.push(bater as () => void)
    return 0 as unknown as ReturnType<typeof setInterval>
  })
  desligar.push(criarFioDosSons(SESSAO, () => daJanela).ligar())
  agendar.mockRestore()
  expect(relogioDaJanela).toHaveLength(1)
  await passar(20 * SEGUNDO, 2 * SEGUNDO)
  expect(useSonsEmJanela.getState().emJanela).toBe(true)
  return { ligarApp, desligarApp, trazerSonsParaOApp, useSonsEmJanela }
}

it('minimizada por 10 minutos, com a principal recarregando no meio, os sons seguem na janela; à vista e calada, voltam ao livro', async () => {
  const { ligarApp, desligarApp, useSonsEmJanela } = await abrirAJanela()

  mostrar('hidden')
  await passar(5 * MINUTO, MINUTO)
  expect(avisos).toEqual([])
  desligarApp()
  desligar.push(ligarApp())
  await passar(5 * MINUTO, MINUTO)
  expect(avisos).toEqual([])
  expect(useSonsEmJanela.getState().emJanela).toBe(true)

  mostrar('visible')
  await passar(10 * SEGUNDO, MINUTO)
  expect(avisos).toEqual(['A janela dos sons parou de responder: os sons voltaram para o livro.'])
  expect(useSonsEmJanela.getState().emJanela).toBe(false)
}, PRAZO_MS)

it.each([
  { como: 'pelo X, com o adeus antes de ficar escondida', passos: ['adeus', 'esconder', 'ultimaBatida'], quantosAvisos: 1 },
  { como: 'pelo X, com o adeus depois de ficar escondida', passos: ['esconder', 'adeus', 'ultimaBatida'], quantosAvisos: 1 },
  { como: 'por "Trazer de volta"', passos: ['trazer', 'esconder', 'adeus', 'ultimaBatida'], quantosAvisos: 0 },
])('fechada $como, a janela que morre não volta', async ({ passos, quantosAvisos }) => {
  const { desligarApp, trazerSonsParaOApp, useSonsEmJanela } = await abrirAJanela()
  desligar.push(desligarApp)
  vi.spyOn(window, 'close').mockImplementation(() => undefined)
  const emJanela: boolean[] = []
  desligar.push(useSonsEmJanela.subscribe((estado) => emJanela.push(estado.emJanela)))
  for (const passo of passos) {
    if (passo === 'trazer') await trazerSonsParaOApp()
    else if (passo === 'esconder') mostrar('hidden')
    else if (passo === 'ultimaBatida') relogioDaJanela.splice(0).forEach((bater) => bater())
    else window.dispatchEvent(new Event('pagehide'))
    await vi.advanceTimersByTimeAsync(0)
  }
  await passar(4 * MINUTO, MINUTO)
  expect(emJanela).toEqual([false])
  // Lembrada, o app reabriria sozinho uma janela que o mestre fechou.
  expect(window.localStorage.getItem('lb-sons:em-janela')).toBeNull()
  expect(avisos).toHaveLength(quantosAvisos)
}, PRAZO_MS)
