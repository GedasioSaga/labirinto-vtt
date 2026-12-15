import type { StorageLike } from '../playerConnection'

// Os ajustes de visão do jogador (`PlayerPanel.tsx`): o que vale por padrão e o que fica guardado no aparelho.

export interface PlayerViewSettings {
  /**
   * Quanto do explorado fora da visão continua visível: o brilho da tinta fria
   * do lembrado (`tintaDoLembrado`, `pixi/mapaDePenumbra.ts`); no modo leve, 1 − alpha do véu preto.
   */
  exploredBrightness: number
  showGrid: boolean
  /** Nomes das salas, textos da ferramenta Texto e rótulos dos tokens. */
  showNames: boolean
  /**
   * "Câmera segue minha ficha": soltar a própria ficha perto da borda recentra
   * a câmera nela. Ausente = o jogador nunca escolheu, e vale o padrão do
   * aparelho (`followsOwnToken`). Ausente também não vai para o armazenamento:
   * quem troca de aparelho leva o padrão do aparelho novo.
   */
  followOwnToken?: boolean
  /**
   * "Efeitos do mapa": o relevo (luz e sombras, `lib/relevo.ts`), as texturas
   * e as nuvens (`lib/nuvens.ts`) no mapa de continente. Ausente = ligado; desligar é o modo leve do celular fraco.
   * Só a escolha feita vai para o armazenamento, como `followOwnToken`.
   */
  mapEffects?: boolean
  /**
   * "Efeitos do corpo": a borda da vida baixa, o verde do veneno e o balanço do bêbado (O CORPO NA TELA,
   * `regras/corpoNaTela.ts`). Ausente = ligado (o mestre é quem liga cada um); desligar é para quem enjoa.
   */
  corpoNaTela?: boolean
}

/** O jogador quer os efeitos do mapa? Ligados até ele desligar. */
export function efeitosDoMapaLigados(settings: PlayerViewSettings): boolean {
  return settings.mapEffects !== false
}

/** O jogador quer os efeitos do corpo na tela? Ligados até ele desligar. */
export function efeitosDoCorpoLigados(settings: PlayerViewSettings): boolean {
  return settings.corpoNaTela !== false
}

/** Tela de toque: o dedo é quem arrasta a ficha até a borda, e ali a câmera seguir é o padrão. */
const TOUCH_QUERY = '(pointer: coarse)'

/**
 * A câmera segue a própria ficha? A escolha do jogador, quando há; sem ela,
 * ligado no celular (dedo) e desligado no notebook (mouse), como no relato da
 * Fabi (torre, lote 1, n. 47). Sem `matchMedia` (jsdom), vale o notebook.
 */
export function followsOwnToken(settings: PlayerViewSettings): boolean {
  if (settings.followOwnToken !== undefined) return settings.followOwnToken
  return typeof window.matchMedia === 'function' && window.matchMedia(TOUCH_QUERY).matches
}

export const EXPLORED_BRIGHTNESS_MIN = 0.3
export const EXPLORED_BRIGHTNESS_MAX = 0.8
export const EXPLORED_BRIGHTNESS_STEP = 0.05
// Grade desligada por padrão: o mapa do jogador segue o minimapa limpo do editor.
// Brilho do explorado em 45%: o das sombras novas que o mestre aprovou (12/11/2026); era 55%.
export const DEFAULT_PLAYER_SETTINGS: PlayerViewSettings = { exploredBrightness: 0.45, showGrid: false, showNames: true }
export const PLAYER_SETTINGS_KEY = 'labirinto.jogador.ajustes'
/**
 * Versão do que vai guardado. Ajuste guardado SEM versão é de antes das
 * sombras novas: nele, 55% é o padrão de então, que o jogador nunca mexeu (o
 * ajuste é guardado inteiro quando ele mexe em qualquer coisa do painel), e
 * vira o padrão de agora. Guardado com versão, 55% é escolha dele e fica.
 */
const PLAYER_SETTINGS_VERSION = 2
const OLD_DEFAULT_EXPLORED_BRIGHTNESS = 0.55
/** Folga da comparação com o padrão antigo: o valor guardado é o mesmo literal, mas veio de texto. */
const BRIGHTNESS_EPSILON = 1e-6

export function clampBrightness(value: number): number {
  return Math.min(EXPLORED_BRIGHTNESS_MAX, Math.max(EXPLORED_BRIGHTNESS_MIN, value))
}

/** O brilho guardado; o 55% de um ajuste de antes da versão vira o padrão de agora. */
function storedBrightness(value: number, versao: unknown): number {
  const deAntes = versao !== PLAYER_SETTINGS_VERSION
  if (deAntes && Math.abs(value - OLD_DEFAULT_EXPLORED_BRIGHTNESS) < BRIGHTNESS_EPSILON) return DEFAULT_PLAYER_SETTINGS.exploredBrightness
  return clampBrightness(value)
}

/** Ajuste salvo vem de fora do código: campo ausente ou fora do formato cai no padrão, nunca lança. */
export function loadPlayerSettings(storage: StorageLike | null): PlayerViewSettings {
  let raw: string | null = null
  try {
    raw = storage?.getItem(PLAYER_SETTINGS_KEY) ?? null
  } catch {
    return { ...DEFAULT_PLAYER_SETTINGS }
  }
  if (raw === null) return { ...DEFAULT_PLAYER_SETTINGS }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ...DEFAULT_PLAYER_SETTINGS }
  }
  if (typeof parsed !== 'object' || parsed === null) return { ...DEFAULT_PLAYER_SETTINGS }
  // `parsed` é um objeto não nulo (conferido acima); os campos são lidos como `unknown` e conferidos um a um.
  const { exploredBrightness, showGrid, showNames, followOwnToken, mapEffects, corpoNaTela, versao } = parsed as Record<string, unknown>
  const settings: PlayerViewSettings = {
    exploredBrightness:
      typeof exploredBrightness === 'number' && Number.isFinite(exploredBrightness)
        ? storedBrightness(exploredBrightness, versao)
        : DEFAULT_PLAYER_SETTINGS.exploredBrightness,
    showGrid: typeof showGrid === 'boolean' ? showGrid : DEFAULT_PLAYER_SETTINGS.showGrid,
    showNames: typeof showNames === 'boolean' ? showNames : DEFAULT_PLAYER_SETTINGS.showNames,
  }
  // Só a escolha feita entra: sem ela o padrão continua sendo o do aparelho.
  if (typeof followOwnToken === 'boolean') settings.followOwnToken = followOwnToken
  if (typeof mapEffects === 'boolean') settings.mapEffects = mapEffects
  if (typeof corpoNaTela === 'boolean') settings.corpoNaTela = corpoNaTela
  return settings
}

/** Armazenamento cheio ou bloqueado (aba anônima) não pode derrubar a partida. */
export function savePlayerSettings(storage: StorageLike | null, settings: PlayerViewSettings): void {
  try {
    storage?.setItem(PLAYER_SETTINGS_KEY, JSON.stringify({ ...settings, versao: PLAYER_SETTINGS_VERSION }))
  } catch {
    // Sem persistência: o ajuste vale só nesta aba.
  }
}
