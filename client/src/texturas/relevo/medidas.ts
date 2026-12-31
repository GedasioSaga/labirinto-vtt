/** AS MEDIDAS DA PINTURA DO RELEVO, as mesmas no worker, na imagem exportada e no palco. */
import { DIRECAO_DA_SOMBRA } from '../../lib/sombra'
import type { MaterialDoRelevo } from '../../types/mapa/relevo'

export const LADO_DO_AZULEJO = 256
/** Pixels por quadrado no nível 0. */
export const PX = 64
/** Níveis de zoom: cada um vale o dobro do chão do anterior. */
export const NIVEIS = 5
export const ladoEmQuadrados = (nivel: number): number => (LADO_DO_AZULEJO * 2 ** nivel) / PX

/** Quantos quadrados de sombra cada 1 de altura faz. */
export const SOMBRA_COMPRIDA = 1.15
export const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]

/** A cor de cada material no pincel, na amostra do cartão e na miniatura. */
export const TINTA_DO_MATERIAL: Readonly<Record<MaterialDoRelevo, number>> = { grama: 0x7fae4e, terra: 0xa47c58, pedra: 0xb9b0a1, areia: 0xdcc27f, neve: 0xf2f7fb, vulcanica: 0x5b4f57, gelo: 0xa9d8ea, cinza: 0x8c8480 }

/** A tinta do material como o CSS a lê. */
export const tintaEmHex = (tinta: number): string => `#${tinta.toString(16).padStart(6, '0')}`

/** De que cor é o mato, a rocha e o chão de cada célula: `plano << 4 | material`. */
export const NA_BASE = 1
export const NO_CHAO = 2
const DO_PLANO = 4
export const tintaDe = (plano: number, material: number): number => (plano << DO_PLANO) | material
export const planoDaTinta = (tinta: number): number => tinta >> DO_PLANO
export const materialDaTinta = (tinta: number): number => tinta & ((1 << DO_PLANO) - 1)

export type Rgb = readonly [number, number, number]
export const lerCor = (cor: string): Rgb => [parseInt(cor.slice(1, 3), 16), parseInt(cor.slice(3, 5), 16), parseInt(cor.slice(5, 7), 16)]
