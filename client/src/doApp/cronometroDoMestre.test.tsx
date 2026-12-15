/**
 * O VIGIA DO CRONÔMETRO e a volta no tempo (conselho, volta 1): o relógio andando
 * sozinho não grava a mesa. Se gravasse, a aventura ficaria "por salvar" e a vigia
 * da mesa (`vigiaDaMesa.ts`) cancelaria o "Voltar no tempo" a cada 10 s.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
vi.mock('@tauri-apps/plugin-fs', () => ({
  writeTextFile: vi.fn(async () => undefined),
  rename: vi.fn(async () => undefined),
  mkdir: vi.fn(async () => undefined),
  exists: vi.fn(async () => false),
  readTextFile: vi.fn(async () => ''),
  readDir: vi.fn(async () => []),
  stat: vi.fn(async () => ({ mtime: null })),
  remove: vi.fn(async () => undefined),
  copyFile: vi.fn(async () => undefined),
}))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: vi.fn(async () => 'C:/appdata'),
  join: vi.fn(async (...parts: string[]) => parts.join('/')),
  dirname: vi.fn(async (path: string) => path.slice(0, path.lastIndexOf('/'))),
}))
const { hasUnsavedWork, useAdventureStore } = await import('../stores/adventureStore')
const { useCronometroStore } = await import('../stores/cronometroStore')
const { parseAdventure } = await import('../lib/adventure')
const { vigiarAMesa } = await import('./vigiaDaMesa')
const { VigiaDoCronometro } = await import('./cronometroDoMestre')

let raiz: Root | null = null

afterEach(() => {
  act(() => raiz?.unmount())
  raiz = null
  vi.useRealTimers()
})

it('voltar no tempo com cronômetro contando não se cancela e não marca por salvar', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(1_000)
  const aventura = parseAdventure(JSON.stringify({ version: 1, id: 'adv_bomba', name: 'Bomba', startSceneId: 'vila', scenes: [{ id: 'vila', name: 'Vila', file: 'map.json' }] }))
  useAdventureStore.setState({ adventure: aventura, structureDirty: false })
  const loja = useCronometroStore.getState()
  const id = loja.criar({ rotulo: 'Bomba', totalMs: 90_000, cena: 'vila' }, Date.now()) ?? ''
  loja.comecar(id, Date.now())
  // O mestre salvou com a bomba contando: daqui em diante, nada por salvar.
  useAdventureStore.setState({ structureDirty: false })
  const elemento = document.createElement('div')
  raiz = createRoot(elemento)
  act(() => raiz?.render(<VigiaDoCronometro hostBridgeRef={{ current: null }} pausarCena={() => undefined} fichasDosJogadores={() => new Set()} />))

  const mudouAMesa = vigiarAMesa({ salaAberta: async () => false, preludioDeve: async () => false })
  await act(async () => {
    await vi.advanceTimersByTimeAsync(30_000)
  })

  expect(useCronometroStore.getState().lista[0]?.rodandoDesde, 'continua contando').not.toBeNull()
  expect(hasUnsavedWork(), 'o relógio andando não deixa a aventura por salvar').toBe(false)
  expect(await mudouAMesa(), 'a volta no tempo não se cancela').toBe(false)
})
