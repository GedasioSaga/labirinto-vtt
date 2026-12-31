/**
 * AS PEÇAS VISTAS DE CIMA no catálogo dos carimbos (22/12/2026, item 16): a ficha de cada linha de `tabela.ts`, na
 * ordem dela. Leve: o desenho só é buscado na hora de pintar (`arteDosPintados.ts`).
 */
import { pintorDe } from './arteDosPintados'
import { ladoDaArte, PX_DO_RELEVO_POR_CASA, QUADRO_CENTRADO, type DefinicaoDeCima } from './definicao'
import { FAMILIAS_VISTAS_DE_CIMA } from './tabela'

export const CARIMBOS_VISTOS_DE_CIMA: readonly DefinicaoDeCima[] = FAMILIAS_VISTAS_DE_CIMA.flatMap((familia) =>
  Object.entries(familia.pecas).map(([id, { nome, casas, altura, sombra, traco, brasa }]) => ({
    id,
    nome,
    tamanho: Math.round(casas * PX_DO_RELEVO_POR_CASA),
    sombra,
    ...(traco === undefined ? {} : { traco }),
    casas,
    altura,
    quadro: QUADRO_CENTRADO,
    ladoDaArte: ladoDaArte(casas) / (familia.macia === true ? 2 : 1),
    pintar: pintorDe(id, sombra),
    ...(brasa === undefined ? {} : { brasa }),
  })),
)
