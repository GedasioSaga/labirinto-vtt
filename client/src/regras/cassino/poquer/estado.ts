/**
 * O estado de uma partida de pôquer e as leituras que o motor, a visão e a tela dividem. Só JSON puro.
 */

import type { Carta, EstadoDoSorteio } from '../../../lib/jogosDeMesa/cartas.ts'
import type { OpcoesDaPartida, Resultado } from '../../../lib/jogosDeMesa/contrato.ts'
import type { Cegas } from './cegas.ts'
import type { NomeDaMao } from './maos.ts'
import { MENOR_FICHA } from './potes.ts'

export const LUGARES_DO_POQUER = { min: 2, max: 9 } as const
export const CARTAS_NA_MESA = 5

export type FasePoquer = 'apostando' | 'virando' | 'fimDaMao'
/** `tudo` = já pôs todas as fichas; `fora` = não está mais no torneio. */
export type SituacaoPoquer = 'joga' | 'largou' | 'tudo' | 'fora'

/** O que qualquer um viu ele fazer nesta partida, em número de mãos. */
export interface HistoricoPoquer {
  maos: number
  entrou: number
  aumentou: number
  largou: number
}

/** O que qualquer um viu ele fazer nesta mão. */
export interface NestaMao {
  entrou: boolean
  /** Aumentos antes das cartas da mesa. */
  aumentos: number
  /** Apostas e aumentos depois delas. */
  apostas: number
  /** Vezes que pagou depois delas. */
  pagou: number
}

export interface JogadorPoquer {
  fichas: number
  /** Posto nesta rua, à frente dele. */
  naRua: number
  /** Posto na mão inteira. */
  naMao: number
  cartas: Carta[]
  situacao: SituacaoPoquer
  /** A mão dele está aberta para todos. */
  aberta: boolean
  /** Quanto estava a aposta quando ele agiu nesta rua; `null` = ainda não agiu. */
  agiuCom: number | null
  /** Tocou em Próxima. */
  pronto: boolean
  /** O lugar no fim do torneio (1 = venceu); `null` = ainda joga. */
  colocacao: number | null
  saiu: boolean
  historico: HistoricoPoquer
  nestaMao: NestaMao
}

export interface PotePago {
  valor: number
  /** Quem disputou. */
  lugares: number[]
  vencedores: number[]
  /** A mão que ganhou e as cinco cartas dela; `null` = todos os outros largaram. */
  nome: NomeDaMao | null
  cartas: Carta[] | null
}

export type LancePoquer =
  | { tipo: 'desistir' | 'passar' | 'proxima' | 'mostrar'; jogada: number }
  | { tipo: 'pagar'; valor: number; jogada: number }
  | { tipo: 'aumentar'; para: number; jogada: number }

/** O que aconteceu, numerado: a tela conta e anima cada um uma vez só. */
export interface EventoPoquer {
  n: number
  tipo: 'mao' | 'cegas' | 'cega' | 'largou' | 'passou' | 'pagou' | 'apostou' | 'aumentou' | 'devolveu' | 'virou' | 'abriu' | 'ganhou' | 'eliminado' | 'tempo' | 'saiu'
  lugar: number
  /** Fichas; em `mao`, o número dela; em `eliminado`, a colocação. */
  valor?: number
  /** Foi com tudo. */
  tudo?: true
  /** As cartas que entraram na mesa. */
  cartas?: Carta[]
  nome?: NomeDaMao
}

export interface EstadoPoquer {
  lugares: number
  opcoes: OpcoesDaPartida
  jogadores: JogadorPoquer[]
  monte: Carta[]
  queimadas: Carta[]
  sorteio: EstadoDoSorteio
  mesa: Carta[]
  fase: FasePoquer
  /** De quem é a vez; fora das apostas, alguém que ainda disputa (nula quer dizer que a partida acabou). */
  vezDe: number
  /** O número da decisão de agora. */
  jogada: number
  botao: number
  mao: number
  cegas: Cegas
  /** Quanto cada um precisa ter posto nesta rua para seguir. */
  aposta: number
  /** O tamanho do último aumento cheio: o próximo não pode ser menor. */
  minimo: number
  /** Quem apostou por último nesta rua: abre a mão primeiro. */
  quemApostou: number | null
  pagos: PotePago[]
  eventos: EventoPoquer[]
  contagem: number
  /** Fichas que saíram da mesa com quem foi embora. */
  retiradas: number
  fim: Resultado | null
}

/** Ainda disputa a mão. */
export const segue = (j: JogadorPoquer): boolean => j.situacao === 'joga' || j.situacao === 'tudo'
export const lugaresOnde = (e: EstadoPoquer, qual: (j: JogadorPoquer) => boolean): number[] => e.jogadores.flatMap((j, l) => (qual(j) ? [l] : []))
export const seguemNaMao = (e: EstadoPoquer): number[] => lugaresOnde(e, segue)
export const naPartida = (e: EstadoPoquer): number[] => lugaresOnde(e, (j) => j.colocacao === null)
/** Tudo o que já foi posto nesta mão. */
export const poteDaMao = (e: EstadoPoquer): number => e.jogadores.reduce((soma, j) => soma + j.naMao, 0)
/** Todas as fichas do torneio: nunca muda, e é assim que se confere que nenhuma sumiu. */
export const somaDasFichas = (e: EstadoPoquer): number => e.retiradas + e.jogadores.reduce((soma, j) => soma + j.fichas, 0) + (e.fase === 'fimDaMao' || e.fim !== null ? 0 : poteDaMao(e))
/** As 52 cartas, para conferir que nenhuma sumiu nem se repetiu. */
export const cartasDoPoquer = (e: EstadoPoquer): Carta[] => [...e.monte, ...e.queimadas, ...e.mesa, ...e.jogadores.flatMap((j) => j.cartas)]

const emFichas = (valor: number): number => Math.round(valor / MENOR_FICHA) * MENOR_FICHA

/** Até quanto vai cada atalho da barra de apostar, já dentro do que a regra e a pilha deixam. */
export function atalhosDoAumento(mesa: { aposta: number; minimo: number; pote: number; naRua: number; fichas: number }): { minimo: number; meioPote: number; pote: number; tudo: number } {
  const { aposta, minimo, naRua, fichas } = mesa
  const tudo = naRua + fichas
  // O tamanho do pote é o que ele teria depois de pagar.
  const pote = mesa.pote + Math.max(0, aposta - naRua)
  const dentro = (para: number): number => Math.min(tudo, Math.max(aposta + minimo, emFichas(para)))
  return { minimo: dentro(0), meioPote: dentro(aposta + pote / 2), pote: dentro(aposta + pote), tudo }
}
