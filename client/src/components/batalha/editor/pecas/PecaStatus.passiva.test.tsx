/**
 * L4 do laboratório ("Ficou da 9b-SOS" (f), docs/design/laboratorio-de-mecanicas/PLANO.md §6): o Muda atributo na
 * passiva. Na passiva o tempo não conta (vale enquanto ela estiver ligada e o "Enquanto" valer) e o motor só lê no dono
 * e em número fixo (`mecanica/golpe.ts`, `passivaEnquanto.ts`): o editor não mostra "quanto tempo", nem "Em quem", nem
 * "fixo ou fórmula" ali. No golpe, segue tudo como antes.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { mecanicaDoModelo } from '../../../../lib/batalha/mecanica/modelos'
import { PECA_DE_PARTIDA, type PecaStatus as Peca } from '../../../../lib/batalha/mecanica/pecas'
import { SISTEMA_ONE_PIECE } from '../../../../lib/sistemaOnePiece'
import { PecaStatus } from './PecaStatus'

let raiz: Root | null = null

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

afterEach(() => {
  act(() => raiz?.unmount())
  raiz = null
  document.body.innerHTML = ''
})

/** Os rótulos dos controles da peça na tela, no golpe ou na passiva. */
function rotulosNa(uso: 'golpe' | 'passiva'): string[] {
  const peca: Peca = PECA_DE_PARTIDA.status
  const doModelo = mecanicaDoModelo('golpe', SISTEMA_ONE_PIECE)
  const mecanica = uso === 'passiva' ? { ...doModelo, uso: 'passiva' as const, pecas: [peca] } : { ...doModelo, pecas: [peca] }
  const lugar = document.createElement('div')
  document.body.appendChild(lugar)
  raiz = createRoot(lugar)
  act(() => raiz?.render(<PecaStatus peca={peca} mecanica={mecanica} aoMudar={() => undefined} aoMudarAMecanica={() => undefined} />))
  // As listas têm `aria-label`; os segmentos ("Em quem", "fixo ou fórmula"), a legenda do grupo.
  const listas = [...document.querySelectorAll('[aria-label]')].map((elemento) => elemento.getAttribute('aria-label') ?? '')
  const legendas = [...document.querySelectorAll('legend')].map((legenda) => legenda.textContent ?? '')
  return [...listas, ...legendas]
}

describe('o Muda atributo na passiva (L4, 9b-SOS (f))', () => {
  it('na passiva some o tempo, o "Em quem" e o "fixo ou fórmula"; no golpe, ficam', () => {
    const procurados = (rotulos: string[]) => [rotulos.some((r) => r.endsWith('quanto tempo')), rotulos.includes('Em quem'), rotulos.some((r) => r.endsWith('fixo ou fórmula'))]
    expect(procurados(rotulosNa('golpe'))).toEqual([true, true, true])
    act(() => raiz?.unmount())
    expect(procurados(rotulosNa('passiva'))).toEqual([false, false, false])
  })
})
