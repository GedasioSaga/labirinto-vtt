import type { DificuldadeDaFechadura, TipoDeFechadura } from './tipos'

/**
 * O REGISTRO DAS TENTATIVAS NAS FECHADURAS (PLANO das fechaduras, pendência do
 * núcleo): cada tentativa que o host confere (abriu, não abriu, quebrou o lock
 * pick, senha errada, travou, barulho) vira uma linha que o mestre lê na
 * página Jogos, depois que o aviso some. Só tipos e as contas puras: o host
 * (`net/fechaduraNoHost.ts`) monta a linha, a loja guarda, a página mostra.
 */

export type ResultadoDaTentativa = 'abriu' | 'nao_abriu' | 'quebrou' | 'senha_errada' | 'travou' | 'barulho'

export interface TentativaNaFechadura {
  /** Hora do host (ms). */
  quando: number
  /** O nome do jogador. */
  jogador: string
  /** O nome da ficha que tentou. */
  ficha: string
  /** A cena onde fica a porta. */
  cena: string
  wallId: string
  tipo: TipoDeFechadura
  dificuldade: DificuldadeDaFechadura
  resultado: ResultadoDaTentativa
  /** O que aconteceu, em uma linha ("A porta aguentou."). */
  texto: string
}

/** As mais novas primeiro; acima disso a mais velha sai (a mesa de uma noite cabe com folga). */
export const TENTATIVAS_MAX = 200

export const NOME_DO_RESULTADO: Readonly<Record<ResultadoDaTentativa, string>> = {
  abriu: 'Abriu',
  nao_abriu: 'Não abriu',
  quebrou: 'Quebrou o lock pick',
  senha_errada: 'Senha errada',
  travou: 'Travou',
  barulho: 'Barulho',
}

/** A lista com a tentativa nova no começo, cortada no teto. */
export function comMaisUmaTentativa(lista: readonly TentativaNaFechadura[], nova: TentativaNaFechadura): TentativaNaFechadura[] {
  return [nova, ...lista].slice(0, TENTATIVAS_MAX)
}
