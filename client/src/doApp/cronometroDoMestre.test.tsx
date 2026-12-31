/**
 * O VIGIA DO CRONÔMETRO e a volta no tempo (conselho, volta 1): o relógio andando
 * sozinho não grava a mesa. Se gravasse, a aventura ficaria "por salvar" e a vigia
 * da mesa (`vigiaDaMesa.ts`) cancelaria o "Voltar no tempo" a cada 10 s.
 */
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { comportaFechada } from '../lib/agua/comporta'
import { createEmptyMap } from '../lib/mapFactory'
import type { AutomacaoDoAcionavel, Prop } from '../types/map'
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
const { useMapStore } = await import('../stores/mapStore')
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

it('no zero, o que ele manda acionar roda na cena aberta: a alavanca fecha a comporta', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(1_000)
  const automacao: AutomacaoDoAcionavel = { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos: [{ ligado: true, alvo: 'comporta', tipo: 'comporta', valor: 'fechar' }] }
  const comporta: Prop = { id: 'comporta', src: '', x: 550, y: 300, width: 100, height: 50, linkedMapPath: null, mobilia: 'comporta', mobiliaVersao: 'aberta' }
  const alavanca: Prop = { id: 'alavanca', src: '', x: 300, y: 300, width: 50, height: 50, linkedMapPath: null, mobilia: 'alavancaDeParede', automacao }
  useAdventureStore.setState({ activeSceneId: 'vila' })
  useMapStore.getState().loadMap({ ...createEmptyMap('m', 'M', 20, 12, 50), props: [comporta, alavanca] })
  const fechada = (): boolean => comportaFechada(useMapStore.getState().map.props.find((p) => p.id === 'comporta') ?? {})
  const loja = useCronometroStore.getState()
  const id = loja.criar({ rotulo: 'Maré', totalMs: 2_000, cena: 'vila', aoZerar: [{ tipo: 'acionar', ligada: true, acionavel: { tipo: 'objeto', id: 'alavanca' } }] }, Date.now()) ?? ''
  loja.comecar(id, Date.now())
  montar(<VigiaDoCronometro hostBridgeRef={{ current: null }} pausarCena={() => undefined} fichasDosJogadores={() => new Set()} />)
  expect(fechada(), 'antes do zero ela está aberta').toBe(false)

  await act(async () => {
    await vi.advanceTimersByTimeAsync(2_100)
  })
  expect(fechada(), 'no zero a alavanca é acionada').toBe(true)
  useAdventureStore.setState({ activeSceneId: null })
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
