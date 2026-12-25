/**
 * A VISTA QUE O MESTRE ESCOLHEU FICA: a Lista da enciclopédia não volta aos
 * Retratos quando ele sai da tela e entra de novo. Dados inventados.
 *
 * @vitest-environment jsdom
 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { verbeteNovo } from '../lib/preparo/enciclopedia'
import { VerbetesEmPastas } from './enciclopedia/pastas/VerbetesEmPastas'
import { usePreludio } from './estado/preludio'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)

it('a Lista escolhida continua Lista na volta', () => {
  const verbete = { ...verbeteNovo('personagem', 'p1', { campanhas: [], ordem: 1 }), titulo: 'Fulano Inventado' }
  usePreludio.setState({ verbetes: new Map([['p1', verbete]]) })
  const caixa = document.body.appendChild(document.createElement('div'))
  const abrir = () => {
    const raiz = createRoot(caixa)
    act(() => raiz.render(<VerbetesEmPastas tipo="personagem" />))
    return raiz
  }
  const botao = () => [...caixa.querySelectorAll<HTMLButtonElement>('button')].find((um) => (um.getAttribute('aria-label') ?? um.textContent) === 'Lista')
  const primeira = abrir()
  expect(botao()?.getAttribute('aria-pressed')).toBe('false')
  act(() => botao()?.click())
  expect(botao()?.getAttribute('aria-pressed')).toBe('true')
  act(() => primeira.unmount())
  const segunda = abrir()
  expect(botao()?.getAttribute('aria-pressed')).toBe('true')
  act(() => segunda.unmount())
})
