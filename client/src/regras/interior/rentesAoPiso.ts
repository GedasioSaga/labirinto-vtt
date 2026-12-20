import type { TipoMobilia } from '../../types/map'
import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'

/*
 * O QUE É RENTE AO PISO NOS INTERIORES (20/12/2026, lote 2 da taverna): o de chão do catálogo (`ehMovelDoChao`: o
 * tapete, a esteira) e o móvel de imagem que o estúdio desenhou rente ao piso, embaixo de quem passa, mas que o
 * catálogo do app guarda entre os objetos (a soleira da lareira: "objeto de chão", em
 * `~/jogos/texturas-labirinto/exportado/taverna-lote2/soleira-de-lareira.json`). Nas arrumações e nos aceites ele não
 * barra o passo, não tapa a boca do fogo, não pede chegada e não conta na régua de peças.
 */
const RENTES_DO_ESTUDIO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['soleiraDeLareira'])

/** O tipo fica rente ao piso: o de chão do catálogo ou o do estúdio que o catálogo ainda põe entre os objetos. */
export function ehRenteAoPiso(tipo: TipoMobilia): boolean {
  return ehMovelDoChao(tipo) || RENTES_DO_ESTUDIO.has(tipo)
}
