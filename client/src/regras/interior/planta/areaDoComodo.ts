import type { PadraoDaZona } from '../../../types/mapa/epoca'
import type { MinimoEmCasas } from './limitesDaPlanta'
import type { UsoDoComodo } from './programa'

/*
 * A ÁREA DE CADA CÔMODO PELA RIQUEZA (24/12/2026): a faixa que uma casa de verdade tem, em casas, tirada de
 * `docs/design/referencias-casas/cotejo-com-o-gerador.md` (§1) com 1/4 de folga para cima, porque a casa fecha em casas
 * inteiras. É a mesma tabela para quem faz a casa (`programa.ts`: o mínimo, o ideal e o teto) e para quem a confere
 * (`reguaDaCasa.ts`). Até aqui o tamanho saía só da variante de móveis, e o quarto da casa pobre (6x5, o ideal da
 * variante de base) era maior que o da rica. Só tipos importados.
 */

export type FaixaDaArea = readonly [minimo: number, maximo: number]
type PorRiqueza<T> = Readonly<Record<PadraoDaZona, T>>
const porRiqueza = <T>(pobre: T, medio: T, rico: T): PorRiqueza<T> => ({ pobre, medio, rico })

/**
 * O quarto cresce com a riqueza, nunca ao contrário (regra 4: pobre 6 a 12, média 12 a 20 e 25 com lareira, rica 20 a
 * 30). A sala do rico vai a 2 vezes o quarto dele (regra 2). O jantar e a despensa são PALPITE.
 */
const AREA_DO_USO: Readonly<Partial<Record<UsoDoComodo, PorRiqueza<FaixaDaArea>>>> = {
  quarto: porRiqueza<FaixaDaArea>([6, 15], [12, 25], [16, 38]),
  salaDeEstar: porRiqueza<FaixaDaArea>([16, 38], [20, 60], [24, 75]),
  jantar: porRiqueza<FaixaDaArea>([15, 38], [15, 48], [15, 48]),
  cozinha: porRiqueza<FaixaDaArea>([12, 30], [15, 38], [15, 56]),
  banheiro: porRiqueza<FaixaDaArea>([6, 12], [6, 12], [6, 25]),
  lavabo: porRiqueza<FaixaDaArea>([4, 8], [4, 8], [4, 8]),
  despensa: porRiqueza<FaixaDaArea>([4, 18], [4, 18], [4, 18]),
}
/** O quarto de casal e a câmara do rico (30 a 42 no cotejo), com a mesma folga. */
const AREA_DO_CASAL_RICO: FaixaDaArea = [20, 52]

/** Os lados que dão a área mínima da faixa (o móvel do uso cabe neles). */
const LADOS_DO_USO: Readonly<Partial<Record<UsoDoComodo, PorRiqueza<MinimoEmCasas>>>> = {
  quarto: porRiqueza<MinimoEmCasas>([3, 4], [3, 4], [4, 4]),
  salaDeEstar: porRiqueza<MinimoEmCasas>([4, 4], [4, 5], [4, 6]),
  cozinha: porRiqueza<MinimoEmCasas>([3, 4], [4, 4], [4, 4]),
  banheiro: porRiqueza<MinimoEmCasas>([2, 3], [2, 3], [2, 3]),
}
const LADOS_DO_CASAL_RICO: MinimoEmCasas = [4, 5]
/** O ideal da variante para aqui da faixa: sobra folga para a casa fechar em casas inteiras. */
const IDEAL_NA_FAIXA = 0.8

/** Abaixo de tantas casas de lote a casa rica tem cômodos do tamanho dos da média. */
const CASA_RICA_A_PARTIR_DE = 120

/**
 * A riqueza que manda no tamanho dos cômodos (24/12/2026): a sala de 4x6, a cozinha de 4x4 e o quarto de 4x5 da casa rica
 * não deixam lugar para o corredor num lote de 10x8, e 57 de 200 casas ricas desse tamanho saíam sem planta nenhuma. Na
 * casa rica pequena os cômodos têm o tamanho dos da média; os móveis continuam os da rica.
 */
export const riquezaDoTamanho = (padrao: PadraoDaZona, casas: number): PadraoDaZona => (padrao === 'rico' && casas < CASA_RICA_A_PARTIR_DE ? 'medio' : padrao)

/** A faixa da área do uso; `undefined` = o uso não tem (vale só o ideal da variante). */
export function faixaDaArea(uso: UsoDoComodo, deCasal: boolean, padrao: PadraoDaZona): FaixaDaArea | undefined {
  return uso === 'quarto' && deCasal && padrao === 'rico' ? AREA_DO_CASAL_RICO : AREA_DO_USO[uso]?.[padrao]
}

/** O mínimo que vale: o maior, lado a lado, entre o das opções e o da riqueza. */
export function ladosMinimos(uso: UsoDoComodo, deCasal: boolean, padrao: PadraoDaZona, dasOpcoes: MinimoEmCasas): MinimoEmCasas {
  const daRiqueza = uso === 'quarto' && deCasal && padrao === 'rico' ? LADOS_DO_CASAL_RICO : LADOS_DO_USO[uso]?.[padrao]
  return daRiqueza === undefined ? dasOpcoes : [Math.max(dasOpcoes[0], daRiqueza[0]), Math.max(dasOpcoes[1], daRiqueza[1])]
}

/** O ideal da variante dentro da faixa da riqueza. */
export function idealNaFaixa(ideal: number, minimo: MinimoEmCasas, faixa: FaixaDaArea | undefined): number {
  return faixa === undefined ? ideal : Math.max(minimo[0] * minimo[1], Math.min(ideal, Math.round(faixa[1] * IDEAL_NA_FAIXA)))
}
