/**
 * O VIGIA DO CRONÔMETRO e a volta no tempo (conselho, volta 1): o relógio andando
 * sozinho não grava a mesa. Se gravasse, a aventura ficaria "por salvar" e a vigia
 * da mesa (`vigiaDaMesa.ts`) cancelaria o "Voltar no tempo" a cada 10 s.
 */
import { act, type ReactNode } from 'react'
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
const { AtalhoDoCronometro, VigiaDoCronometro } = await import('./cronometroDoMestre')
const { PainelDoCronometro } = await import('../components/painelDaSala/Cronometro')

let raiz: Root | null = null
let elemento: HTMLDivElement | null = null

/** Monta no documento (o clique do React precisa da árvore ligada). */
function montar(arvore: ReactNode): HTMLDivElement {
  const alvo = document.createElement('div')
  document.body.append(alvo)
  elemento = alvo
  raiz = createRoot(alvo)
  act(() => raiz?.render(arvore))
  return alvo
}

afterEach(() => {
  act(() => raiz?.unmount())
  raiz = null
  elemento?.remove()
  elemento = null
  useCronometroStore.setState({ lista: [] })
  vi.useRealTimers()
})

it('no zero, o tremor com frase não manda o recado "Tudo treme!"; sem frase, manda (conselho, volta 4)', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(1_000)
  const loja = useCronometroStore.getState()
  const bomba = loja.criar({ rotulo: 'Bomba', totalMs: 2_000, cena: 'vila', aoZerar: [{ tipo: 'frase', ligada: true, texto: 'A ponte desaba!' }, { tipo: 'tremer', ligada: true }] }, Date.now()) ?? ''
  const muralha = loja.criar({ rotulo: 'Muralha', totalMs: 3_000, cena: 'vila', aoZerar: [{ tipo: 'tremer', ligada: true }] }, Date.now()) ?? ''
  loja.comecar(bomba, Date.now())
  loja.comecar(muralha, Date.now())
  const abalo = vi.fn(() => null)
  montar(<VigiaDoCronometro hostBridgeRef={{ current: { abalo } }} pausarCena={() => undefined} fichasDosJogadores={() => new Set()} />)

  await act(async () => {
    await vi.advanceTimersByTimeAsync(2_100)
  })
  expect(useCronometroStore.getState().lista.find((cronometro) => cronometro.id === bomba)?.zerado, 'a Bomba zerou').toBe(true)
  expect(abalo, 'com a frase, a tela treme junto dela: nenhum recado próprio').not.toHaveBeenCalled()

  await act(async () => {
    await vi.advanceTimersByTimeAsync(1_000)
  })
  expect(abalo, 'sem frase, o tremor é o recado de sempre').toHaveBeenCalledTimes(1)
  expect(abalo).toHaveBeenCalledWith({ sceneId: 'vila' }, { perto: 'Tudo treme!', andar: '', longe: '' }, [])
})

it('o painel diz que os jogadores só veem o resultado, e o zerado se dispensa pela pastilha (conselho, volta 4)', () => {
  const painel = montar(<PainelDoCronometro cenaAberta="vila" estados={[]} />)
  expect(painel.querySelector('legend')?.textContent).toBe('Ao zerar (jogadores só veem o resultado)')
  act(() => raiz?.unmount())

  const loja = useCronometroStore.getState()
  const bomba = loja.criar({ rotulo: 'Bomba', totalMs: 5_000, cena: 'vila' }, 1_000) ?? ''
  const gas = loja.criar({ rotulo: 'Gás', totalMs: 60_000, cena: 'vila' }, 1_000) ?? ''
  loja.comecar(gas, 1_000)
  loja.marcarZerados([bomba], 6_000)
  const atalho = montar(<AtalhoDoCronometro cenaAberta="vila" estados={[]} />)
  expect(atalho.querySelector('button[aria-label="Dispensar Gás"]'), 'o que ainda conta não se dispensa pela pastilha').toBeNull()
  const dispensar = atalho.querySelector('button[aria-label="Dispensar Bomba"]')
  if (!(dispensar instanceof HTMLButtonElement)) throw new Error('a pastilha da Bomba zerada deveria ser um botão "Dispensar Bomba"')
  act(() => dispensar.click())
  expect(useCronometroStore.getState().lista.map((cronometro) => cronometro.rotulo), 'só o Gás fica (e a placa da Bomba sai da jogadora)').toEqual(['Gás'])
  expect(atalho.textContent, 'a pílula da Bomba some do mestre').not.toContain('Bomba')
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
