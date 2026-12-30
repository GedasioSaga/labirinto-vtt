/**
 * OS IMPÉRIOS PRONTOS (P57): cada botão é um conjunto das mesmas escolhas que estão no cartão, com as do protótipo aprovado. A praça, o campo,
 * a distância entre as casas e as luzes continuam as do mestre. O da areia de ferro nasce com a tempestade ligada. Pura.
 */
import type { TempestadeDeFerro } from '../../../types/mapa/ambiente'
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import type { EstiloDoImperio } from '../../../types/mapa/imperio'
import type { TerrenoDaCidade } from '../../../types/mapa/terrenoDaCidade'
import { DESERTO_DE_FABRICA, FERRO_DE_FABRICA } from '../emVolta/escolhasDoTerreno'
import { TEMPESTADE_DE_FABRICA } from '../emVolta/tempestade'
import { FABRICA_DO_IMPERIO } from '../imperio/estilos'
import { comOTipo } from '../mar/escolhas'

export type ImperioPronto = 'capital' | 'deserto' | 'ferro'
interface Conjunto {
  readonly id: ImperioPronto
  readonly nome: string
  readonly estilo: EstiloDoImperio
  readonly terreno?: TerrenoDaCidade
}
export const IMPERIOS_PRONTOS: readonly Conjunto[] = [
  { id: 'capital', nome: 'Capital imperial', estilo: 'classico' },
  { id: 'deserto', nome: 'Império no deserto', estilo: 'deserto', terreno: DESERTO_DE_FABRICA },
  { id: 'ferro', nome: 'Império na areia de ferro', estilo: 'deserto', terreno: FERRO_DE_FABRICA },
]

export const TEMPESTADE_DO_PRONTO: Readonly<Record<ImperioPronto, TempestadeDeFerro | null>> = { capital: null, deserto: null, ferro: { ...TEMPESTADE_DE_FABRICA, ligada: true, forca: 0.7 } }

export function imperioPronto(escolhas: EscolhasDaCidade, qual: ImperioPronto): EscolhasDaCidade {
  const { terreno: _terreno, ...resto } = escolhas
  const conjunto = IMPERIOS_PRONTOS.find((p) => p.id === qual) ?? IMPERIOS_PRONTOS[0]
  return { ...comOTipo(resto, 'imperio', {}), imperio: { ...FABRICA_DO_IMPERIO, estilo: conjunto.estilo }, ...(conjunto.terreno === undefined ? {} : { terreno: conjunto.terreno }) }
}
