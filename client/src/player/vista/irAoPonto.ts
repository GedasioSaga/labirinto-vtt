/** "Leve a câmera até este ponto": o pedido de "Minhas notas", dos lugares conhecidos e do mestre que puxa a tela (item 36). */
import { clampScale, type Bounds, type Camera } from '../../pixi/world'
import { startCameraGlide } from '../edgeFollow'
import { centeredCamera } from '../playerCamera'
import type { Scene } from './cena'
import { setCameraFromApp } from './cameraDaCena'
import { prefersReducedMotion } from './constantes'
import type { FocusPointRequest } from './props'

/**
 * O ponto no meio do que o painel deixa livre, o mesmo enquadramento de "Minha ficha": no zoom de agora ou, com
 * `mostrarPx`, no que faz caber esse tanto do mundo no lado menor da tela. `camera` manda em tudo: é a volta exata.
 */
function cameraDoPedido(scene: Scene, pedido: FocusPointRequest, obstaculos: readonly Bounds[]): Camera {
  if (pedido.camera !== undefined) return pedido.camera
  const viewport = { width: scene.app.screen.width, height: scene.app.screen.height }
  const scale =
    pedido.mostrarPx === undefined ? (scene.zoomAnimation?.to ?? scene.camera.scale) : clampScale(Math.min(viewport.width, viewport.height) / pedido.mostrarPx)
  return centeredCamera(scale, pedido, viewport, obstaculos)
}

export function irAoPonto(scene: Scene, pedido: FocusPointRequest, obstaculos: readonly Bounds[]): void {
  // Com a ficha na mão, a câmera que pula leva a ficha junto do ponteiro, e soltar a mandaria para lá: espera soltar.
  if (scene.drag?.kind === 'token') {
    const esperar = () => {
      if (scene.drag?.kind === 'token') return
      scene.app.ticker.remove(esperar)
      irAoPonto(scene, pedido, obstaculos)
    }
    scene.app.ticker.add(esperar)
    return
  }
  const alvo = cameraDoPedido(scene, pedido, obstaculos)
  // Arrastando o mapa ou em pinça, o próximo passo do gesto pararia o deslize no meio do caminho: vai de uma vez.
  const noGesto = scene.touch.pinch !== null || scene.drag?.kind === 'pan'
  if (pedido.suave !== true || noGesto || prefersReducedMotion()) {
    setCameraFromApp(scene, alvo)
    return
  }
  // O deslize assume a câmera: o degrau do + para onde está, e o deslize parte dali.
  scene.zoomAnimation = null
  scene.cameraGlide = startCameraGlide(scene.camera, alvo, performance.now())
}
