/** AS CORES DAS BASES NO CÉU (30/12/2026): o ferro quase preto, os três metais da beira, a pedra clara, a rocha e a janela âmbar. */
import type { MetalDaPlataforma } from '../../types/mapa/chaoEAgua'
import { rgb, type Rgb } from '../ruido'

export const FERRO_NEGRO: Rgb = rgb('#363a42')
export const FERRO_CLARO: Rgb = rgb('#5a5f69')
export const FUNDO_DO_VAO: Rgb = rgb('#171a22')
export const COBRE_DO_CANO: Rgb = rgb('#96643f')
export const AMBAR: Rgb = rgb('#f0b45c')
export const AMBAR_CLARO: Rgb = rgb('#ffe2a0')
export const PEDRA_CLARA: Rgb = rgb('#a8a49b')
export const PEDRA_FUNDA: Rgb = rgb('#6d6c6d')
export const ROCHA: Rgb = rgb('#75695c')
export const ROCHA_FUNDA: Rgb = rgb('#453f3d')
export const RAIZ: Rgb = rgb('#5c4733')
export const MUSGO: Rgb = rgb('#5d7044')

/** O metal novo, o gasto dele e o fundo do risco. */
export const CORES_DO_METAL: Readonly<Record<MetalDaPlataforma, { readonly cor: Rgb; readonly gasto: Rgb; readonly fundo: Rgb }>> = {
  latao: { cor: rgb('#a8874a'), gasto: rgb('#cdb072'), fundo: rgb('#50401f') },
  cobre: { cor: rgb('#6b9483'), gasto: rgb('#a87350'), fundo: rgb('#2f4a43') },
  ferro: { cor: rgb('#565b65'), gasto: rgb('#7f848c'), fundo: rgb('#24272e') },
}
