/**
 * A IMAGEM DE FUNDO PARA OS JOGADORES (22/12/2026, item 27): os pedaços do mapa importado que ESTA jogadora já conhece, por
 * quarto de casa, numa folha só. Nunca vai o endereço da imagem inteira nem o nome da cena. Em sala secreta fechada ou zona
 * oculta vai um remendo do chão vizinho, e nada aqui diz que é remendo. Página antiga ignora o tipo.
 */
import { ehTextoAte } from '../lib/fio/validar'
import { FORCA_DO_FUNDO } from '../lib/fundoDoJogador'
import { MAP_SIDE_MAX } from '../lib/ladoDoMapa'
import { REQ_ID_MAX_LENGTH } from './protocolo/limitesDoProtocolo'

export const CASAS_POR_FOLHA = 64
export const LADO_DA_CASA = { minimo: 32, maximo: 128 } as const // as const: os limites são literais, usados na conta da folha
/** Caracteres do data: URL. */
export const FOLHA_MAX = 1_500_000
const COMECO_DA_FOLHA = 'data:image/webp;base64,'
/** A última coluna (e linha) do maior mapa, contada do zero: o limite é o do próprio mapa, e sobe junto com ele. */
const CASA_MAX = MAP_SIDE_MAX - 1
/** 16 bits, um por quarto de lado (4 x 4). */
const QUARTOS_MAX = 0xffff

/** Coluna e linha da casa no mapa; `m` = os quartos que vieram, linha a linha: 1 = o pedaço veio. */
export type CasaNoFio = readonly [c: number, l: number, m: number]

export interface FundoHostMessage {
  readonly type: 'fundo.pedacos'
  /** O `place` da tela dela: nunca o id nem o nome da cena. */
  readonly lugar: string
  /** Px por casa na folha. */
  readonly lado: number
  /** A folha tem as casas em fileiras desta largura, na ordem de `casas`. */
  readonly colunas: number
  /** Vazio com `folha: ''` = apague a imagem (o mestre desligou, ou este lugar não tem); com `forca`, só a força mudou. */
  readonly casas: readonly CasaNoFio[]
  readonly folha: string
  /** O quanto a imagem aparece por cima da cor do mapa, em %. Ausente = inteira. */
  readonly forca?: number
}

function inteiro(valor: unknown, minimo: number, maximo: number): valor is number {
  return typeof valor === 'number' && Number.isInteger(valor) && valor >= minimo && valor <= maximo
}

function lerCasa(valor: unknown): CasaNoFio | null {
  if (!Array.isArray(valor) || valor.length !== 3) return null
  const [c, l, m]: readonly unknown[] = valor
  return inteiro(c, 0, CASA_MAX) && inteiro(l, 0, CASA_MAX) && inteiro(m, 1, QUARTOS_MAX) ? [c, l, m] : null
}

function lerCasas(valor: unknown): CasaNoFio[] | null {
  if (!Array.isArray(valor) || valor.length > CASAS_POR_FOLHA) return null
  const casas: CasaNoFio[] = []
  for (const bruta of valor) {
    const casa = lerCasa(bruta)
    if (casa === null) return null
    casas.push(casa)
  }
  return casas
}

/** Tudo ou nada: a folha só vale com a lista de casas dela. */
export function parseFundoPedacos(data: Record<string, unknown>): FundoHostMessage | null {
  const { lugar, lado, colunas, folha, forca } = data
  if (data.type !== 'fundo.pedacos' || !ehTextoAte(lugar, 1, REQ_ID_MAX_LENGTH)) return null
  if (!inteiro(lado, LADO_DA_CASA.minimo, LADO_DA_CASA.maximo) || !inteiro(colunas, 1, CASAS_POR_FOLHA) || !ehTextoAte(folha, 0, FOLHA_MAX)) return null
  const casas = lerCasas(data.casas)
  if (casas === null || (forca !== undefined && !inteiro(forca, FORCA_DO_FUNDO.minimo, FORCA_DO_FUNDO.maximo))) return null
  const folhaVale = casas.length === 0 ? folha === '' : folha.startsWith(COMECO_DA_FOLHA) && folha.length > COMECO_DA_FOLHA.length
  return folhaVale ? { type: 'fundo.pedacos', lugar, lado, colunas, casas, folha, ...(forca === undefined ? {} : { forca }) } : null
}
