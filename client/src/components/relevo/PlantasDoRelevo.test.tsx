/** A CHAVE DAS ÁRVORES no cartão do Relevo: à vista nos quatro modos que erguem o chão, ligada à régua, e guardada para o próximo relevo. */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { porMontanha } from '../../regras/relevo/gestos'
import { alturasDoAndar, cenaDoRelevo, comOGestoNoRelevo } from '../../regras/relevo/noMapa'
import { useFerramentaDoRelevo, type ModoDoRelevo } from '../../stores/ferramentaDoRelevo'
import { useMapStore } from '../../stores/mapStore'
import { usePlantasDoRelevo } from '../../stores/plantasDoRelevo'
import { FichaDoRelevo } from './FichaDoRelevo'

let raiz: Root
let palco: HTMLDivElement

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  localStorage.clear()
  usePlantasDoRelevo.setState({ escolhidas: {}, arvoresDeAntes: 0.5 })
  useMapStore.getState().loadMap(createEmptyMap('m', 'M', 60, 60, 50))
  palco = document.createElement('div')
  document.body.appendChild(palco)
  raiz = createRoot(palco)
  act(() => raiz.render(<FichaDoRelevo />))
})

afterEach(() => {
  act(() => raiz.unmount())
  palco.remove()
  localStorage.clear()
})

const noModo = (modo: ModoDoRelevo): void => act(() => useFerramentaDoRelevo.getState().setModo(modo))
/** Só o que está à vista: a régua mora dentro de "O relevo deste piso", fechado nestes modos. */
const chave = (): HTMLInputElement | undefined => {
  const rotulo = [...palco.querySelectorAll('label.lb-switch')].find((l) => l.textContent?.trim() === 'Árvores' && l.closest('details') === null)
  return rotulo?.querySelector('input') ?? undefined
}
const montanha = (): void => act(() => {
  useMapStore.getState().noRelevo((map, piso) => comOGestoNoRelevo(map, piso, porMontanha(cenaDoRelevo(map, piso), { x: 30, y: 30, raio: 12, altura: 6, andares: 2, irregular: 0.3, escadas: false, semente: 2 })))
})
const cara = (piso = 0) => alturasDoAndar(useMapStore.getState().map, piso)?.cara

it('desligada antes do primeiro relevo, ele já nasce sem árvores; o do outro piso também; e ligada de novo volta ao tanto que havia', () => {
  for (const modo of ['mover', 'passagem', 'material', 'agua'] as const) {
    noModo(modo)
    expect(chave(), modo).toBeUndefined()
  }
  for (const modo of ['altura', 'penhasco', 'vulcao', 'montanha'] as const) {
    noModo(modo)
    expect(chave()?.checked, modo).toBe(true)
  }
  act(() => chave()?.click())
  expect(chave()?.checked).toBe(false)
  montanha()
  expect(cara()).toMatchObject({ arvores: 0, mato: 0.5 })
  expect(cara()?.pedras).toBeUndefined()
  expect([...palco.querySelectorAll('input[type="range"]')].map((r) => r.id)).toEqual(expect.arrayContaining(['lb-relevo-arvores', 'lb-relevo-mato', 'lb-relevo-pedras']))

  // Sai com um Ctrl+Z só: a escolha entra junto com a montanha, no mesmo passo.
  act(() => useMapStore.getState().undo())
  expect(cara()).toBeUndefined()

  act(() => useMapStore.setState({ pisoAtivo: 1 }))
  montanha()
  expect(cara(1)?.arvores).toBe(0)
  act(() => chave()?.click())
  expect(cara(1)?.arvores).toBe(0.5)
})
