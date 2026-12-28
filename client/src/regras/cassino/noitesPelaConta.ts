/**
 * AS NOITES NO LUCRO, PELA CONTA EXATA: de cada 100, em quantas a pessoa sai com mais fichas do que trouxe, sem jogar noite
 * nenhuma. Serve a todo jogo em que se sabe de cor o que uma rodada pode pagar (o keno e o bingo); a máquina de rolos, que
 * tem giro grátis e prêmio que cresce, se joga de verdade (`noites.ts`).
 */
import { GIROS_DA_NOITE } from './noites'

export interface NoiteDeRodadas {
  /** Quanto custa cada rodada, em fichas. */
  custo: number
  /** Tudo o que uma rodada pode pagar, em fichas, e a chance de cada valor. As chances somam 1. */
  premios: ReadonlyMap<number, number>
  /** Com quantas fichas ela chega. */
  fichas: number
}

const mdc = (a: number, b: number): number => (b === 0 ? a : mdc(b, a % b))

export function noitesPelaConta({ custo, premios, fichas }: NoiteDeRodadas): number {
  // Tudo anda de um tanto em um tanto: contar por ele, e não de ficha em ficha, dá o mesmo número com uma tabela menor.
  const passo = [...premios.keys()].reduce(mdc, custo)
  const paga = [...premios].map(([ganho, chance]) => [ganho / passo, chance] as const)
  const porRodada = custo / passo
  // Da noite inteira para cima ninguém quebra, e trazer mais não muda nada.
  const trouxe = Math.min(Math.floor(fichas / passo), porRodada * GIROS_DA_NOITE)
  if (trouxe < porRodada) return 0
  // Daqui para cima, nem perdendo todas as que faltam ela sai no prejuízo.
  const teto = trouxe + porRodada * GIROS_DA_NOITE + 1
  let saldos = new Float64Array(teto + 1)
  saldos[trouxe] = 1
  for (let rodada = 0; rodada < GIROS_DA_NOITE; rodada++) {
    const depois = new Float64Array(teto + 1)
    depois[teto] = saldos[teto]
    for (let saldo = 0; saldo < teto; saldo++) {
      const chance = saldos[saldo]
      if (chance === 0) continue
      // Quem não tem para a próxima rodada fica como está.
      if (saldo < porRodada) depois[saldo] += chance
      else for (const [ganho, q] of paga) depois[Math.min(saldo - porRodada + ganho, teto)] += chance * q
    }
    saldos = depois
  }
  return saldos.slice(trouxe + 1).reduce((soma, chance) => soma + chance, 0) * 100
}
