/**
 * A VISTA COM O MENU DA VEZ (26/12/2026): na vez dela o menu da batalha toma a coluna da esquerda, e o alvo saía da tela. A
 * vista abre de novo para o alcance caber ao lado do menu, volta quando ele fecha, e a mão dela manda.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { caixaDoAlcance } from '../../lib/canhao/caixaDoAlcance'
import type { Camera } from '../../pixi/world'
import { resolverCanhao } from '../../regras/canhao'
import { criarEspelhoDaCamera } from '../espelhoDaCamera'
import { useVistaDoCanhao, type VistaDoCanhao } from './useVistaDoCanhao'

const TELA = { largura: 1280, altura: 800 }
const MENU = { left: 312, right: 720, top: 235, bottom: 715 }
const canhao = resolverCanhao({ modelo: 'muralha', lado: 'grupo', quem: 'todos' })
const origem = { x: 200, y: 250 }
const DE_ANTES: Camera = { x: 60, y: 200, scale: 0.5 }
const espelho = criarEspelhoDaCamera()
const naMao: VistaDoCanhao = { peca: 'p', mapId: 'm', canhao, origem, frente: 0, grid: 50, espelho, obstaculos: () => [], onIr: (_x, _y, extra) => { if (extra?.camera !== undefined) espelho.publicar(extra.camera) } }
let raiz: Root
let menu: HTMLDivElement

function Tela(props: VistaDoCanhao) {
  useVistaDoCanhao(props)
  return null
}
const mostra = (peca: string | null) => act(() => raiz.render(<Tela {...naMao} peca={peca} />))
const passa = (ms: number) => act(() => vi.advanceTimersByTime(ms))
/** De onde a onde o alcance aparece na tela, em px. */
function alcanceNaTela() {
  const camera = espelho.atual()
  if (camera === null) throw new Error('sem câmera')
  const c = caixaDoAlcance(canhao, origem, 0, 50)
  return { de: camera.x + c.minX * camera.scale, ate: camera.x + c.maxX * camera.scale }
}

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] })
  vi.stubGlobal('innerWidth', TELA.largura)
  vi.stubGlobal('innerHeight', TELA.altura)
  espelho.publicar(DE_ANTES)
  menu = document.createElement('div')
  menu.className = 'pp-batalha-menu'
  menu.innerHTML = '<div class="bt-vez"></div>'
  const coluna = menu.firstElementChild
  if (coluna !== null) coluna.getBoundingClientRect = () => new DOMRect(MENU.left, MENU.top, MENU.right - MENU.left, MENU.bottom - MENU.top)
  raiz = createRoot(document.createElement('div'))
})
afterEach(() => {
  act(() => raiz.unmount())
  menu.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('na vez dela o alcance cabe ao lado do menu, e ao largar a câmera volta', () => {
  mostra('p')
  passa(2000)
  const semMenu = espelho.atual()
  document.body.append(menu)
  // A câmera da batalha traz a ficha para a vista na troca de vez: não é a mão dela.
  espelho.publicar({ x: 500, y: 200, scale: 0.5 })
  passa(1000)
  expect(alcanceNaTela().de).toBeGreaterThanOrEqual(MENU.right)
  expect(alcanceNaTela().ate).toBeLessThanOrEqual(TELA.largura)
  menu.remove()
  passa(2000)
  expect(espelho.atual(), 'o menu fechou').toEqual(semMenu)
  mostra(null)
  expect(espelho.atual(), 'largou').toEqual(DE_ANTES)
})

it('ela mexeu na roda: o menu abre e a câmera fica onde ela pôs', () => {
  mostra('p')
  passa(2000)
  const dela: Camera = { x: -300, y: 0, scale: 1.4 }
  act(() => { window.dispatchEvent(new WheelEvent('wheel')) })
  espelho.publicar(dela)
  document.body.append(menu)
  passa(2000)
  expect(espelho.atual()).toEqual(dela)
  mostra(null)
  expect(espelho.atual()).toEqual(dela)
})
