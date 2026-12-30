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
import { contarACidade } from '../../regras/cidade/pronta/lugar'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import { useObraDaCidade } from '../../stores/cidade/obra'
import type { FloorPiece, MapData, PinceladaDeTextura } from '../../types/map'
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
  // Os dois botões dizem o tamanho antes do clique, e a frase fica à vista: só o balão de ajuda some.
  const frases = ['Outra cidade pronta', 'Encher com 1.000 casas'].map((nome) => caixa.querySelector(`#${botao(nome).getAttribute('aria-describedby') ?? ''}`))
  expect(frases.map((f) => [f?.classList.contains('lb-field__hint--fixa'), /O mapa vai de 60 × 40 para (\d+) × (\d+) quadrados/.exec(f?.textContent ?? '')?.slice(1).every((n) => Number(n) % 50 === 0)])).toEqual([[true, true], [true, true]])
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
  const { map: comAPergunta } = agora()
  act(() => agora().loadMap(createEmptyMap('outra', 'Outra', 60, 40, G)))
  expect(caixa.textContent, 'a pergunta é da outra cena').not.toContain('Trocar a cidade')
  act(() => agora().loadMap(comAPergunta))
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

  act(() => {
    useObraDaCidade.getState().usarSemente(null)
    useObraDaCidade.getState().mudarEscolhas({ muralhas: 2, campo: false })
  })
  clicar('Escolhas da cidade')
  clicar('Usar esta, com as escolhas dela')
  const { semente, escolhas } = useObraDaCidade.getState()
  expect([semente, escolhas]).toEqual([8, agora().map.cidade?.pronta?.escolhas])
  expect(escolhas.muralhas).toBe(1)
}, 120_000)

it('a rua que o mestre puxou antes fica quando a cidade do botão troca; com um portão trancado, a cidade é dele e não sai', async () => {
  const rua: FloorPiece = { id: 'rua-do-mestre', shape: { kind: 'corridor', points: [{ x: 4 * G, y: 30 * G, width: 2 * G }, { x: 30 * G, y: 32 * G, width: 2 * G }] }, op: 'add', modifiers: {}, material: 'terra', soPintura: true, rua: true }
  abrir({ ...createEmptyMap('ruas', 'Ruas', 60, 40, G), floor: [rua] })
  const ruas = (): string[] => agora().map.floor.flatMap((p) => (p.rua === true ? [p.id] : [])).sort()
  clicar('Outra cidade pronta')
  await esperar(parada)
  const daPrimeira = ruas()
  expect(daPrimeira).toContain('rua-do-mestre')
  expect(daPrimeira.length).toBeGreaterThan(4)
  clicar('Outra cidade pronta')
  await esperar(parada)
  expect(ruas()).toEqual(daPrimeira)

  const { map } = agora()
  const portao = map.cidade?.muralhas?.[0].portoes[0][0]
  act(() => useMapStore.setState({ map: { ...map, walls: map.walls.map((w) => (w.id === portao && w.door !== null ? { ...w, door: { ...w.door, locked: true } } : w)) } }))
  clicar('Outra cidade pronta')
  await esperar(parada)
  expect(agora().map.cidade?.casas.slice(0, map.cidade?.casas.length)).toEqual(map.cidade?.casas)
  // Com as duas no mapa, a pergunta de troca ainda separa a rua dele das que vieram com cada uma.
  expect([ruas().length > daPrimeira.length, contarACidade(agora().map).ruasDele]).toEqual([true, 1])
}, 120_000)

it('a barra da obra nunca passa do total, nem na semente que dá umas casas a mais', async () => {
  abrir(createEmptyMap('barra', 'Barra', 60, 40, G))
  act(() => useObraDaCidade.getState().usarSemente(4040))
  const barras: string[] = []
  const parar = useObraDaCidade.subscribe(({ obra }) => { if (obra !== null && obra.feitas > obra.total) barras.push(`${obra.feitas} de ${obra.total}`) })
  clicar('Outra cidade pronta')
  await esperar(parada)
  parar()
  expect(barras).toEqual([])
  expect(agora().map.cidade?.casas.length).toBeGreaterThan(300)
}, 120_000)

it('a ficha arrastada no meio da obra não espalha a cidade por muitos passos do Ctrl+Z; a grama não cobre a pintura que já estava ali, e as ruas cobrem', async () => {
  const areia: PinceladaDeTextura = { id: 'areia', tipo: 'pincel', textura: 'areia', forca: 1, raio: 2 * G, pontos: [{ x: 100 * G, y: 120 * G }, { x: 140 * G, y: 120 * G }], sobreOChao: 1 }
  const antes: MapData = { ...createEmptyMap('ficha', 'Ficha', 240, 240, G), texturas: [areia], tokens: [{ id: 'heroi', characterId: null, name: 'Herói', x: 30.5 * G, y: 20.5 * G, size: 1, image: null }] }
  abrir(antes)
  const doMestre = agora().map
  clicar('Encher com 1.000 casas')
  const largar = useMapStore.subscribe((s) => {
    if (s.map.cidade === undefined) return
    largar()
    queueMicrotask(() => {
      const { map } = agora()
      useMapStore.setState({ map: { ...map, tokens: map.tokens.map((t) => ({ ...t, x: t.x + G })) } })
      agora().commitDragHistory(map)
    })
  })
  await esperar(parada)
  expect(agora().map.tokens[0].x).toBe(31.5 * G)
  expect(agora().past.length).toBe(2)
  const { floor } = agora().map
  expect(floor.filter((p) => p.noFundo === true).map((p) => p.sobreAPintura)).toEqual([undefined])
  const naAreia = ({ shape }: FloorPiece): boolean => shape.kind === 'corridor' && shape.points.some((p) => p.x > 100 * G && p.x < 140 * G && Math.abs(p.y - 120 * G) < 2 * G)
  const [ruas, comNumero] = [floor.filter((p) => p.rua === true), floor.filter((p) => p.sobreAPintura === 1)]
  expect(ruas.filter(naAreia).length).toBeGreaterThan(0)
  expect(ruas.filter((p) => naAreia(p) && p.sobreAPintura !== 1)).toEqual([])
  // O contorno da rua numerada é contado de novo na faixa de cima: a que passa longe da areia não paga isso.
  expect(comNumero.length).toBeLessThan(ruas.length / 2)
  act(() => {
    agora().undo()
    agora().undo()
  })
  expect(agora().map).toEqual(doMestre)
}, 120_000)
