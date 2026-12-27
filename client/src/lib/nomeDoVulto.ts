import type { Token } from '../types/map'

/**
 * O rótulo que a mesa lê embaixo da ficha sem rosto, a cor dela e a conta de quem é vulto. Mora sozinho porque o registro da batalha só
 * precisa disto, e `tokenVulto.ts` mede distância pela grade (`pixi/`): por lá o Pixi entrava no núcleo da nuvem (`nuvem/pureza.test.ts`).
 */
export const VULTO_NAME = 'Vulto'

/** Cinza chapado do disco sem rosto: fora da paleta do painel, para não se confundir com uma cor escolhida. */
export const VULTO_COLOR = '#6f747c'

/** As duas fichas sem rosto do recorte: a de longe (`tokenAsVulto`) e a do escuro (`asShadow`), que é a única a sair com a cor `null`. */
export function ehVulto({ name, color, image, imageData }: Pick<Token, 'name' | 'color' | 'image' | 'imageData'>): boolean {
  if (image !== null || (imageData ?? null) !== null) return false
  return (name === VULTO_NAME && color === VULTO_COLOR) || (name === '' && color === null)
}
