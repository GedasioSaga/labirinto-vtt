import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { G, mapaComOTremEm } from '../lib/__fixtures__/tremNoTunel'
import { comPincelada } from '../regras/gas'
import { avisoDaPisada } from '../regras/pocas'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { MapData } from '../types/map'
import type { Poca } from '../types/mapa/pocas'
import { VigiaDasPocas } from './vigiaDasPocas'
import { VigiaDoGas } from './vigiaDoGas'

/** O GÁS E A POÇA DO MORRO não perguntam por quem passa por baixo, no túnel do trem; os da saída perguntam uma vez. */

const casas = (de: number, ate: number): [number, number][] => Array.from({ length: ate - de }, (_, i) => [5, 6].map((y): [number, number] => [de + i, y])).flat()
const noMorro: Poca = { id: 'no-morro', x: 33 * G, y: 6 * G, raio: 1, liquido: 'acido', efeitos: { avisaAoPisar: true } }
const naSaida: Poca = { id: 'na-saida', x: 48.5 * G, y: 6 * G, raio: 1, liquido: 'oleo', efeitos: { avisaAoPisar: true } }

let raiz: Root
beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  useToastStore.setState({ toasts: [] })
  raiz = createRoot(document.createElement('div'))
})
afterEach(() => act(() => raiz.unmount()))

describe('as vigias do chão e o túnel do trem', () => {
  it('a viagem inteira por baixo do gás e da poça só avisa o que está do lado de fora', () => {
    // Um gás só, em cima do morro e na boca da saída: ela sai já dentro dele.
    const gas = comPincelada(undefined, { casas: [...casas(27, 38), ...casas(43, 58)], modo: 'pincel', cor: '#6fa452', piso: 0 }, { casa: G, largura: 70 * G, altura: 20 * G }, () => 'gas') ?? undefined
    const extra: Partial<MapData> = { gas, pocas: [noMorro, naSaida] }
    act(() => {
      useMapStore.setState({ map: mapaComOTremEm(16, extra).map })
      raiz.render(<><VigiaDoGas /><VigiaDasPocas /></>)
    })
    const avisos = (): string[] => useToastStore.getState().toasts.map((t) => t.text)
    const ir = (de: number, ate: number): void => act(() => {
      for (let casa = de; casa <= ate; casa += 1) useMapStore.setState({ map: mapaComOTremEm(casa, extra).map })
    })
    ir(17, 46)
    expect(avisos()).toEqual([])
    ir(47, 62)
    expect(avisos().sort()).toEqual([
      'nome-ana entrou no gás.',
      avisoDaPisada('nome-ana', naSaida),
      'nome-bia entrou no gás.',
      avisoDaPisada('nome-bia', naSaida),
    ])
  })
})
