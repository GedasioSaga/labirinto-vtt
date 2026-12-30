/** A câmera da cena do jogador: aplicar, zoom por degrau, camadas que dependem do zoom, pulso do dono e soltar a ficha (saíram do `PlayerView.tsx`, Fase 3). */
import type { Token } from '../../types/map'
import type { Camera } from '../../pixi/world'
import { vistaDaCamera } from '../../pixi/drawTexturas'
import { snapToPhysicalPixel } from '../../pixi/pixelAlign'
import { deslocamentoDaCena } from '../efeitosDaTela/corpoNaCamera'
import { rebasePinch, zoomStepAnimation, zoomStepNow, type ZoomDirection } from '../playerZoom'
import { prefersReducedMotion } from './constantes'
import { syncTokenLift } from './fichas'
import type { Scene } from './cena'
import { ajustarGradeDaBatalhaAVista, desenharChaoDaBatalha } from './batalhaNaCena'

/**
 * Quando refazer o que tem tamanho em px de tela (grade, paredes, portas,
 * pinos, nomes) depois de a câmera mudar: `agora`, ou no próximo quadro do
 * ticker (`tickZoomLayers`, no setup).
 */
export type ZoomLayersTiming = 'agora' | 'noQuadro'

export function applyCamera(scene: Scene, zoomLayers: ZoomLayersTiming = 'agora'): void {
  // TERRENO ALTO: a vista do piso de baixo fica na câmera da tela de cima, venha de onde vier a mudança (o encaixe da chegada, o teclado).
  const seguida = scene.espelho?.modo === 'segue' ? scene.espelho.espelho.atual() : null
  if (seguida !== null) scene.camera = { ...seguida }
  // A câmera em px de tela, como o `dataset.camera` do palco da Arena: a jornada por cliques acha a casa na tela.
  scene.app.canvas.dataset.camera = `${scene.camera.x} ${scene.camera.y} ${scene.camera.scale}`
  // Pixel físico inteiro: traço fino alinhado (pixelAlign.ts) não depende do pan. Com o corpo na tela ligado
  // (veneno, bêbado), soma o deslocamento de agora, sem o encaixe quando gira.
  posicionarMundo(scene)
  // O mundo escala já, em todo caminho: o ponto sob o dedo nunca espera o quadro.
  scene.world.scale.set(scene.camera.scale)
  // A textura repetida cobre só o que está à vista (`ajustarAVista`, drawTexturas.ts).
  scene.texturas.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.terreno.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.pinturaDeCima.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.agua.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.areiaDoFundo.agua.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.cachoeira.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.pisoDoChao.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.caminhos.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.bordas.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.trilhos.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.cidade.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.caverna.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.alturas.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.regionsRenderer.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  ajustarGradeDaBatalhaAVista(scene)
  desenharChaoDaBatalha(scene)
  scene.fogos.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.estrelas.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.videos.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  scene.judge.ajustarAVista(vistaDaCamera(scene.camera, scene.app.screen))
  if (zoomLayers === 'agora') syncZoomLayers(scene)
  scene.textResolution.schedule()
  if (scene.espelho?.modo === 'publica') scene.espelho.espelho.publicar(scene.camera)
}

/**
 * Põe o mundo na câmera, mais o deslocamento do corpo na tela (`deslocamentoDaCena`, `efeitosDaTela/corpoNaCamera.ts`).
 * Parado: o pixel físico inteiro de sempre (traço fino alinhado, `pixelAlign.ts`). Girando: em volta do centro da tela,
 * sem o encaixe (o giro já sai do pixel). Chamam: o `applyCamera` e o relógio do corpo (`ligarCorpoNaCamera`).
 */
export function posicionarMundo(scene: Pick<Scene, 'world' | 'camera' | 'app'>): void {
  const { world, camera, app } = scene
  const d = deslocamentoDaCena(scene)
  if (d.rot === 0 && d.semEncaixe === true) {
    world.position.set(camera.x + d.dx, camera.y + d.dy)
    if (world.rotation !== 0) world.rotation = 0
    return
  }
  if (d.rot === 0) {
    const res = app.renderer.resolution
    world.position.set(snapToPhysicalPixel(camera.x + d.dx, res), snapToPhysicalPixel(camera.y + d.dy, res))
    if (world.rotation !== 0) world.rotation = 0
    return
  }
  const cx = app.screen.width / 2
  const cy = app.screen.height / 2
  const cos = Math.cos(d.rot)
  const sin = Math.sin(d.rot)
  const vx = camera.x - cx
  const vy = camera.y - cy
  world.position.set(cx + cos * vx - sin * vy + d.dx, cy + sin * vx + cos * vy + d.dy)
  world.rotation = d.rot
}

/**
 * Ajusta à escala da câmera o que depende do zoom, se ela andou desde o último
 * ajuste. Os caminhos de uma vez só (botões, enquadrar, os deslizes que o
 * próprio ticker leva) chamam na hora. A roda e a pinça mandam vários eventos
 * por quadro (a pinça, um por dedo) e só o último chega à tela: elas deixam
 * para o ticker, que chama uma vez por quadro, antes do render — N eventos
 * viram um ajuste, na escala do último, e o traço não fica um quadro atrás.
 */
export function syncZoomLayers(scene: Scene): void {
  if (scene.camera.scale === scene.zoomScale) return
  scene.zoomScale = scene.camera.scale
  scene.onZoom()
}

/**
 * Liga o pulso "você está aqui" na ficha. Com movimento reduzido fica só o aro
 * branco, que já está sempre lá: o pulso é reforço, não a única pista.
 */
export function startOwnerPulse(scene: Scene, tokenId: string): void {
  if (prefersReducedMotion()) return
  scene.pulse = { tokenId, startedAt: performance.now() }
}

/**
 * A câmera muda por pedido do app (enquadrar mapa novo, centralizar): o degrau
 * de zoom que andava para, e a pinça em curso segue da câmera nova em vez de
 * puxá-la de volta no próximo passo do dedo.
 */
export function setCameraFromApp(scene: Scene, camera: Camera): void {
  scene.zoomAnimation = null
  scene.cameraGlide = null
  scene.camera = camera
  scene.touch = rebasePinch(scene.touch, camera)
  applyCamera(scene)
}

/**
 * A FICHA QUE É LEVADA (o trem): a câmera anda o mesmo tanto que ela. Longe da vista, ou com um gesto na mão, a câmera fica: quem
 * olha outro canto do mapa não é puxada de volta.
 */
export function levarCamera(scene: Scene, de: { x: number; y: number }, para: { x: number; y: number }): void {
  if (scene.drag !== null || scene.touch.pinch !== null || scene.zoomAnimation !== null || scene.cameraGlide !== null) return
  const { x, y, scale } = scene.camera
  const { width, height } = scene.app.screen
  const [naTelaX, naTelaY] = [x + de.x * scale, y + de.y * scale]
  if (naTelaX < 0 || naTelaY < 0 || naTelaX > width || naTelaY > height) return
  scene.camera = { ...scene.camera, x: x - (para.x - de.x) * scale, y: y - (para.y - de.y) * scale }
  applyCamera(scene, 'noQuadro')
}

/**
 * Um degrau dos botões + e −, em volta do centro da tela. Animado para o
 * toque e o clique; inteiro de uma vez para o teclado e para quem pediu ao
 * sistema menos movimento.
 */
export function stepZoom(scene: Scene, direction: ZoomDirection, animate: boolean): void {
  // Pinça em andamento manda na câmera: o botão tocado com outro dedo não disputa com ela.
  if (scene.touch.pinch !== null) return
  // O + assume a câmera: o recentrar que andava para onde está, senão a puxaria de volta.
  scene.cameraGlide = null
  const anchor = { x: scene.app.screen.width / 2, y: scene.app.screen.height / 2 }
  if (animate && !prefersReducedMotion()) {
    const animation = zoomStepAnimation(scene.camera, scene.zoomAnimation, anchor, direction, performance.now())
    // No limite não há degrau; o que já andava termina sozinho.
    if (animation !== null) scene.zoomAnimation = animation
    return
  }
  const camera = zoomStepNow(scene.camera, scene.zoomAnimation, anchor, direction)
  if (camera === null) return
  scene.zoomAnimation = null
  scene.camera = camera
  applyCamera(scene)
}

/**
 * A ficha vai direto ao ponto que o mapa diz, sem o deslize que o snapshot
 * começou. A que está sob o dedo fica com ele: o arrasto manda nela até soltar.
 */
export function snapTokenToMap(scene: Scene, token: Token): void {
  scene.tokenGlides.delete(token.id)
  if (scene.drag?.kind === 'token' && scene.drag.tokenId === token.id) return
  scene.tokenViews.get(token.id)?.wrapper.position.set(token.x, token.y)
}

/**
 * Fim do arrasto da própria ficha, com ou sem efeito: ela volta ao tamanho e à
 * mão aberta. Pelo id, e não pela ficha do mapa: a que sumiu do pacote no meio
 * do arrasto continua guardada (invisível) e volta também.
 */
export function releaseTokenLift(scene: Scene, tokenId: string): void {
  const view = scene.tokenViews.get(tokenId)
  if (view) syncTokenLift(view.wrapper, view.own, false)
}
