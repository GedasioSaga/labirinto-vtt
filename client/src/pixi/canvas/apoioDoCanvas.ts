import { MARQUEE_DRAG_THRESHOLD_SCREEN_PX } from '../../lib/areaSelection'
import type { FloorPiece } from '../../types/map'

/**
 * As constantes e as funções pequenas do topo do `PixiCanvas.tsx` que o
 * `useEffect` dele e os módulos de `canvas/` dividem (Fase 3 da arrumação).
 * Saíram sem mudar valor nem texto.
 */

/** Subamostras por eixo do render fiel: 4×4 é o que reproduz o antisserrilhado dos mapas de referência. */
export const MINIMAP_RASTER_SAMPLES = 4
/** TERRENO ALTO: espera máxima para a ficha do térreo que anda aparecer na planta borrada do editor (fica borrada: não pede todo quadro). */
export const FOLGA_DA_PLANTA_MS = 200
/** O traçado ponto a ponto que ficou aberto quando o mestre trocou de cena ou de piso. */
export const TRACADO_DE_OUTRO_LUGAR_TEXT = 'Traçado descartado: ele era da cena ou do piso de antes'

/** Referência estável: camada oculta não força recalcular o contorno a cada redraw. */
export const EMPTY_FLOOR: FloorPiece[] = []
/** Sem Chão Liso desenhado (modo imagem): a mesma lista vazia, para o entorno da água ficar guardado. */
export const SEM_CHAO_DA_AGUA: readonly FloorPiece[] = []
/** CAMADAS: faixas cujo renderer é um só (cache por id) e só MUDA a vista de nó; o nó criado que sai devolve as vistas ao de hoje. */
export const FAIXAS_DE_VISTA_UNICA: ReadonlySet<string> = new Set(['tokensContainer', 'telhadosContainer'])
/** Grade FORA do piso no editor: bem apagada e clara. A cor do usuário (escura,
 *  feita para aparecer sobre o chão) some no fundo 0x2b2b2b. */
export const OUTSIDE_FLOOR_GRID_COLOR = 0xd8d8d8
export const OUTSIDE_FLOOR_GRID_ALPHA = 0.08

/**
 * Até onde o Alt+arrastar ainda é clique, em px de TELA: a mesma folga que
 * separa o clique do laço na ferramenta Selecionar
 * (`MARQUEE_DRAG_THRESHOLD_SCREEN_PX`). Dentro dela nada nasce e nada anda.
 */
export const ALT_CLONE_DRAG_SCREEN_PX = MARQUEE_DRAG_THRESHOLD_SCREEN_PX

/** O valor de uma geração à parte da exportação; a que falhou vira `null` (o PNG sai sem ela) e fica no console. */
export function valorOuNada<T>(resultado: PromiseSettledResult<T | null>, aviso: string): T | null {
  if (resultado.status === 'fulfilled') return resultado.value
  console.warn(aviso, resultado.reason)
  return null
}

/** `prefers-reduced-motion` do sistema: ligado, nada do mapa anima (ficha, anel da vez, câmera). */
export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

/** Fundo do canvas do editor; é também o fundo da imagem exportada (fora do chão). */
export const EDITOR_BACKGROUND_COLOR = 0x2b2b2b
