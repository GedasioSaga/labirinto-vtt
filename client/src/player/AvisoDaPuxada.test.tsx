/**
 * PUXAR A TELA (22/12/2026, item 36), a volta: "Voltar" leva ao que a jogadora via antes da PRIMEIRA puxada ainda aberta,
 * mesmo com o mestre puxando duas vezes, e ao andar de memória que ela olhava. O prazo dele só corre à vista dela.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Camera } from '../pixi/world'
import { AvisoDaPuxada, type AvisoDaPuxadaProps } from './AvisoDaPuxada'
import { criarEspelhoDaCamera } from './espelhoDaCamera'
import type { FocarNoPonto } from './pagina/usarMenusNotasECaminho'
import type { ZoomLimits } from './playerZoom'

let caixa: HTMLDivElement
let raiz: Root
/** O jsdom não desenha: quem está por cima do "Voltar" é o teste que diz. `null` = nada, o ponto é do próprio botão. */
let porCima: Element | null

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  caixa = document.createElement('div')
  document.body.appendChild(caixa)
  raiz = createRoot(caixa)
  porCima = null
  Reflect.set(document, 'elementFromPoint', () => porCima ?? botaoVoltar() ?? null)
})

afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
  Reflect.deleteProperty(document, 'elementFromPoint')
  vi.useRealTimers()
})

/** O que a tela do mapa avisa ao terminar de montar: sempre um objeto novo. */
const montou = (): ZoomLimits => ({ canZoomIn: true, canZoomOut: true })
const ANTES: Camera = { x: -120, y: 40, scale: 0.8 }
const PUXADA: Camera = { x: -900, y: -300, scale: 1.5 }

const botaoVoltar = () => Array.from(caixa.querySelectorAll('button')).find((b) => b.textContent === 'Voltar')

function voltar(): void {
  const botao = botaoVoltar()
  if (botao === undefined) throw new Error('sem o botão Voltar')
  act(() => botao.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })))
}

it('duas puxadas e Voltar: a câmera é a de antes da primeira; de um andar de memória, espera a tela montar e volta a ele', () => {
  const espelho = criarEspelhoDaCamera()
  const onIr = vi.fn<FocarNoPonto>()
  const onAndar = vi.fn<(andar: string | null) => void>()
  let props: AvisoDaPuxadaProps = { puxada: undefined, mapId: 'm-vila', grid: 50, espelho, andarDeMemoria: null, onAndar, telaMontada: montou(), onIr }
  const desenhar = (mudou: Partial<AvisoDaPuxadaProps>) => {
    props = { ...props, ...mudou }
    act(() => raiz.render(<AvisoDaPuxada {...props} />))
  }
  desenhar({})
  desenhar({ telaMontada: montou() })
  espelho.publicar(ANTES)

  desenhar({ puxada: { id: 'p1', x: 400, y: 300, casas: 10 } })
  expect(onIr).toHaveBeenLastCalledWith(400, 300, { suave: true, mostrarPx: 500 })
  espelho.publicar(PUXADA)
  desenhar({ puxada: { id: 'p2', x: 900, y: 100 } })
  expect(onIr).toHaveBeenLastCalledWith(900, 100, { suave: true })
  voltar()
  expect(onIr.mock.lastCall?.[2]).toEqual({ suave: true, camera: ANTES })
  expect(caixa.textContent).toBe('')

  // Olhando a memória do 2F: o mapa ao vivo volta, e o ponto só é pedido quando a tela dele monta.
  onIr.mockClear()
  desenhar({ andarDeMemoria: '2F' })
  desenhar({ puxada: { id: 'p3', x: 10, y: 20 } })
  expect(onAndar).toHaveBeenLastCalledWith(null)
  desenhar({ andarDeMemoria: null })
  expect(onIr).not.toHaveBeenCalled()
  desenhar({ telaMontada: montou() })
  expect(onIr).toHaveBeenLastCalledWith(10, 20, { suave: true })
  voltar()
  expect(onAndar).toHaveBeenLastCalledWith('2F')
})

it('com a ficha dela por cima, o prazo do Voltar não corre; à vista de novo, ela ainda tem os 30 s inteiros', () => {
  vi.useFakeTimers()
  const props: AvisoDaPuxadaProps = { puxada: undefined, mapId: 'm-vila', grid: 50, espelho: criarEspelhoDaCamera(), andarDeMemoria: null, onAndar: vi.fn(), telaMontada: montou(), onIr: vi.fn() }
  const passar = (ms: number) => act(() => vi.advanceTimersByTime(ms))
  act(() => raiz.render(<AvisoDaPuxada {...props} />))
  act(() => raiz.render(<AvisoDaPuxada {...props} puxada={{ id: 'p1', x: 400, y: 300 }} />))

  // Ela abre a ficha 10 s depois da puxada e lê por um minuto.
  passar(10_000)
  porCima = document.body
  passar(60_000)
  expect(botaoVoltar()).toBeDefined()

  porCima = null
  passar(29_000)
  expect(botaoVoltar()).toBeDefined()
  passar(2_000)
  expect(botaoVoltar()).toBeUndefined()
})
