/** "Leve a câmera até este ponto": o pedido de "Minhas notas", dos lugares conhecidos e, no item 36, o do mestre que puxa a tela. */
import type { Bounds } from '../../pixi/world'
import { centeredCamera } from '../playerCamera'
import type { Scene } from './cena'
import { setCameraFromApp } from './cameraDaCena'
import type { FocusPointRequest } from './props'

/**
 * O ponto no meio do que o painel deixa livre, no zoom de agora: o mesmo enquadramento de "Minha ficha".
 * `mostrarPx`, `camera` e `suave` do pedido são da frente H1; até ela encher, valem só o ponto e o salto.
 */
export function irAoPonto(scene: Scene, pedido: FocusPointRequest, obstaculos: readonly Bounds[]): void {
  const viewport = { width: scene.app.screen.width, height: scene.app.screen.height }
  const scale = scene.zoomAnimation?.to ?? scene.camera.scale
  setCameraFromApp(scene, centeredCamera(scale, pedido, viewport, obstaculos))
}
