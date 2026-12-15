/**
 * O CORPO NA TELA na câmera do jogador: o tremor do veneno e o balanço do bêbado mexem no `world` do Pixi, nunca no
 * canvas por CSS (conselho, PLANO.md §2). Os toques acham o mapa por `world.toLocal`, então o clique continua no
 * lugar com a vista balançando. `applyCamera` (`vista/cameraDaCena.ts`) põe o mundo por `posicionarMundo`, com o
 * deslocamento de agora: nenhum caminho da câmera (pinça, enquadrar, seguir) apaga o balanço no meio do quadro.
 *
 * Esta é a camada que o impacto na tela (ideia 17, bloco C3) vai reaproveitar: um deslocamento por cena, somado aqui.
 */
import type { Application } from 'pixi.js'
import { snapToPhysicalPixel } from '../../pixi/pixelAlign'
import { SEM_EFEITOS_DO_CORPO, type EfeitosDoCorpo } from '../../regras/corpoNaTela'
import type { Scene } from '../vista/cena'
import { prefersReducedMotion } from '../vista/constantes'
import { aproximar, CAMERA_PARADA, deslocamentoDoCorpo, type DeslocamentoDaCamera } from './movimentoDoCorpo'

type CenaDaCamera = Pick<Scene, 'world' | 'camera' | 'app'>

interface CorpoDaCena {
  verde: number
  balanco: number
  ultimo: number
  deslocamento: DeslocamentoDaCamera
}

/** Entrada e saída do efeito: ~0,6 s até quase inteiro. */
const TAU_DA_ENTRADA_MS = 200
/** Quadro perdido (aba escondida) não vira salto: o passo do tempo vai a no máximo 0,1 s. */
const PASSO_MAX_MS = 100

const corpos = new WeakMap<CenaDaCamera, CorpoDaCena>()

/** O deslocamento de agora desta cena (parada sem o corpo na tela ligado). */
export function deslocamentoDaCena(scene: CenaDaCamera): DeslocamentoDaCamera {
  return corpos.get(scene)?.deslocamento ?? CAMERA_PARADA
}

/**
 * Põe o mundo na câmera, mais o deslocamento do corpo. Parado: o pixel físico inteiro de sempre (traço fino
 * alinhado, `pixelAlign.ts`). Girando: em volta do centro da tela, sem o encaixe (o giro já sai do pixel).
 */
export function posicionarMundo(scene: CenaDaCamera): void {
  const { world, camera, app } = scene
  const d = deslocamentoDaCena(scene)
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
 * Liga o relógio do corpo na câmera desta cena. `ler` devolve os efeitos de agora (a prop `corpoNaTela` da tela).
 * Sem efeito, cada quadro só compara números e sai. O relógio se solta sozinho quando o mundo é destruído.
 */
export function ligarCorpoNaCamera(app: Application, scene: Scene, ler: () => EfeitosDoCorpo | undefined): void {
  const corpo: CorpoDaCena = { verde: 0, balanco: 0, ultimo: performance.now(), deslocamento: CAMERA_PARADA }
  corpos.set(scene, corpo)
  const tick = () => {
    if (scene.world.destroyed) {
      app.ticker.remove(tick)
      return
    }
    const agora = performance.now()
    const passo = Math.min(agora - corpo.ultimo, PASSO_MAX_MS)
    corpo.ultimo = agora
    const reduzido = prefersReducedMotion()
    const alvo = reduzido ? SEM_EFEITOS_DO_CORPO : (ler() ?? SEM_EFEITOS_DO_CORPO)
    corpo.verde = aproximar(corpo.verde, alvo.verde, passo, TAU_DA_ENTRADA_MS)
    corpo.balanco = aproximar(corpo.balanco, alvo.balanco, passo, TAU_DA_ENTRADA_MS)
    const deslocamento = deslocamentoDoCorpo(corpo, agora, reduzido)
    const antes = corpo.deslocamento
    if (deslocamento.dx === antes.dx && deslocamento.dy === antes.dy && deslocamento.rot === antes.rot) return
    corpo.deslocamento = deslocamento
    posicionarMundo(scene)
    // Para a prova (o gráfico a cada 0,1 s) e para a jornada: o deslocamento de agora, como o `dataset.camera`.
    app.canvas.dataset.corpo = `${deslocamento.dx.toFixed(2)} ${deslocamento.dy.toFixed(2)} ${deslocamento.rot.toFixed(4)}`
  }
  app.ticker.add(tick)
}
