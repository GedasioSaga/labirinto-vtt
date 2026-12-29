import { useAdventureStore } from '../../stores/adventureStore'
import { type CameraOrigin, useFollowStore } from '../../stores/followStore'
import { useMapStore } from '../../stores/mapStore'
import { mapBoundsRect } from '../drawMapBounds'
import { type createTexturasRenderer, vistaDaCamera } from '../drawTexturas'
import type { createFogosDoMapa } from '../fogosDoMapa'
import type { createGlideDaCamera } from '../glideDaCamera'
import type { createJudgeDoMapa } from '../judgeDoMapa'
import { snapToPhysicalPixel } from '../pixelAlign'
import { createDebouncedTask, syncWorldTextResolution } from '../textResolution'
import { type Bounds, type Camera, contentBounds, escalaMinimaDoMapa, fitCamera, freeArea, freeAreaCenter, type PassoDaCamera, type Point, revealScale } from '../world'
import { prefersReducedMotion } from './apoioDoCanvas'
import type { Application, Container } from 'pixi.js'
import type { RefObject, useRef } from 'react'

/**
 * A CÂMERA DO EDITOR (`PixiCanvas.tsx`, Fase 3 da arrumação): o `world` em
 * pixel inteiro, a resolução do texto pelo zoom, a tarefa de uma vez por
 * quadro, aplicar a câmera, voltar ao 100%, enquadrar o conteúdo e o pedido de
 * câmera da troca de cena (com o deslize). O `let camera` continua no canvas e
 * chega por get/set. Saiu do `useEffect` gigante sem mudar o comportamento:
 * `criarCameraDoEditor` roda no mesmo lugar e devolve as funções de antes.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDaCameraDoEditor {
  readonly app: Application
  readonly world: Container
  camera: Camera
  readonly texturas: ReturnType<typeof createTexturasRenderer>
  readonly fogos: ReturnType<typeof createFogosDoMapa>
  readonly judgeDoMapa: ReturnType<typeof createJudgeDoMapa>
  readonly pisosNaVista: { ajustarAVista: (vista: ReturnType<typeof vistaDaCamera>) => void }[]
  readonly destroyed: boolean
  readonly el: HTMLDivElement
  readonly resetZoomRequestRef: ReturnType<typeof useRef<(() => void) | null>>
  readonly focusObstaclesRef: RefObject<(() => Bounds[]) | undefined>
  readonly cameraRequestRef: ReturnType<typeof useRef<((request: { camera: Camera | null; focus?: Point; fit?: Bounds; passo?: PassoDaCamera }) => void) | null>>
  readonly glideDaCamera: ReturnType<typeof createGlideDaCamera>
}

export function criarCameraDoEditor(ctx: ContextoDaCameraDoEditor) {
  // `world` sempre em pixel físico inteiro: o alinhamento dos traços finos
  // (pixelAlign.ts) passa a depender só do zoom, não do pan.
  const positionWorld = () => {
    const res = ctx.app.renderer.resolution
    ctx.world.position.set(snapToPhysicalPixel(ctx.camera.x, res), snapToPhysicalPixel(ctx.camera.y, res))
    // Toda mudança de câmera e de tamanho da tela passa por aqui: a textura
    // repetida cobre só o que está à vista (`ajustarAVista`, drawTexturas.ts).
    ctx.texturas.ajustarAVista(vistaDaCamera(ctx.camera, ctx.app.screen))
    ctx.fogos.ajustarAVista(vistaDaCamera(ctx.camera, ctx.app.screen))
    ctx.judgeDoMapa.ajustarAVista(vistaDaCamera(ctx.camera, ctx.app.screen))
    for (const piso of ctx.pisosNaVista) piso.ajustarAVista(vistaDaCamera(ctx.camera, ctx.app.screen))
  }
  positionWorld()
  ctx.world.scale.set(ctx.camera.scale)

  // Texto no mundo escalado acompanha o zoom em degraus (textResolution.ts):
  // sem isso ele é rasterizado a 1x e esticado (mole a 2x, em blocos a 4x).
  // `data-text-resolution` = maior resolução aplicada, lida pelo e2e.
  const syncTextResolution = () => {
    if (ctx.destroyed) return
    ctx.el.dataset.textResolution = String(syncWorldTextResolution(ctx.world, ctx.camera.scale, ctx.app.renderer.resolution))
  }
  const textResolutionTask = createDebouncedTask(syncTextResolution)

  /**
   * Executa `tarefa` no máximo UMA vez por quadro, sempre com o estado
   * mais recente (a chamada agendada roda depois das que ela engoliu, e a
   * primeira chamada de um quadro novo agenda de novo — nenhuma última
   * mudança fica sem desenhar).
   *
   * Só para trabalho DERIVADO da câmera: grade, moldura, contornos em px
   * de tela e os nomes. O pixel que a pessoa está olhando NÃO passa por
   * aqui — `world.position`/`world.scale` continuam mudando dentro do
   * próprio pointermove/wheel, então o mapa acompanha o ponteiro sem um
   * quadro de atraso.
   *
   * Por que existe: o navegador entrega VÁRIOS pointermove e vários
   * eventos de roda por quadro, e só o último de cada quadro chega à
   * tela. Redesenhar em todos era trabalho jogado fora. Perfil de CPU do
   * Chromium num gesto de roda (10 passos, editor com 6 salas, 17/09/2026):
   * o topo do JS era `jsxDEV` repetido — a árvore inteira do React
   * re-renderizando uma vez por evento de roda, puxada pelo aviso de
   * câmera que o canvas mandava ao App, com frame_p95 de 50 ms no
   * `ux-driver medir`. O aviso não existe mais: o ZoomHud lê a escala
   * direto da store (`setCamera`, em `applyCamera`).
   */
  const umaVezPorQuadro = (tarefa: () => void): (() => void) => {
    let agendado = false
    return () => {
      if (agendado) return
      agendado = true
      requestAnimationFrame(() => {
        agendado = false
        // O componente pode ter desmontado entre o agendamento e o quadro.
        if (ctx.destroyed) return
        tarefa()
      })
    }
  }

  // Onda 1 — todo ponto do arquivo que muda `camera` passa por aqui (pan,
  // roda, atalho de enquadrar/resetar): aplica no Pixi e grava na store,
  // de onde o ZoomHud lê a escala sozinho (sem re-renderizar o App).
  // Antes desta fase cada call site repetia as 3 linhas
  // (`world.position.set` / `world.scale.set` / `setCamera`) — reunidas
  // aqui pra nenhuma ficar esquecida em algum dos pontos novos.
  //
  // `setCamera` continua SÍNCRONO de propósito: é o que os gestos e os
  // testes leem para converter mundo↔tela no evento seguinte. O que foi
  // adiado para um por quadro é só o redesenho que a câmera dispara.
  //
  // `origin` diz quem moveu: o gesto do mestre desliga o "Seguir" (G7); o
  // pedido do app (abrir, trocar de cena, "Ir lá", o próprio seguir) não —
  // senão o seguir se desligaria no primeiro centro que faz.
  const applyCamera = (next: Camera, origin: CameraOrigin) => {
    ctx.camera = next
    // A câmera em px de tela, como a do jogador: a jornada por cliques confere a câmera da mira do mestre.
    ctx.app.canvas.dataset.camera = `${ctx.camera.x} ${ctx.camera.y} ${ctx.camera.scale}`
    positionWorld()
    ctx.world.scale.set(ctx.camera.scale)
    useMapStore.getState().setCamera(ctx.camera)
    textResolutionTask.schedule()
    useFollowStore.getState().cameraApplied(origin)
  }

  // Item #9 do plano — reset explícito (Ctrl+0 / clique no ZoomHud):
  // volta ao estado literal de câmera nova, não um "fit" — é o que o
  // usuário lê como "100%" de verdade (fitCamera para o mapa inteiro
  // quase nunca fica em scale=1).
  const resetZoom = () => applyCamera({ x: 0, y: 0, scale: 1 }, 'gesto')
  ctx.resetZoomRequestRef.current = resetZoom

  /**
   * A cena aberta, como chave: a cena da aventura e o mapa. Deslize — da
   * ficha do jogador e da câmera do "Ir até lá" — só vale dentro da mesma;
   * trocar de cena não atravessa a tela vindo da cena anterior.
   */
  const cenaAberta = () => `${useAdventureStore.getState().activeSceneId ?? ''}|${useMapStore.getState().map.id}`

  // Item #9 — margem de respiro (px de tela) ao redor do conteúdo tanto
  // no fit automático de abertura quanto na tecla F.
  const FIT_MARGIN = 40
  const fitToContent = (origin: CameraOrigin) => {
    const mapa = useMapStore.getState().map
    // Com conteúdo, enquadra o conteúdo; mapa vazio (caça 12/11, E14), o RETÂNGULO
    // do mapa — o mapa novo abre com os 4 lados à vista. Nos dois casos, na parte
    // que os painéis deixam livre: antes o conteúdo ia para trás deles.
    // Só com pinos, o mapa ainda está por desenhar (o de dentro do veículo nasce com a "Saída"): também o retângulo, e não um pino do tamanho da tela.
    const soTemPinos = contentBounds({ ...mapa, pins: [] }) === null
    const alvo = (soTemPinos ? mapBoundsRect(mapa) : null) ?? contentBounds(mapa)
    if (alvo === null) return
    const livre = freeArea({ width: ctx.app.screen.width, height: ctx.app.screen.height }, ctx.focusObstaclesRef.current?.() ?? [])
    const enquadrada = fitCamera(alvo, { width: livre.maxX - livre.minX, height: livre.maxY - livre.minY }, FIT_MARGIN, escalaMinimaDoMapa(mapa))
    applyCamera({ ...enquadrada, x: enquadrada.x + livre.minX, y: enquadrada.y + livre.minY }, origin)
  }
  // Fit automático ao ABRIR o mapa (item #9): PixiCanvas monta de novo
  // toda vez que `App.tsx` troca de tela pra 'editor' (Carregar Mapa,
  // Criar, Voltar por portal) — então "no mount" já É "ao abrir o mapa"
  // pra este componente, sem precisar de uma segunda assinatura de
  // `map.id`.
  fitToContent('pedido')
  // Troca de cena: volta à câmera que a cena tinha, ou enquadra a cena
  // vista pela primeira vez (cena vazia mantém a câmera, ver acima).
  // Chegada por pino de viagem: o pino par no centro da tela, no zoom que
  // a cena tinha (ou no de agora) — o mestre vê de cara por onde entrou.
  // "Ir até lá" (lista Objetos do mapa): com `fit`, afasta só o bastante
  // para a caixa do objeto caber na parte que os painéis deixam livre.
  //
  // O "Ir até lá", o "Ir lá" (Grupo, pistas) e a chegada por pino NA MESMA
  // CENA levam a câmera deslizando (`glideDaCamera`, montado junto do zoom
  // adiado, mais abaixo): o mestre vê em que direção o alvo fica. Fica
  // instantâneo o pedido sem ponto (troca de cena pela lista), a chegada
  // em OUTRA cena (o deslize partiria da câmera da anterior), o Seguir
  // (instantâneo por decisão, não briga com o arrasto do jogador) e o
  // movimento reduzido. F e Ctrl+0 nem passam por aqui, e param o deslize
  // em curso como qualquer gesto que mexe na câmera.
  let cenaDoUltimoPedido = cenaAberta()
  ctx.cameraRequestRef.current = ({ camera: requested, focus, fit, passo }) => {
    if (passo !== undefined) {
      // De onde a vista vai parar, e não do meio do caminho: abrir e fechar depressa volta ao mesmo ponto.
      const de = ctx.glideDaCamera.destino() ?? ctx.camera
      const alvo = { ...de, x: de.x + passo.x }
      ctx.glideDaCamera.parar()
      if (passo.suave && !prefersReducedMotion()) ctx.glideDaCamera.deslizar(alvo)
      else applyCamera(alvo, 'pedido')
      return
    }
    // Pedido novo, de qualquer tipo, encerra o deslize em curso.
    ctx.glideDaCamera.parar()
    const cena = cenaAberta()
    const mesmaCena = cena === cenaDoUltimoPedido
    cenaDoUltimoPedido = cena
    if (focus !== undefined) {
      const viewport = { width: ctx.app.screen.width, height: ctx.app.screen.height }
      const obstacles = ctx.focusObstaclesRef.current?.() ?? []
      const base = requested?.scale ?? ctx.camera.scale
      const area = freeArea(viewport, obstacles)
      const scale = fit === undefined ? base : revealScale(base, fit, { width: area.maxX - area.minX, height: area.maxY - area.minY }, FIT_MARGIN)
      const center = freeAreaCenter(viewport, obstacles)
      const alvo = { scale, x: center.x - focus.x * scale, y: center.y - focus.y * scale }
      if (mesmaCena && useFollowStore.getState().playerId === null && !prefersReducedMotion()) ctx.glideDaCamera.deslizar(alvo)
      else applyCamera(alvo, 'pedido')
      return
    }
    if (requested) applyCamera(requested, 'pedido')
    else fitToContent('pedido')
  }
  return { positionWorld, syncTextResolution, textResolutionTask, umaVezPorQuadro, applyCamera, resetZoom, cenaAberta, fitToContent }
}
