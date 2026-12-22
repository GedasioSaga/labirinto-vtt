/** O fim do laser, o recentrar ao soltar e ao redimensionar, e o agarrar da própria ficha (saíram do `PlayerView.tsx`, Fase 3). */
import type { FederatedPointerEvent } from 'pixi.js'
import { cameraOnResize, firstOwnToken, type OwnDisc } from '../playerCamera'
import { recenterTarget, startCameraGlide } from '../edgeFollow'
import { auraQueOJogadorLiga } from '../../lib/auras'
import { SIGNAL_LONG_PRESS_MS } from '../../lib/signals'
import { pruneLaserTrail } from '../../lib/laser'
import { passoMaximoDaFicha } from '../../lib/movementRules'
import { contornoDoAlcance } from '../../regras/movimento/custo'
import { jeitoQueAJogadoraTroca } from '../../regras/movimento/jeito'
import { TERRENO_NEUTRO, terrenoDaCena } from '../../regras/movimento/terreno'
import { conhecidoDaJogadora } from '../playerTokenDrag'
import { prefersReducedMotion } from './constantes'
import { tokenRadius, TOKEN_HELD_CURSOR, syncTokenLift, showCursorNow } from './fichas'
import type { Scene } from './cena'
import { setCameraFromApp, releaseTokenLift } from './cameraDaCena'
import type { ContextoDaVista } from './contexto'
import type { criarMedidaERotulos } from './medidaERotulos'

/** As funções dos gestos sobre a cena; leem as props de agora por `latestRef`. */
export function criarGestos(
  ctx: Pick<ContextoDaVista, 'latestRef' | 'containerRef' | 'direitoNaFichaRef' | 'segurarNaFichaRef'>,
  deps: Pick<ReturnType<typeof criarMedidaERotulos>, 'readObstacles' | 'syncTokenDrag'>,
) {
  const { latestRef, containerRef, direitoNaFichaRef, segurarNaFichaRef } = ctx
  const {
    readObstacles, syncTokenDrag,
  } = deps

  /** Fim do gesto do laser (soltou, ou desligou o modo no meio): a ponta apaga e o rastro esmaece sozinho. */
  function endOwnLaser(scene: Scene): void {
    if (scene.drag?.kind === 'laser') scene.drag = null
    scene.ownLaser = { points: pruneLaserTrail(scene.ownLaser.points, Date.now()), on: false }
    latestRef.current.onLaserEnd?.()
  }

  /**
   * Soltou a própria ficha perto da borda, ou debaixo do painel, com "Câmera
   * segue minha ficha" ligado (ver `followsOwnToken`): a câmera vai
   * até ela em `RECENTER_MS`, e de uma vez para quem pediu ao sistema menos
   * movimento. No miolo da tela a câmera fica onde está.
   */
  function recenterOnDrop(scene: Scene, own: OwnDisc): void {
    const viewport = { width: scene.app.screen.width, height: scene.app.screen.height }
    const target = recenterTarget(scene.camera, own, viewport, readObstacles())
    if (target === null) return
    if (prefersReducedMotion()) {
      setCameraFromApp(scene, target)
      return
    }
    // O recentrar assume a câmera: o degrau do + que andava para onde está.
    scene.zoomAnimation = null
    scene.cameraGlide = startCameraGlide(scene.camera, target, performance.now())
  }

  /**
   * A tela mudou de tamanho: o meio dela continua mostrando o mesmo ponto do
   * mapa, e a própria ficha à vista não sai da tela (`cameraOnResize`). Antes
   * do primeiro enquadramento não há câmera do jogador a guardar.
   */
  function reframeOnResize(scene: Scene): void {
    const before = scene.screenSize
    const after = { width: scene.app.screen.width, height: scene.app.screen.height }
    scene.screenSize = after
    if (scene.fittedMapId === null || (before.width === after.width && before.height === after.height)) return
    const { map: currentMap, ownTokens: own } = latestRef.current
    const mine = firstOwnToken(currentMap.tokens, own)
    const disc = mine === null ? null : { x: mine.x, y: mine.y, radius: tokenRadius(mine, currentMap.grid) }
    setCameraFromApp(scene, cameraOnResize(scene.camera, before, after, disc, readObstacles()))
  }

  function pararDeSegurarAFicha(): void {
    if (segurarNaFichaRef.current === null) return
    clearTimeout(segurarNaFichaRef.current)
    segurarNaFichaRef.current = null
  }

  function startTokenDrag(scene: Scene, tokenId: string, event: FederatedPointerEvent): void {
    // Toque novo: o botão direito de antes, que não virou menu, não vale mais.
    direitoNaFichaRef.current = null
    // Alt+clique ou modo Sinalizar sobre um token: deixa o evento subir para o palco sinalizar.
    // Modo Medir também: medir a partir da própria ficha é o caso mais comum, e ela não pode andar.
    // Modo Laser também: apontar a partir da própria ficha não pode arrastá-la.
    // "Marcar destino" também: marcar onde a própria ficha está é marcar, não andar. "Anotar", idem.
    const current = latestRef.current
    // MODO OLHAR: pegar a própria ficha é o começo de andar — o recado no lugar, e a ficha fica onde está.
    if (current.onAcaoNoOlhar !== undefined) {
      event.stopPropagation()
      current.onAcaoNoOlhar()
      return
    }
    // BATALHA F2 (S4): a mira também — a própria ficha vira alvo pelo toque no palco, e não anda.
    if (event.altKey || current.signalArmed || current.measureArmed || current.laserArmed || current.destinationArmed || current.noteArmed || current.aoEscolherFicha !== undefined) return
    // AURA e JEITO DE ANDAR: a própria ficha com aura para ligar, ou com um jeito que o mestre deixou trocar, tem menu; a emprestada, não.
    const ficha = current.map.tokens.find((t) => t.id === tokenId)
    const temMenu = current.onMenuDaFicha !== undefined && current.ownTokens.includes(tokenId) && (auraQueOJogadorLiga(ficha) !== null || jeitoQueAJogadoraTroca(ficha) !== null)
    // Botão do meio, ou o direito sem menu para abrir: não pega a ficha. O toque sobe, e o palco só arrasta a câmera.
    if (event.button > 0 && !(temMenu && event.button === 2)) return
    event.stopPropagation()
    // Outro gesto já em curso (o segundo dedo nem chega aqui: a captura do palco o fez pinça).
    if (scene.drag !== null) return
    const view = scene.tokenViews.get(tokenId)?.wrapper
    if (!view) return
    // Botão direito nela: quem abre o menu é o `contextmenu` deste clique, e a ficha não anda.
    if (temMenu && event.button === 2) {
      direitoNaFichaRef.current = { tokenId, x: event.global.x, y: event.global.y }
      return
    }
    const world = scene.world.toLocal(event.global)
    // Pegou a ficha no meio de um deslize: ela para onde está e passa a seguir o dedo.
    scene.tokenGlides.delete(tokenId)
    // Pegou a ficha no meio do recentrar: a câmera para onde está, e a borda passa a mandar nela.
    scene.cameraGlide = null
    const origin = { x: view.x, y: view.y }
    const screen = { x: event.global.x, y: event.global.y }
    scene.drag = {
      kind: 'token',
      pointerId: event.pointerId,
      tokenId,
      offsetX: view.x - world.x,
      offsetY: view.y - world.y,
      x: view.x,
      y: view.y,
      origin,
      // O contorno do alcance também encolhe com o Lento (`passoMaximoDaFicha`) e com o terreno que custa mais.
      reach: contornoDoAlcance(current.map, ficha === undefined ? TERRENO_NEUTRO : terrenoDaCena(current.map, ficha, conhecidoDaJogadora(current)), origin, passoMaximoDaFicha(current.map, ficha ?? {})),
      label: null,
      caminho: null,
      previaChave: null,
      screenStart: screen,
      screenLast: screen,
      startX: screen.x,
      startY: screen.y,
      screenX: screen.x,
      screenY: screen.y,
      edgeArmed: false,
      edgeAt: null,
    }
    // Pegou: a ficha cresce e o cursor fecha a mão já no toque, antes de andar.
    // Ela é do jogador: só a própria ficha recebe o toque (`applyTokenTouch`).
    syncTokenLift(view, true, true)
    // Na tela também, com o mouse parado: o Pixi só trocaria o cursor no primeiro movimento.
    showCursorNow(event, TOKEN_HELD_CURSOR)
    // AURA DA FICHA: dedo (ou caneta) parado na ficha pelo tempo do toque longo abre o menu dela; o mouse tem o botão direito.
    pararDeSegurarAFicha()
    if (!temMenu || event.pointerType === 'mouse') return
    segurarNaFichaRef.current = setTimeout(() => {
      segurarNaFichaRef.current = null
      const arrasto = scene.drag
      // Soltou, virou pinça, ou andou mais que a tremida de um toque: não é segurar parado.
      if (arrasto === null || arrasto.kind !== 'token' || arrasto.screenStart !== screen || arrasto.edgeArmed) return
      const caixa = containerRef.current
      if (caixa === null) return
      // O gesto acaba aqui, sem andar: a ficha volta ao tamanho e ao lugar do mapa.
      scene.drag = null
      releaseTokenLift(scene, tokenId)
      const token = latestRef.current.map.tokens.find((t) => t.id === tokenId)
      if (token) view.position.set(token.x, token.y)
      syncTokenDrag(scene)
      const rect = caixa.getBoundingClientRect()
      latestRef.current.onMenuDaFicha?.(tokenId, rect.left + screen.x, rect.top + screen.y)
    }, SIGNAL_LONG_PRESS_MS)
  }

  return {
    endOwnLaser, recenterOnDrop, reframeOnResize, pararDeSegurarAFicha, startTokenDrag,
  }
}
