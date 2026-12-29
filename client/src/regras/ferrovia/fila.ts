/**
 * A FILA DE CARROS (28/12/2026): que fila é um trem, onde entra o carro novo e o que o mestre pode tirar ou trocar de lugar. O trem de
 * carga tem a locomotiva na frente; o metrô tem uma ponta com cabine em cada extremo e os carros do meio entre elas. Aqui também se
 * confere se o trem é do tipo da linha: o cargueiro na linha que virou metrô continua guardado no mapa, sem aparecer. Pura.
 */
import type { Trilho } from '../../types/mapa/ferrovia'
import type { LinhaComTrem, TipoDeVagao, Trem, Vagao } from '../../types/mapa/trens'
import { LINHA_DO_CARRO } from './composicao'
import { percursoDoTrem, type Percurso } from './percurso'
import { TETO_DE_VAGOES } from './trem'

/** Os carros com que cada trem nasce. */
export const FILA_DE_FABRICA: Readonly<Record<LinhaComTrem, readonly TipoDeVagao[]>> = {
  carga: ['diesel', 'fechado', 'minerio', 'tanque'],
  metro: ['metroPonta', 'metro', 'metroCauda'],
}
/** O que o mestre pode pôr a mais. */
export const CARROS_QUE_ENTRAM: Readonly<Record<LinhaComTrem, readonly TipoDeVagao[]>> = { carga: ['fechado', 'minerio', 'tanque'], metro: ['metro'] }

type Fila = readonly Pick<Vagao, 'tipo'>[]

/** O tipo de linha em que esta fila anda; `null` = fila vazia. */
export const linhaDaFila = (vagoes: Fila): LinhaComTrem | null => (vagoes.length === 0 ? null : LINHA_DO_CARRO[vagoes[0].tipo])

/** O caminho em que este trem anda; `null` = a linha dele não existe mais, ou é de outro tipo. */
export function caminhoDoTrem(trilhos: readonly Trilho[] | undefined, trem: Pick<Trem, 'trilho'> & { vagoes: Fila }, grid: number): Percurso | null {
  const percurso = percursoDoTrem(trilhos, trem.trilho, grid)
  return percurso !== null && percurso.tipo === linhaDaFila(trem.vagoes) ? percurso : null
}

/** A fila que vale, na ordem em que veio: o carro de outra linha e o que passa do teto saem. `null` = não é um trem. */
export function filaQueVale(vagoes: readonly Vagao[]): Vagao[] | null {
  const frente = vagoes[0]
  if (frente?.tipo === 'diesel') return vagoes.filter((v) => LINHA_DO_CARRO[v.tipo] === 'carga').slice(0, TETO_DE_VAGOES)
  const cauda = vagoes.find((v) => v.tipo === 'metroCauda')
  if (frente?.tipo !== 'metroPonta' || cauda === undefined) return null
  // O corte é nos do meio: o metrô sem a ponta de trás não seria um metrô.
  return [frente, ...vagoes.filter((v) => v.tipo === 'metro').slice(0, TETO_DE_VAGOES - 2), cauda]
}

/** O carro novo vai no fim; no metrô, antes da ponta de trás. */
export function comVagao(vagoes: readonly Vagao[], novo: Vagao): Vagao[] {
  const fim = vagoes[vagoes.length - 1]?.tipo === 'metroCauda' ? vagoes.length - 1 : vagoes.length
  return [...vagoes.slice(0, fim), novo, ...vagoes.slice(fim)]
}

/** A frente e a ponta de trás do metrô são do trem: não saem nem mudam de lugar. */
export const podeTirar = (vagoes: Fila, i: number): boolean => i > 0 && i < vagoes.length && vagoes[i].tipo !== 'metroCauda'

export const podeMover = (vagoes: Fila, i: number, para: -1 | 1): boolean => podeTirar(vagoes, i) && podeTirar(vagoes, i + para)
