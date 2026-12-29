/**
 * AS OUTRAS CENAS NA TELA DO EDITOR (B32, 29/12/2026): o tique que mexe uma cena de fundo não pode refazer o editor num bloco; o que o
 * mestre faz tem de aparecer no mesmo quadro.
 */
import { act } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import type { Adventure } from '../lib/adventure'

vi.mock('@tauri-apps/plugin-fs', () => ({ exists: vi.fn(async () => false), readDir: vi.fn(async () => []), readTextFile: vi.fn(async () => '') }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined), isTauri: () => false, convertFileSrc: (caminho: string) => caminho }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (p: string) => p) }))

const { useAdventureStore } = await import('../stores/adventureStore')
const { emFundo } = await import('../stores/mudancaDeFundo')
const { createEmptyMap } = await import('../lib/mapFactory')
const { useCacheDaTela } = await import('./useCacheDaTela')

/** O nome do Porão, como a tela o lê, e o que uma mudança nele faz. */
function Porao() {
  const slot = useCacheDaTela().s_porao
  return <p>{slot?.status === 'ok' ? slot.map.name : 'sem a cena'}</p>
}
const chamar = (name: string) => useAdventureStore.getState().applyPlayerChangeToBackgroundScene('s_porao', (map) => ({ ...map, name }))

function abrir(): void {
  const cenas = [{ id: 's_patio', name: 'Pátio', file: 'patio.json' }, { id: 's_porao', name: 'Porão', file: 'porao.json' }]
  const adventure: Adventure = { version: 1, id: 'adv', name: 'Castelo', startSceneId: 's_patio', scenes: cenas }
  const patio = createEmptyMap('patio', 'Pátio', 10, 10, 50)
  void useAdventureStore.getState().open({ path: 'C:/mapas/c/patio.json', map: patio, adventure, adventureDir: 'C:/mapas/c', activeSceneId: 's_patio', scenes: [{ entry: cenas[0], status: 'ok', map: patio }, { entry: cenas[1], status: 'ok', map: createEmptyMap('porao', 'antes', 10, 10, 50) }], changedSceneIds: [], adventureChanged: false, legacySources: [] })
}

afterEach(() => {
  useAdventureStore.getState().reset()
  vi.unstubAllGlobals()
})

it('a mudança de fundo entra como transição, repartida entre os quadros; a do mestre entra na hora, com tudo o que veio antes', async () => {
  abrir()
  const caixa = document.createElement('div')
  const raiz = createRoot(caixa)
  flushSync(() => raiz.render(<Porao />))
  expect(caixa.textContent).toBe('antes')
  // Os efeitos (a assinatura do que é de fundo) já rodaram: o flushSync os leva junto.

  flushSync(() => emFundo(() => chamar('andou')))
  expect(caixa.textContent).toBe('antes')
  await vi.waitFor(() => expect(caixa.textContent).toBe('andou'))

  flushSync(() => emFundo(() => chamar('andou mais')))
  flushSync(() => chamar('o mestre mudou'))
  expect(caixa.textContent).toBe('o mestre mudou')

  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  act(() => raiz.unmount())
})
