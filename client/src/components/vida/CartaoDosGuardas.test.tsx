/**
 * O CARTÃO DOS GUARDAS (29/12/2026): depois de "Deixar escapar" ele dizia só "Guardas", sem nada embaixo, enquanto a cena não se acalmava; e
 * o guarda de uma cena de fundo que via alguém não avisava mais ninguém.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Adventure } from '../../lib/adventure'
import type { FaseDoGuarda } from '../../lib/vida/guarda'
import type { FichaComVida } from '../../lib/vida/fichas'
import { CENA_CALMA } from '../../regras/vida/alarme'
import type { MapData, Token } from '../../types/map'

vi.mock('@tauri-apps/plugin-fs', () => ({ exists: vi.fn(async () => false), readDir: vi.fn(async () => []), readTextFile: vi.fn(async () => '') }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined), isTauri: () => false, convertFileSrc: (caminho: string) => caminho }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (p: string) => p) }))

const { CartaoDosGuardas } = await import('./CartaoDosGuardas')
const { useAdventureStore } = await import('../../stores/adventureStore')
const { useMapStore } = await import('../../stores/mapStore')
const { useVidaStore } = await import('../../stores/vidaStore')
const { createEmptyMap } = await import('../../lib/mapFactory')

const G = 50
const guarda = (id: string, name: string, x: number): Token => ({ id, characterId: null, name, x, y: 125, size: 1, image: null, npc: true, vida: { jeito: 'guarda' } })
const jogadora = (id: string, name: string): Token => ({ id, characterId: null, name, x: 275, y: 125, size: 1, image: null })
const cena = (id: string, name: string, tokens: Token[]): MapData => ({ ...createEmptyMap(id, name, 12, 10, G), tokens, vidaDaCena: { furtividade: { ligada: true } } })
const naFase = (fase: FaseDoGuarda, alvo: string): FichaComVida => ({ sala: null, alvo: null, esperaAte: 0, guarda: { fase, desde: 0, alvo, foco: { x: 275, y: 125 } } })

const irLa = vi.fn(() => true)
const daLoja = useAdventureStore.getState().goToPointNoPiso
let raiz: Root
let caixa: HTMLDivElement

/** O Pátio aberto, com o Tomé e a Cris; o Porão de fundo, com o Bruno, o Davi, a Ana e a Eva. */
function abrir(): void {
  const patio = cena('patio', 'Pátio', [guarda('tome', 'Tomé', 125), jogadora('cris', 'Cris')])
  const porao = cena('porao', 'Porão', [guarda('bruno', 'Bruno', 75), guarda('davi', 'Davi', 325), jogadora('ana', 'Ana'), jogadora('eva', 'Eva')])
  const cenas = [{ id: 's_patio', name: 'Pátio', file: 'patio.json' }, { id: 's_porao', name: 'Porão', file: 'porao.json' }]
  const adventure: Adventure = { version: 1, id: 'adv', name: 'Castelo', startSceneId: 's_patio', scenes: cenas }
  void useAdventureStore.getState().open({ path: 'C:/mapas/c/patio.json', map: patio, adventure, adventureDir: 'C:/mapas/c', activeSceneId: 's_patio', scenes: [{ entry: cenas[0], status: 'ok', map: patio }, { entry: cenas[1], status: 'ok', map: porao }], changedSceneIds: [], adventureChanged: false, legacySources: [] })
}

const texto = () => caixa.textContent ?? ''
const botoes = () => [...caixa.querySelectorAll('button')].map((b) => b.textContent)
const clicar = (nome: string) =>
  act(() => {
    const botao = [...caixa.querySelectorAll('button')].find((b) => b.textContent === nome)
    if (botao === undefined) throw new Error(`sem o botão ${nome}: ${botoes().join(', ')}`)
    botao.click()
  })

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  irLa.mockClear()
  caixa = document.createElement('div')
  document.body.appendChild(caixa)
  raiz = createRoot(caixa)
  act(() => {
    useAdventureStore.getState().reset()
    useVidaStore.getState().reset()
    abrir()
    useAdventureStore.setState({ goToPointNoPiso: irLa })
  })
  act(() => raiz.render(<CartaoDosGuardas />))
})

afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
  useVidaStore.getState().reset()
  useAdventureStore.setState({ goToPointNoPiso: daLoja })
  useAdventureStore.getState().reset()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('depois de "Deixar escapar", o cartão diz por que continua ali, e some quando a cena se acalma', () => {
  act(() => useVidaStore.setState({ fichas: new Map([['tome', naFase('alcancou', 'cris')]]), alarmes: new Map([['s_patio', { ...CENA_CALMA, nivel: 'cacada', nivelAte: Number.POSITIVE_INFINITY }]]) }))
  expect(texto()).toContain('Tomé alcançou Cris')
  expect(texto()).not.toContain('Ninguém sendo seguido')

  clicar('Deixar escapar')
  expect(texto()).toContain('Ninguém sendo seguido. A caçada continua.')
  expect(caixa.querySelectorAll('ul')).toHaveLength(0)
  expect(botoes()).toEqual(['Acalmar também'])

  act(() => useVidaStore.setState({ alarmes: new Map([['s_patio', { ...CENA_CALMA, nivel: 'atento', nivelAte: Number.POSITIVE_INFINITY }]]) }))
  expect(texto()).toContain('Ninguém sendo seguido. Os guardas ainda estão atentos.')

  clicar('Acalmar também')
  expect(texto()).toBe('')
})

it('o guarda de uma cena de fundo avisa com o nome dela, o "Ir até" leva onde ele está agora, e "Todos esquecem" só vale para a cena aberta', () => {
  act(() => useVidaStore.setState({ fichas: new Map([['bruno', naFase('volta', 'ana')], ['davi', naFase('prendeu', 'eva')]]), vistos: [{ guarda: 'bruno', ficha: 'ana', ate: Number.POSITIVE_INFINITY }] }))
  expect(texto()).toContain('Em outras cenas')
  expect(texto()).toContain('Bruno viu Ana em Porão')
  expect(texto()).toContain('Davi prendeu Eva em Porão')
  // De longe só se vai até lá: o que se decide sobre o guarda se decide na cena dele.
  expect(botoes()).toEqual(['Ir até', 'Ir até'])

  act(() => useAdventureStore.getState().applyPlayerChangeToBackgroundScene('s_porao', (map) => ({ ...map, tokens: map.tokens.map((t) => (t.id === 'bruno' ? { ...t, x: 425 } : t)) })))
  clicar('Ir até')
  expect(irLa).toHaveBeenCalledExactlyOnceWith('s_porao', { x: 425, y: 125 }, 0)

  // Quem ele procura fugiu por um pino para a cena aberta: a linha segue com o nome dela, e nunca com o id.
  act(() => {
    useAdventureStore.getState().transferToken('ana', 's_porao', 's_patio', 425, 125)
    useVidaStore.setState((s) => ({ fichas: new Map([...s.fichas, ['bruno', naFase('procura', 'ana')]]) }))
  })
  expect(texto()).toContain('Bruno procura Ana em Porão')
  act(() => useMapStore.getState().applyPlayerChange((map) => ({ ...map, tokens: map.tokens.filter((t) => t.id !== 'ana') })))
  expect(texto()).toContain('Bruno procura alguém em Porão')

  act(() => useVidaStore.setState((s) => ({ fichas: new Map([...s.fichas, ['tome', naFase('corre', 'cris')]]) })))
  clicar('Todos esquecem')
  // O segundo clique só vale depois do clique duplo.
  const depois = performance.now() + 1000
  vi.spyOn(performance, 'now').mockReturnValue(depois)
  clicar('Encerrar a caçada e acalmar?')
  const { fichas } = useVidaStore.getState()
  expect(fichas.get('tome')?.guarda?.fase).toBe('volta')
  expect(fichas.get('davi')?.guarda?.fase).toBe('prendeu')
})
