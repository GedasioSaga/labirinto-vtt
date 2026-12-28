/**
 * AS NOITES NO LUCRO, PELA CONTA EXATA: de cada 100, em quantas a pessoa sai com mais fichas do que trouxe, sem jogar noite
 * nenhuma. Serve a todo jogo em que se sabe de cor o que uma rodada pode pagar (o keno e o bingo); a máquina de rolos, que
 * tem giro grátis e prêmio que cresce, se joga de verdade (`noites.ts`).
 */
import { GIROS_DA_NOITE } from './noites'

export interface NoiteDeRodadas {
  /** Quanto custa cada rodada, em fichas. */
  custo: number
  /**
   * Os sorteios da rodada que não dependem um do outro (no bingo, a linha e a cartela cheia). De cada um, tudo o que pode pagar,
   * em fichas, e a chance de cada valor, somando 1. Separados, custam a soma das opções, e não o produto: a conta é feita
   * enquanto o painel do mestre se desenha.
   */
  sorteios: readonly ReadonlyMap<number, number>[]
  /** Com quantas fichas ela chega. */
  fichas: number
}

const mdc = (a: number, b: number): number => (b === 0 ? a : mdc(b, a % b))

/** O saldo de cada noite depois de um sorteio pagar. O que passa do fim da tabela fica no fim dela. */
function comOPremio(saldos: Float64Array, sorteio: ReadonlyMap<number, number>, passo: number): Float64Array {
  const depois = new Float64Array(saldos.length)
  const teto = saldos.length - 1
  for (const [fichas, chance] of sorteio) {
    const ganho = fichas / passo
    for (let saldo = 0; saldo <= teto; saldo++) depois[Math.min(saldo + ganho, teto)] += saldos[saldo] * chance
  }
  return depois
}

export function noitesPelaConta({ custo, sorteios, fichas }: NoiteDeRodadas): number {
  // Tudo anda de um tanto em um tanto: contar por ele, e não de ficha em ficha, dá o mesmo número com uma tabela menor.
  const passo = sorteios.flatMap((sorteio) => [...sorteio.keys()]).reduce(mdc, custo)
  const porRodada = custo / passo
  // Da noite inteira para cima ninguém quebra, e trazer mais não muda nada.
  const trouxe = Math.min(Math.floor(fichas / passo), porRodada * GIROS_DA_NOITE)
  if (trouxe < porRodada) return 0
  // Daqui para cima, nem perdendo todas as que faltam ela sai no prejuízo.
  const teto = trouxe + porRodada * GIROS_DA_NOITE + 1
  let saldos = new Float64Array(teto + 1)
  saldos[trouxe] = 1
  for (let rodada = 0; rodada < GIROS_DA_NOITE; rodada++) {
    // Quem não tem para a próxima rodada fica como está, e quem já passou do teto também.
    const jogam = new Float64Array(teto + 1)
    jogam.set(saldos.subarray(porRodada, teto))
    const depois = sorteios.reduce((agora, sorteio) => comOPremio(agora, sorteio, passo), jogam)
    for (let saldo = 0; saldo < porRodada; saldo++) depois[saldo] += saldos[saldo]
    depois[teto] += saldos[teto]
    saldos = depois
  }
  return saldos.slice(trouxe + 1).reduce((soma, chance) => soma + chance, 0) * 100
}
