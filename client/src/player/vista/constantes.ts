/** Constantes e listas vazias estáveis da tela do jogador (saíram do `PlayerView.tsx`, Fase 3). */
import type { CSSProperties } from 'react'
import { theme } from '../../theme'
import type { Renderer } from 'pixi.js'
import type { Prop, RegionPoint, Token } from '../../types/map'
import type { Rgb } from '../../lib/minimapRaster'
import type { PlayerHazard } from '../../lib/hazards'
import type { PlayerAreaTrigger } from '../../lib/areaTriggers'
import { ehEstrelaDeItem } from '../../lib/itemNoMapa'
import type { NoLugarDoEscuro } from '../../pixi/fundoDaCena'
import { multiplySemTamparOFundo } from '../../pixi/multiplySemTamparOFundo'
import { ensinarPorTras } from '../../pixi/pintarPorTras'
import type { DestinationMark, SignalMark } from '../../lib/signals'
import type { LaserTrail, RemoteLaser } from '../../lib/laser'
import type { PersonalNote } from '../personalNotes'

/** TERRENO ALTO: referência estável para "nenhuma ficha do piso de cima". */
export const SEM_FICHAS_DE_CIMA: readonly Token[] = []

export const RASTER_SAMPLES = 4
export const FIT_MARGIN = 24
/** Distância do rótulo da régua até a ponta, em px de tela: não cobre o próprio dedo/cursor. */
export const MEASURE_LABEL_OFFSET_PX = 12
/** Fundo do mapa, igual ao do canvas do editor. */
export const MAP_BACKGROUND = 0x2b2b2b

/** Movimento reduzido no sistema: a ficha vai direto ao ponto novo, sem deslizar. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}
export const MAP_BACKGROUND_RGB: Rgb = [0x2b, 0x2b, 0x2b]
/** Fora do retângulo do mapa: mais escuro que o fundo, para a borda do mapa ler. */
export const OUTSIDE_BACKGROUND = 0x111111

/**
 * TERRENO ALTO: o fundo do canvas, opaco (o de sempre) ou transparente (a tela de cima, com a vista do piso
 * de baixo por trás). Transparente é PRETO com alfa 0: o Pixi limpa com a cor sem multiplicar pelo alfa, e o
 * cinza de fora com alfa 0 somava 17 a cada canal da vista de baixo (o canvas é de alfa pré-multiplicado).
 * O multiply também passa a guardar o alfa (`multiplySemTamparOFundo`). Opaco: tudo como antes.
 * O "Fundo no lugar do escuro" também a usa: o fundo da cena entra por último, por trás do mapa (`pintarPorTras.ts`).
 */
export function aplicarFundoDoCanvas(renderer: Renderer, transparente: boolean): void {
  renderer.background.color = transparente ? 0x000000 : OUTSIDE_BACKGROUND
  renderer.background.alpha = transparente ? 0 : 1
  multiplySemTamparOFundo(renderer, transparente)
  ensinarPorTras(renderer)
}

/** Onde o fundo da cena entra (`pixi/fundoDaCena.ts`). A tela já transparente com um dos 15 fundos é a de quem está no alto, com o piso de baixo por trás. */
export const lugarDoFundo = ({ fundoNoEscuro, fundoTransparente }: { readonly fundoNoEscuro: boolean; readonly fundoTransparente: boolean }): NoLugarDoEscuro =>
  fundoNoEscuro && fundoTransparente ? 'soNoNuncaVisto' : fundoNoEscuro
export const DEFAULT_FLOOR: Rgb = [200, 200, 200]
/** Destaque da porta que o token alcança: sem ele ninguém descobre que dá para tocar na porta. */
export const DOOR_HINT_COLOR = 0xe8c170
export const DOOR_HINT_ALPHA = 0.45
export const DOOR_HINT_WIDTH_PX = 10
/** Raio do toque na porta, em px de TELA: dedo em celular erra por alguns px. */
export const DOOR_TAP_TOLERANCE_PX = 18
export const HEX_COLOR = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i

/** O objeto ganha a silhueta chapada: nem o item no chão com imagem, nem a estrela do item, nem o vídeo (o desenho deles é outro). */
export function temSilhueta(prop: Prop): boolean {
  return prop.item?.imagem === undefined && !ehEstrelaDeItem(prop) && prop.video === undefined
}

/** Referência estável para o padrão da prop: sem sinais, nada muda entre renders. */
export const NO_SIGNALS: readonly SignalMark[] = []
export const NO_DESTINATIONS: readonly DestinationMark[] = []
export const NO_PERSONAL_NOTES: readonly PersonalNote[] = []
export const NO_PLAYER_LASERS: readonly RemoteLaser[] = []
export const NO_OWN_LASER: LaserTrail = { points: [], on: false }
/** Rótulo da ponta do próprio laser: o nome de quem aponta é o dos outros, o seu é "Você". */
export const OWN_LASER_LABEL = 'Você'

/**
 * VÉU DA CHEGADA: cobre o mapa no instante da troca e some, e o lugar novo
 * surge em vez de saltar de um quadro para o outro. Fixo como o container do
 * mapa e logo depois dele, sem z-index: fica acima do canvas e abaixo de todo
 * o HUD (z-index de 5 a 40 em player.css). Estilo aqui, como o do container,
 * porque é parte da tela do mapa.
 */
export const VEIL_STYLE: CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: `var(--lb-color-stone-sunken, ${theme.color.stoneSunken})`,
  opacity: 0,
  pointerEvents: 'none',
}
/** Cobre de uma vez e some: o primeiro quadro já esconde o corte. Só opacidade, que roda no compositor. */
export const VEIL_KEYFRAMES: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }]
/** Saída da tela: a curva de desaceleração e a duração base dos tokens de movimento. */
export const VEIL_TIMING: KeyframeAnimationOptions = { duration: Number.parseFloat(theme.motion.base), easing: theme.motion.ease }

/** Referência estável: sem zonas, o redesenho não repinta a camada a cada snapshot. */
export const NO_CONCEALED: RegionPoint[][] = []
/** Mesmo motivo, para a zona de perigo. */
export const NO_HAZARDS: readonly PlayerHazard[] = []
/** Mesmo motivo, para o gatilho de área. */
export const NO_TRIGGERS: readonly PlayerAreaTrigger[] = []
/** Referência estável: sem ninguém esperando, o redesenho não dispara à toa. */
export const NO_WAITING: readonly string[] = []
/** Mesmo motivo, para as portas por atravessar. */
export const NO_DOORS_TO_CROSS: readonly string[] = []

/**
 * Quantas perdas de contexto WebGL seguidas, dentro de `JANELA_DAS_PERDAS_MS`,
 * a tela aguenta remontando o mapa. Acima disso o aparelho não segura o
 * WebGL: remontar de novo só faria o mapa piscar para sempre, então a PlayerView
 * lança e o `PlayerErrorBoundary` mostra "O mapa parou de ser desenhado".
 */
export const MAX_PERDAS_DE_CONTEXTO = 3
export const JANELA_DAS_PERDAS_MS = 60_000
