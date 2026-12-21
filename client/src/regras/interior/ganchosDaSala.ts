import type { PadraoDaZona } from '../../types/mapa/epoca'
import type { ArrumacaoDaSala } from './modelos'

/*
 * A SALA DE ESTAR: as faixas com número e os GANCHOS (20/12/2026). Os números saem de
 * `docs/design/referencias-casas/sala-de-estar.md` (§4 as regras, §6 a densidade); quem os usa é `arrumacaoSala.ts`.
 * Tudo é opção com valor (`OpcoesDaSalaDeEstar`, em `OpcoesDoArranjo.salaDeEstar`); ausente = o padrão daqui.
 */

/** Uma faixa de opção: o mínimo, o máximo e o padrão. */
export interface FaixaDaSala {
  readonly min: number
  readonly max: number
  readonly padrao: number
}

/**
 * A densidade, em peças de chão por 100 casas (o tapete e os assentos contam; o de cima da mesa e o quadro não), por
 * riqueza: o piso e o teto que o arranjo nunca passa e o alvo que ele mira (§6, no catálogo):
 *   - pobre: teto 57 = E21 (o cômodo pobre de Kiljander, 53) + 1 peça em 23 casas; piso 23 = E27 (MetroCity, 26) - 1
 *     peça em 35 casas (a pobre nunca é mais vazia que a média); alvo 36, entre os dois e abaixo de E21, que tem as
 *     camas de dobrar;
 *   - médio: piso 20 = E27 - 2 peças; teto 41 = E20 (Phillips, 39) + 1 peça em 41 casas; alvo 28, o de E27;
 *   - rico: teto 44 = E20 + 2 peças; piso 20, o do médio (E33, o salão de RPG, é vazio demais); alvo 34, perto de E20.
 */
export const DENSIDADE_DA_SALA: Readonly<Record<PadraoDaZona, { readonly piso: number; readonly alvo: number; readonly teto: number }>> = {
  pobre: { piso: 23, alvo: 36, teto: 57 },
  medio: { piso: 20, alvo: 28, teto: 41 },
  rico: { piso: 20, alvo: 34, teto: 44 },
}

/**
 * Os lugares sentados por 10 casas: o piso de todas é E33 (1,7) - 2 lugares em 42 casas; o teto, E21 (3,5) + 2 lugares
 * em 23 casas na pobre e E20 (2,9) + 2 em 41 na média e na rica.
 */
export const LUGARES_DA_SALA: Readonly<Record<PadraoDaZona, readonly [number, number]>> = { pobre: [1.2, 4.3], medio: [1.2, 3.4], rico: [1.2, 3.4] }

/** O alvo de peças por 100 casas escolhido pelo mestre; ausente = o da riqueza. Fica entre o piso e o teto dela. */
export const ALVO_DA_SALA: FaixaDaSala = { min: 15, max: 60, padrao: 0 }
/** S11: o lado do quadrado livre no centro da sala medieval; a sala de lado menor que `LADO_DO_MEIO_GRANDE` leva 1. */
export const MEIO_LIVRE: FaixaDaSala = { min: 0, max: 3, padrao: 2 }
export const LADO_DO_MEIO_GRANDE = 6
/** S11: o quadrado livre pode andar até isto do centro (casas), para não cair em cima do grupo do fogo. */
export const MEIO_ANDA_ATE = 1
/** S1: a passagem livre atrás do sofá solto, em casas. */
export const PASSAGEM_ATRAS: FaixaDaSala = { min: 1, max: 2, padrao: 1 }

export interface OpcoesDaSalaDeEstar {
  /** Desligado = o arranjo peça a peça de antes. */
  readonly ligado?: boolean
  /** Peças por 100 casas (`ALVO_DA_SALA`); 0 ou ausente = o alvo da riqueza. */
  readonly alvo?: number
  /** O lado do quadrado livre no centro da sala medieval (`MEIO_LIVRE`). */
  readonly meioLivre?: number
  /** A passagem atrás do sofá solto (`PASSAGEM_ATRAS`). */
  readonly passagemAtras?: number
  /**
   * Os objetos de imagem da sala (3ª volta, 20/12/2026; `lote2DaSala.ts`, as regras L-1 a L-12 de `sala-de-estar.md`):
   * a TV, a mesa de centro, o balanço, as luzes, o para-fogo, o espelho, o piano de cauda, o aparador de baixela, a mesa
   * com tapete, o dossel e o sofá de canto. Ausente = ligados; `false` = a sala de antes, byte a byte.
   */
  readonly objetosDeImagem?: boolean
}

/** Onde a peça que falta vai, quando existir: o lugar já está na regra (o meio do U, a parede do foco...). */
export type LugarDoGancho = 'meioDoU' | 'foco' | 'aoLadoDoAssento' | 'frenteDoFoco' | 'parede' | 'canto' | 'sobreOMovel' | 'pontaDoL' | 'atrasDoDono'

/**
 * Uma peça que a arrumação QUER e o catálogo não tinha (sala-de-estar.md §5, F1 a F13). Desde a 3ª volta (20/12/2026) os
 * objetos de imagem do catálogo cobrem 12 dos 13 e entram por `lote2DaSala.ts` (regras L-1 a L-12); o F11, o rádio com
 * porta-retratos, segue só gancho (L-13: não é peça de cima da mesa no catálogo). A lista fica como o registro do pedido.
 */
export interface GanchoDaSala {
  /** O código da §5. */
  readonly codigo: string
  readonly objeto: string
  /** A medida no catálogo, em casas: largura x fundo. */
  readonly medida: readonly [number, number]
  readonly lugar: LugarDoGancho
  /** As referências que a mostram. */
  readonly referencias: string
}

const F1: GanchoDaSala = { codigo: 'F1', objeto: 'Mesa de centro baixa', medida: [1.25, 0.6], lugar: 'meioDoU', referencias: 'E16, E27, E28, E20' }
const F2: GanchoDaSala = { codigo: 'F2', objeto: 'TV com móvel baixo (rack)', medida: [1.5, 0.5], lugar: 'foco', referencias: 'E27, E28' }
const F3: GanchoDaSala = { codigo: 'F3', objeto: 'Mesinha lateral com abajur', medida: [0.6, 0.6], lugar: 'aoLadoDoAssento', referencias: 'E16, E15, E10, E20' }
const F4: GanchoDaSala = { codigo: 'F4', objeto: 'Abajur de pé', medida: [0.5, 0.5], lugar: 'aoLadoDoAssento', referencias: 'E15, E28, E27, E13' }
const F5: GanchoDaSala = { codigo: 'F5', objeto: 'Mesa coberta com tapete turco', medida: [1.25, 1], lugar: 'parede', referencias: 'E4, E5, E2' }
const F6: GanchoDaSala = { codigo: 'F6', objeto: 'Aparador de baixela em degraus', medida: [2, 0.6], lugar: 'parede', referencias: 'E3' }
const F7: GanchoDaSala = { codigo: 'F7', objeto: 'Dossel do senhor', medida: [2, 0.5], lugar: 'atrasDoDono', referencias: 'E3' }
const F8: GanchoDaSala = { codigo: 'F8', objeto: 'Para-fogo', medida: [1, 0.3], lugar: 'frenteDoFoco', referencias: 'E3, E15' }
const F9: GanchoDaSala = { codigo: 'F9', objeto: 'Cadeira de balanço ou de vime', medida: [0.6, 0.9], lugar: 'aoLadoDoAssento', referencias: 'E10, E4' }
const F10: GanchoDaSala = { codigo: 'F10', objeto: 'Espelho de parede', medida: [0.8, 0.15], lugar: 'sobreOMovel', referencias: 'E1, E15, E29' }
const F11: GanchoDaSala = { codigo: 'F11', objeto: 'Rádio de mesa e porta-retratos', medida: [0.5, 0.4], lugar: 'sobreOMovel', referencias: 'E11, E14' }
const F12: GanchoDaSala = { codigo: 'F12', objeto: 'Piano de cauda', medida: [2, 1.5], lugar: 'canto', referencias: 'E20' }
const F13: GanchoDaSala = { codigo: 'F13', objeto: 'Sofá de canto (a perna do L)', medida: [1, 1], lugar: 'pontaDoL', referencias: 'E29, E33' }

/**
 * OS GANCHOS: o que cada arrumação quer e o catálogo de hoje não tem. Nenhum entra no arranjo (as 13 peças estão no
 * estúdio, sem o OK do dono). O lugar de cada um já existe na regra: o meio do U fica livre (`meioDoU`), o foco é a
 * parede do meio (`foco`), o lado do assento do grupo fica sem móvel alto (`aoLadoDoAssento`).
 */
export const GANCHOS_DA_SALA: Readonly<Record<ArrumacaoDaSala, readonly GanchoDaSala[]>> = {
  fogoPobre: [F8, F9],
  solar: [F5, F6, F7, F8, F10],
  modernaPobre: [F11, F4, F10],
  conversa: [F1, F2, F3, F4, F10, F12, F13],
}
