import { Graphics } from 'pixi.js'
import { theme } from '../../theme'
import { TOKEN_FRAME_WIDTH, TURN_RING_BEAT_MIN_ALPHA, TURN_RING_BEAT_SCALE, TURN_RING_PULSE_FROM_SCALE } from '../constants'

/*
 * O DESENHO MIÚDO DA FICHA (saiu de `tokensRenderer.ts` na Fase 3 da
 * arrumação, 11/12/2026): o fantasma do "Oculto no editor", o selo do
 * "Volto já", o contorno tracejado do segredo, o nome, o levantar e o anel
 * da vez. O `tokensRenderer.ts` reexporta o que era público.
 * Teste: os `tokensRenderer.*.test.ts` (o anel da vez: `tokensRenderer.vez.test.ts`).
 */

/** Token "Oculto no editor": fantasma bem transparente, mas ainda clicável. */
export const HIDDEN_TOKEN_GHOST_ALPHA = 0.3
const GHOST_DASH_COUNT = 16
const GHOST_OUTLINE_WIDTH = 2
const GHOST_OUTLINE_COLOR = 0xffffff

/**
 * VOLTO JÁ: o disco (círculo ou foto) da ficha de quem saiu da mesa apaga até
 * aqui. Só o disco: o selo e o nome continuam nítidos, e é o selo que diz o
 * porquê — apagado sozinho se confundiria com a ficha oculta.
 */
export const AWAY_TOKEN_ALPHA = 0.55
/** Centro do selo, em fração do raio, no alto à direita do disco. */
const AWAY_SEAL_OFFSET = 0.75
/** Raio do selo em fração do raio da ficha, com piso para ficha pequena. */
const AWAY_SEAL_SCALE = 0.32
const AWAY_SEAL_MIN_RADIUS = 5
/** Selo no estilo do mapa: disco escuro chapado com linha fina clara, e o "pausa" dentro. */
const AWAY_SEAL_FILL = 0x1a1a1a
const AWAY_SEAL_LINE = 0xe8e8e8
const AWAY_SEAL_LINE_WIDTH = 1.5

/**
 * Selo de ausente do Volto já: disco pequeno no alto à direita com duas
 * barras de "pausa". Desenhado no anel da ficha, sem filho novo no wrapper.
 */
export function drawAwaySeal(graphics: Graphics, radius: number): void {
  const sealRadius = Math.max(AWAY_SEAL_MIN_RADIUS, radius * AWAY_SEAL_SCALE)
  const cx = radius * AWAY_SEAL_OFFSET
  const cy = -radius * AWAY_SEAL_OFFSET
  const barWidth = sealRadius * 0.28
  const barHeight = sealRadius * 0.9
  graphics
    .circle(cx, cy, sealRadius)
    .fill({ color: AWAY_SEAL_FILL })
    .stroke({ width: AWAY_SEAL_LINE_WIDTH, color: AWAY_SEAL_LINE })
    .rect(cx - barWidth * 1.5, cy - barHeight / 2, barWidth, barHeight)
    .rect(cx + barWidth * 0.5, cy - barHeight / 2, barWidth, barHeight)
    .fill({ color: AWAY_SEAL_LINE })
}

export const NO_AWAY_TOKENS: ReadonlySet<string> = new Set()

/**
 * Ficha OCULTA PARA JOGADORES (`secret` — escondida pelo mestre ou pelo pedido
 * de esconder-se): o mesmo tracejado claro e fino, mas POR FORA do disco, a
 * esta folga em px de mundo. Por fora para não se confundir com o fantasma do
 * "Oculto no editor" (tracejado na borda) e para continuar visível sobre a foto.
 */
export const SECRET_RING_GAP = 4

/**
 * ROTINA DE NPC: o aro da COR DO JEITO no disco sem foto, por dentro da borda e da seleção (que fica por fora dele), da
 * largura da moldura da foto. Na ficha com foto a cor vai na própria moldura (`tokensRenderer.ts`).
 */
export function desenharAroDoJeito(graphics: Graphics, radius: number, cor: number): void {
  graphics.circle(0, 0, radius - TOKEN_FRAME_WIDTH).stroke({ width: TOKEN_FRAME_WIDTH, color: cor })
}

/** Contorno tracejado: metade de cada fatia do círculo é traço, metade é vão. */
export function strokeDashedCircle(graphics: Graphics, radius: number): void {
  const slice = (Math.PI * 2) / GHOST_DASH_COUNT
  for (let i = 0; i < GHOST_DASH_COUNT; i++) {
    const start = i * slice
    graphics.moveTo(Math.cos(start) * radius, Math.sin(start) * radius)
    graphics.arc(0, 0, radius, start, start + slice / 2)
  }
  graphics.stroke({ width: GHOST_OUTLINE_WIDTH, color: GHOST_OUTLINE_COLOR })
}

/** Fonte do nome do token em px de mundo; na tela nunca abaixo de 11 px (screenLabel.ts). */
export const TOKEN_LABEL_FONT_SIZE = 12

/**
 * FICHA NA MÃO — quanto a ficha cresce enquanto o mestre a arrasta: sai da
 * mesa sem cobrir a vizinha. É o que diferencia "segurando" de "selecionada"
 * (o anel amarelo já diz a segunda).
 */
export const TOKEN_LIFT_SCALE = 1.06
/** Pegar responde no tempo curto do tema; assentar, no base — um pouco mais calmo. */
export const TOKEN_LIFT_MS = Number.parseFloat(theme.motion.fast)
export const TOKEN_SETTLE_MS = Number.parseFloat(theme.motion.base)

/**
 * ANEL DA VEZ (batalha F1, decisão Q4) — quando a vez passa, o anel chega de
 * fora, maior e transparente, e fecha sobre a ficha seguinte: o olho vai
 * direto para quem joga, mesmo num mapa cheio. Enquanto é a vez, uma batida
 * curta a cada `TURN_RING_BEAT_EVERY_MS`, contada por um `setTimeout` — o
 * relógio de quadros do Pixi só roda durante a chegada e a batida, nunca o
 * tempo todo. Movimento reduzido: só o anel parado.
 */
export const TURN_RING_PULSE_MS = Number.parseFloat(theme.motion.base)
/** Nome (`Container.label`) do anel da vez no wrapper — é por ele que um teste o acha. */
export const TURN_RING_LABEL = 'vez'

/** Uma animação do anel em curso: a chegada (vez trocou) ou a batida (a vez continua). */
export interface PulsoDaVez {
  id: string
  start: number
  tipo: 'chegada' | 'batida'
}

/** O anel da vez num ponto da chegada: `k` 0 = de fora, transparente; 1 = assentado. */
export function poseDaChegada(ring: Graphics, k: number): void {
  ring.scale.set(TURN_RING_PULSE_FROM_SCALE + (1 - TURN_RING_PULSE_FROM_SCALE) * k)
  ring.alpha = k
}

/** O anel num ponto da batida: cresce e apaga até o meio, e volta. `t` 0 e 1 = parado. */
export function poseDaBatida(ring: Graphics, t: number): void {
  const onda = Math.sin(Math.PI * t)
  ring.scale.set(1 + (TURN_RING_BEAT_SCALE - 1) * onda)
  ring.alpha = 1 - (1 - TURN_RING_BEAT_MIN_ALPHA) * onda
}
