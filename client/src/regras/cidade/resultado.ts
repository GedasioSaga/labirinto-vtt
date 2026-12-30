/** O que um gesto da cidade devolve, seja ele do bairro (`gestos.ts`) ou da rua (`gestosDaRua.ts`). */
import type { FloorPiece } from '../../types/map'
import type { ObraDaRua } from '../../types/mapa/cidadeDoMar'
import type { Caixa } from './contas'
import { TETO_DE_CASAS } from './encher'
import type { IlhaMexida } from './mar/ilhas/mexida'
import type { MarcoDaPlanta } from './pronta/plano'
import type { CenaDaCidade } from './terreno'

export interface ResultadoDoGesto {
  readonly cena: CenaDaCidade
  /** Os Caminhos que o bairro criou. */
  readonly ruasNovas: readonly FloorPiece[]
  /** Os Caminhos do mestre que o gesto pôs ou mudou. */
  readonly ruasTrocadas: readonly FloorPiece[]
  /** O que mudou na água de um Caminho que já estava lá, pelo id: a mesma peça, com outra obra. `null` = voltou a ser chão inteiro. */
  readonly obras?: readonly (readonly [id: string, obra: ObraDaRua | null])[]
  /** Os que saem do chão. */
  readonly ruasQueSaem: readonly string[]
  readonly nasceram: number
  readonly sairam: number
  readonly avisos: readonly string[]
  /** O bairro que o gesto criou ou mexeu. */
  readonly bairro?: number
  /** A muralha que o gesto criou ou mexeu. */
  readonly muralha?: number
  /** O gesto mudou a terra do mar: uma ilha andou, se refez, nasceu ou saiu. */
  readonly ilha?: IlhaMexida
  /** Os faróis que entram no mapa, sem a terra mudar. */
  readonly marcos?: readonly MarcoDaPlanta[]
  /** Até onde o gesto pode ter mudado alguma coisa, em casas da grade. Ausente = a cidade toda. */
  readonly mexida?: Caixa
}

export const semMudar = (cena: CenaDaCidade, ...avisos: string[]): ResultadoDoGesto => ({ cena, ruasNovas: [], ruasTrocadas: [], ruasQueSaem: [], nasceram: 0, sairam: 0, avisos })

export const AVISO_DO_TETO = `A cena chegou ao limite de ${TETO_DE_CASAS.toLocaleString('pt-BR')} casas. Apague algumas ou comece outra cena.`
