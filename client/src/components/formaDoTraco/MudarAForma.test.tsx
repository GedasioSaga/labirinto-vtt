import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { useFormaDasFerramentas } from '../../stores/formaDasFerramentas'
import { useMapStore } from '../../stores/mapStore'
import { MudarAFormaDaRegiao, MudarAFormaDaZona } from './MudarAForma'

const mexer = () => useFormaDasFerramentas.getState().mexer
const naMao = () => useMapStore.getState().activeTool

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  useFormaDasFerramentas.setState(useFormaDasFerramentas.getInitialState(), true)
  useMapStore.setState({ map: createEmptyMap('m', 'Mapa', 20, 20, 64), selection: [], activeTool: 'select' })
})

it('Somar e Tirar desligam quando a ferramenta sai da mão, e a região continua escolhida ao ligar', () => {
  const caixa = document.createElement('div')
  const raiz = createRoot(caixa)
  const escolhe = (nome: string) => act(() => [...caixa.querySelectorAll('button')].find((b) => b.textContent === nome)?.click())
  act(() => raiz.render(<MudarAFormaDaZona />))
  escolhe('Tirar')
  expect([mexer(), naMao()]).toEqual(['tirar', 'concealZone'])
  // Esc larga a ferramenta; outra na mão dá no mesmo.
  act(() => useMapStore.getState().setActiveTool('select'))
  expect(mexer()).toBe('nao')

  const praca = [{ kind: 'region', id: 'praça' }] as const
  act(() => useMapStore.getState().setSelection([...praca]))
  act(() => raiz.render(<MudarAFormaDaRegiao />))
  escolhe('Somar')
  expect([mexer(), naMao(), useMapStore.getState().selection]).toEqual(['somar', 'region', praca])
  escolhe('Não mexer')
  expect([mexer(), naMao(), useMapStore.getState().selection]).toEqual(['nao', 'select', praca])
  act(() => raiz.unmount())
})
