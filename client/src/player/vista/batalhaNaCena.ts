/** MODO BATALHA na cena do jogador: o chão da batalha, o anel da vez e o Judge (saíram do `PlayerView.tsx`, Fase 3). */
import { theme } from '../../theme'
import { Graphics } from 'pixi.js'
import type { MapData } from '../../types/map'
import type { JudgeNaCena } from '../../lib/batalha/judge'
import {
  TURN_RING_BEAT_EVERY_MS,
  TURN_RING_BEAT_MIN_ALPHA,
  TURN_RING_BEAT_MS,
  TURN_RING_BEAT_SCALE,
  TURN_RING_PULSE_FROM_SCALE,
} from '../../pixi/constants'
import { desenharAnel } from '../../pixi/drawMarcasDoCampo'
import type { CampoDaBatalha } from '../../lib/batalha/marcasNoCampo'
import type { KnownArea } from '../../lib/knownPath'
import { mirasParaDesenhar, useMiraNoMapa } from '../../stores/batalha/miraNoMapa'
import type { MuralhaDaZona } from '../../lib/batalha/combate'
import { prefersReducedMotion } from './constantes'
import { tokenRadius } from './fichas'
import type { Scene } from './cena'

/**
 * CAMPO DE BATALHA: as casas ao alcance da ficha dele que tem a vez e os fios
 * (golpe esperando a reação, contra-ataque), com o último mapa e campo. Sem
 * mudança (as mesmas casas, as mesmas pontas, o mesmo zoom), nada desenha.
 */
export function desenharChaoDaBatalha(scene: Scene): void {
  const chao = scene.chaoDaBatalha
  const escala = scene.camera.scale
  // Fase E: com golpe na mira, as casas dele no chão e o alcance de andar some (como no protótipo); hexagonal, sem casas.
  scene.alcanceDoGolpe.desenhar(chao === null || chao.map.gridShape === 'hex' ? [] : mirasParaDesenhar(useMiraNoMapa.getState()), escala)
  const casasDoAlcance = scene.alcanceDoGolpe.temMira() ? null : (chao?.casas ?? null)
  scene.alcance.desenhar(casasDoAlcance, chao?.map.grid ?? 0, escala)
  // L7 (MUR): as casas do alcance de andar desenhado ("col,row" por espaço; vazio = nenhum), para a jornada conferir a Muralha.
  const textoDoAlcance = casasDoAlcance === null ? '' : casasDoAlcance.map((casa) => `${casa.col},${casa.row}`).join(' ')
  if (scene.app.canvas.dataset.alcanceDeAndar !== textoDoAlcance) scene.app.canvas.dataset.alcanceDeAndar = textoDoAlcance
  scene.fios.desenhar(
    chao?.campo?.fios ?? null,
    (tokenId) => {
      const token = chao?.map.tokens.find((t) => t.id === tokenId)
      if (chao === null || token === undefined || scene.tokenViews.get(tokenId)?.wrapper.visible === false) return null
      return { x: token.x, y: token.y, raio: (chao.map.grid * token.size) / 2 }
    },
    escala,
  )
}

/**
 * CAMPO DE BATALHA: lê de novo o que o chão desenha (o mapa, o campo e as casas da vez) e desenha. L7 (MUR): as
 * `muralhas` que o host mandou ficam fora do alcance, que dá a volta nelas (como a prévia do passo e o host).
 * `conhecido`: o que ela já viu. Fora disto o terreno não pesa, como no host: o contorno que encolhe na névoa contaria a água.
 */
export function sincronizarChaoDaBatalha(scene: Scene, map: MapData, campo: CampoDaBatalha | null, alcanceDaVez: { tokenId: string; sobra: number } | null, muralhas: readonly MuralhaDaZona[] | undefined, conhecido: KnownArea): void {
  const casas = scene.calcularAlcance(map, alcanceDaVez?.tokenId ?? null, alcanceDaVez?.sobra ?? null, muralhas, conhecido)
  scene.chaoDaBatalha = { map, campo, casas }
  desenharChaoDaBatalha(scene)
}

/** MODO BATALHA (B5): a grade de batalha segue a câmera; dentro da folga já desenhada, não refaz nada. */
export function ajustarGradeDaBatalhaAVista(scene: Scene): void {
  const { camera } = scene
  const { width, height } = scene.app.screen
  const vista = { left: -camera.x / camera.scale, top: -camera.y / camera.scale, right: (width - camera.x) / camera.scale, bottom: (height - camera.y) / camera.scale }
  scene.gradeDaBatalha.ajustarAVista(vista, camera.scale, scene.app.renderer.resolution)
}

/** BATALHA F1: a chegada do anel dura o mesmo que a do mestre (`pixi/tokensRenderer.ts`). */
export const ANEL_DA_VEZ_CHEGADA_MS = Number.parseFloat(theme.motion.base)
/** Nome (`Container.label`) do anel da vez: é por ele que um teste o acha. */
export const ANEL_DA_VEZ_LABEL = 'vez'

export function novoAnelDaVez(): Graphics {
  const anel = new Graphics()
  anel.label = ANEL_DA_VEZ_LABEL
  anel.visible = false
  return anel
}

/**
 * O anel num ponto da animação — as mesmas poses do mestre, repetidas aqui
 * para a tela do jogador não importar o renderer do mestre (que traz o
 * Tauri). Chegada: `t` 0 = de fora e transparente, 1 = assentado. Batida:
 * cresce e apaga até o meio, e volta.
 */
export function poseDoAnelDaVez(anel: Graphics, tipo: 'chegada' | 'batida', t: number): void {
  if (tipo === 'chegada') {
    const k = 1 - (1 - t) ** 3
    anel.scale.set(TURN_RING_PULSE_FROM_SCALE + (1 - TURN_RING_PULSE_FROM_SCALE) * k)
    anel.alpha = k
    return
  }
  const onda = Math.sin(Math.PI * t)
  anel.scale.set(1 + (TURN_RING_BEAT_SCALE - 1) * onda)
  anel.alpha = 1 - (1 - TURN_RING_BEAT_MIN_ALPHA) * onda
}

/**
 * Põe o anel na ficha da vez (filho do wrapper dela, por baixo do disco: fica
 * por fora, sem cobrir nome nem barra). Vez que ele não vê, ficha fora da
 * visão ou pino de continente: anel escondido. A vez que TROCA chega pulsando
 * (movimento reduzido: parada).
 */
export function syncAnelDaVez(scene: Scene, map: MapData, vezTokenId: string | null, now: number): void {
  const anel = scene.anelDaVez
  const trocou = scene.vezAnterior !== undefined && scene.vezAnterior !== vezTokenId
  scene.vezAnterior = vezTokenId
  const token = vezTokenId === null ? undefined : map.tokens.find((candidato) => candidato.id === vezTokenId)
  const view = token === undefined ? undefined : scene.tokenViews.get(token.id)
  if (token === undefined || view === undefined || !view.wrapper.visible || typeof token.pino === 'string') {
    anel.visible = false
    scene.vezDoAnel = null
    scene.pulsoDaVez = null
    return
  }
  // Logo abaixo do disco: por baixo da foto e por cima da AURA DA FICHA (o filho 0, a camada mais de trás).
  if (anel.parent !== view.wrapper) view.wrapper.addChildAt(anel, view.photoMask.parent === view.wrapper ? view.wrapper.getChildIndex(view.photoMask) : 0)
  // CAMPO DE BATALHA (19/11): latão entre contornos escuros, por fora do anel do lado.
  const raio = scene.campo.raioDoAnelDe(token.id, tokenRadius(token, map.grid))
  if (raio !== scene.raioDoAnel) {
    anel.clear()
    desenharAnel(anel, raio, false)
    scene.raioDoAnel = raio
  }
  anel.visible = true
  if (scene.vezDoAnel !== token.id || trocou) {
    scene.vezDoAnel = token.id
    scene.proximaBatida = now + TURN_RING_BEAT_EVERY_MS
    scene.pulsoDaVez = trocou && !prefersReducedMotion() ? { start: now, tipo: 'chegada' } : null
    poseDoAnelDaVez(anel, 'chegada', scene.pulsoDaVez === null ? 1 : 0)
  }
}

/**
 * BATALHA F3: o Judge na posição do `batalha.estado`, virado para a ficha da
 * vez que ESTE jogador vê. Vez de ficha que ele não vê: fica olhando para onde
 * estava (Q8: não denuncia onde está o escondido).
 */
export function syncJudge(scene: Scene, map: MapData, judge: JudgeNaCena | null, vezTokenId: string | null): void {
  const token = vezTokenId === null ? undefined : map.tokens.find((candidato) => candidato.id === vezTokenId)
  const view = token === undefined ? undefined : scene.tokenViews.get(token.id)
  const alvo = token !== undefined && view !== undefined && view.wrapper.visible ? { x: token.x, y: token.y } : null
  scene.judge.definir({ judge, tamanhoDaCasa: map.grid, alvo })
}

/** Um quadro do anel: a animação em curso, ou a batida quando chega a hora. Sem vez, nada. */
export function passoDoAnelDaVez(scene: Scene, now: number): void {
  if (scene.vezDoAnel === null) return
  let pulso = scene.pulsoDaVez
  if (pulso === null) {
    if (now < scene.proximaBatida) return
    scene.proximaBatida = now + TURN_RING_BEAT_EVERY_MS
    // Lido só na hora da batida (a cada 3 s): a pessoa pode mudar com a tela aberta.
    if (prefersReducedMotion()) return
    pulso = { start: now, tipo: 'batida' }
    scene.pulsoDaVez = pulso
  }
  const duracao = pulso.tipo === 'chegada' ? ANEL_DA_VEZ_CHEGADA_MS : TURN_RING_BEAT_MS
  const t = duracao <= 0 ? 1 : Math.min(1, Math.max(0, (now - pulso.start) / duracao))
  poseDoAnelDaVez(scene.anelDaVez, pulso.tipo, t)
  if (t >= 1) {
    scene.pulsoDaVez = null
    poseDoAnelDaVez(scene.anelDaVez, 'chegada', 1)
  }
}
