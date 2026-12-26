/**
 * A VISTA DO CANHÃO (26/12/2026): o alcance, a peça e a ficha dela inteiros no que o Painel, a barra do canhão, o zoom e o
 * menu da vez deixam livre, nos 6 tipos e nas duas telas. O menu entrou: abre de novo. Só a roda ou o arrasto sobre o MAPA
 * são a mão dela; rolar o Painel, não.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { caixaDaFicha, caixaDaPeca, caixaDoAlcance } from '../../lib/canhao/caixaDoAlcance'
import type { Camera } from '../../pixi/world'
import { bocaDoCanhao, frenteDaPeca, MODELOS_DO_CANHAO, resolverCanhao } from '../../regras/canhao'
import { criarEspelhoDaCamera } from '../espelhoDaCamera'
import { useVistaDoCanhao, type VistaDoCanhao } from './useVistaDoCanhao'

const G = 50
const DE_ANTES: Camera = { x: 60, y: 200, scale: 0.8 }
const espelho = criarEspelhoDaCamera()
let raiz: Root
let mapa: HTMLCanvasElement

function Tela(props: VistaDoCanhao) {
  useVistaDoCanhao(props)
  return null
}
const passa = (ms: number) => act(() => vi.advanceTimersByTime(ms))
/** Um controle por cima do mapa, com este lugar na tela. */
function controle(classe: string, x: number, y: number, w: number, h: number, dentro?: string): HTMLElement {
  const el = document.body.appendChild(document.createElement('div'))
  el.className = classe
  const alvo = dentro === undefined ? el : el.appendChild(document.createElement('div'))
  if (dentro !== undefined) alvo.className = dentro
  alvo.getBoundingClientRect = () => new DOMRect(x, y, w, h)
  return el
}
/** Na tela `largura x altura`, a barra do canhão no alto e a coluna do zoom à direita. */
function montar(largura: number, altura: number): void {
  vi.stubGlobal('innerWidth', largura)
  vi.stubGlobal('innerHeight', altura)
  document.body.replaceChildren()
  mapa = document.body.appendChild(document.createElement('canvas'))
  mapa.dataset.camera = '0 0 1'
  controle('lb-canhao-dela', largura / 2 - 280, 68, 560, 49, 'lb-canhao-barra')
  controle('pp-zoom', largura - 58, altura - 114, 46, 90)
}
const menuDaVez = (x: number) => controle('pp-batalha-menu', x, 235, 408, 480, 'bt-vez')

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] })
  raiz = createRoot(document.createElement('div'))
})
afterEach(() => {
  act(() => raiz.unmount())
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** Pega um canhão deste tipo, com a ficha dela atrás dele; `painel` é o quanto o Painel tapa à esquerda, em px. */
function pegar(modelo: (typeof MODELOS_DO_CANHAO)[number], painel: () => number) {
  const grande = modelo === 'gigante'
  const peca = { x: 900, y: 700, width: (grande ? 12 : 3) * G, height: (grande ? 4 : 1.5) * G, rotation: -120, mobilia: grande ? 'canhaoColossal' : 'canhaoDeMuralha' } as const
  const canhao = resolverCanhao({ modelo, lado: 'grupo', quem: 'todos' })
  const origem = bocaDoCanhao(peca)
  const atras = (peca.width / 2 + 0.6 * G) / G
  const ficha = { x: peca.x + Math.cos(Math.PI / 3) * atras * G, y: peca.y + Math.sin(Math.PI / 3) * atras * G, size: 1 }
  const junto = [caixaDaPeca(peca, origem), caixaDaFicha(ficha, G)]
  const props: VistaDoCanhao = {
    peca: 'p', mapId: 'm', canhao, origem, frente: frenteDaPeca(peca), grid: G, espelho, junto,
    obstaculos: () => (painel() === 0 ? [{ minX: 25, minY: 25, maxX: 429, maxY: 69 }] : [{ minX: 12, minY: 12, maxX: painel(), maxY: window.innerHeight - 12 }]),
    onIr: (_x, _y, extra) => { if (extra?.camera !== undefined) espelho.publicar(extra.camera) },
  }
  espelho.publicar(DE_ANTES)
  act(() => raiz.render(<Tela {...props} />))
  passa(2000)
  /** O arco, a peça e a ficha na tela, em px. */
  const mostra = () => {
    const camera = espelho.atual()
    if (camera === null) throw new Error('sem câmera')
    const c = caixaDoAlcance(canhao, origem, frenteDaPeca(peca), G, junto)
    return { esquerda: camera.x + c.minX * camera.scale, direita: camera.x + c.maxX * camera.scale, alto: camera.y + c.minY * camera.scale, baixo: camera.y + c.maxY * camera.scale }
  }
  return { mostra, largar: () => act(() => raiz.render(<Tela {...props} peca={null} />)) }
}

it.each([[1280, 720], [1920, 1080]])('a %i x %i o alcance, a peça e a ficha cabem inteiros nos 6 tipos, com e sem o Painel, com e sem o menu da vez', (largura, altura) => {
  for (const modelo of MODELOS_DO_CANHAO) {
    for (const painel of [0, 442]) {
      montar(largura, altura)
      const { mostra, largar } = pegar(modelo, () => painel)
      const cabe = (de: number, caso: string) => {
        const m = mostra()
        expect(m.esquerda, caso).toBeGreaterThanOrEqual(de)
        expect(m.direita, caso).toBeLessThanOrEqual(largura - 58)
        expect(m.alto, caso).toBeGreaterThanOrEqual(117)
        expect(m.baixo, caso).toBeLessThanOrEqual(altura)
      }
      cabe(painel, `${modelo}, painel ${painel}`)
      const semMenu = espelho.atual()
      const menu = menuDaVez(painel + 20)
      // A câmera da batalha traz a ficha para a vista na troca de vez: não é a mão dela.
      espelho.publicar({ x: 500, y: 200, scale: 0.8 })
      passa(1500)
      cabe(painel + 428, `${modelo}, painel ${painel}, menu da vez`)
      menu.remove()
      passa(2000)
      expect(espelho.atual(), 'o menu fechou').toEqual(semMenu)
      largar()
      expect(espelho.atual(), 'largou').toEqual(DE_ANTES)
    }
  }
})

it('rolar o Painel não é mexer na câmera; a roda no mapa e o arrasto dele são, e aí nada volta sozinho', () => {
  montar(1280, 720)
  const painel = controle('pp-painel', 12, 12, 430, 696)
  const rolar = (onde: Element) => act(() => { onde.dispatchEvent(new WheelEvent('wheel', { bubbles: true })) })
  const noPainel = pegar('muralha', () => 442)
  rolar(painel)
  noPainel.largar()
  expect(espelho.atual(), 'rolou o Painel').toEqual(DE_ANTES)

  const dela: Camera = { x: -300, y: 0, scale: 1.4 }
  const arrastar = () => act(() => { mapa.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 2 })) })
  for (const mexer of [() => rolar(mapa), arrastar]) {
    const noMapa = pegar('muralha', () => 442)
    mexer()
    espelho.publicar(dela)
    const menu = menuDaVez(462)
    passa(2000)
    expect(espelho.atual(), 'o menu entrou').toEqual(dela)
    menu.remove()
    noMapa.largar()
    expect(espelho.atual(), 'largou').toEqual(dela)
  }
})
