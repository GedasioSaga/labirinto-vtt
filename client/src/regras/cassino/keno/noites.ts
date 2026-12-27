/**
 * AS NOITES NO LUCRO DO KENO, que o painel do mestre diz ao lado do nível: de cada 100, em quantas a pessoa sai com mais
 * fichas do que trouxe. Aqui a conta é exata, sem jogar noite nenhuma. Só do mestre, como `sorteio.ts`.
 */
import { GIROS_DA_NOITE } from '../noites'
import type { NivelDoCassino } from '../niveis'
import { premiosPossiveis } from './sorteio'

export function noitesNoLucro(marcados: number, nivel: NivelDoCassino, aposta: number, fichas: number): number {
  // Quantas apostas ela traz. Da noite inteira para cima ninguém quebra, e trazer mais não muda nada.
  const trouxe = Math.min(Math.floor(fichas / aposta), GIROS_DA_NOITE)
  if (trouxe < 1) return 0
  const premios = [...premiosPossiveis(marcados, nivel)]
  // Um saldo por casa, em apostas. Daqui para cima, nem perdendo todas as que faltam ela sai no prejuízo.
  const teto = trouxe + GIROS_DA_NOITE + 1
  let saldos = new Float64Array(teto + 1)
  saldos[trouxe] = 1
  for (let rodada = 0; rodada < GIROS_DA_NOITE; rodada++) {
    const depois = new Float64Array(teto + 1)
    // Quem ficou sem ficha não joga mais; quem chegou ao teto já saiu no lucro.
    depois[0] = saldos[0] ?? 0
    depois[teto] = saldos[teto] ?? 0
    for (let saldo = 1; saldo < teto; saldo++) {
      const chance = saldos[saldo] ?? 0
      if (chance === 0) continue
      for (const [vezes, q] of premios) {
        const novo = Math.min(saldo - 1 + vezes, teto)
        depois[novo] = (depois[novo] ?? 0) + chance * q
      }
    }
    saldos = depois
  }
  return saldos.slice(trouxe + 1).reduce((soma, chance) => soma + chance, 0) * 100
}
