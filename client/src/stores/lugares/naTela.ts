/** LUGAR, BASE E MEGAESTRUTURA NA TELA: o meio do que o mestre vê, e a câmera que mostra um pedaço do mapa inteiro. */
import { cameraDoCanvas, canvasDoMestre } from '../../lib/canhao/cameraDoMapa'
import { viewportCenterWorld } from '../../pixi/world'
import { useAdventureStore } from '../adventureStore'
import { useMapStore } from '../mapStore'

/** Um pedaço do mapa, em px de mundo. */
export interface PedacoDoMapa {
  readonly x: number
  readonly y: number
  readonly largura: number
  readonly altura: number
  readonly piso?: number
}

/** O meio do que o mestre está vendo, em px de mundo. */
export function meioDaTela(): { x: number; y: number } {
  const quadro = document.querySelector('.lb-editor__canvas')
  return viewportCenterWorld(useMapStore.getState().camera, quadro?.clientWidth ?? window.innerWidth, quadro?.clientHeight ?? window.innerHeight)
}

/** O pedaço inteiro no meio da tela: o zoom só afasta quando ele não cabe. */
export function irAte({ x, y, largura, altura, piso = 0 }: PedacoDoMapa): void {
  useAdventureStore.getState().goToPoint(null, { x: x + largura / 2, y: y + altura / 2 }, { minX: x, minY: y, maxX: x + largura, maxY: y + altura })
  useMapStore.getState().setPisoAtivo(piso)
}

/** Os quatro cantos estão à vista, sem painel por cima? */
function jaEstaInteiro({ x, y, largura, altura }: PedacoDoMapa): boolean {
  const mapa = canvasDoMestre()
  const camera = mapa === null ? null : cameraDoCanvas(mapa)
  if (mapa === null || camera === null) return false
  const { left, top } = mapa.getBoundingClientRect()
  return [[x, y], [x + largura, y], [x, y + altura], [x + largura, y + altura]].every(([cx, cy]) => document.elementFromPoint(left + camera.x + cx * camera.escala, top + camera.y + cy * camera.escala) === mapa)
}

/** Depois de um gesto: mostra o pedaço, e a vista só anda quando ele não está inteiro nela. */
export function mostrar(pedaco: PedacoDoMapa): void {
  if (jaEstaInteiro(pedaco)) useMapStore.getState().setPisoAtivo(pedaco.piso ?? 0)
  else irAte(pedaco)
}
