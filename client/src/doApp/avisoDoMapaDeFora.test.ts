import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useToastStore } from '../stores/toastStore'
import { avisarMapaDeFora } from './avisoDoMapaDeFora'

vi.mock('../lib/mapFileIO', () => ({ defaultMapsDir: async () => 'C:/dados/maps' }))

beforeEach(() => void Reflect.set(globalThis, '__TAURI_INTERNALS__', {}))
afterEach(() => void Reflect.deleteProperty(globalThis, '__TAURI_INTERNALS__'))

it('o mapa de fora da pasta do programa avisa uma vez por abertura; o de dentro, nunca', async () => {
  await avisarMapaDeFora('C:/dados/maps/map_a/map.json')
  expect(useToastStore.getState().toasts).toEqual([])
  await avisarMapaDeFora('D:/outro lugar/map.json')
  await avisarMapaDeFora('D:/outro lugar/map.json')
  expect(useToastStore.getState().toasts).toMatchObject([{ kind: 'instrucao', text: expect.stringContaining('não entra nas datas de Voltar no tempo') }])
})
