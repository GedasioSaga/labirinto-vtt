/**
 * AS NOITES NO LUCRO, que o painel do mestre diz ao lado do nível: de cada 100, em quantas a pessoa sai com mais fichas do que
 * trouxe. Depende do que está escolhido (o nível, as linhas, a aposta e com quantas fichas ela chega), então se joga, com
 * semente fixa: a mesma escolha dá sempre o mesmo número. Só do mestre, como `rolos.ts`.
 */
import { criarSorteio } from '../../lib/jogosDeMesa/sorteio'
import { custoDaAposta, type Aposta, type MaquinaDoCassino } from './maquinas'
import type { NivelDoCassino } from './niveis'
import { girar } from './rolos'

/** Uma noite: esta quantidade de giros, ou até as fichas não darem para o próximo. */
export const GIROS_DA_NOITE = 60
/** Mais noites que isto não mudam o número em um ponto. */
export const NOITES_DA_CONTA = 3_000
const SEMENTE = 26_12

export interface NoiteNaMaquina {
  maquina: MaquinaDoCassino
  nivel: NivelDoCassino
  aposta: Aposta
  /** Com quantas fichas ela chega. */
  fichas: number
}

/** Joga aos poucos, para caber nas folgas da tela: cada chamada joga mais `quantas` noites e devolve quantas em 100 deram lucro. */
export function jogarNoites({ maquina, nivel, aposta, fichas }: NoiteNaMaquina): (quantas: number) => number {
  const sorteio = criarSorteio(SEMENTE)
  const custo = custoDaAposta(maquina, aposta)
  let [pote, jogadas, noLucro] = [0, 0, 0]
  return (quantas) => {
    for (const fim = jogadas + quantas; jogadas < fim; jogadas++) {
      let saldo = fichas
      for (let giros = 0; giros < GIROS_DA_NOITE && saldo >= custo; giros++) {
        const { giro, pote: depois } = girar(maquina, nivel, aposta, pote, sorteio)
        pote = depois
        saldo += giro.premio - custo
      }
      if (saldo > fichas) noLucro++
    }
    return (noLucro / jogadas) * 100
  }
}
