/**
 * A vista do prédio mora em toda página de jogador, com ou sem vista do alto na cena. A procura do canvas do mapa é um relógio que
 * se repete: sem nada para desenhar ele não pode nem começar, e some junto com a vista.
 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import type { VistaDoPredioHostMessage } from '../../net/protocoloDaVista'
import { VistaDoPredioNaTela } from './VistaDoPredioNaTela'

const DO_ALTO: VistaDoPredioHostMessage = { type: 'vista.predio', baixo: [{ pontos: [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 50 }], fundo: 'nada', altura: 'media', alcanca: true }] }

afterEach(() => {
  vi.useRealTimers()
  document.body.replaceChildren()
})

it('só procura o mapa enquanto há o que desenhar por baixo dele', () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers()
  const mapa = document.createElement('canvas')
  mapa.id = 'mapa'
  const raiz = document.createElement('div')
  document.body.append(mapa, raiz)
  const root = createRoot(raiz)
  const com = (vista: VistaDoPredioHostMessage | undefined) => {
    act(() => root.render(<VistaDoPredioNaTela vista={vista} seletorDoMapa="#mapa" />))
    return [document.querySelectorAll('.pp-vista-predio').length, vi.getTimerCount()]
  }
  expect(com(undefined)).toEqual([0, 0])
  expect(com(DO_ALTO)).toEqual([1, 1])
  expect(com({ type: 'vista.predio' })).toEqual([0, 0])
  expect(com(DO_ALTO)).toEqual([1, 1])
  act(() => root.unmount())
  expect(vi.getTimerCount()).toBe(0)
})
