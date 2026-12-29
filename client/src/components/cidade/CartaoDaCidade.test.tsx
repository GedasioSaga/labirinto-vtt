/**
 * O CARTÃO DA CIDADE (P35), só pelos botões: Encher cresce o mapa sem mexer no que é do mestre, Parar deixa o que nasceu, um Ctrl+Z
 * traz tudo de volta, e a cidade que ele fez nunca sai sem ele responder. Sem worker, como no jsdom: a conta corre na própria página.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { comBairro, mapaDeCapim } from '../../regras/cidade/cidadeGrande.testkit'
import { CASAS_PARA_ENCHER, ESCOLHAS_DA_CIDADE } from '../../regras/cidade/pronta/escolhas'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import { useObraDaCidade } from '../../stores/cidade/obra'
import type { MapData } from '../../types/map'
import { CartaoDaCidade } from './CartaoDaCidade'

const G = 64
let caixa: HTMLDivElement
let raiz: Root

const agora = () => useMapStore.getState()
const botao = (nome: string): HTMLButtonElement => {
  const achado = [...caixa.querySelectorAll('button')].find((b) => b.textContent === nome)
  if (achado === undefined) throw new Error(`sem o botão ${nome}: ${caixa.textContent}`)
  return achado
}
const clicar = (nome: string): void => act(() => botao(nome).click())
const esperar = (pronto: () => boolean): Promise<void> => act(async () => { await vi.waitFor(() => expect(pronto()).toBe(true), { timeout: 60_000, interval: 5 }) })
const parada = (): boolean => useObraDaCidade.getState().obra === null

function abrir(map: MapData): void {
  act(() => {
    useMapStore.getState().loadMap(map)
    useMapStore.setState({ activeTool: 'bairro', past: [], future: [] })
    raiz.render(<CartaoDaCidade />)
  })
}

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
  useObraDaCidade.setState({ escolhas: { ...ESCOLHAS_DA_CIDADE, casas: CASAS_PARA_ENCHER.minimo }, semente: 7, obra: null, pergunta: null })
})
afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
})

it('Encher diz o tamanho antes, cresce para a direita e para baixo, Parar deixa o que nasceu e um Ctrl+Z traz o mapa de antes', async () => {
  const antes: MapData = {
    ...createEmptyMap('daqui', 'Daqui', 60, 40, G),
    walls: [{ id: 'muro', x1: 10 * G, y1: 10 * G, x2: 20 * G, y2: 10 * G, blocksLight: true, blocksMove: true, door: null }],
    tokens: [{ id: 'heroi', characterId: null, name: 'Herói', x: 30.5 * G, y: 20.5 * G, size: 1, image: null }],
  }
  abrir(antes)
  const doMestre = agora().map
  expect(caixa.textContent).toMatch(/O mapa vai de 60 × 40 para \d+ × \d+ quadrados/)
  clicar('Encher com 1.000 casas')
  expect(document.activeElement?.textContent).toBe('Parar')
  // Aperta Parar assim que a primeira casa aparece.
  const largar = useMapStore.subscribe((s) => {
    if (s.map.cidade === undefined) return
    largar()
    queueMicrotask(() => botao('Parar').click())
  })
  await esperar(parada)
  const { map, past } = agora()
  const nasceram = map.cidade?.casas.length ?? 0
  expect(nasceram).toBeGreaterThan(0)
  expect(nasceram).toBeLessThan(900)
  expect([map.width > 60, map.height > 40, map.walls[0], map.tokens, past.length]).toEqual([true, true, doMestre.walls[0], doMestre.tokens, 1])
  expect(useFerramentaDoBairro.getState().recado).toMatch(/^Parou com .+ casas em .+ bairros?\. Ctrl\+Z/)
  act(() => agora().undo())
  expect(agora().map).toEqual(doMestre)
}, 120_000)

it('a cidade do mestre: a nova nasce ao lado; sem lugar, só sai com a resposta dele; a do botão troca sem perguntar', async () => {
  const daqui = comBairro(mapaDeCapim(60), [[8, 10], [50, 9], [51, 50], [9, 51]], 3)
  abrir(daqui)
  clicar('Outra cidade pronta')
  await esperar(parada)
  const casas = agora().map.cidade?.casas ?? []
  expect(casas.slice(0, daqui.cidade?.casas.length), 'as casas do mestre ficam').toEqual(daqui.cidade?.casas)
  expect(casas.length).toBeGreaterThan((daqui.cidade?.casas.length ?? 0) + 200)
  expect(agora().map.width).toBeGreaterThan(60)
  expect(agora().past.length).toBe(1)

  act(() => agora().undo())
  act(() => useObraDaCidade.getState().mudarEscolhas({ casas: CASAS_PARA_ENCHER.maximo }))
  clicar('Encher com 10.000 casas')
  expect(caixa.textContent).toContain('Trocar a cidade que está aqui?')
  expect(agora().map.cidade).toEqual(daqui.cidade)
  clicar('Deixar como está')
  expect([parada(), agora().map.cidade?.bairros.length]).toEqual([true, 1])

  clicar('Começar vazio')
  expect(agora().map.cidade).toBeUndefined()
  clicar('Outra cidade pronta')
  await esperar(parada)
  const primeira = agora().map
  act(() => useObraDaCidade.getState().usarSemente(8))
  clicar('Outra cidade pronta')
  await esperar(parada)
  expect(agora().map.cidade?.pronta?.semente).toBe(8)
  expect([agora().map.width, agora().map.height]).toEqual([primeira.width, primeira.height])
  expect(agora().map.cidade?.bairros.length).toBe(primeira.cidade?.bairros.length)
}, 120_000)
