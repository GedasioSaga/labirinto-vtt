/**
 * A ONDA DO GESTO (P31): o que o gesto da cidade mudou aparece em círculo, a partir de onde a mão soltou. Quem faz o gesto
 * marca a origem antes de o mapa mudar, e o desenho da cidade a pega uma vez só (`pixi/cidade/cidadeNoMapa.ts`).
 */
export interface OndaDaCidade {
  /** Em casas da grade da cidade. */
  readonly x: number
  readonly y: number
  readonly dura: number
}

export const ONDA_DO_GESTO_MS = 540

let marcada: OndaDaCidade | null = null

export const marcarOnda = (onda: OndaDaCidade | null): void => {
  marcada = onda
}

export function pegarOnda(): OndaDaCidade | null {
  const onda = marcada
  marcada = null
  return onda
}
