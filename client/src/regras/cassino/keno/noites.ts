/**
 * AS NOITES NO LUCRO DO KENO, que o painel do mestre diz ao lado do nível: de cada 100, em quantas a pessoa sai com mais
 * fichas do que trouxe. Aqui a conta é exata, sem jogar noite nenhuma. Só do mestre, como `sorteio.ts`.
 */
import type { NivelDoCassino } from '../niveis'
import { noitesPelaConta } from '../noitesPelaConta'
import { premiosPossiveis } from './sorteio'

export function noitesNoLucro(marcados: number, nivel: NivelDoCassino, aposta: number, fichas: number): number {
  const premios = new Map([...premiosPossiveis(marcados, nivel)].map(([vezes, chance]) => [vezes * aposta, chance]))
  return noitesPelaConta({ custo: aposta, sorteios: [premios], fichas })
}
