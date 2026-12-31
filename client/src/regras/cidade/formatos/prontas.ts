/** AS CIDADES PRONTAS de cada formato (P66): cada uma é um conjunto das mesmas escolhas que estão nos controles. Puro. */
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import type { TipoDaCidade } from '../../../types/mapa/cidadeDoMar'
import type { EscolhasDoFormato, FormatoDaCidade } from '../../../types/mapa/formatoDaCidade'
import type { QualTerreno } from '../../../types/mapa/terrenoDaCidade'
import { terrenoDeFabrica } from '../emVolta/escolhasDoTerreno'
import { RUAS_ACESAS_DE_FABRICA } from '../estilo'
import { comOFormato, fabricaDoFormato, formatosDoTipo } from './escolhas'
import { semAsDeAntes } from './noCartao'

export interface ProntaDoFormato {
  readonly nome: string
  readonly formato: Partial<EscolhasDoFormato> & { readonly qual: FormatoDaCidade }
  readonly terreno?: QualTerreno
  readonly ruasAcesas?: true
}

const PRONTAS: readonly ProntaDoFormato[] = [
  { nome: 'Parque no meio', formato: { qual: 'centro', rios: 1, largRio: 0.55, parque: true, parqueTam: 0.7, bairros: 8, sorteioDasCaras: 11, tamanho: 120, castelo: false } },
  { nome: 'Duas margens', formato: { qual: 'rio', largRio: 0.6, afluente: true, bairros: 6 } },
  { nome: 'Cidade velha na curva', formato: { qual: 'volta', largRio: 0.5, bairros: 7, aldeias: 6, castelo: true }, terreno: 'neve', ruasAcesas: true },
  { nome: 'Cinco círculos', formato: { qual: 'circulos', circulos: 5, rios: 2, anel: true, bairros: 7 }, terreno: 'seca' },
  { nome: 'Cidade dos degraus', formato: { qual: 'degraus', degraus: 5, favela: 2, bairros: 4 }, terreno: 'neve' },
  { nome: 'Fortaleza do lago', formato: { qual: 'fortaleza', ponte: 'torres', favela: 2, parque: true, bairros: 6 } },
  { nome: 'Cidade da baía', formato: { qual: 'peninsula', rios: 1, largRio: 0.8, parque: true, bairros: 7 } },
  { nome: 'Bairros entre canais', formato: { qual: 'separados', pedacos: 7, margem: 'cais', lago: true, bairros: 8, sorteioDasCaras: 5 } },
]

export const prontasDoTipo = (tipo: TipoDaCidade | undefined): readonly ProntaDoFormato[] => PRONTAS.filter(({ formato }) => formatosDoTipo(tipo).some((f) => f.id === formato.qual))

export const comAPronta = (escolhas: EscolhasDaCidade, { formato, terreno, ruasAcesas }: ProntaDoFormato): EscolhasDaCidade =>
  comOFormato({ ...semAsDeAntes(escolhas), ...(terreno === undefined ? {} : { terreno: terrenoDeFabrica(terreno) }), ...(ruasAcesas === true ? { ruasAcesas: RUAS_ACESAS_DE_FABRICA } : {}) }, { ...fabricaDoFormato(formato.qual), ...formato })
