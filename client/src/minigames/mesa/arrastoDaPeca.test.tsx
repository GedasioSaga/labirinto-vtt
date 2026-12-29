import { act } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { xadrez } from '../../lib/jogosDeMesa/xadrez'
import { TabuleiroXadrez } from './TabuleiroXadrez'
import { casa, montar } from './testeDaMesa'

/** Uma casa tem 50 px: o tabuleiro vai de 0 a 400 nos dois sentidos. */
const LADO = 50
const meioDa = (coluna: number, linha: number) => ({ clientX: (coluna + 0.5) * LADO, clientY: (linha + 0.5) * LADO })
const E2 = meioDa(4, 6)
const E4 = meioDa(4, 4)

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 8 * LADO, 8 * LADO))
  // O jsdom não tem captura; no navegador, quem apertou recebe o resto do gesto.
  Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', { configurable: true, value: () => undefined })
})
afterEach(() => Reflect.deleteProperty(HTMLElement.prototype, 'setPointerCapture'))

it('no xadrez, puxar o peão de e2 e soltar em e4 joga o lance uma vez só; solto fora do tabuleiro, ele volta e não joga nada', () => {
  const estado = xadrez.comecar(2, 1)
  const lances = xadrez.lancesValidos(estado, 0)
  const onLance = vi.fn<(indice: number) => void>()
  const tela = montar(<TabuleiroXadrez visao={xadrez.visaoDoLugar(estado, 0)} lances={lances} nomes={['Mestre', 'Bia']} lugar={0} onLance={onLance} />)
  /** O gesto inteiro, com o clique que o navegador manda depois de soltar. */
  const puxar = (ate: { clientX: number; clientY: number }): void => {
    const passos = [['pointerdown', E2], ['pointermove', { clientX: E2.clientX + 10, clientY: E2.clientY }], ['pointermove', ate], ['pointerup', ate], ['click', { ...ate, detail: 1 }]] as const
    for (const [tipo, onde] of passos) act(() => casa(tela, 'e2')?.dispatchEvent(new MouseEvent(tipo, { bubbles: true, button: 0, ...onde })))
  }

  puxar({ clientX: 900, clientY: E4.clientY })
  expect(onLance).not.toHaveBeenCalled()
  expect(tela.querySelectorAll('.jm-casa--alvo, .jm-casa--selecionada')).toHaveLength(0)

  puxar(E4)
  expect(onLance.mock.calls).toEqual([[lances.findIndex((l) => l.de === 'e2' && l.para === 'e4')]])
})
