/**
 * PUXAR A TELA (22/12/2026, item 36), a volta: "Voltar" leva ao que a jogadora via antes da PRIMEIRA puxada ainda aberta,
 * mesmo com o mestre puxando duas vezes, e ao andar de memória que ela olhava.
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

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  caixa = document.createElement('div')
  document.body.appendChild(caixa)
  raiz = createRoot(caixa)
})

afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
})

/** O que a tela do mapa avisa ao terminar de montar: sempre um objeto novo. */
const montou = (): ZoomLimits => ({ canZoomIn: true, canZoomOut: true })
const ANTES: Camera = { x: -120, y: 40, scale: 0.8 }
const PUXADA: Camera = { x: -900, y: -300, scale: 1.5 }

function voltar(): void {
  const botao = Array.from(caixa.querySelectorAll('button')).find((b) => b.textContent === 'Voltar')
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
